import { steamAdapter } from './steam';
import type { SiteAdapter } from './types';

const adapters: readonly SiteAdapter[] = [steamAdapter];

export function findAdapter(url: URL): SiteAdapter | null {
  return adapters.find((adapter) => adapter.matches(url)) ?? null;
}
