# Dihn (ذِهن) Chrome Extension (Manifest V3)

Quick-access ADHD browser popup and background helper for **Dihn (`ذِهن`)**.

## Features
- **Popup Cockpit (`Alt+Shift+D`)**: Syncs with your Dihn account, live Energy State (`بطارية منخفضة` / `إيقاع هادئ` / `طاقة انطلاق`), and active Sensory Theme (`ليلي دافئ`, `غابة هادئة`, `ورق هادئ`).
- **Zero-Friction Capture + 1-Tap Save Tab**: Brain Dump (AI triage), Quick Task, or Memory Note directly from the popup, plus one click to park the current browser tab into your Memory Vault.
- **Now Focus Stage & Toolbar Badge**: Live countdown/count-up badge on the Chrome toolbar icon (`14m`, `⏸`, `✓`), 2-minute Entry Step, 1-tap Shrink Step, 1-tap Pick Easier Task, and 1-tap Complete Task.
- **Right-Click Context Menus**:
  - `احفظ في خزنة ذاكرة ذِهن` (on any page, link, or selected text)
  - `أضف كمهمة سريعة في ذِهن` (on selected text or current page)

## Build & Load in Chrome

1. Build the extension bundle from the repository root:
   ```powershell
   pnpm --filter @adhd-sec-brain/extension build
   ```
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select:
   ```
   apps/extension/dist
   ```
5. Click the **ذِهن** icon (or press `Alt+Shift+D`) and sign in. If you use a hosted API/Web URL instead of `localhost:3001` / `localhost:3000`, click **إعدادات الخادم** in the popup to update them.
