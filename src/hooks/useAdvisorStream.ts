import { useCallback, useEffect, useRef, useState } from 'react';
import { buildAirQualityContext } from '../utils/airContext';
import { extractApiErrorMessage } from '../utils/api';
import { parseSseBuffer } from '../utils/sse';
import type { AdvisorMessage, AirQualityPayload, HouseholdProfile } from '../types';

export interface AdvisorStream {
  messages: AdvisorMessage[];
  streaming: boolean;
  ask: (question: string) => Promise<void>;
  /** Aborts the in-flight answer so the server stops the Gemini stream too. */
  cancel: () => void;
}

function formatClockTime(date = new Date()): string {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

/** Reads SSE frames from the advisor endpoint, calling `onText` with the full text so far. */
async function readAdvisorStream(res: Response, onText: (text: string) => void): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) throw new Error('Streaming response unavailable.');

  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) return accumulated;
    const parsed = parseSseBuffer(buffer + decoder.decode(value, { stream: true }));
    buffer = parsed.rest;
    if (!parsed.events.length) continue;
    for (const event of parsed.events) {
      if (event.error) accumulated += `\n[Error: ${event.error}]`;
      else if (event.text) accumulated += event.text;
    }
    // One state update per network chunk, not per event.
    onText(accumulated);
  }
}

/**
 * Chat state for the streaming AI advisor, grounded in the current city
 * telemetry and household profile. Requests are aborted on `cancel()` and on unmount.
 */
export function useAdvisorStream(
  airQuality: AirQualityPayload | null,
  profile: HouseholdProfile
): AdvisorStream {
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const ask = useCallback(
    async (questionText: string) => {
      const question = questionText.trim();
      if (!question || streaming || !airQuality) return;

      const now = Date.now();
      const timestamp = formatClockTime();
      const assistantId = `ast_${now}`;
      const updateAnswer = (patch: Partial<AdvisorMessage>) =>
        setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, ...patch } : m)));

      setMessages((prev) => [
        ...prev,
        { id: `usr_${now}`, role: 'user', content: question, timestamp },
        { id: assistantId, role: 'assistant', content: '', timestamp },
      ]);
      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;
      let latestText = '';

      try {
        const res = await fetch('/api/advisor/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question,
            airQuality: buildAirQualityContext(airQuality),
            profile,
          }),
          signal: controller.signal,
        });

        // JSON (instead of an event stream) means a validation error or a blocked question.
        if (!res.ok || (res.headers.get('content-type') ?? '').includes('application/json')) {
          const errData: unknown = await res.json().catch(() => null);
          updateAnswer({
            content: extractApiErrorMessage(errData, 'Unable to answer right now.'),
            blocked: Boolean((errData as { blocked?: unknown } | null)?.blocked),
          });
          return;
        }

        await readAdvisorStream(res, (text) => {
          latestText = text;
          updateAnswer({ content: text });
        });
      } catch (err) {
        if (controller.signal.aborted) {
          updateAnswer({ content: latestText || 'Answer stopped.' });
        } else {
          updateAnswer({ content: err instanceof Error ? err.message : 'Connection failed.' });
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
      }
    },
    [airQuality, profile, streaming]
  );

  return { messages, streaming, ask, cancel };
}
