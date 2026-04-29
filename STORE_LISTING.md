# Store Listing Materials

This file contains draft store listing copy for Chrome Web Store and Microsoft Edge Add-ons.

## English

### Extension Name

Focus Reader

### Short Description

Add visual reading anchors to web text so long articles are easier to scan.

### Detailed Description

Focus Reader is a lightweight reading helper for Chrome and Microsoft Edge.

It adds subtle visual anchors to body text on the current webpage. For English text, it bolds the front part of words. For Chinese text, it uses browser-based word segmentation where available and keeps recognized words together.

The goal is to make long text easier to scan without changing the meaning of the page.

Focus Reader is not a medical tool and does not diagnose, treat, or cure ADHD. It is a reading comfort tool for people who prefer stronger visual rhythm while reading online.

### Key Features

- One-click reading enhancement for the current page
- Adjustable strength: light, medium, strong
- English and Chinese text support
- Custom shortcut key, default: K
- Popup interface with English and Chinese language options
- Page feedback when toggled by shortcut
- Lightweight handling for dynamically loaded article content
- Local-only settings

### Privacy Summary

Focus Reader runs locally in your browser.

It does not collect, upload, sell, or share personal data, browsing history, page content, reading behavior, or analytics data.

Page text is processed locally only to display reading anchors on the current page. Settings such as strength, language, and shortcut key are stored in the browser's local storage.

### Permission Explanation

Focus Reader requests these permissions:

- `activeTab`: lets the extension work on the current tab after the user interacts with it.
- `scripting`: lets the extension inject the reading helper script into the current page when needed.
- `storage`: saves local settings such as strength, interface language, and shortcut key.

The extension also uses a content script on web pages so it can modify visible article text locally in the browser.

### Screenshot Ideas

1. Popup in English with the reading enhancement switch, strength selector, language selector, and shortcut setting.
2. Popup in Chinese showing the localized interface.
3. English article before and after enabling Focus Reader.
4. Chinese article before and after enabling Focus Reader.
5. Shortcut toggle feedback on the page.

## 中文

### 扩展名称

专注阅读

### 简短描述

为网页正文添加视觉锚点，让长文章更容易扫读。

### 详细描述

专注阅读是一款适用于 Chrome 和 Microsoft Edge 的轻量阅读辅助扩展。

它会在当前网页正文中添加视觉锚点。英文文本会加粗单词前半部分；中文文本会优先使用浏览器内置分词能力，并尽量保持识别出的词语整体加粗。

它的目标是让长文本更容易扫读，同时不改变网页原意。

专注阅读不是医疗工具，也不用于诊断、治疗或治愈 ADHD。它只是一个阅读体验辅助工具，适合喜欢更强视觉节奏的人使用。

### 主要功能

- 一键增强当前网页阅读体验
- 支持轻、中、强三档增强强度
- 支持英文和中文文本
- 支持自定义快捷键，默认 `K`
- Popup 界面支持中文和英文
- 使用快捷键切换时显示页面提示
- 轻量处理动态加载的文章内容
- 设置只保存在浏览器本地

### 隐私摘要

专注阅读在你的浏览器本地运行。

它不会收集、上传、出售或分享你的个人数据、浏览历史、网页内容、阅读行为或分析数据。

网页文本只会在本地用于显示阅读视觉锚点。增强强度、界面语言、快捷键等设置只保存在浏览器本地存储中。

### 权限说明

专注阅读需要以下权限：

- `activeTab`：用户与扩展交互后，允许扩展处理当前标签页。
- `scripting`：必要时把阅读辅助脚本注入当前网页。
- `storage`：保存增强强度、界面语言、快捷键等本地设置。

扩展会在网页中运行 content script，用于在浏览器本地修改可见正文文本。

### 截图建议

1. 英文 popup：展示开关、强度、语言、快捷键设置。
2. 中文 popup：展示本地化界面。
3. 英文文章开启前/开启后对比。
4. 中文文章开启前/开启后对比。
5. 快捷键切换时右下角提示。

## Release Notes Draft

### Version 1.0.0

Initial release.

- Added reading enhancement for English and Chinese web text.
- Added popup controls for enabling the current page, changing strength, selecting language, and customizing shortcut key.
- Added shortcut toggle, default `K`.
- Added local settings storage.
- Added English and Chinese localization.
- Added privacy-first local-only behavior.
