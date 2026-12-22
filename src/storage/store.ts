import { isSourceCurrency, type SourceCurrency } from '../shared/currencies';
import { parseRateSnapshot, type RateSnapshot } from '../services/exchangeRates';
import { parseRateFailure, type RateFailure } from '../services/rateRefresher';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from './settings';

const KEYS = {
  settings: 'settings',
  rates: 'rates',
  failure: 'rateFailure',
  detected: 'detectedCurrency',
} as const;

export interface ExtensionState {
  settings: Settings;
  rates: RateSnapshot | null;
  failure: RateFailure | null;
  /** Currency of the last Steam page the popup was opened on. */
  detectedCurrency: SourceCurrency | null;
}

export async function readState(): Promise<ExtensionState> {
  const raw = await chrome.storage.local.get(Object.values(KEYS));
  const detected = raw[KEYS.detected];
  return {
    detectedCurrency: isSourceCurrency(detected) ? detected : null,
    settings: parseSettings(raw[KEYS.settings]),
    rates: parseRateSnapshot(raw[KEYS.rates]),
    failure: parseRateFailure(raw[KEYS.failure]),
  };
}

let lastWrite: Promise<void> = Promise.resolve();

/** Writes run one after another, so quick successive changes cannot undo each other. */
function enqueueWrite(write: () => Promise<void>): Promise<void> {
  const result = lastWrite.then(write);
  lastWrite = result.catch(() => undefined);
  return result;
}

export function updateSettings(change: (current: Settings) => Partial<Settings>): Promise<void> {
  return enqueueWrite(async () => {
    const { settings } = await readState();
    await chrome.storage.local.set({ [KEYS.settings]: { ...settings, ...change(settings) } });
  });
}

/** Restores settings only. Downloaded rates are kept. */
export function resetSettings(): Promise<void> {
  return enqueueWrite(() => chrome.storage.local.set({ [KEYS.settings]: DEFAULT_SETTINGS }));
}

export async function saveRates(rates: RateSnapshot): Promise<void> {
  await chrome.storage.local.set({ [KEYS.rates]: rates, [KEYS.failure]: null });
}

export async function saveDetectedCurrency(currency: SourceCurrency): Promise<void> {
  await chrome.storage.local.set({ [KEYS.detected]: currency });
}

export async function saveFailure(failure: RateFailure): Promise<void> {
  await chrome.storage.local.set({ [KEYS.failure]: failure });
}

/** Calls back with fresh state after any stored change; returns an unsubscribe function. */
export function subscribeToState(listener: (state: ExtensionState) => void): () => void {
  let latest = 0;
  const onChanged = (_changes: unknown, area: string) => {
    if (area !== 'local') return;
    const request = ++latest;
    void readState().then((state) => {
      // A slower, older read must not overwrite a newer one.
      if (request === latest) listener(state);
    });
  };
  chrome.storage.onChanged.addListener(onChanged);
  return () => {
    latest = -1;
    chrome.storage.onChanged.removeListener(onChanged);
  };
}
