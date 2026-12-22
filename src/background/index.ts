import { createRateRefresher } from '../services/rateRefresher';
import { isRecord } from '../shared/isRecord';
import { isFromExtensionPage } from '../shared/messages';
import { readState, saveFailure, saveRates } from '../storage/store';

const ALARM = 'refresh-rates';
// The alarm only checks the cache. A request is sent only once the provider's
// next update is due, which is about once a day.
const CHECK_INTERVAL_MINUTES = 60;

const refreshRates = createRateRefresher({
  fetch: (input, init) => fetch(input, init),
  now: () => Date.now(),
  read: readState,
  saveRates,
  saveFailure,
});

async function start(): Promise<void> {
  if (!(await chrome.alarms.get(ALARM))) {
    await chrome.alarms.create(ALARM, { periodInMinutes: CHECK_INTERVAL_MINUTES });
  }
  await refreshRates();
}

chrome.runtime.onInstalled.addListener(() => void start());
chrome.runtime.onStartup.addListener(() => void start());
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) void refreshRates();
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Only the extension's own pages may ask; content scripts have no need to.
  if (!isFromExtensionPage(sender)) return false;
  if (!isRecord(message) || message.type !== 'refresh-rates') return false;
  refreshRates().then(sendResponse, () => {
    sendResponse('failed');
  });
  return true;
});
