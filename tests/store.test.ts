import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/storage/settings';
import { readState, resetSettings, saveRates, updateSettings } from '../src/storage/store';
import { makeRates } from './helpers';

let stored: Record<string, unknown>;
const set = vi.fn((items: Record<string, unknown>) => {
  Object.assign(stored, items);
  return Promise.resolve();
});

beforeEach(() => {
  stored = {};
  set.mockClear();
  vi.stubGlobal('chrome', {
    storage: { local: { get: () => Promise.resolve({ ...stored }), set } },
  });
});

describe('settings storage', () => {
  it('keeps every change when several are made at once', async () => {
    await Promise.all([
      updateSettings(() => ({ decimalPlaces: 2 })),
      updateSettings(({ manualRates }) => ({ manualRates: { ...manualRates, INR: 3.1 } })),
      updateSettings(({ manualRates }) => ({ manualRates: { ...manualRates, USD: 281 } })),
    ]);
    const { settings } = await readState();
    expect(settings.decimalPlaces).toBe(2);
    expect(settings.manualRates).toEqual({ INR: 3.1, USD: 281 });
  });

  it('reports a failed write and still accepts the next one', async () => {
    set.mockRejectedValueOnce(new Error('quota'));
    await expect(updateSettings(() => ({ enabled: false }))).rejects.toThrow('quota');
    await updateSettings(() => ({ decimalPlaces: 1 }));
    expect((await readState()).settings).toMatchObject({ enabled: true, decimalPlaces: 1 });
  });

  it('resets settings but keeps downloaded rates', async () => {
    await saveRates(makeRates());
    await updateSettings(() => ({ enabled: false, useManualRates: true, manualRates: { INR: 9 } }));
    await resetSettings();
    const state = await readState();
    expect(state.settings).toEqual(DEFAULT_SETTINGS);
    expect(state.rates).toEqual(makeRates());
  });
});
