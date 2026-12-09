<p align="center">
  <img src="xdm-app/src/main/resources/images/jdm-logo-256.png" height="120" alt="JDM logo"/>
</p>

<h1 align="center">JDM — Jarrar Download Manager</h1>

<p align="center">
  <b>Fast, resumable downloads, torrents and one-click video grabbing — right from your browser.</b>
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/github/v/release/Jarrarjahangir/jdm?style=flat-square" alt="Latest release"/></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-0A7C76?style=flat-square" alt="Platforms"/>
  <img src="https://img.shields.io/badge/license-GPL--3.0-E8A010?style=flat-square" alt="GPL-3.0"/>
</p>

**JDM** splits downloads across several connections, saves videos from streaming sites, downloads torrents and magnet
links, and picks up broken downloads exactly where they left off. A companion browser extension hands downloads and
detected videos straight to the app, so you never copy a link by hand.

JDM is a fork of [Xtreme Download Manager](https://github.com/subhra74/xdm) by Subhra Das Gupta and contributors, with
its own name, icon and interface, YouTube and other video pages unlocked, and a redesigned UI. See
[What's different](#whats-different-from-xdm) and [License](#license).

## Install

Grab the file for your system from the [Releases page](../../releases/latest):

| System | File | Notes |
|---|---|---|
| Windows 10/11 (64-bit) | `JDM-<version>.msi` | Per-user install, no administrator rights needed. A `…-windows-portable.zip` is there too. |
| Linux (Debian, Ubuntu, Mint) | `jdm_<version>_amd64.deb` | `sudo apt install ./jdm_*.deb`. A `…-linux-x64-portable.tar.gz` is there too. |
| macOS (Apple silicon) | `JDM-<version>-macos-arm64.dmg` | Not notarised: right-click the app → **Open** the first time. |

Each installer carries its own Java runtime; nothing else to install.

### Browser extension (Chrome, Edge, Brave, Opera, Vivaldi)

The extension is not in the Chrome Web Store, so you load it once as an unpacked extension:

1. Download `JDM-Integration-Chrome-<version>.zip` (the version in the file name is the extension's own) from the same Releases page and **unzip it** somewhere permanent
   (Chrome reads the folder every time it starts, so don't delete it).
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick the unzipped folder. The JDM icon appears in the toolbar; pin it.
4. Start JDM. The extension talks to the app over `127.0.0.1:8697` and nothing leaves your machine.

Firefox: `JDM-Integration-Firefox-<version>.zip` loads through `about:debugging` → **This Firefox** → **Load Temporary
Add-on** (pick `manifest.json` inside it).

## Features

| | |
|---|---|
| ⚡ **Faster downloads** | Segmented, multi-connection downloading that writes straight into the final file. |
| 🔗 **Video from any page** | On YouTube, Vimeo, Dailymotion and Twitch the extension's popup shows a **Download** card and YouTube's player gets a **Download** button. On any other site right-click a page or link → *Download video from this page with JDM* (or press `Alt+Shift+V`). JDM reads the page with yt-dlp, lists the qualities and downloads them with its own engine. A video-page link pasted into *New download* goes the same way. |
| 🎬 **Stream grabber** | Detects `HLS` (`.m3u8`) and `MPEG-DASH` (`.mpd`) streams, muxes them to MP4 without ffmpeg, and saves subtitle tracks as `.srt`. |
| 🧲 **Torrents** | `.torrent` files, torrent links and magnet links, with file selection, seeding limits, DHT, PEX, UPnP/NAT-PMP and encryption. |
| 🔁 **Resume anything** | Recovers from network drops, crashes and power loss; refreshes expired links without starting over. |
| 📦 **Batch & bulk** | *Download all with JDM* grabs every PDF, image or video on a page; a pasted list of links becomes one batch. |
| 🗓️ **Scheduler & queues** | Start and stop on a schedule, limit parallel downloads, shut down when done. |
| 🌐 **Proxies & auth** | HTTP and SOCKS proxies, server and NTLM authentication. |
| 🛡️ **Safer files** | Optional antivirus scan, checksum check, and the Mark-of-the-Web / quarantine flag on finished files. |
| ⌨️ **Command line** | `JDM --headless -o <folder> <url>` downloads HTTP, HLS, DASH and torrents from a terminal. |

## What's different from XDM

- **A new name and look.** The "Lagoon" design: teal brand colour, saffron for everything that is live, one filled
  primary button, hairline dividers, rounded tiles, light and dark themes. See [`tools/brand`](tools/brand) for the
  icon generator.
- **Video pages are no longer blocked.** The extension and the app no longer refuse YouTube; video pages go through
  yt-dlp via the *Download video from this page* entry.
- **Its own ports and ids.** The local extension port is `8697`, the URL scheme is `jdm://`, the data folder is
  `jdm`, so JDM runs next to a normal XDM install without clashing with it.

## Build from source

**Requirements:** JDK 25 (set up as a [Maven toolchain](packaging/toolchains.sample.xml)) and Maven.

```bash
# 1. Point Maven at your JDK 25
cp packaging/toolchains.sample.xml ~/.m2/toolchains.xml   # then edit jdkHome

# 2. Build the app (fat jar: xdm-app/target/xdm-app.jar)
mvn -q -pl xdm-app -am package

# 3. Run it
java -jar xdm-app/target/xdm-app.jar
```

Tests are skipped by default; run them with `mvn -pl xdm-app -am package -DskipTests=false`.

The installers are built by [`.github/workflows/installers.yml`](.github/workflows/installers.yml) (jpackage on
Windows, Linux and macOS runners). Run it from the Actions tab, or push a tag such as `v1.0.0`, and it attaches every
installer and both extension zips to a GitHub release.

| Module | What it is |
|---|---|
| `xdm-core` | Download engine (HTTP, HLS, DASH, batch), no UI dependencies |
| `xdm-capture` | Video and stream detection |
| `xdm-manager` | Download manager and queue logic |
| `xdm-app` | Swing desktop app (FlatLaf) and the browser-integration server |
| `browser-extension` | Chrome and Firefox extensions |

## Uninstalling

- **Windows:** Settings → Apps → Installed apps → *JDM* → Uninstall.
- **macOS:** quit JDM, then drag it from Applications to the Trash.
- **Linux:** `sudo apt remove jdm`.

Uninstalling keeps your settings and download list. To remove them too, delete the data folder:
`%LOCALAPPDATA%\jdm` (Windows), `~/Library/Application Support/jdm` (macOS) or `~/.local/share/jdm` (Linux).

## Privacy

JDM has no accounts, analytics or tracking and keeps your data on your computer. See the [privacy policy](PRIVACY.md).

## License

JDM is free software under the [GNU General Public License v3.0](LICENSE), as a derivative of Xtreme Download Manager,
Copyright © Subhra Das Gupta and contributors. The original copyright notices, the additional terms in
[xdm-android/NOTICE](xdm-android/NOTICE) and the [XDM trademark policy](xdm-android/TRADEMARK.md) are kept: JDM is
**not** the official XDM, is not affiliated with or endorsed by it, and uses none of its names or logos. The
official project lives at <https://github.com/subhra74/xdm>.

`xdm-core` versions up to 9.0.9 were released under the Apache License 2.0 (see [its NOTICE](xdm-core/NOTICE)).

## Disclaimer

JDM is a general-purpose download manager for lawful use only.

- JDM does not support DRM-protected content and does not circumvent DRM or any other technical protection measure.
- Download only content that you own or are authorised to download, in line with applicable laws and the terms of
  service of the sites you use.
- JDM is provided "as is", without warranty of any kind, as set out in its [license](LICENSE).
- JDM is not affiliated with, endorsed by or sponsored by YouTube, Google or any other website or service it may be
  used with. All trademarks belong to their respective owners.
