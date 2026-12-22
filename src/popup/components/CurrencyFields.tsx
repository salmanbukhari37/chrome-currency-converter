import { isSourceCurrency, SOURCE_CURRENCIES, type SourceCurrency } from '../../shared/currencies';
import type { Settings } from '../../storage/settings';

const NAMES: Record<SourceCurrency, string> = {
  INR: 'Indian rupee',
  USD: 'US dollar',
  GBP: 'British pound',
  EUR: 'Euro',
  AED: 'UAE dirham',
  SAR: 'Saudi riyal',
};

interface CurrencyFieldsProps {
  value: Settings['sourceCurrency'];
  detected: SourceCurrency | null;
  onChange: (value: Settings['sourceCurrency']) => void;
}

function describe(value: Settings['sourceCurrency'], detected: SourceCurrency | null): string {
  if (value !== 'auto') return `${value} is used when a price’s symbol is unclear.`;
  if (detected) return `Detected on Steam: ${detected} (${NAMES[detected]}).`;
  return 'To detect it, open or reload a Steam page with prices.';
}

export function CurrencyFields({ value, detected, onChange }: CurrencyFieldsProps) {
  return (
    <div>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <label className="text-xs text-muted">
          Steam currency
          <select
            id="source-currency"
            aria-describedby="source-currency-help"
            value={value}
            onChange={(event) => {
              const next = event.target.value;
              onChange(isSourceCurrency(next) ? next : 'auto');
            }}
            className="field mt-1"
          >
            <option value="auto">Detect automatically</option>
            {SOURCE_CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency} – {NAMES[currency]}
              </option>
            ))}
          </select>
        </label>
        <div className="text-xs text-muted">
          Converted to
          <p className="mt-1 flex h-9 items-center px-1 text-sm font-medium text-ink">PKR</p>
        </div>
      </div>
      <p id="source-currency-help" className="mt-1.5 text-xs text-muted">
        {describe(value, detected)}
      </p>
    </div>
  );
}
