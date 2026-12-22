import { useState } from 'react';

export function ResetButton({ onReset }: { onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button
        type="button"
        className="link"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Reset to defaults
      </button>
    );
  }
  return (
    <span className="flex items-center gap-3">
      <span className="text-ink">Reset all settings?</span>
      <button
        type="button"
        autoFocus
        className="link"
        onClick={() => {
          setConfirming(false);
        }}
      >
        Cancel
      </button>
      <button
        type="button"
        className="link font-semibold text-warn"
        onClick={() => {
          onReset();
          setConfirming(false);
        }}
      >
        Reset
      </button>
    </span>
  );
}
