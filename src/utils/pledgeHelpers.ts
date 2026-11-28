import type { CommunityPledgeItem } from '../types';

export function mergeCommunityPledges(
  livePledges: CommunityPledgeItem[],
  seedPledges: CommunityPledgeItem[]
): CommunityPledgeItem[] {
  const seenIds = new Set(livePledges.map((p) => p.id));
  const unmaterializedSeeds = seedPledges.filter((seed) => !seenIds.has(seed.id));
  return [...livePledges, ...unmaterializedSeeds];
}
