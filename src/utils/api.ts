/**
 * Normalizes API error payloads into a clean user-facing message.
 */
export function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof (payload as { error?: unknown }).error === 'string' &&
    (payload as { error: string }).error.trim()
  ) {
    return (payload as { error: string }).error.trim();
  }
  return fallback;
}

/**
 * Fetches a JSON endpoint and throws an `Error` with a user-facing message on
 * failure (non-2xx status, network error, or a non-JSON body).
 */
export async function requestJson<T>(
  url: string,
  fallbackError: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, init);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    throw new Error(extractApiErrorMessage(data, fallbackError));
  }
  return data as T;
}

/** POSTs a JSON body and returns the parsed JSON response. */
export function postJson<T>(url: string, body: unknown, fallbackError: string): Promise<T> {
  return requestJson<T>(url, fallbackError, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
