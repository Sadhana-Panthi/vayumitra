import type { SensitiveMember } from '../types';

/** Toggles a sensitive-member chip; "None" is mutually exclusive with every other option. */
export function toggleSensitiveSelection(
  current: readonly SensitiveMember[],
  member: SensitiveMember
): SensitiveMember[] {
  if (member === 'None') return ['None'];
  const withoutNone = current.filter((m) => m !== 'None');
  const updated = withoutNone.includes(member)
    ? withoutNone.filter((m) => m !== member)
    : [...withoutNone, member];
  return updated.length ? updated : ['None'];
}
