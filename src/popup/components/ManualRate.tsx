import { useState } from 'react';
import type { SourceCurrency } from '../../shared/currencies';
import { MAX_MANUAL_RATE, parseManualRate } from '../../storage/settings';

interface ManualRateProps {
  currency: SourceCurrency;
  saved: number | undefined;
  onSave: (rate: number) => void;
}

/** Render with `key={currency}` so the draft restarts when the currency changes. */
export function ManualRate({ currency, saved, onSave }: ManualRateProps) {
  const [draft, setDraft] = useState(saved === undefined ? '' : String(saved));
  const unset = saved === undefined && draft.trim() === '';
  const invalid = !unset && parseManualRate(draft) === null;

  let help = `Applies to ${currency} prices only.`;
  if (unset) help = 'Using the automatic rate until you enter one.';
  if (invalid) {
    const current = saved === undefined ? 'the automatic rate' : String(saved);
    help = `Enter a number above 0, up to ${MAX_MANUAL_RATE.toLocaleString('en-US')}. Still using ${current}.`;
  }

  return (
    <div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <span className="shrink-0">1 {currency} =</span>
        <input
          id="manual-rate"
          inputMode="decimal"
          autoComplete="off"
          value={draft}
          aria-invalid={invalid}
          aria-describedby="manual-rate-help"
          onChange={(event) => {
            setDraft(event.target.value);
            const rate = parseManualRate(event.target.value);
            if (rate !== null) onSave(rate);
          }}
          className="field tabular-nums"
        />
        <span className="shrink-0">PKR</span>
      </label>
      <p
        id="manual-rate-help"
        role="status"
        className={`mt-1.5 text-xs ${invalid ? 'text-warn' : 'text-muted'}`}
      >
        {help}
      </p>
    </div>
  );
}
