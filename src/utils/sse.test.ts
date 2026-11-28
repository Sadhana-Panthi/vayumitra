import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSseBuffer } from './sse';

test('parseSseBuffer extracts complete events and keeps the partial tail', () => {
  const { events, rest } = parseSseBuffer(
    'data: {"text":"Open "}\n\ndata: {"text":"windows"}\n\ndata: {"te'
  );
  assert.deepEqual(events, [{ text: 'Open ' }, { text: 'windows' }]);
  assert.equal(rest, 'data: {"te');
});

test('parseSseBuffer reassembles an event split across network chunks', () => {
  const first = parseSseBuffer('data: {"text":"Hel');
  assert.deepEqual(first.events, []);
  const second = parseSseBuffer(`${first.rest}lo"}\n\ndata: {"done":true}\n\n`);
  assert.deepEqual(second.events, [{ text: 'Hello' }, { done: true }]);
  assert.equal(second.rest, '');
});

test('parseSseBuffer skips comments and malformed frames without throwing', () => {
  const { events } = parseSseBuffer(': keep-alive\n\ndata: {oops}\n\ndata: {"error":"Busy"}\n\n');
  assert.deepEqual(events, [{ error: 'Busy' }]);
});
