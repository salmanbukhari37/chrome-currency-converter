import { useLayoutEffect } from 'react';
import type { ExtensionState } from '../storage/store';
import { Header } from './components/Header';
import { ResetButton } from './components/ResetButton';
import { SettingsPanel } from './components/SettingsPanel';
import { useExtensionState } from './hooks/useExtensionState';
import { useSettingsActions } from './hooks/useSettingsActions';

export function App({ initialState }: { initialState: ExtensionState }) {
  const state = useExtensionState(initialState);
  const { change, reset, saveFailed } = useSettingsActions();
  const { theme } = state.settings;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="font-sans">
      <Header />
      <main className="flex flex-col gap-2.5 px-4 py-3">
        <SettingsPanel state={state} change={change} />
        {saveFailed && (
          <p role="alert" className="text-xs text-warn">
            Chrome could not save that change. Try again.
          </p>
        )}
      </main>
      <footer className="border-t border-line px-4 py-2.5 text-xs text-muted">
        <p>Estimates only. Steam charges its own original price.</p>
        <div className="mt-1.5 flex items-center justify-between">
          <ResetButton onReset={reset} />
          <a
            href="https://www.exchangerate-api.com"
            target="_blank"
            rel="noreferrer"
            className="link"
          >
            Rates By Exchange Rate API
          </a>
        </div>
      </footer>
    </div>
  );
}
