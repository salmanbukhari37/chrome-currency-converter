import type { PageGiftCard } from '../../shared/messages';
import type { Settings } from '../../storage/settings';
import type { ChangeSettings } from '../hooks/useSettingsActions';

interface PageCardPromptProps {
  card: PageGiftCard;
  settings: Settings;
  change: ChangeSettings;
}

/** Offers the gift card selected on the current page. Hidden once it is in use. */
export function PageCardPrompt({ card, settings, change }: PageCardPromptProps) {
  const saved = settings.giftCards[card.currency];
  const inUse =
    settings.rateMode === 'card' && saved?.paidUsd === card.paidUsd && saved.value === card.value;
  if (inUse) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-info/40 bg-info/10 px-3 py-2">
      <p className="text-sm text-ink">
        {card.value.toLocaleString('en-US')} {card.currency} card for ${card.paidUsd.toFixed(2)}
      </p>
      <button
        type="button"
        id="use-page-card"
        className="button"
        onClick={() => {
          change(({ giftCards }) => ({
            rateMode: 'card',
            giftCards: {
              ...giftCards,
              [card.currency]: { paidUsd: card.paidUsd, value: card.value },
            },
          }));
        }}
      >
        Use this card
      </button>
    </div>
  );
}
