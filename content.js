const processedAttribute = "data-focus-reader-processed";
const wrapperAttribute = "data-focus-reader-wrapper";
const originalTextAttribute = "data-focus-reader-original";
const toastId = "focus-reader-toast";

const isExtensionContextError = (error) => {
  const message = String(error?.message ?? error ?? "");
  return message.includes("Extension context invalidated");
};

globalThis.addEventListener("unhandledrejection", (event) => {
  if (isExtensionContextError(event.reason)) {
    event.preventDefault();
  }
});

globalThis.addEventListener("error", (event) => {
  if (isExtensionContextError(event.error) || isExtensionContextError(event.message)) {
    event.preventDefault();
  }
});

const strengthRatios = {
  light: 0.35,
  medium: 0.5,
  strong: 0.65
};

const cjkAnchorGaps = {
  light: 4,
  medium: 3,
  strong: 2
};

const readableSelector = [
  "article",
  "main",
  "[role='main']",
  "p",
  "li",
  "blockquote",
  "section",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6"
].join(",");

const ignoredSelector = [
  `#${toastId}`,
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "option",
  "script",
  "style",
  "code",
  "pre",
  "kbd",
  "samp",
  "[contenteditable='true']",
  `[${wrapperAttribute}]`
].join(",");

let currentSettings = {
  enabled: false,
  strength: "medium",
  language: "auto",
  shortcutKey: "k",
  settingsVersion: 2
};
let observer = null;
let observerTimer = null;
let pendingElements = new Set();
let toastTimer = null;

const isExtensionContextAvailable = () => {
  try {
    return Boolean(globalThis.chrome?.runtime?.id);
  } catch (error) {
    return false;
  }
};

const getRuntimeLanguage = () => {
  if (!isExtensionContextAvailable()) {
    return "en";
  }

  try {
    return chrome.i18n.getUILanguage?.() ?? "en";
  } catch (error) {
    return "en";
  }
};

const getStoredSettings = async () => {
  if (!isExtensionContextAvailable()) {
    return null;
  }

  return new Promise((resolve) => {
    try {
      chrome.storage.local.get("focusReaderSettings", (stored) => {
        try {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }

          resolve(stored.focusReaderSettings ?? {});
        } catch (error) {
          resolve(null);
        }
      });
    } catch (error) {
      resolve(null);
    }
  });
};

const saveStoredSettings = async (settings) => {
  if (!isExtensionContextAvailable()) {
    return false;
  }

  return new Promise((resolve) => {
    try {
      chrome.storage.local.set({ focusReaderSettings: settings }, () => {
        try {
          resolve(!chrome.runtime.lastError);
        } catch (error) {
          resolve(false);
        }
      });
    } catch (error) {
      resolve(false);
    }
  });
};

const segmenter = typeof globalThis.Intl?.Segmenter === "function"
  ? new globalThis.Intl.Segmenter(["zh-CN", "en"], { granularity: "word" })
  : null;

const shouldSkipTextNode = (node) => {
  if (!node.nodeValue?.trim()) {
    return true;
  }

  const parent = node.parentElement;
  if (!parent) {
    return true;
  }

  return Boolean(parent.closest(ignoredSelector));
};

const isEditableTarget = (target) => {
  if (!(target instanceof Element)) {
    return false;
  }

  return Boolean(target.closest([
    "input",
    "textarea",
    "select",
    "[contenteditable='true']",
    "[contenteditable='plaintext-only']"
  ].join(",")));
};

const normalizeLanguage = (language) => {
  const normalized = (language || "en").replace("-", "_").toLowerCase();
  return normalized.startsWith("zh") ? "zh_CN" : "en";
};

const getInterfaceLanguage = () => {
  if (currentSettings.language && currentSettings.language !== "auto") {
    return normalizeLanguage(currentSettings.language);
  }

  return normalizeLanguage(getRuntimeLanguage());
};

const getStatusText = (enabled) => {
  const isChinese = getInterfaceLanguage() === "zh_CN";
  return enabled
    ? (isChinese ? "专注阅读已开启" : "Focus Reader on")
    : (isChinese ? "专注阅读已关闭" : "Focus Reader off");
};

const getRefreshText = () => {
  const isChinese = getInterfaceLanguage() === "zh_CN";
  return isChinese ? "扩展已更新，请刷新页面" : "Extension updated. Refresh this page.";
};

const showToast = (messageOrEnabled) => {
  clearTimeout(toastTimer);

  let toast = document.getElementById(toastId);
  if (!toast) {
    toast = document.createElement("div");
    toast.id = toastId;
    toast.style.position = "fixed";
    toast.style.right = "18px";
    toast.style.bottom = "18px";
    toast.style.zIndex = "2147483647";
    toast.style.border = "1px solid rgba(255,255,255,.22)";
    toast.style.borderRadius = "10px";
    toast.style.padding = "10px 13px";
    toast.style.color = "#ffffff";
    toast.style.background = "rgba(22,58,95,.94)";
    toast.style.boxShadow = "0 10px 30px rgba(15,23,42,.22)";
    toast.style.font = "600 13px/1.3 system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    toast.style.pointerEvents = "none";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "opacity 160ms ease, transform 160ms ease";
    document.documentElement.append(toast);
  }

  toast.textContent = typeof messageOrEnabled === "boolean"
    ? getStatusText(messageOrEnabled)
    : messageOrEnabled;
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });

  toastTimer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
  }, 1300);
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

const appendEnhancedPart = (fragment, part, pivot) => {
  if (pivot <= 0) {
    fragment.append(document.createTextNode(part));
    return;
  }

  const strong = document.createElement("strong");
  strong.textContent = part.slice(0, pivot);
  strong.style.fontWeight = "750";
  fragment.append(strong, document.createTextNode(part.slice(pivot)));
};

const createEnhancedFragment = (text, ratio, strength) => {
  const fragment = document.createDocumentFragment();
  const parts = splitTextIntoParts(text);
  const cjkAnchorGap = cjkAnchorGaps[strength] ?? cjkAnchorGaps.medium;
  let cjkCharsSinceAnchor = cjkAnchorGap;

  for (const part of parts) {
    if (!isWordPart(part)) {
      fragment.append(document.createTextNode(part));
      if (isSentenceBreak(part)) {
        cjkCharsSinceAnchor = cjkAnchorGap;
      }
      continue;
    }

    if (isHanPart(part)) {
      const shouldAnchor = cjkCharsSinceAnchor >= cjkAnchorGap;
      const pivot = shouldAnchor ? part.length : 0;
      appendEnhancedPart(fragment, part, pivot);
      cjkCharsSinceAnchor = shouldAnchor ? 0 : cjkCharsSinceAnchor + 1;
      continue;
    }

    const pivot = Math.max(1, Math.ceil(part.length * ratio));
    appendEnhancedPart(fragment, part, pivot);
  }

  return fragment;
};

const enhanceTextNode = (node, ratio, strength) => {
  const wrapper = document.createElement("span");
  wrapper.setAttribute(wrapperAttribute, "true");
  wrapper.setAttribute(originalTextAttribute, node.nodeValue);
  wrapper.append(createEnhancedFragment(node.nodeValue, ratio, strength));
  node.replaceWith(wrapper);
};

const restorePage = () => {
  document.querySelectorAll(`[${wrapperAttribute}]`).forEach((wrapper) => {
    wrapper.replaceWith(document.createTextNode(wrapper.getAttribute(originalTextAttribute) ?? wrapper.textContent));
  });

  document.querySelectorAll(`[${processedAttribute}]`).forEach((element) => {
    element.removeAttribute(processedAttribute);
  });
};

const getEnhanceableRoots = (scope = document) => Array.from(scope.querySelectorAll(readableSelector))
  .filter((element) => !element.closest(ignoredSelector))
  .filter((element) => element.innerText?.trim().length > 20);

const enhanceElement = (element, ratio, strength) => {
  if (element.hasAttribute(processedAttribute) || element.closest(`[${wrapperAttribute}]`)) {
    return;
  }

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return shouldSkipTextNode(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
  }

  nodes.forEach((node) => enhanceTextNode(node, ratio, strength));
  element.setAttribute(processedAttribute, "true");
};

const enhanceElements = (elements) => {
  if (!currentSettings.enabled) {
    return;
  }

  const ratio = strengthRatios[currentSettings.strength] ?? strengthRatios.medium;
  elements.forEach((element) => enhanceElement(element, ratio, currentSettings.strength));
};

const collectEnhanceableElements = (node) => {
  if (!(node instanceof Element) || node.closest(ignoredSelector)) {
    return [];
  }

  const elements = [];
  if (node.matches(readableSelector) && node.innerText?.trim().length > 20) {
    elements.push(node);
  }

  elements.push(...getEnhanceableRoots(node));
  return elements;
};

const flushPendingElements = () => {
  observerTimer = null;
  const elements = Array.from(pendingElements);
  pendingElements.clear();
  enhanceElements(elements);
};

const scheduleEnhancement = (nodes) => {
  if (!currentSettings.enabled) {
    return;
  }

  nodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    collectEnhanceableElements(node).forEach((element) => pendingElements.add(element));
  });

  if (!pendingElements.size) {
    return;
  }

  clearTimeout(observerTimer);
  observerTimer = setTimeout(flushPendingElements, 180);
};

const startObserver = () => {
  if (observer) {
    return;
  }

  observer = new MutationObserver((mutations) => {
    try {
      const addedNodes = [];
      mutations.forEach((mutation) => {
        addedNodes.push(...mutation.addedNodes);
      });
      scheduleEnhancement(addedNodes);
    } catch (error) {
      // Ignore observer errors so dynamic pages do not break the extension.
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
};

const stopObserver = () => {
  if (!observer) {
    return;
  }

  observer.disconnect();
  observer = null;
  pendingElements.clear();
  clearTimeout(observerTimer);
  observerTimer = null;
};

const applyReader = (settings) => {
  currentSettings = {
    ...currentSettings,
    ...settings,
    enabled: Boolean(settings?.enabled),
    strength: settings?.strength ?? "medium",
    shortcutKey: settings?.shortcutKey ?? currentSettings.shortcutKey
  };

  stopObserver();
  restorePage();

  if (!currentSettings.enabled) {
    return;
  }

  enhanceElements(getEnhanceableRoots());
  startObserver();
};

const parseShortcut = (shortcut) => {
  const parts = (shortcut || "k").toLowerCase().split("+");
  const key = parts.at(-1) || "k";

  return {
    key,
    ctrl: parts.includes("ctrl"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt")
  };
};

const eventMatchesShortcut = (event, shortcut) => {
  const parsed = parseShortcut(shortcut);
  return event.key.toLowerCase() === parsed.key
    && event.ctrlKey === parsed.ctrl
    && event.shiftKey === parsed.shift
    && event.altKey === parsed.alt
    && !event.metaKey;
};

const toggleReader = async () => {
  try {
    const storedSettings = await getStoredSettings();
    if (!storedSettings) {
      showToast(getRefreshText());
      return;
    }

    const nextSettings = {
      ...currentSettings,
      ...storedSettings,
      enabled: !currentSettings.enabled
    };

    applyReader(nextSettings);
    await saveStoredSettings(nextSettings);
    showToast(nextSettings.enabled);
  } catch (error) {
    // Ignore stale content-script errors after extension reloads.
  }
};

if (isExtensionContextAvailable()) {
  try {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!isExtensionContextAvailable()) {
        return false;
      }

      if (message?.type === "FOCUS_READER_GET_STATE") {
        sendResponse({
          ok: true,
          settings: currentSettings
        });
        return false;
      }

      if (message?.type === "FOCUS_READER_APPLY") {
        applyReader(message.settings);
        sendResponse({
          ok: true,
          settings: currentSettings
        });
      }

      return false;
    });
  } catch (error) {
    // The extension was probably reloaded while this page kept an old content script.
  }
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.repeat || event.metaKey) {
    return;
  }

  if (isEditableTarget(event.target)) {
    return;
  }

  const shortcutKey = currentSettings.shortcutKey ?? "k";
  if (!eventMatchesShortcut(event, shortcutKey)) {
    return;
  }

  event.preventDefault();
  toggleReader().catch(() => {});
});

getStoredSettings().then((storedSettings) => {
  if (!storedSettings) {
    return;
  }

  const shouldMigrateShortcut = storedSettings.settingsVersion !== currentSettings.settingsVersion;
  applyReader({
    ...currentSettings,
    ...storedSettings,
    enabled: Boolean(storedSettings.enabled),
    shortcutKey: shouldMigrateShortcut ? currentSettings.shortcutKey : storedSettings.shortcutKey ?? currentSettings.shortcutKey,
    settingsVersion: currentSettings.settingsVersion
  });
}).catch(() => {});
