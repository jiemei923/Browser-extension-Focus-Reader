const enabledInput = document.querySelector("#enabled");
const strengthInput = document.querySelector("#strength");
const languageInput = document.querySelector("#language");
const shortcutButton = document.querySelector("#shortcutButton");
const preview = document.querySelector("#preview");
const statusBadge = document.querySelector("#statusBadge");

const settingsKey = "focusReaderSettings";
const defaultSettings = {
  enabled: false,
  strength: "medium",
  language: "auto",
  shortcutKey: "k",
  settingsVersion: 2
};
const ratios = {
  light: 0.35,
  medium: 0.5,
  strong: 0.65
};
const cjkAnchorGaps = {
  light: 4,
  medium: 3,
  strong: 2
};
const builtinLocales = {
  en: {
    eyebrow: "ADHD reading helper",
    appTitle: "Focus Reader",
    statusOff: "Off",
    statusOn: "On",
    statusRefresh: "Refresh",
    statusUnavailable: "Unavailable",
    currentPageTitle: "Current page",
    currentPageHint: "Adds visual anchors to body text so long pages are easier to scan.",
    toggleTitle: "Turn reading enhancement on or off",
    strengthLabel: "Enhancement strength",
    strengthLight: "Light",
    strengthMedium: "Medium",
    strengthStrong: "Strong",
    languageLabel: "Interface language",
    languageAuto: "Follow browser",
    browserLanguageEnglish: "English",
    browserLanguageChinese: "Chinese",
    languageChinese: "Chinese",
    languageEnglish: "English",
    shortcutTitle: "Shortcut",
    shortcutHint: "Press this key or key combo on a page to turn Focus Reader on or off.",
    shortcutListening: "Press a key",
    previewTitle: "Preview",
    missingTabError: "Cannot find the current tab",
    sampleText: "Reading long articles can feel easier when each line has clear visual anchors."
  },
  zh_CN: {
    eyebrow: "ADHD 阅读辅助",
    appTitle: "专注阅读",
    statusOff: "未开启",
    statusOn: "已开启",
    statusRefresh: "需刷新",
    statusUnavailable: "当前页不可用",
    currentPageTitle: "当前网页",
    currentPageHint: "为正文添加视觉锚点，并尽量保持中文词语整体加粗。",
    toggleTitle: "开启或关闭阅读增强",
    strengthLabel: "增强强度",
    strengthLight: "轻",
    strengthMedium: "中",
    strengthStrong: "强",
    languageLabel: "界面语言 (Interface language)",
    languageAuto: "跟随浏览器",
    browserLanguageEnglish: "英文",
    browserLanguageChinese: "中文",
    languageChinese: "中文",
    languageEnglish: "英文",
    shortcutTitle: "快捷键",
    shortcutHint: "在网页上按这个键或组合键，一键开启或关闭专注阅读。",
    shortcutListening: "请按键",
    previewTitle: "预览",
    missingTabError: "找不到当前标签页",
    sampleText: "中文词语会尽量保持整体加粗，阅读长文时更容易找到视觉锚点。"
  }
};

let currentSettings = { ...defaultSettings };
let currentPageEnabled = false;
let activeLanguage = "en";
let isListeningForShortcut = false;

const segmenter = typeof globalThis.Intl?.Segmenter === "function"
  ? new globalThis.Intl.Segmenter(["zh-CN", "en"], { granularity: "word" })
  : null;

const normalizeLanguage = (language) => {
  const normalized = language.replace("-", "_");
  return normalized.toLowerCase().startsWith("zh") ? "zh_CN" : "en";
};

const getBrowserLanguage = () => normalizeLanguage(chrome.i18n.getUILanguage?.() ?? "en");

const resolveLanguage = (language) => (language === "auto" ? getBrowserLanguage() : normalizeLanguage(language));

const getBrowserLanguageName = () => {
  const key = getBrowserLanguage() === "zh_CN" ? "browserLanguageChinese" : "browserLanguageEnglish";
  return translate(key);
};

const translate = (key) => {
  if (currentSettings.language === "auto") {
    const message = chrome.i18n.getMessage(key);
    if (message) {
      return message;
    }
  }

  return builtinLocales[activeLanguage]?.[key] ?? chrome.i18n.getMessage(key) ?? key;
};

const localizePage = () => {
  document.documentElement.lang = activeLanguage === "zh_CN" ? "zh-CN" : "en";
  document.title = translate("appTitle");

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = translate(element.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-title]").forEach((element) => {
    element.title = translate(element.dataset.i18nTitle);
  });

  languageInput.querySelector("option[value='auto']").textContent = `${translate("languageAuto")} (${getBrowserLanguageName()})`;
  shortcutButton.textContent = isListeningForShortcut
    ? translate("shortcutListening")
    : formatShortcutKey(currentSettings.shortcutKey);

  renderPreview(currentSettings.strength);
  setStatus(currentPageEnabled ? "statusOn" : "statusOff", currentPageEnabled ? "enabled" : "idle");
};

const setStatus = (key, state = "idle") => {
  statusBadge.textContent = translate(key);
  statusBadge.classList.toggle("enabled", state === "enabled");
  statusBadge.classList.toggle("error", state === "error");
};

const formatShortcutKey = (shortcut) => {
  if (!shortcut) {
    return "K";
  }

  return shortcut
    .split("+")
    .map((part) => (part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(" + ");
};

const normalizeShortcutKey = (event) => {
  if (event.key.length !== 1 || !event.key.trim()) {
    return "";
  }

  const parts = [];
  if (event.ctrlKey) {
    parts.push("ctrl");
  }
  if (event.shiftKey) {
    parts.push("shift");
  }
  if (event.altKey) {
    parts.push("alt");
  }
  parts.push(event.key.toLowerCase());

  return parts.join("+");
};

const getActiveTab = async () => {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });
  return tab;
};

const splitCjkText = (text) => text.match(/[\p{Script=Han}]{1,2}|[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? [text];

const splitTextIntoParts = (text) => {
  if (!segmenter) {
    return splitCjkText(text);
  }

  return Array.from(segmenter.segment(text), ({ segment, isWordLike }) => {
    if (!isWordLike && /[\p{Script=Han}]/u.test(segment)) {
      return splitCjkText(segment);
    }

    return segment;
  }).flat();
};

const isWordPart = (part) => /[\p{L}\p{N}]/u.test(part);
const isHanPart = (part) => /[\p{Script=Han}]/u.test(part);
const isSentenceBreak = (part) => /[。！？!?；;：:\n]/u.test(part);

const enhancePart = (part, pivot) => {
  if (pivot <= 0) {
    return part;
  }
  return `<strong>${part.slice(0, pivot)}</strong>${part.slice(pivot)}`;
};

const renderPreview = (strength) => {
  const ratio = ratios[strength] ?? ratios.medium;
  const cjkAnchorGap = cjkAnchorGaps[strength] ?? cjkAnchorGaps.medium;
  let cjkCharsSinceAnchor = cjkAnchorGap;

  preview.innerHTML = translate("sampleText")
    .split(/(\s+)/)
    .flatMap((part) => (/\s+/.test(part) ? part : splitTextIntoParts(part)))
    .map((part) => {
      if (!isWordPart(part)) {
        if (isSentenceBreak(part)) {
          cjkCharsSinceAnchor = cjkAnchorGap;
        }
        return part;
      }

      if (isHanPart(part)) {
        const shouldAnchor = cjkCharsSinceAnchor >= cjkAnchorGap;
        const pivot = shouldAnchor ? part.length : 0;
        cjkCharsSinceAnchor = shouldAnchor ? 0 : cjkCharsSinceAnchor + 1;
        return enhancePart(part, pivot);
      }

      const pivot = Math.max(1, Math.ceil(part.length * ratio));
      return enhancePart(part, pivot);
    })
    .join("");
};

const loadSettings = async () => {
  const stored = await chrome.storage.local.get(settingsKey);
  const storedSettings = stored[settingsKey] ?? {};
  const shouldMigrateShortcut = storedSettings.settingsVersion !== defaultSettings.settingsVersion;

  return {
    ...defaultSettings,
    ...storedSettings,
    shortcutKey: shouldMigrateShortcut ? defaultSettings.shortcutKey : storedSettings.shortcutKey ?? defaultSettings.shortcutKey,
    settingsVersion: defaultSettings.settingsVersion
  };
};

const saveSettings = async (settings) => {
  await chrome.storage.local.set({
    [settingsKey]: settings
  });
};

const sendSettingsToCurrentTab = async (settings) => {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error(translate("missingTabError"));
  }

  return sendMessageToTab(tab.id, {
    type: "FOCUS_READER_APPLY",
    settings: {
      ...settings,
      enabled: currentPageEnabled
    }
  });
};

const injectContentScript = async (tabId) => {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
};

const sendMessageToTab = async (tabId, message) => {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    try {
      await injectContentScript(tabId);
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (injectionError) {
      throw new Error(translate("statusUnavailable"));
    }
  }
};

const getCurrentPageState = async () => {
  const tab = await getActiveTab();
  if (!tab?.id) {
    throw new Error(translate("missingTabError"));
  }

  try {
    return await chrome.tabs.sendMessage(tab.id, { type: "FOCUS_READER_GET_STATE" });
  } catch (error) {
    await injectContentScript(tab.id);
    return null;
  }
};

const syncControls = () => {
  enabledInput.checked = currentPageEnabled;
  strengthInput.value = currentSettings.strength;
  languageInput.value = currentSettings.language;
  shortcutButton.textContent = formatShortcutKey(currentSettings.shortcutKey);
};

const updateSettings = async (changes, shouldApplyToTab = true) => {
  const hasEnabledChange = Object.prototype.hasOwnProperty.call(changes, "enabled");
  if (hasEnabledChange) {
    currentPageEnabled = changes.enabled;
  }

  currentSettings = {
    ...currentSettings,
    ...changes
  };

  activeLanguage = resolveLanguage(currentSettings.language);
  syncControls();
  localizePage();
  await saveSettings(currentSettings);

  if (!shouldApplyToTab) {
    return;
  }

  try {
    await sendSettingsToCurrentTab(currentSettings);
    setStatus(currentPageEnabled ? "statusOn" : "statusOff", currentPageEnabled ? "enabled" : "idle");
  } catch (error) {
    setStatus("statusRefresh", "error");
  }
};

const initialize = async () => {
  currentSettings = await loadSettings();
  currentPageEnabled = Boolean(currentSettings.enabled);
  activeLanguage = resolveLanguage(currentSettings.language);
  syncControls();
  localizePage();

  try {
    const state = await getCurrentPageState();
    if (state?.settings) {
      currentPageEnabled = Boolean(state.settings.enabled);
    }
    syncControls();
    localizePage();
    await sendSettingsToCurrentTab(currentSettings);
    setStatus(currentPageEnabled ? "statusOn" : "statusOff", currentPageEnabled ? "enabled" : "idle");
  } catch (error) {
    setStatus("statusUnavailable", "error");
  }
};

enabledInput.addEventListener("change", () => {
  updateSettings({ enabled: enabledInput.checked });
});

strengthInput.addEventListener("change", () => {
  updateSettings({ strength: strengthInput.value });
});

languageInput.addEventListener("change", () => {
  updateSettings({ language: languageInput.value }, false);
});

shortcutButton.addEventListener("click", () => {
  isListeningForShortcut = true;
  shortcutButton.classList.add("listening");
  shortcutButton.textContent = translate("shortcutListening");
  shortcutButton.focus();
});

document.addEventListener("keydown", (event) => {
  if (!isListeningForShortcut) {
    return;
  }

  const key = normalizeShortcutKey(event);
  if (!key) {
    return;
  }

  event.preventDefault();
  isListeningForShortcut = false;
  shortcutButton.classList.remove("listening");
  updateSettings({ shortcutKey: key });
});

initialize();
