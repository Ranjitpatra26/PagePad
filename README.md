# PagePad

A Chrome extension that gives you a per-site workspace: tasks, notes, a color picker with hex copy, screenshot capture, an element/design inspector, and a study focus timer — all remembered per website, right from the toolbar popup.

![PagePad logo](icons/icon128.png)

## Features

- **Tasks** — a checklist tied to whichever site you're currently on
- **Notes** — freeform notes tied to the current domain
- **Colors** — pick any color from your screen with the system eyedropper, get the hex code, copy with one click
- **Snap** — capture the visible tab, saved as a PNG to your Downloads folder plus a thumbnail gallery in the popup
- **Design** — click "Pick an element," then hover and click anything on the page to grab its HTML and computed CSS
- **Focus** — a Pomodoro-style timer that keeps running via Chrome alarms even when the popup is closed, with a notification when a session ends

## Install locally (unpacked)

1. Clone or download this repo
2. Go to `chrome://extensions` in Chrome
3. Toggle **Developer mode** on (top-right)
4. Click **Load unpacked** and select this folder
5. Pin the extension from the puzzle-piece icon in your toolbar

No build step, no dependencies — it runs as-is.

## Project structure

```
manifest.json          Manifest V3 config, permissions, popup + icons
background.js          Service worker: install seeding, focus-timer alarm, notifications
popup.html             Popup markup — six tabbed panels
popup.css              Popup styling
popup.js               Popup logic: per-site storage, color picker, screenshots, timer
scripts/elementPicker.js   Injected on demand to grab an element's HTML/CSS
icons/                 Extension icons (16/32/48/128px)
```

## How data is stored

Everything is saved locally with `chrome.storage.local`, keyed per website hostname — nothing is sent anywhere. Screenshots are saved full-resolution to your Downloads folder via `chrome.downloads`, with a lightweight thumbnail kept in the popup for browsing.

## Permissions used

| Permission | Why |
|---|---|
| `storage` | Save tasks, notes, colors, and design grabs per site |
| `activeTab` | Read the current tab's URL and capture/inspect it when you open the popup |
| `scripting` | Inject the element picker on demand |
| `downloads` | Save screenshots to your Downloads folder |
| `alarms` | Keep the focus timer running in the background |
| `notifications` | Notify you when a focus/break session ends |
| `unlimitedStorage` | Room for the screenshot thumbnail gallery |

## License

MIT
