import test from 'node:test';
import assert from 'node:assert/strict';
import { BoundedTtlCache, SlidingWindowRateLimiter } from './cache.ts';

test('BoundedTtlCache expires entries after TTL and evicts oldest beyond maxEntries', () => {
  const cache = new BoundedTtlCache<string>(2, 1000);
  cache.set('a', 'Delhi', 100);
  cache.set('b', 'Bengaluru', 200);
  assert.equal(cache.get('a', 500), 'Delhi');
  assert.equal(cache.get('a', 1100), undefined);

  cache.set('c', 'Mumbai', 1200);
  cache.set('d', 'Pune', 1300);
  assert.equal(cache.size(), 2);
  assert.equal(cache.get('b', 1350), undefined);
  assert.equal(cache.get('d', 1350), 'Pune');
});

test('SlidingWindowRateLimiter enforces per-key request budget within window', () => {
  const limiter = new SlidingWindowRateLimiter(3, 60_000);
  assert.equal(limiter.allow('10.0.0.1', 1000), true);
  assert.equal(limiter.allow('10.0.0.1', 2000), true);
  assert.equal(limiter.allow('10.0.0.1', 3000), true);
  assert.equal(limiter.allow('10.0.0.1', 4000), false);
  // Different client still allowed
  assert.equal(limiter.allow('10.0.0.2', 4000), true);
  // After window slides past 61_000ms, first client allowed again
  assert.equal(limiter.allow('10.0.0.1', 62_000), true);
});
