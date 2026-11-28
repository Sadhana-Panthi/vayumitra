import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  COMMUTE_MODE_OPTIONS,
  COOKING_FUEL_OPTIONS,
  DEFAULT_HOUSEHOLD_PROFILE,
  HOME_AIR_SETUP_OPTIONS,
  clampHouseholdSize,
  isOneOf,
  PLEDGE_CATEGORY_OPTIONS,
  RECOMMENDATION_CATEGORIES,
  SENSITIVE_MEMBER_OPTIONS,
} from '../constants';
import type {
  CleanAirRecommendation,
  CommunityPledgeItem,
  FamilyRoutineItem,
  HouseholdProfile,
  NewPledgeInput,
  SensitiveMember,
} from '../types';
import { getTodayIsoDate } from './dates';
import { currentStreak, routineFromRecommendation, toggleRoutineCompletion } from './routines';

const SIGN_IN_REQUIRED = 'Verified Google Sign-In is required for this action.';
/** Most-supported pledges loaded into the live feed (bounds reads per snapshot). */
const PLEDGE_FEED_LIMIT = 50;

function makeSafeId(prefix: string): string {
  const rand = crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

/** Returns the signed-in user only when their Google email is verified (required by rules). */
function getVerifiedUser(): User | null {
  const user = auth.currentUser;
  return user && user.emailVerified ? user : null;
}

function requireVerifiedUser(): User {
  const user = getVerifiedUser();
  if (!user) throw new Error(SIGN_IN_REQUIRED);
  return user;
}

function residentName(user: User): string {
  return (user.displayName || 'Resident').trim().slice(0, 60) || 'Resident';
}

function buildPledgeDoc(
  pledgeId: string,
  creator: User,
  input: NewPledgeInput
): Record<string, unknown> {
  return {
    id: pledgeId,
    creatorId: creator.uid,
    creatorName: residentName(creator),
    city: input.city.trim().slice(0, 60),
    neighborhood: input.neighborhood.trim().slice(0, 80),
    category: input.category,
    title: input.title.trim().slice(0, 100),
    description: input.description.trim().slice(0, 400),
    supportersCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildSupporterDoc(pledgeId: string, user: User): Record<string, unknown> {
  return {
    uid: user.uid,
    pledgeId,
    displayName: residentName(user),
    joinedAt: serverTimestamp(),
  };
}

/** Coerces a stored profile document into a valid `HouseholdProfile`, defaulting bad fields. */
export function profileFromDoc(data: DocumentData): HouseholdProfile {
  const sensitive = Array.isArray(data.sensitiveMembers)
    ? data.sensitiveMembers.filter((m: unknown): m is SensitiveMember =>
        isOneOf(SENSITIVE_MEMBER_OPTIONS, m)
      )
    : [];
  return {
    city: String(data.city || DEFAULT_HOUSEHOLD_PROFILE.city),
    householdSize: Number(data.householdSize || DEFAULT_HOUSEHOLD_PROFILE.householdSize),
    sensitiveMembers: sensitive.length ? sensitive : ['None'],
    commuteMode: isOneOf(COMMUTE_MODE_OPTIONS, data.commuteMode)
      ? data.commuteMode
      : DEFAULT_HOUSEHOLD_PROFILE.commuteMode,
    homeAirSetup: isOneOf(HOME_AIR_SETUP_OPTIONS, data.homeAirSetup)
      ? data.homeAirSetup
      : DEFAULT_HOUSEHOLD_PROFILE.homeAirSetup,
    cookingFuel: isOneOf(COOKING_FUEL_OPTIONS, data.cookingFuel)
      ? data.cookingFuel
      : DEFAULT_HOUSEHOLD_PROFILE.cookingFuel,
  };
}

export async function loadUserProfile(uid: string): Promise<HouseholdProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? profileFromDoc(snap.data()) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function saveUserProfile(profile: HouseholdProfile): Promise<void> {
  const user = getVerifiedUser();
  if (!user) return;

  const path = `users/${user.uid}`;
  const safeSensitive = profile.sensitiveMembers
    .filter((item) => isOneOf(SENSITIVE_MEMBER_OPTIONS, item))
    .slice(0, SENSITIVE_MEMBER_OPTIONS.length);

  // Fields the owner may change after creation (must match firestore.rules affectedKeys).
  const editable = {
    displayName: (user.displayName || 'VayuMitra Member').slice(0, 80),
    city: profile.city.trim().slice(0, 80) || DEFAULT_HOUSEHOLD_PROFILE.city,
    householdSize: clampHouseholdSize(profile.householdSize),
    sensitiveMembers: safeSensitive.length ? safeSensitive : ['None'],
    commuteMode: profile.commuteMode,
    homeAirSetup: profile.homeAirSetup,
    cookingFuel: profile.cookingFuel,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', user.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, editable);
    } else {
      await setDoc(ref, { uid: user.uid, email: (user.email || '').slice(0, 120), ...editable });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function routineFromDoc(id: string, data: DocumentData, today: string): FamilyRoutineItem {
  return {
    id: String(data.id || id),
    ownerId: String(data.ownerId),
    title: String(data.title),
    category: isOneOf(RECOMMENDATION_CATEGORIES, data.category)
      ? data.category
      : RECOMMENDATION_CATEGORIES[0],
    pm25ReductionPercent: Number(data.pm25ReductionPercent || 0),
    weeklyCo2eAvoidedKg: Number(data.weeklyCo2eAvoidedKg || 0),
    rationale: String(data.rationale || ''),
    // A completion only counts for the calendar day it was recorded.
    completedToday: data.lastCompletedDate === today && Boolean(data.completedToday),
    lastCompletedDate: String(data.lastCompletedDate || ''),
    // A streak broken by a missed day reads as 0 until the routine is done again.
    streak: currentStreak(
      { streak: Number(data.streak || 0), lastCompletedDate: String(data.lastCompletedDate || '') },
      today
    ),
  };
}

export function subscribeFamilyRoutines(
  uid: string,
  onData: (items: FamilyRoutineItem[]) => void
): () => void {
  const path = `users/${uid}/routines`;
  const q = query(
    collection(db, 'users', uid, 'routines'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const today = getTodayIsoDate();
      onData(snapshot.docs.map((d) => routineFromDoc(d.id, d.data(), today)));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function adoptRoutineToFirestore(
  rec: CleanAirRecommendation
): Promise<FamilyRoutineItem> {
  const user = requireVerifiedUser();

  const routineId = makeSafeId('rt');
  const routine = routineFromRecommendation(rec, routineId, user.uid);

  try {
    await setDoc(doc(db, 'users', user.uid, 'routines', routineId), {
      ...routine,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return routine;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/routines/${routineId}`);
  }
}

export async function toggleRoutineInFirestore(routine: FamilyRoutineItem): Promise<void> {
  const user = requireVerifiedUser();

  try {
    await updateDoc(doc(db, 'users', user.uid, 'routines', routine.id), {
      ...toggleRoutineCompletion(routine, getTodayIsoDate()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/routines/${routine.id}`);
  }
}

export async function deleteRoutineInFirestore(routineId: string): Promise<void> {
  const user = requireVerifiedUser();

  try {
    await deleteDoc(doc(db, 'users', user.uid, 'routines', routineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/routines/${routineId}`);
  }
}

function pledgeFromDoc(id: string, data: DocumentData, joined: boolean): CommunityPledgeItem {
  return {
    id: String(data.id || id),
    creatorId: String(data.creatorId),
    creatorName: String(data.creatorName || 'Neighbor'),
    city: String(data.city || DEFAULT_HOUSEHOLD_PROFILE.city),
    neighborhood: String(data.neighborhood || ''),
    category: isOneOf(PLEDGE_CATEGORY_OPTIONS, data.category)
      ? data.category
      : PLEDGE_CATEGORY_OPTIONS[0],
    title: String(data.title),
    description: String(data.description),
    supportersCount: Number(data.supportersCount || 1),
    joinedByCurrentUser: joined,
  };
}

/**
 * Streams the most-supported pledges with the current user's joined state.
 * Joined state is cached per pledge and re-read only for pledges that were
 * added or modified in a snapshot, instead of every pledge on every update.
 */
export function subscribeCommunityPledges(
  uid: string,
  onData: (items: CommunityPledgeItem[]) => void
): () => void {
  const path = 'pledges';
  const q = query(
    collection(db, 'pledges'),
    where('supportersCount', '>=', 1),
    orderBy('supportersCount', 'desc'),
    limit(PLEDGE_FEED_LIMIT)
  );
  const joinedByPledge = new Map<string, boolean>();

  async function hasJoined(pledgeId: string): Promise<boolean> {
    const supporter = await getDoc(doc(db, 'pledges', pledgeId, 'supporters', uid)).catch(
      () => null
    );
    return Boolean(supporter?.exists());
  }

  return onSnapshot(
    q,
    async (snapshot) => {
      try {
        await Promise.all(
          snapshot.docChanges().map(async (change) => {
            if (change.type === 'removed') {
              joinedByPledge.delete(change.doc.id);
            } else {
              joinedByPledge.set(change.doc.id, await hasJoined(change.doc.id));
            }
          })
        );
        onData(
          snapshot.docs.map((d) => pledgeFromDoc(d.id, d.data(), joinedByPledge.get(d.id) ?? false))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export async function createCommunityPledge(input: NewPledgeInput): Promise<void> {
  const user = requireVerifiedUser();
  const pledgeId = makeSafeId('plg');

  const batch = writeBatch(db);
  batch.set(doc(db, 'pledges', pledgeId), buildPledgeDoc(pledgeId, user, input));
  batch.set(
    doc(db, 'pledges', pledgeId, 'supporters', user.uid),
    buildSupporterDoc(pledgeId, user)
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pledges/${pledgeId}`);
  }
}

/**
 * Joins or leaves a pledge atomically: the supporter record and the
 * `supportersCount` counter always change in the same batch (enforced by rules).
 * Starter pledges that are not yet in Firestore are materialized on first join.
 */
export async function toggleJoinCommunityPledge(pledge: CommunityPledgeItem): Promise<void> {
  const user = requireVerifiedUser();
  const pledgeRef = doc(db, 'pledges', pledge.id);
  const supporterRef = doc(db, 'pledges', pledge.id, 'supporters', user.uid);

  try {
    const [pledgeSnap, supporterSnap] = await Promise.all([
      getDoc(pledgeRef),
      getDoc(supporterRef).catch(() => null),
    ]);

    const batch = writeBatch(db);

    if (!pledgeSnap.exists()) {
      batch.set(pledgeRef, buildPledgeDoc(pledge.id, user, pledge));
      batch.set(supporterRef, buildSupporterDoc(pledge.id, user));
    } else {
      const currentSupporters = Number(pledgeSnap.data()?.supportersCount || 1);
      const alreadyJoined = supporterSnap ? supporterSnap.exists() : pledge.joinedByCurrentUser;

      if (alreadyJoined) {
        // The last supporter cannot leave: a pledge always keeps at least one member.
        if (currentSupporters <= 1) return;
        batch.delete(supporterRef);
        batch.update(pledgeRef, { supportersCount: increment(-1), updatedAt: serverTimestamp() });
      } else {
        batch.set(supporterRef, buildSupporterDoc(pledge.id, user));
        batch.update(pledgeRef, { supportersCount: increment(1), updatedAt: serverTimestamp() });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pledges/${pledge.id}`);
  }
}
