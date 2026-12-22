import { useState } from 'react';
import type { Settings } from '../../storage/settings';
import { resetSettings, updateSettings } from '../../storage/store';

export type ChangeSettings = (change: (current: Settings) => Partial<Settings>) => void;

/** Saves settings and reports whether the latest save failed. */
export function useSettingsActions() {
  const [saveFailed, setSaveFailed] = useState(false);

  function track(write: Promise<void>): void {
    write.then(
      () => {
        setSaveFailed(false);
      },
      () => {
        setSaveFailed(true);
      },
    );
  }

  const change: ChangeSettings = (update) => {
    track(updateSettings(update));
  };
  const reset = () => {
    track(resetSettings());
  };
  return { change, reset, saveFailed };
}
