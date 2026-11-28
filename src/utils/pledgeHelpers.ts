import type { CommunityPledgeItem } from '../types';

/** Live Firestore pledges first, then starter pledges nobody has materialized yet. */
export function mergeCommunityPledges(
  livePledges: CommunityPledgeItem[],
  seedPledges: CommunityPledgeItem[]
): CommunityPledgeItem[] {
  const seenIds = new Set(livePledges.map((p) => p.id));
  const unmaterializedSeeds = seedPledges.filter((seed) => !seenIds.has(seed.id));
  return [...livePledges, ...unmaterializedSeeds];
}

/** Returns a user-facing validation message, or `null` when the draft pledge is valid. */
export function validatePledgeDraft(draft: {
  title: string;
  neighborhood: string;
  description: string;
}): string | null {
  if (draft.title.trim().length < 4) return 'Title must be at least 4 characters.';
  if (draft.neighborhood.trim().length < 2) return 'Enter your locality or RWA.';
  if (draft.description.trim().length < 10) {
    return 'Add at least 10 characters describing how neighbors join.';
  }
  return null;
}
