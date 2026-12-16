// Only the visible tuner document owns the microphone. The worker can sleep.
async function openTuner() {
  const url = chrome.runtime.getURL('index.html');
  const [existing] = await chrome.runtime.getContexts({
    contextTypes: ['TAB'],
    documentUrls: [url],
  });
  if (existing) {
    try {
      const win = await chrome.windows.get(existing.windowId);
      if (win.state === 'minimized')
        await chrome.windows.update(existing.windowId, { state: 'normal' });
      await chrome.tabs.update(existing.tabId, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      return;
    } catch {
      // The user may have closed the window between lookup and activation.
    }
  }
  await chrome.windows.create({ url, type: 'popup', width: 428, height: 792, focused: true });
}

let opening;
function launch() {
  opening ??= openTuner().finally(() => { opening = undefined; });
  return opening;
}
chrome.action.onClicked.addListener(launch);
