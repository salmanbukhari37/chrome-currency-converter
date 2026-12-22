import { DECIMAL_PLACES, type Settings } from '../../storage/settings';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { Segmented } from './Segmented';
import { Toggle } from './Toggle';

const DECIMAL_OPTIONS = DECIMAL_PLACES.map((value) => ({ value, label: String(value) }));
const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const;

interface DisplayPanelProps {
  settings: Settings;
  change: ChangeSettings;
}

export function DisplayPanel({ settings, change }: DisplayPanelProps) {
  return (
    <>
      <Segmented
        name="theme"
        legend="Popup theme"
        options={THEME_OPTIONS}
        value={settings.theme}
        onChange={(theme) => {
          change(() => ({ theme }));
        }}
      />
      <Segmented
        name="decimal-places"
        legend="Decimal places"
        options={DECIMAL_OPTIONS}
        value={settings.decimalPlaces}
        onChange={(decimalPlaces) => {
          change(() => ({ decimalPlaces }));
        }}
      />
      <Toggle
        id="show-original"
        label="Show original Steam price"
        checked={settings.showOriginalPrice}
        onChange={(showOriginalPrice) => {
          change(() => ({ showOriginalPrice }));
        }}
      />
    </>
  );
}
