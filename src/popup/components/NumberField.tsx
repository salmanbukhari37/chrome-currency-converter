import { useState } from 'react';
import { parseNumber } from '../../storage/settings';

interface NumberFieldProps {
  id: string;
  label: string;
  unit: string;
  value: number;
  max: number;
  /** Puts the label above the field, to fit two fields side by side. */
  stacked?: boolean;
  onChange: (value: number) => void;
}

/** Saves each valid entry. An empty field means 0; leaving it restores the saved value. */
export function NumberField({
  id,
  label,
  unit,
  value,
  max,
  stacked = false,
  onChange,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => (text.trim() === '' ? 0 : parseNumber(text, max));
  const invalid = draft !== null && read(draft) === null;

  return (
    <div>
      <label
        className={
          stacked
            ? 'block text-xs text-muted'
            : 'flex items-center justify-between gap-3 text-sm font-medium text-ink'
        }
      >
        {label}
        <span className={`flex items-center gap-2 ${stacked ? 'mt-1' : 'w-36 shrink-0'}`}>
          <input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={draft ?? String(value)}
            aria-invalid={invalid}
            aria-describedby={`${id}-error`}
            onFocus={(event) => {
              event.target.select();
            }}
            onChange={(event) => {
              setDraft(event.target.value);
              const next = read(event.target.value);
              if (next !== null) onChange(next);
            }}
            onBlur={() => {
              setDraft(null);
            }}
            className="field text-right tabular-nums"
          />
          <span className="w-8 text-xs font-normal text-muted">{unit}</span>
        </span>
      </label>
      <p id={`${id}-error`} role="status" className="text-right text-xs text-warn">
        {invalid && `Enter a number from 0 to ${max.toLocaleString('en-US')}.`}
      </p>
    </div>
  );
}
