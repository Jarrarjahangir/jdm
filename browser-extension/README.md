# JDM browser extension

The extension hands downloads, detected videos and page links to the JDM desktop app over a local connection
(`http://127.0.0.1:8697`). Nothing leaves your computer. See [its privacy policy](chrome-store/PRIVACY.md).

| Folder | Browser |
|---|---|
| [`chrome-extension`](chrome-extension) | Chrome, Edge, Brave, Opera, Vivaldi and other Chromium browsers (Manifest V3) |
| [`firefox-extension`](firefox-extension) | Firefox |

## Install

JDM must be installed and running. Then:

### Chrome, Edge, Brave and other Chromium browsers

1. Download `JDM-Integration-Chrome-<version>.zip` from the [latest release](https://github.com/Jarrarjahangir/jdm/releases/latest)
   and **unzip it into a folder you will keep**. The browser reads that folder every time it starts, so don't delete or
   move it afterwards. (From a clone of this repository you can use the `chrome-extension` folder itself, or run
   `bash browser-extension/package-chrome.sh` to build the zip.)
2. Open `chrome://extensions` (`edge://extensions`, `brave://extensions`, …).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder. Pin the JDM icon from the puzzle-piece menu.
5. If the browser shows "Disable developer mode extensions" on start-up, choose **Keep**; that notice is how Chromium
   treats every extension that is not from its store.

### Firefox

1. Download `JDM-Integration-Firefox-<version>.zip` and unzip it.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick `manifest.json` from the
   unzipped folder. Firefox forgets temporary add-ons when it quits; load it again next time.

## Use

- Downloads the browser would save are taken over by JDM (turn this off in the extension popup: **Browser monitoring**).
- Videos a page plays as a plain file or stream appear in the popup and in JDM's video list.
- **YouTube, Vimeo, Dailymotion and Twitch** play through their own players, so there is no file to detect. On a
  video page the popup shows a **Download** card with the video's title, and YouTube's player gets a **Download**
  button (shown with the player controls). JDM reads the page with yt-dlp and lists the available qualities. The
  first time, JDM offers to install yt-dlp and deno into its own tools folder.
- On any other site: right-click a page or a link → **Download video from this page with JDM** (or press
  `Alt+Shift+V`, or use the popup's footer entry).
- Right-click → **Download all with JDM…** to pick links, images and media on a page in bulk.
- If JDM is closed, the extension's error page offers to start it (`jdm://launch`).

## Build and test

```bash
bash browser-extension/package-chrome.sh     # validates the manifest, writes browser-extension/build/JDM-Integration-Chrome-<ver>.zip
bash browser-extension/package-firefox.sh    # lints with web-ext, writes browser-extension/build/JDM-Integration-Firefox-<ver>.zip
node --test browser-extension/tests/video-pages.test.mjs   # which addresses count as a video page (mirrors the app's test)
```
