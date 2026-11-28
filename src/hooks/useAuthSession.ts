import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../firebase';
import { formatFirebaseAuthError } from '../utils/authError';

export interface AuthSession {
  user: User | null;
  authLoading: boolean;
  signingIn: boolean;
  authNotice: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  dismissNotice: () => void;
}

/** Tracks the Firebase Google session and exposes popup-safe sign-in / sign-out actions. */
export function useAuthSession(): AuthSession {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser);
        setAuthLoading(false);
      }),
    []
  );

  const signIn = useCallback(async () => {
    setAuthNotice(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthNotice(formatFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthNotice(null);
    try {
      await signOutUser();
    } catch (err) {
      setAuthNotice(formatFirebaseAuthError(err));
    }
  }, []);

  const dismissNotice = useCallback(() => setAuthNotice(null), []);

  return { user, authLoading, signingIn, authNotice, signIn, signOut, dismissNotice };
}
