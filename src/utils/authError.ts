export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/cancelled-popup-request' || message.includes('auth/cancelled-popup-request')) {
    return 'Sign-in popup was cancelled by a duplicate request or browser interruption. Wait a moment for the Google window to open, allow popups for this site, and click Sign In once.';
  }
  if (code === 'auth/popup-blocked' || message.includes('auth/popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and click Sign In again.';
  }
  if (code === 'auth/popup-closed-by-user' || message.includes('auth/popup-closed-by-user')) {
    return 'The Google sign-in window was closed before finishing. Click Sign In to try again.';
  }
  if (code === 'auth/unauthorized-domain' || message.includes('auth/unauthorized-domain')) {
    return 'This app URL is not yet authorized in Firebase Authentication for Google Sign-In.';
  }
  if (code === 'auth/network-request-failed' || message.includes('auth/network-request-failed')) {
    return 'Network error while reaching Google Sign-In. Check your connection and try again.';
  }

  return message || 'Google Sign-In could not be completed.';
}
