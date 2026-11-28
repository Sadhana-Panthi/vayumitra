export interface AdvisorStreamEvent {
  text?: string;
  error?: string;
  done?: boolean;
}

/**
 * Splits a Server-Sent Events buffer into complete `data:` events.
 * Returns the parsed events plus any trailing partial block to carry into the
 * next network chunk. Malformed JSON events are skipped rather than thrown.
 */
export function parseSseBuffer(buffer: string): { events: AdvisorStreamEvent[]; rest: string } {
  const blocks = buffer.split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: AdvisorStreamEvent[] = [];

  for (const block of blocks) {
    const dataLine = block.split('\n').find((line) => line.startsWith('data: '));
    if (!dataLine) continue;
    try {
      const parsed: unknown = JSON.parse(dataLine.slice('data: '.length));
      if (typeof parsed === 'object' && parsed !== null) {
        events.push(parsed as AdvisorStreamEvent);
      }
    } catch {
      // Ignore a corrupt frame; the rest of the stream is still usable.
    }
  }

  return { events, rest };
}
