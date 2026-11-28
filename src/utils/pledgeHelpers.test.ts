import test from 'node:test';
import assert from 'node:assert/strict';
import type { CommunityPledgeItem } from '../types';
import { mergeCommunityPledges } from './pledgeHelpers';

const SEED: CommunityPledgeItem[] = [
  {
    id: 'plg_1',
    creatorId: 'seed',
    creatorName: 'Ananya',
    city: 'Delhi',
    neighborhood: 'Vasant Kunj',
    category: 'Zero Leaf Burning',
    title: 'Zero Leaf Burning',
    description: 'Compost winter leaves instead of burning.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
  {
    id: 'plg_2',
    creatorId: 'seed',
    creatorName: 'Karthik',
    city: 'Bengaluru',
    neighborhood: 'Indiranagar',
    category: 'Carpool Pod',
    title: 'Morning Carpool',
    description: 'Shared EV pods toward Outer Ring Road.',
    supportersCount: 0,
    joinedByCurrentUser: false,
  },
];

test('mergeCommunityPledges preserves unmaterialized starter pledges alongside live Firestore docs', () => {
  const live: CommunityPledgeItem[] = [
    {
      ...SEED[1],
      creatorId: 'user_abc',
      supportersCount: 1,
      joinedByCurrentUser: true,
    },
  ];
  const merged = mergeCommunityPledges(live, SEED);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'plg_2');
  assert.equal(merged[0].joinedByCurrentUser, true);
  assert.equal(merged[1].id, 'plg_1');
  assert.equal(merged[1].joinedByCurrentUser, false);
});
