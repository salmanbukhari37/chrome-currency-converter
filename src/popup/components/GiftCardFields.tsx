import type { SourceCurrency } from '../../shared/currencies';
import { MAX_CARD_AMOUNT, type GiftCard, type Settings } from '../../storage/settings';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { NumberField } from './NumberField';

interface GiftCardFieldsProps {
  currency: SourceCurrency;
  giftCards: Settings['giftCards'];
  change: ChangeSettings;
}

export function GiftCardFields({ currency, giftCards, change }: GiftCardFieldsProps) {
  const card = giftCards[currency] ?? { paidUsd: 0, value: 0 };
  const set = (patch: Partial<GiftCard>) => {
    change((current) => {
      const existing = current.giftCards[currency] ?? { paidUsd: 0, value: 0 };
      return { giftCards: { ...current.giftCards, [currency]: { ...existing, ...patch } } };
    });
  };
  const complete = card.paidUsd > 0 && card.value > 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          id="card-value"
          label="Card value"
          unit={currency}
          value={card.value}
          max={MAX_CARD_AMOUNT}
          stacked
          onChange={(value) => {
            set({ value });
          }}
        />
        <NumberField
          id="card-paid"
          label="You paid"
          unit="USD"
          value={card.paidUsd}
          max={MAX_CARD_AMOUNT}
          stacked
          onChange={(paidUsd) => {
            set({ paidUsd });
          }}
        />
      </div>
      <p className="text-xs text-muted">
        {complete
          ? 'Include checkout fees. Bank charges are added separately.'
          : 'Enter both amounts. The automatic rate is used until then.'}
      </p>
    </>
  );
}
