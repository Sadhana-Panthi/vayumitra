import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
// Firebase web config is public by design; access is enforced by firestore.rules.
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let pendingSignIn: Promise<UserCredential> | null = null;

/** Opens the Google popup once; concurrent clicks share the same in-flight promise. */
export function signInWithGoogle(): Promise<UserCredential> {
  pendingSignIn ??= signInWithPopup(auth, googleProvider).finally(() => {
    pendingSignIn = null;
  });
  return pendingSignIn;
}

export function signOutUser(): Promise<void> {
  return signOut(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

const FRIENDLY_SYNC_MESSAGES: Record<OperationType, string> = {
  [OperationType.CREATE]: 'Could not save to your account. Please try again.',
  [OperationType.UPDATE]: 'Could not update your account. Please try again.',
  [OperationType.DELETE]: 'Could not remove that item. Please try again.',
  [OperationType.LIST]: 'Could not load your synced data. Please refresh.',
  [OperationType.GET]: 'Could not load your synced data. Please refresh.',
  [OperationType.WRITE]: 'Could not save your change. Please try again.',
};

/** A Firestore failure with a user-facing message; technical detail stays on the instance. */
export class FirestoreSyncError extends Error {
  readonly operationType: OperationType;
  readonly path: string | null;

  constructor(operationType: OperationType, path: string | null, cause: unknown) {
    super(FRIENDLY_SYNC_MESSAGES[operationType], { cause });
    this.name = 'FirestoreSyncError';
    this.operationType = operationType;
    this.path = path;
  }
}

/**
 * Logs a Firestore failure for developers and rethrows it as a `FirestoreSyncError`
 * whose message is safe to show in the UI. Personal data (email, provider info)
 * is never logged.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  console.error('Firestore error:', {
    operationType,
    path,
    error: error instanceof Error ? error.message : String(error),
  });
  throw new FirestoreSyncError(operationType, path, error);
}
