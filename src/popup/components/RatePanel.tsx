import { getEffectiveRate } from '../../services/effectiveRate';
import type { SourceCurrency } from '../../shared/currencies';
import type { PageInfo } from '../../shared/messages';
import type { Settings } from '../../storage/settings';
import type { ExtensionState } from '../../storage/store';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { CurrencyFields } from './CurrencyFields';
import { GiftCardFields } from './GiftCardFields';
import { ManualRate } from './ManualRate';
import { PageCardPrompt } from './PageCardPrompt';
import { RateCard } from './RateCard';
import { Segmented } from './Segmented';

const MODES: readonly { value: Settings['rateMode']; label: string }[] = [
  { value: 'automatic', label: 'Automatic' },
  { value: 'manual', label: 'My rate' },
  { value: 'card', label: 'Gift card' },
];

interface RatePanelProps {
  state: ExtensionState;
  page: PageInfo | null;
  currency: SourceCurrency;
  now: number;
  change: ChangeSettings;
}

export function RatePanel({ state, page, currency, now, change }: RatePanelProps) {
  const { settings, rates, failure, detectedCurrency } = state;
  // A marketplace shows dollar prices, but its card sets the rate of the card's own currency.
  const shown = settings.rateMode === 'card' && page?.giftCard ? page.giftCard.currency : currency;
  const automaticRate = rates?.pkrPerUnit[shown];

  function setMode(rateMode: Settings['rateMode']): void {
    change(({ manualRates }) => {
      // Starting from the current rate is easier than starting from nothing.
      const start =
        rateMode === 'manual' && manualRates[shown] === undefined && automaticRate !== undefined
          ? { [shown]: Number(automaticRate.toFixed(4)) }
          : {};
      return { rateMode, manualRates: { ...manualRates, ...start } };
    });
  }

  return (
    <>
      <CurrencyFields
        value={settings.sourceCurrency}
        detected={detectedCurrency}
        onChange={(sourceCurrency) => {
          change(() => ({ sourceCurrency }));
        }}
      />
      {page?.giftCard && (
        <PageCardPrompt card={page.giftCard} settings={settings} change={change} />
      )}
      <RateCard
        currency={shown}
        rate={getEffectiveRate(shown, settings, rates, now)}
        rates={rates}
        failure={failure}
      />
      <Segmented
        name="rate-mode"
        legend="Rate"
        options={MODES}
        value={settings.rateMode}
        onChange={setMode}
      />
      {settings.rateMode === 'manual' && (
        <ManualRate
          key={shown}
          currency={shown}
          saved={settings.manualRates[shown]}
          onSave={(rate) => {
            change(({ manualRates }) => ({ manualRates: { ...manualRates, [shown]: rate } }));
          }}
        />
      )}
      {settings.rateMode === 'card' && (
        <GiftCardFields
          key={shown}
          currency={shown}
          giftCards={settings.giftCards}
          change={change}
        />
      )}
    </>
  );
}
