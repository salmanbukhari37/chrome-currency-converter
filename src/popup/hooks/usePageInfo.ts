import { useEffect, useState } from 'react';
import { parsePageInfo, type DescribePageMessage, type PageInfo } from '../../shared/messages';
import { saveDetectedCurrency } from '../../storage/store';

/**
 * Asks the page behind the popup what it shows. On an unsupported page nobody
 * replies, and the last detected currency stays in use.
 */
async function askPage(): Promise<PageInfo | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return null;
    const info = parsePageInfo(
      await chrome.tabs.sendMessage<DescribePageMessage, unknown>(tab.id, {
        type: 'describe-page',
      }),
    );
    if (info.currency) await saveDetectedCurrency(info.currency);
    return info;
  } catch {
    // Not a supported page, or one opened before the extension was installed.
    return null;
  }
}

export function usePageInfo(): PageInfo | null {
  const [info, setInfo] = useState<PageInfo | null>(null);
  useEffect(() => {
    void askPage().then(setInfo);
  }, []);
  return info;
}
