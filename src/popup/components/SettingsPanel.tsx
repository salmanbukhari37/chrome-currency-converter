import { useState } from 'react';
import { getEffectiveRate } from '../../services/effectiveRate';
import type { ExtensionState } from '../../storage/store';
import { usePageInfo } from '../hooks/usePageInfo';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { ChargesPanel } from './ChargesPanel';
import { DisplayPanel } from './DisplayPanel';
import { RatePanel } from './RatePanel';
import { Toggle } from './Toggle';

const SECTIONS = ['Rate', 'Charges', 'Display'] as const;
type Section = (typeof SECTIONS)[number];

interface SettingsPanelProps {
  state: ExtensionState;
  change: ChangeSettings;
}

export function SettingsPanel({ state, change }: SettingsPanelProps) {
  const { settings, rates, detectedCurrency } = state;
  const [openedAt] = useState(() => Date.now());
  const page = usePageInfo();
  const [section, setSection] = useState<Section>('Rate');
  const currency =
    settings.sourceCurrency === 'auto' ? (detectedCurrency ?? 'INR') : settings.sourceCurrency;
  const rate = getEffectiveRate(currency, settings, rates, openedAt);

  return (
    <>
      <Toggle
        id="enabled"
        label="Show PKR prices"
        checked={settings.enabled}
        onChange={(enabled) => {
          change(() => ({ enabled }));
        }}
      />
      <nav aria-label="Settings" className="-mx-4 flex border-b border-line px-4">
        {SECTIONS.map((name) => (
          <button
            key={name}
            type="button"
            id={`section-${name.toLowerCase()}`}
            aria-current={name === section}
            onClick={() => {
              setSection(name);
            }}
            className="-mb-px flex-1 cursor-pointer border-b-2 border-transparent py-2 text-sm font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent aria-[current=true]:border-accent aria-[current=true]:text-ink"
          >
            {name}
          </button>
        ))}
      </nav>
      {section === 'Rate' && (
        <RatePanel state={state} page={page} currency={currency} now={openedAt} change={change} />
      )}
      {section === 'Charges' && (
        <ChargesPanel
          key={currency}
          settings={settings}
          currency={currency}
          rate={rate}
          change={change}
        />
      )}
      {section === 'Display' && <DisplayPanel settings={settings} change={change} />}
    </>
  );
}
