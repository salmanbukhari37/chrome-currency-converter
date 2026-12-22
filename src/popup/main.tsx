import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/popup.css';
import { readState } from '../storage/store';
import { App } from './App';
import { detectCurrency } from './detectCurrency';

async function start(root: HTMLElement): Promise<void> {
  try {
    // Reading first means the popup never flashes the wrong theme or settings.
    const initialState = await readState();
    createRoot(root).render(
      <StrictMode>
        <App initialState={initialState} />
      </StrictMode>,
    );
    await detectCurrency();
  } catch {
    root.textContent = 'Settings could not be read. Close this popup and open it again.';
  }
}

const root = document.getElementById('root');
if (root) void start(root);
