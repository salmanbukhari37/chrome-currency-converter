interface SegmentedProps<T extends string | number> {
  name: string;
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <fieldset className="flex items-center justify-between">
      <legend className="float-left text-sm font-medium text-ink">{legend}</legend>
      <div className="flex rounded-md border border-line bg-surface p-0.5">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => {
                onChange(option.value);
              }}
              className="peer sr-only"
            />
            <span className="block min-w-9 rounded px-2.5 py-1 text-center text-sm text-muted peer-checked:bg-emerald-700 peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
