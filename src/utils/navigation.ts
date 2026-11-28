export type AppPage = 'overview' | 'monitor' | 'plan' | 'collective';

export const APP_PAGES: ReadonlyArray<{ id: AppPage; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'monitor', label: 'Air Monitor' },
  { id: 'plan', label: 'Clean-Air Plan' },
  { id: 'collective', label: 'Collective' },
];

export function parsePageFromHash(hash: string): AppPage {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (
    cleaned === 'monitor' ||
    cleaned === 'plan' ||
    cleaned === 'collective' ||
    cleaned === 'overview'
  ) {
    return cleaned;
  }
  return 'overview';
}

export function formatHashForPage(page: AppPage): string {
  return `#${page}`;
}
