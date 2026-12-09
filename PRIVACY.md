# JDM: privacy policy

*Last updated: 9 December 2026*

JDM (Jarrar Download Manager) is a free, open-source download manager for Windows, macOS and Linux. This
policy explains what JDM sends over the network, what it keeps on
your computer, and what it shares. The companion browser extension has its own policy:
[browser-extension/chrome-store/PRIVACY.md](browser-extension/chrome-store/PRIVACY.md).

## Summary

- JDM has **no accounts, no analytics, no tracking, no advertising and no crash reporting**.
- JDM sends nothing about you or your downloads to the developer or to any third party.
- Everything JDM stores stays **on your computer**, in its own data folder.
- The only network connections JDM makes on its own are the downloads you ask for and a check for
  new versions.

## Network connections

| Connection | When | What is sent |
|---|---|---|
| The servers of the files you download | When you start or resume a download | The request needed to fetch the file: its address, and the headers and cookies the browser used for it (see below) |
| `api.github.com` (GitHub releases API) | Once at startup | A plain request for the latest JDM version number. Nothing about you or your downloads is included; GitHub sees your IP address as with any web request |
| The proxy server you configured | When you set up a proxy | Download traffic goes through it, and proxy credentials when the proxy asks for them |
| A local server on `127.0.0.1:8697` | While JDM runs | Not a connection to the internet: it accepts downloads and detected videos from the JDM browser extension on the same computer only |

When the update check finds a newer version, JDM shows a banner. Clicking it opens
the JDM releases page on GitHub in your browser, where GitHub's own privacy policy applies.

## Data from the browser extension

When the extension hands a download to JDM, it passes the file's address, the page it came from,
the request headers (such as `User-Agent` and `Referer`) and the site's cookies for that download.
JDM uses them only to make the same request the browser would, so the server returns the same file.
They are sent only to the server hosting that file.

## What JDM stores on your computer

JDM keeps its state in a data folder that only your user account can read:

- Windows: `%LOCALAPPDATA%\jdm`
- macOS: `~/Library/Application Support/jdm`
- Linux: `$XDG_DATA_HOME/jdm` (usually `~/.local/share/jdm`)

It contains:

- Your settings.
- The download list: file names, addresses, sizes, save locations and progress.
- Per-download state needed to resume, including the captured headers and cookies, and the partly
  downloaded data.
- Log files, which can include download addresses and errors, for troubleshooting.

Usernames and passwords you type when a server or proxy asks for them are kept in memory only for the
current session; JDM does not write passwords to disk.

Finished files are saved where you choose. Like a web browser, JDM marks them as downloaded from the
internet (the `Zone.Identifier` stream on Windows, the quarantine attribute on macOS, the origin
attributes on Linux), recording the file's address and the page it came from, so your system's
security checks still apply to them.

Deleting a download from the list removes its stored state. Uninstalling JDM and deleting the data
folder above removes everything JDM kept.

## Data sharing

JDM does not sell, share or transfer your data to anyone. Logs and settings leave your device only
if you choose to attach them to a bug report yourself.

## Children

JDM collects no personal information from anyone, including children.

## Changes

If this policy changes, the new version will be published in this repository with a new date above.

## Contact

Questions about this policy: open an issue at <https://github.com/Jarrarjahangir/jdm/issues>.
