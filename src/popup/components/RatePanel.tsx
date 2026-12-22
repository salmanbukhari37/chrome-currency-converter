import type { EffectiveRate } from '../../services/effectiveRate';
import type { SourceCurrency } from '../../shared/currencies';
import type { ExtensionState } from '../../storage/store';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { CurrencyFields } from './CurrencyFields';
import { ManualRate } from './ManualRate';
import { RateCard } from './RateCard';
import { Toggle } from './Toggle';

interface RatePanelProps {
  state: ExtensionState;
  currency: SourceCurrency;
  rate: EffectiveRate | null;
  change: ChangeSettings;
}

export function RatePanel({ state, currency, rate, change }: RatePanelProps) {
  const { settings, rates, failure, detectedCurrency } = state;
  const automaticRate = rates?.pkrPerUnit[currency];

  return (
    <>
      <CurrencyFields
        value={settings.sourceCurrency}
        detected={detectedCurrency}
        onChange={(sourceCurrency) => {
          change(() => ({ sourceCurrency }));
        }}
      />
      <RateCard currency={currency} rate={rate} rates={rates} failure={failure} />
      <Toggle
        id="use-manual-rate"
        label="Use my own rate"
        checked={settings.useManualRates}
        onChange={(useManualRates) => {
          change(({ manualRates }) => {
            // Starting from the current rate is easier than starting from nothing.
            const start =
              useManualRates && manualRates[currency] === undefined && automaticRate !== undefined
                ? { [currency]: Number(automaticRate.toFixed(4)) }
                : {};
            return { useManualRates, manualRates: { ...manualRates, ...start } };
          });
        }}
      />
      {settings.useManualRates && (
        <ManualRate
          key={currency}
          currency={currency}
          saved={settings.manualRates[currency]}
          onSave={(manualRate) => {
            change(({ manualRates }) => ({
              manualRates: { ...manualRates, [currency]: manualRate },
            }));
          }}
        />
      )}
    </>
  );
}
