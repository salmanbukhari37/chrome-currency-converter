import { useState } from 'react';
import { convertToPkr, formatPkr } from '../../services/conversion';
import type { EffectiveRate } from '../../services/effectiveRate';
import { calculateCost, type Charges } from '../../services/paymentCost';
import type { SourceCurrency } from '../../shared/currencies';
import { MAX_FIXED_FEE, MAX_PERCENT, type Settings } from '../../storage/settings';
import type { ChangeSettings } from '../hooks/useSettingsActions';
import { NumberField } from './NumberField';

interface ChargesPanelProps {
  settings: Settings;
  currency: SourceCurrency;
  rate: EffectiveRate | null;
  change: ChangeSettings;
}

export function ChargesPanel({ settings, currency, rate, change }: ChargesPanelProps) {
  const { charges, decimalPlaces } = settings;
  const [price, setPrice] = useState(currency === 'INR' ? 1000 : 10);
  const set = (patch: Partial<Charges>) => {
    change((current) => ({ charges: { ...current.charges, ...patch } }));
  };

  const base = convertToPkr(price, rate?.pkrPerUnit);
  const cost = base === null ? null : calculateCost(base, charges, true);
  const rows = cost && [
    ['Converted price', cost.base],
    ['Bank charges', cost.bank],
    ['Transaction tax', cost.tax],
    ['Fixed fee', cost.fixedFee],
  ];

  return (
    <>
      <p className="text-xs text-muted">
        Enter your bank’s charges. The amount it takes may still differ.
      </p>
      <NumberField
        id="bank-percent"
        label="Bank charges"
        unit="%"
        value={charges.bankPercent}
        max={MAX_PERCENT}
        onChange={(bankPercent) => {
          set({ bankPercent });
        }}
      />
      <NumberField
        id="tax-percent"
        label="Transaction tax"
        unit="%"
        value={charges.taxPercent}
        max={MAX_PERCENT}
        onChange={(taxPercent) => {
          set({ taxPercent });
        }}
      />
      <NumberField
        id="fixed-fee"
        label="Fixed fee per payment"
        unit="PKR"
        value={charges.fixedFee}
        max={MAX_FIXED_FEE}
        onChange={(fixedFee) => {
          set({ fixedFee });
        }}
      />
      <section
        aria-label="Cost calculator"
        className="rounded-lg border border-accent/20 bg-accent/5 p-3"
      >
        <NumberField
          id="calculator-price"
          label="Try a Steam price"
          unit={currency}
          value={price}
          max={1_000_000}
          onChange={setPrice}
        />
        {rows ? (
          <dl id="calculator-result" className="mt-2 text-xs text-muted tabular-nums">
            {rows.map(([label, amount]) => (
              <div key={label} className="flex justify-between py-0.5">
                <dt>{label}</dt>
                <dd>{formatPkr(Number(amount), decimalPlaces)}</dd>
              </div>
            ))}
            <div className="mt-1 flex items-baseline justify-between border-t border-line pt-1.5 text-ink">
              <dt className="text-sm font-medium">Estimated payment</dt>
              <dd className="text-lg font-semibold">{formatPkr(cost.total, decimalPlaces)}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-xs text-muted">
            {rate ? 'Enter a price above 0.' : `No ${currency} rate is available yet.`}
          </p>
        )}
      </section>
    </>
  );
}
