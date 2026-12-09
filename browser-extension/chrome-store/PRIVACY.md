# JDM Integration Module: privacy policy

*Last updated: 7 October 2026*

JDM Integration Module ("the extension") connects Google Chrome to JDM (Jarrar Download Manager),
a desktop download manager that runs on the same computer. This policy explains what the extension
reads, where that data goes, and what it keeps.

## Summary

- The extension sends data to **one place only: the JDM application on your own computer**, at
  `http://127.0.0.1:8697`. That address never leaves your machine.
- The extension has **no server**. It sends nothing to the developer or to any third party, and
  includes no analytics, tracking, advertising or crash reporting.
- Nothing is sold, shared or used for any purpose other than downloading the files you choose.

## What the extension reads, and why

| Data | When | Why |
|---|---|---|
| Web addresses (URLs) of downloads and media files, and of the tab they came from | While browser monitoring is on | To hand the download or video to JDM and name it after the page |
| Request and response headers of those requests (e.g. `Content-Type`, `Content-Length`, `Referer`, `User-Agent`) | Same | JDM repeats the exact request the browser made, so the server returns the same file |
| The text of HLS video playlists (`.m3u8` files) a page's video player loads, up to 256 KB each | While browser monitoring is on | Some video sites let a playlist link be used only once, so JDM cannot fetch it again; with the text the player received, JDM can still list the video's qualities. Nothing else in the page's network traffic is read |
| Cookies for the site of a download | Same, or when you choose "Download with JDM" or the bulk picker | Many sites only serve a file to a signed-in visitor; JDM needs the same cookies to fetch it |
| Links, images and media addresses on a page, and the page title | Only when you open the bulk picker ("Download all with JDM…") on that page | To list them so you can choose which ones to download |
| The address of the page (or of a link) | Only when you choose "Download video from this page with JDM" (menu, toolbar button or Alt+Shift+V) | JDM opens its video download window on that address and reads the page itself to list the qualities available. Nothing else from the page is sent |

The extension does not read form contents, passwords, keystrokes, or the text of the pages you visit.

## Where the data goes

All of the data above is sent only to the JDM application running on your computer, through the
local address `127.0.0.1`. JDM uses it to download the files you asked for, and stores those
downloads and their details on your computer. JDM itself does not send this data anywhere else.

## What the extension stores

- In Chrome's local extension storage: your filter preferences for the bulk picker (selected file
  types, minimum image size, and toggles). No URLs or page content.
- In Chrome's session storage, cleared when Chrome closes: whether you turned browser monitoring off.

Uninstalling the extension removes both.

## Your choices

- Turn **Browser monitoring** off in the extension's popup to stop it taking downloads and detecting
  videos. Downloads then stay with Chrome.
- Limit the extension's **Site access** on `chrome://extensions`. Downloads on sites it cannot access
  are left to Chrome.
- Quit JDM: with JDM not running, the extension does nothing except periodically check whether JDM has started.

## Changes

If this policy changes, the new version will be published at this address with a new date above.

## Contact

Questions about this policy: open an issue at <https://github.com/Jarrarjahangir/jdm/issues>.
