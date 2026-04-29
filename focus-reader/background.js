const settingsKey = "focusReaderSettings";
const defaultSettings = {
  enabled: false,
  strength: "medium",
  language: "auto",
  shortcutKey: "k",
  settingsVersion: 2
};

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    await chrome.storage.local.set({
      [settingsKey]: defaultSettings
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "GET_FOCUS_READER_SETTINGS") {
    chrome.storage.local
      .get(settingsKey)
      .then((stored) => sendResponse({
        ok: true,
        settings: {
          ...defaultSettings,
          ...stored[settingsKey]
        }
      }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === "SAVE_FOCUS_READER_SETTINGS") {
    chrome.storage.local
      .set({
        [settingsKey]: {
          ...defaultSettings,
          ...message.settings
        }
      })
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  return false;
});
