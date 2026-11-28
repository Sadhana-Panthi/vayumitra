import type { Response } from 'express';

/** An error whose message is safe to show to API clients, with its HTTP status. */
export class HttpServiceError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'HttpServiceError';
    this.statusCode = statusCode;
  }
}

/**
 * Sends a JSON error. Only `HttpServiceError` messages reach the client;
 * anything unexpected is logged server-side and replaced by `fallbackMessage`
 * so internal details (stack traces, upstream bodies, keys) never leak.
 */
export function sendError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof HttpServiceError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error(`[api] ${fallbackMessage}`, err);
  res.status(500).json({ error: fallbackMessage });
}
