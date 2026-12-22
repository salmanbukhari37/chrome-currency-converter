import type { EffectiveRate } from '../../services/effectiveRate';
import type { FailureReason } from '../../services/rateRefresher';
import type { SourceCurrency } from '../../shared/currencies';
import type { ExtensionState } from '../../storage/store';
import { useOnline } from '../hooks/useOnline';
import { useRateRefresh } from '../hooks/useRateRefresh';

const FAILURE_TEXT: Record<FailureReason, string> = {
  network: 'Could not reach the exchange rate service.',
  'rate-limited': 'The exchange rate service is limiting requests.',
  http: 'The exchange rate service returned an error.',
  'invalid-response': 'The exchange rate service returned unusable data, so it was ignored.',
};

const BADGES: Record<EffectiveRate['kind'], { text: string; style: string }> = {
  fresh: { text: 'Automatic', style: 'bg-accent/15 text-accent' },
  stale: { text: 'Outdated', style: 'bg-warn/15 text-warn' },
  manual: { text: 'Manual', style: 'bg-info/15 text-info' },
};

function formatTime(time: number): string {
  return new Date(time).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface RateCardProps extends Pick<ExtensionState, 'rates' | 'failure'> {
  currency: SourceCurrency;
  rate: EffectiveRate | null;
}

export function RateCard({ currency, rate, rates, failure }: RateCardProps) {
  const { activity, outcome, refresh } = useRateRefresh();
  const online = useOnline();
  const badge = rate && BADGES[rate.kind];

  let notice: string | null = null;
  let warning = false;
  if (!online) {
    warning = true;
    notice = rates
      ? 'You are offline. The last downloaded rate is still available.'
      : 'You are offline. Connect to the internet to download a rate.';
  } else if (failure) {
    warning = true;
    notice = `${FAILURE_TEXT[failure.reason]} You can retry after ${formatTime(failure.retryAt)}.`;
  } else if (outcome === 'failed') {
    warning = true;
    notice = 'The refresh did not complete. Try again.';
  } else if (outcome === 'updated') {
    notice = 'Rate updated.';
  } else if (outcome === 'already-current' && rates) {
    notice = `Already up to date. Next update expected ${formatTime(rates.nextUpdateAt)}.`;
  }

  return (
    <section
      aria-label="Exchange rate"
      className="rounded-lg border border-accent/20 bg-accent/5 p-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-xs text-muted">{currency} to PKR</h2>
        {badge && (
          <span className={`rounded px-2 py-0.5 text-xs ${badge.style}`}>{badge.text}</span>
        )}
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-3">
        {rate ? (
          <p id="current-rate" className="text-xl font-semibold text-ink tabular-nums">
            {rate.kind === 'manual' ? rate.pkrPerUnit : rate.pkrPerUnit.toFixed(4)}
          </p>
        ) : (
          <p id="current-rate" className="text-base font-semibold text-ink">
            {activity === 'idle' || !online ? 'No rate available' : 'Getting rate…'}
          </p>
        )}
        <button
          type="button"
          id="refresh-rate"
          disabled={activity === 'refreshing' || !online}
          onClick={() => void refresh()}
          className="shrink-0 cursor-pointer rounded-md bg-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-control hover:text-white focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-60"
        >
          {activity === 'refreshing' ? 'Refreshing…' : 'Refresh rate'}
        </button>
      </div>
      <p className="mt-0.5 text-xs text-muted">
        {rates
          ? `${rate?.kind === 'manual' ? 'Automatic rate last' : 'Last'} updated ${formatTime(rates.fetchedAt)}`
          : 'Steam prices stay unchanged until a rate is available.'}
      </p>
      <p
        role="status"
        className={`text-xs ${notice ? 'mt-1.5' : ''} ${warning ? 'text-warn' : 'text-muted'}`}
      >
        {notice}
      </p>
    </section>
  );
}
