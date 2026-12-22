import { useEffect, useState } from 'react';
import type { RefreshRatesMessage, RefreshRatesResponse } from '../../shared/messages';

async function requestRefresh(): Promise<RefreshRatesResponse> {
  try {
    return await chrome.runtime.sendMessage<RefreshRatesMessage, RefreshRatesResponse>({
      type: 'refresh-rates',
    });
  } catch {
    return 'failed';
  }
}

export function useRateRefresh() {
  // Opening the popup checks the cache, which sends a request only when one is due.
  const [activity, setActivity] = useState<'checking' | 'refreshing' | 'idle'>('checking');
  const [outcome, setOutcome] = useState<RefreshRatesResponse | null>(null);

  useEffect(() => {
    void requestRefresh().then(() => {
      setActivity((current) => (current === 'checking' ? 'idle' : current));
    });
  }, []);

  async function refresh(): Promise<void> {
    setActivity('refreshing');
    setOutcome(null);
    setOutcome(await requestRefresh());
    setActivity('idle');
  }

  return { activity, outcome, refresh };
}
