import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CleanAirRecommendation,
  CommunityPledgeItem,
  FamilyRoutineItem,
  HouseholdProfile,
  PledgeCategory,
} from '../types';

import {
  DEFAULT_COMMUNITY_PLEDGES,
  DEFAULT_LOCAL_ROUTINES,
  getTodayIsoDate,
} from './seedData';

export { DEFAULT_COMMUNITY_PLEDGES, DEFAULT_LOCAL_ROUTINES, getTodayIsoDate };

const ALLOWED_SENSITIVE = new Set([
  'Infants & Toddlers',
  'Elderly (60+)',
  'Asthma / Respiratory',
  'Pregnant Member',
  'None',
]);

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

export async function loadUserProfile(uid: string): Promise<HouseholdProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      city: String(data.city || 'Delhi'),
      householdSize: Number(data.householdSize || 4),
      sensitiveMembers: Array.isArray(data.sensitiveMembers) ? data.sensitiveMembers : ['None'],
      commuteMode: data.commuteMode || 'Metro / Public Transit',
      homeAirSetup: data.homeAirSetup || 'HEPA Air Purifier',
      cookingFuel: data.cookingFuel || 'PNG Piped Gas',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: HouseholdProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const path = `users/${user.uid}`;
  const safeSensitive = profile.sensitiveMembers
    .filter((item) => ALLOWED_SENSITIVE.has(item))
    .slice(0, 6);
  if (safeSensitive.length === 0) safeSensitive.push('None');

  const payload = {
    uid: user.uid,
    displayName: (user.displayName || 'VayuMitra Member').slice(0, 80),
    email: (user.email || '').slice(0, 120),
    city: profile.city.trim().slice(0, 80) || 'Delhi',
    householdSize: Math.min(20, Math.max(1, Math.round(profile.householdSize))),
    sensitiveMembers: safeSensitive,
    commuteMode: profile.commuteMode,
    homeAirSetup: profile.homeAirSetup,
    cookingFuel: profile.cookingFuel,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', user.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: payload.displayName,
        city: payload.city,
        householdSize: payload.householdSize,
        sensitiveMembers: payload.sensitiveMembers,
        commuteMode: payload.commuteMode,
        homeAirSetup: payload.homeAirSetup,
        cookingFuel: payload.cookingFuel,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
      const items: FamilyRoutineItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        const completedToday = data.lastCompletedDate === today ? Boolean(data.completedToday) : false;
        return {
          id: String(data.id || d.id),
          ownerId: String(data.ownerId),
          title: String(data.title),
          category: data.category,
          pm25ReductionPercent: Number(data.pm25ReductionPercent || 0),
          weeklyCo2eAvoidedKg: Number(data.weeklyCo2eAvoidedKg || 0),
          rationale: String(data.rationale || ''),
          completedToday,
          lastCompletedDate: String(data.lastCompletedDate || ''),
          streak: Number(data.streak || 0),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function adoptRoutineToFirestore(
  rec: CleanAirRecommendation
): Promise<FamilyRoutineItem | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const routineId = makeSafeId('rt');
  const path = `users/${user.uid}/routines/${routineId}`;
  const docData = {
    id: routineId,
    ownerId: user.uid,
    title: rec.title.trim().slice(0, 120),
    category: rec.category,
    pm25ReductionPercent: Math.min(100, Math.max(0, Number(rec.pm25ReductionPercent))),
    weeklyCo2eAvoidedKg: Math.min(500, Math.max(0, Number(rec.weeklyCo2eAvoidedKg))),
    rationale: rec.rationale.trim().slice(0, 500),
    completedToday: false,
    lastCompletedDate: '',
    streak: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', user.uid, 'routines', routineId), docData);
    return {
      id: routineId,
      ownerId: user.uid,
      title: docData.title,
      category: docData.category,
      pm25ReductionPercent: docData.pm25ReductionPercent,
      weeklyCo2eAvoidedKg: docData.weeklyCo2eAvoidedKg,
      rationale: docData.rationale,
      completedToday: false,
      lastCompletedDate: '',
      streak: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleRoutineInFirestore(routine: FamilyRoutineItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const path = `users/${user.uid}/routines/${routine.id}`;
  const today = getTodayIsoDate();
  const nextCompleted = !routine.completedToday;
  const nextStreak = nextCompleted
    ? Math.min(3650, routine.streak + 1)
    : Math.max(0, routine.streak - 1);

  try {
    await updateDoc(doc(db, 'users', user.uid, 'routines', routine.id), {
      completedToday: nextCompleted,
      lastCompletedDate: nextCompleted ? today : '',
      streak: nextStreak,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRoutineInFirestore(routineId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const path = `users/${user.uid}/routines/${routineId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'routines', routineId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeCommunityPledges(
  uid: string,
  onData: (items: CommunityPledgeItem[]) => void
): () => void {
  const path = 'pledges';
  const q = query(collection(db, 'pledges'), where('supportersCount', '>=', 1));

  return onSnapshot(
    q,
    async (snapshot) => {
      try {
        const items = await Promise.all(
          snapshot.docs.map(async (d) => {
            const data = d.data();
            let joined = false;
            try {
              const supSnap = await getDoc(doc(db, 'pledges', d.id, 'supporters', uid));
              joined = supSnap.exists();
            } catch {
              joined = false;
            }
            return {
              id: String(data.id || d.id),
              creatorId: String(data.creatorId),
              creatorName: String(data.creatorName || 'Neighbor'),
              city: String(data.city || 'Delhi'),
              neighborhood: String(data.neighborhood || ''),
              category: data.category as PledgeCategory,
              title: String(data.title),
              description: String(data.description),
              supportersCount: Number(data.supportersCount || 1),
              joinedByCurrentUser: joined,
            };
          })
        );
        items.sort((a, b) => b.supportersCount - a.supportersCount);
        onData(items);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCommunityPledge(input: {
  city: string;
  neighborhood: string;
  category: PledgeCategory;
  title: string;
  description: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google Sign-In is required to publish a neighborhood pledge.');
  }

  const pledgeId = makeSafeId('plg');
  const path = `pledges/${pledgeId}`;
  const creatorName = (user.displayName || 'Resident').trim().slice(0, 60) || 'Resident';

  const batch = writeBatch(db);
  batch.set(doc(db, 'pledges', pledgeId), {
    id: pledgeId,
    creatorId: user.uid,
    creatorName,
    city: input.city.trim().slice(0, 60),
    neighborhood: input.neighborhood.trim().slice(0, 80),
    category: input.category,
    title: input.title.trim().slice(0, 100),
    description: input.description.trim().slice(0, 400),
    supportersCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'pledges', pledgeId, 'supporters', user.uid), {
    uid: user.uid,
    pledgeId,
    displayName: creatorName,
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleJoinCommunityPledge(pledge: CommunityPledgeItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Verified Google Sign-In is required to join or leave a neighborhood pledge.');
  }

  const path = `pledges/${pledge.id}`;
  const pledgeRef = doc(db, 'pledges', pledge.id);
  const supporterRef = doc(db, 'pledges', pledge.id, 'supporters', user.uid);
  const displayName = (user.displayName || 'Resident').trim().slice(0, 60) || 'Resident';

  try {
    const [pledgeSnap, supporterSnap] = await Promise.all([
      getDoc(pledgeRef),
      getDoc(supporterRef).catch(() => null),
    ]);

    const batch = writeBatch(db);

    if (!pledgeSnap.exists()) {
      // Materialize starter pledge atomically in Firestore with the first verified resident
      batch.set(pledgeRef, {
        id: pledge.id,
        creatorId: user.uid,
        creatorName: displayName,
        city: pledge.city.trim().slice(0, 60),
        neighborhood: pledge.neighborhood.trim().slice(0, 80),
        category: pledge.category,
        title: pledge.title.trim().slice(0, 100),
        description: pledge.description.trim().slice(0, 400),
        supportersCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(supporterRef, {
        uid: user.uid,
        pledgeId: pledge.id,
        displayName,
        joinedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    }

    const currentSupporters = Number(pledgeSnap.data()?.supportersCount || 1);
    const alreadyJoined = supporterSnap ? supporterSnap.exists() : pledge.joinedByCurrentUser;

    if (alreadyJoined) {
      if (currentSupporters <= 1) return;
      batch.delete(supporterRef);
      batch.update(pledgeRef, {
        supportersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(supporterRef, {
        uid: user.uid,
        pledgeId: pledge.id,
        displayName,
        joinedAt: serverTimestamp(),
      });
      batch.update(pledgeRef, {
        supportersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
