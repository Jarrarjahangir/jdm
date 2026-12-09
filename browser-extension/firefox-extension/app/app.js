"use strict";

/** Most links one bulk request may carry; a sanity cap, far beyond any real selection. */
const MAX_BATCH_ITEMS = 5000;

/** Opened once, on first install (not on updates): the next steps after adding the extension. */

/** The context menu entries that ask JDM to download a page's video; see App.setPageVideo. */
const PAGE_VIDEO_MENU_IDS = ["page-video", "link-video"];

/** Oldest JDM this extension is meant for; older ones get a warning in the popup. */
const MIN_JDM_VERSION = "1.0.0";
/** Where the popup's warning sends the user for a newer JDM. */
const JDM_DOWNLOAD_URL = "https://github.com/Jarrarjahangir/jdm/releases";

/**
 * Whether [version] (JDM's `appVersion`) is older than MIN_JDM_VERSION. JDM only sends it since
 * 1.0.0, so a missing one is older. Compares the dotted numbers; a `-suffix` is ignored.
 */
function isOutdatedXdm(version) {
    if (!version) {
        return true;
    }
    const parts = v => v.replace(/^v/i, "").split("-")[0].split(".").map(n => parseInt(n, 10) || 0);
    const a = parts(version);
    const b = parts(MIN_JDM_VERSION);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const d = (a[i] || 0) - (b[i] || 0);
        if (d !== 0) {
            return d < 0;
        }
    }
    return false;
}

class App {

    constructor() {
        this.logger = new Logger();
        this.videoList = [];
        this.blockedHosts = [];
        this.fileExts = [];
        this.requestWatcher = new RequestWatcher(this.onRequestDataReceived.bind(this), this.onDownloadCandidate.bind(this));
        this.userDisabled = false;
        this.appEnabled = false;
        // JDM's version from its last reply; empty from an JDM older than 1.0.0.
        this.xdmVersion = "";
        // Whether that JDM takes a page address to download the video of (/page-video): the menu
        // entries, the popup button and the shortcut offer it only then. An older JDM never says so.
        this.pageVideo = false;
        this.onTabUpdateCallback = this.onTabUpdate.bind(this);
        this.activeTabId = -1;
        // Tabs given a badge of their own (updateBadges), so they can be cleared once their videos are gone.
        this.badgedTabs = new Set();
        this.connector = new Connector(this.onMessage.bind(this), this.onDisconnect.bind(this));
    }

    start() {
        this.logger.log("starting...");
        this.starAppConnector();
        this.register();
        this.logger.log("started.");
    }

    starAppConnector() {
        this.connector.connect();
    }

    onMessage(msg) {
        this.logger.log("message from JDM");
        this.logger.log(msg);
        this.appEnabled = msg.enabled === true;
        this.xdmVersion = typeof msg.appVersion === "string" ? msg.appVersion : "";
        this.setPageVideo(msg.pageVideo === true);
        this.fileExts = msg.fileExts || [];
        this.blockedHosts = msg.blockedHosts || [];
        this.videoList = msg.videoList || [];
        this.requestWatcher.updateConfig({
            mediaExts: msg.requestFileExts,
            blockedHosts: msg.blockedHosts,
            mediaTypes: msg.mediaTypes
        });
        this.updateActionIcon();
    }

    onDisconnect() {
        this.logger.log("Disconnected from native host!");
        this.logger.log("Disconnected...");
        this.updateActionIcon();
    }

    isMonitoringEnabled() {
        this.logger.log(this.appEnabled + " " + this.userDisabled);
        return this.appEnabled === true && this.userDisabled === false && this.connector.isConnected();
    }

    onRequestDataReceived(data) {
        //Streaming video data received, send to native messaging application
        this.logger.log("onRequestDataReceived");
        this.logger.log(data);
        if (data.download) {
            // Already cancelled in the browser, so it goes to JDM regardless.
            this.sendDownload(data);
            return;
        }
        this.isMonitoringEnabled() && this.connector.isConnected() && this.connector.postMessage("/media", data);
    }

    /**
     * Firefox's stand-in for Chrome's onDeterminingFilename: called synchronously from the blocking
     * webRequest listener with a GET that would become a download. Returning true cancels it in the
     * browser and hands it to JDM; on false it is left completely alone. Fills in what the downloads
     * API would have settled on in Chrome - name, size and type - from the response headers.
     */
    onDownloadCandidate(data, res) {
        if (!this.isMonitoringEnabled()) {
            return false;
        }
        let filename = this.filenameFromDisposition(data.responseHeaders);
        if (!this.shouldTakeOver(data.url, filename)) {
            return false;
        }
        data.filename = filename;
        let size = +this.headerValue(data.responseHeaders, "Content-Length");
        data.fileSize = size > 0 ? size : undefined;
        let mime = this.headerValue(data.responseHeaders, "Content-Type");
        data.mimeType = mime ? mime.split(";")[0].trim() : undefined;
        data.referer = this.headerValue(data.requestHeaders, "Referer");
        return true;
    }

    headerValue(dict, name) {
        let key = Object.keys(dict || {}).find(k => k.toLowerCase() === name.toLowerCase());
        return key ? dict[key][0] : undefined;
    }

    /** The name a Content-Disposition header gives, preferring the RFC 5987 filename*. */
    filenameFromDisposition(headers) {
        let value = this.headerValue(headers, "Content-Disposition");
        if (!value) {
            return undefined;
        }
        let ext = /filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i.exec(value);
        if (ext) {
            try {
                return decodeURIComponent(ext[2].trim().replace(/^"|"$/g, ""));
            } catch { }
        }
        let plain = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(value);
        if (plain) {
            let name = (plain[2] !== undefined ? plain[2] : plain[1]).trim();
            return name || undefined;
        }
        return undefined;
    }

    onTabUpdate(tabId, changeInfo, tab) {
        // The user is browsing, so this is a good moment to notice JDM has been started. Cheap: the
        // connector ignores this outright while it is connected, and rate-limits it when it is not.
        this.connector.tryConnect("tab update");
        // A new document started loading in this tab - a reload, or a navigation to a different
        // page - so anything captured for it no longer belongs to what is on screen. Same-document
        // changes (hash / history.pushState) report no status, so they are left alone.
        // This runs even while monitoring is off: the stale list should still go.
        if (changeInfo.status === 'loading') {
            this.clearTabVideos(tabId, changeInfo.url || (tab && tab.url));
        }
        // Firefox drops a tab's own badge when it navigates, possibly after clearTabVideos repainted
        // it: a reload keeps its videos in JDM, so paint them again once the page is in.
        if (changeInfo.status === 'complete' && this.videosForTab(tabId + "").length > 0) {
            this.updateActionIcon();
        }
        if (!this.isMonitoringEnabled()) {
            return;
        }
        // JDM names a detected video after the page it came from, so it needs the tab's title -
        // which usually arrives after the media request. Only worth reporting when JDM actually has
        // something captured for this tab to rename. (This used to be gated on a `tabsWatcher` list
        // JDM never sends, so no title ever reached it.)
        if (changeInfo.title && this.videosForTab(tabId + "").length > 0) {
            this.logger.log("Tab changed: " + changeInfo.title + " => " + tab.url);
            try {
                this.connector.postMessage("/tab-update", {
                    tabUrl: tab.url,
                    tabTitle: changeInfo.title
                });
            } catch (ex) {
                console.log(ex);
            }
        }
    }

    clearTabVideos(tabId, tabUrl) {
        if (!this.connector.isConnected()) {
            return;
        }
        this.logger.log("Tab navigated, clearing detected videos for tab " + tabId);
        // Drop them locally too, so the badge doesn't keep counting them until JDM's reply lands.
        this.videoList = (this.videoList || []).filter(vid => vid.tabId != (tabId + ""));
        this.connector.postMessage("/clear-tab", {
            tabId: tabId + "",
            tabUrl: tabUrl
        });
        this.updateActionIcon();
    }

    register() {
        chrome.tabs.onUpdated.addListener(
            this.onTabUpdateCallback
        );
        chrome.runtime.onMessage.addListener(this.onPopupMessage.bind(this));
        this.requestWatcher.register();
        // The tab that is already active at startup never fires onActivated.
        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            if (tabs && tabs[0] && this.activeTabId === -1) {
                this.activeTabId = tabs[0].id + "";
                this.updateActionIcon();
            }
        });
        this.attachContextMenu();
        chrome.tabs.onActivated.addListener(this.onTabActivated.bind(this));
        chrome.commands.onCommand.addListener(this.onCommand.bind(this));
    }
    
    isSupportedProtocol(url) {
        if (!url) return false;
        let u = new URL(url);
        return u.protocol === 'http:' || u.protocol === 'https:';
    }

    shouldTakeOver(url, file) {
        let u = new URL(url);
        if (!this.isSupportedProtocol(url)) {
            return false;
        }
        let hostName = u.host;
        if (this.blockedHosts.find(item => hostName.indexOf(item) >= 0)) {
            return false;
        }
        let path = file || u.pathname;
        let upath = path.toUpperCase();
        // fileExts arrive without a leading dot; match on ".EXT" so names that merely
        // end in an extension substring (e.g. "...NEWEXE") don't false-positive.
        if (this.fileExts.find(ext => upath.endsWith("." + ext.toUpperCase()))) {
            return true;
        }
        return false;
    }

    // A video belongs to the given tab when its tabId matches, or when it has
    // no meaningful tabId (untabbed / background capture: missing, "-1" or "0"),
    // in which case it is shown in every tab.
    isVideoForTab(vid, tabId) {
        return this.isUntabbed(vid) || vid.tabId == tabId;
    }

    isUntabbed(vid) {
        return !vid.tabId || vid.tabId == '-1' || vid.tabId == '0';
    }

    videosForTab(tabId) {
        if (!this.videoList) {
            return [];
        }
        return this.videoList.filter(vid => this.isVideoForTab(vid, tabId));
    }

    updateActionIcon() {
        chrome.browserAction.setIcon({ path: this.getActionIcon() });
        this.updateBadges();
        if (!this.connector.isConnected()) {
            this.logger.log("Not connected...");
            chrome.browserAction.setPopup({ popup: "./app/error.html" });
            return;
        }
        if (!this.appEnabled) {
            chrome.browserAction.setPopup({ popup: "./app/disabled.html" });
            return;
        }
        else {
            chrome.browserAction.setPopup({ popup: "./app/popup.html" });
            return;
            // if (this.videoList && this.videoList.length > 0) {
            //     chrome.browserAction.setBadgeText({ text: this.videoList.length + "" });
            // }
        }
    }

    /**
     * The video count on the toolbar icon, per tab: each tab with captures gets its own badge
     * (its videos plus the untabbed ones, as videosForTab counts them), and the global badge,
     * which every other tab shows, counts the untabbed ones. This used to be one global badge for
     * activeTabId, which went stale on a window switch, so the badge could stay empty while the
     * popup listed the video.
     */
    updateBadges() {
        const counts = new Map();
        let untabbed = 0;
        for (const vid of this.videoList || []) {
            if (this.isUntabbed(vid)) {
                untabbed++;
            } else {
                counts.set(vid.tabId + "", (counts.get(vid.tabId + "") || 0) + 1);
            }
        }
        // With no videos to count, "!" says the connected JDM is too old (the popup explains).
        const outdated = this.connector.isConnected() === true && isOutdatedXdm(this.xdmVersion);
        chrome.browserAction.setBadgeText({ text: untabbed > 0 ? untabbed + "" : (outdated ? "!" : "") });
        this.badgedTabs.forEach(tabId => {
            if (!counts.has(tabId)) {
                this.setTabBadge(tabId, null);
            }
        });
        this.badgedTabs = new Set(counts.keys());
        counts.forEach((count, tabId) => this.setTabBadge(tabId, (count + untabbed) + ""));
    }

    /** A null text drops the tab's own badge, so it shows the global one again. */
    setTabBadge(tabId, text) {
        const id = parseInt(tabId, 10);
        if (!(id >= 0)) {
            return;
        }
        // The tab may have closed since; nothing to clear then.
        chrome.browserAction.setBadgeText({ tabId: id, text: text }, () => void chrome.runtime.lastError);
    }

    getActionIconName(icon) {
        return this.isMonitoringEnabled() ? icon + ".png" : icon + "-mono.png";
    }

    getActionIcon() {
        return {
            "16": this.getActionIconName("icon16"),
            "48": this.getActionIconName("icon48"),
            "128": this.getActionIconName("icon128")
        }
    }

    // Hands JDM the request the browser actually made - its own headers and the cookies it really
    // sent - together with the name, size and type its response announced.
    sendDownload(observed) {
        let data = {
            url: observed.url,
            cookie: observed.cookie,
            requestHeaders: observed.requestHeaders,
            responseHeaders: observed.responseHeaders,
            filename: observed.filename,
            fileSize: observed.fileSize,
            mimeType: observed.mimeType,
            referer: observed.referer,
            tabUrl: observed.tabUrl,
            tabId: observed.tabId
        };
        // The link the browser was redirected from (a site's download link in front of a signed,
        // short-lived file URL): JDM asks it again for a fresh URL when the one it has expires. It
        // gets that host's own cookies, not the ones the file's host was sent.
        let sourceUrl = observed.sourceUrl;
        if (!sourceUrl) {
            this.logger.log(data);
            this.connector.postMessage("/download", data);
            return;
        }
        data.sourceUrl = sourceUrl;
        chrome.cookies.getAll({ "url": sourceUrl }, cookies => {
            if (!chrome.runtime.lastError && cookies && cookies.length > 0) {
                data.sourceCookie = cookies.map(cookie => cookie.name + "=" + cookie.value).join("; ");
            }
            this.logger.log(data);
            this.connector.postMessage("/download", data);
        });
    }

    // For the context menu only: those links were never requested by the browser, so there is no
    // observed request to replay and the cookies have to be looked up instead.
    triggerDownload(url, file, referer, size, mime) {
        chrome.cookies.getAll({ "url": url }, cookies => {
            let cookieStr = undefined;
            if (cookies) {
                cookieStr = cookies.map(cookie => cookie.name + "=" + cookie.value).join("; ");
            }
            let requestHeaders = { "User-Agent": [navigator.userAgent] };
            if (referer) {
                requestHeaders["Referer"] = [referer];
            }
            let responseHeaders = {};
            if (size) {
                let fz = +size;
                if (fz > 0) {
                    responseHeaders["Content-Length"] = [fz];
                }
            }
            if (mime) {
                responseHeaders["Content-Type"] = [mime];
            }
            let data = {
                url: url,
                cookie: cookieStr,
                requestHeaders: requestHeaders,
                responseHeaders: responseHeaders,
                filename: file,
                fileSize: size,
                mimeType: mime
            };
            this.logger.log(data);
            this.connector.postMessage("/download", data);
        });
    }
    diconnect() {
        this.onDisconnect();
    }

    onPopupMessage(request, sender, sendResponse) {
        this.logger.log(request.type);
        if (request.type === "stat") {
            // Opening the popup is the clearest "is JDM there?" moment there is, so look before
            // answering rather than reporting what the background page knew last.
            this.connector.tryConnect("popup opened").then(() => {
                // Resolve the active tab fresh: onActivated does not fire for the tab that was
                // already active at startup, or when switching windows.
                chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
                    let tabId = (tabs && tabs[0]) ? tabs[0].id + "" : this.activeTabId;
                    this.activeTabId = tabId;
                    sendResponse({
                        pageVideo: this.pageVideo && !!(tabs && tabs[0] && this.isPageUrl(tabs[0].url)),
                        // The tab shows one video (YouTube watch page and the like): the popup offers it as a download.
                        videoPage: !!(tabs && tabs[0] && isVideoPage(tabs[0].url)),
                        pageTitle: (tabs && tabs[0]) ? cleanTitle(tabs[0].title) : "",
                        enabled: this.isMonitoringEnabled(),
                        connected: this.connector.isConnected() === true,
                        outdated: this.connector.isConnected() === true && isOutdatedXdm(this.xdmVersion),
                        xdmVersion: this.xdmVersion,
                        updateUrl: JDM_DOWNLOAD_URL,
                        list: this.videosForTab(tabId)
                    });
                });
            });
            return true; // keep the message channel open for the async response
        }
        else if (request.type === "cmd") {
            this.userDisabled = request.enabled === false;
            this.logger.log("request.enabled:" + request.enabled);
            if (request.enabled && !this.connector.isConnected()) {
                this.connector.launchApp();
                return;
            }
            this.updateActionIcon();
        }
        else if (request.type === "vid") {
            let vid = request.itemId;
            this.connector.postMessage("/vid", {
                vid: vid + "",
            });
        }
        else if (request.type === "clear") {
            this.connector.postMessage("/clear", {});
        }
        else if (request.type === "bulk") {
            this.openBulkPicker(request.tabId, "all");
        }
        else if (request.type === "page-video") {
            // The tab's address is read here, not taken from the message: the popup and the player
            // button are only buttons. A button inside the page names its own tab; the popup's is the active one.
            const answer = tab => sendResponse({ result: this.requestPageVideo(tab && tab.url) });
            if (sender && sender.tab) {
                answer(sender.tab);
            } else {
                chrome.tabs.query({ active: true, currentWindow: true }, tabs => answer(tabs && tabs[0]));
            }
            return true;
        }
        else if (request.type === "player-button") {
            // The button on YouTube's player: not wanted once the user switched browser monitoring off.
            sendResponse({ show: this.userDisabled !== true });
        }
        else if (request.type === "bulk-status") {
            this.connector.tryConnect("bulk picker opened").then(() => {
                sendResponse({ connected: this.connector.isConnected() === true });
            });
            return true;
        }
        else if (request.type === "batch") {
            this.sendBatch(request).then(sendResponse, err => sendResponse({ ok: false, error: err.message }));
            return true;
        }
    }

    /** Whether [url] is a page address (http or https) that JDM can be asked to find a video on. */
    isPageUrl(url) {
        return typeof url === "string" && /^https?:\/\/[^\s/]/i.test(url);
    }

    /**
     * Shows or hides the "Download video from ..." menu entries as JDM's answer changes. They are
     * created hidden (attachContextMenu) because JDM has not been asked yet when they are made.
     */
    setPageVideo(supported) {
        if (this.pageVideo === supported) {
            return;
        }
        this.pageVideo = supported;
        for (const id of PAGE_VIDEO_MENU_IDS) {
            browser.menus.update(id, { visible: supported }).catch(() => { });
        }
    }

    /**
     * What a "Download" button does with [url]: "sent" when JDM took it, "not-running" when JDM is
     * not there to take it, "old" when the JDM that is there cannot read pages.
     */
    requestPageVideo(url) {
        if (this.connector.isConnected() !== true) {
            // Look again right away: the button may have been pressed just after JDM was started.
            this.connector.tryConnect("download pressed");
            return "not-running";
        }
        return this.sendPageVideo(url) ? "sent" : "old";
    }

    /**
     * "Download video from this page": hands JDM the page's address. JDM opens its Video download
     * dialog on it and has yt-dlp read the page, which is how YouTube and the other sites whose
     * players do not offer a file to capture are downloaded. Nothing but the address is sent; the
     * dialog's own download uses yt-dlp's cookies, not the browser's. Returns whether it was sent.
     */
    sendPageVideo(url) {
        if (!this.pageVideo || !this.isPageUrl(url)) {
            this.logger.log("Not sending a page to JDM: " + url);
            return false;
        }
        this.connector.postMessage("/page-video", { url: url });
        return true;
    }

    sendLinkToJDM(info, tab) {
        let url = info.linkUrl;
        if (!this.isSupportedProtocol(url)) {
            url = info.srcUrl;
        }
        if (!this.isSupportedProtocol(url)) {
            url = info.pageUrl;
        }
        if (!this.isSupportedProtocol(url)) {
            return;
        }
        this.triggerDownload(url, null, info.pageUrl, null, null);
    }

    sendImageToJDM(info, tab) {
        let url = info.srcUrl;
        if (!this.isSupportedProtocol(url))
            url = info.linkUrl;
        if (!this.isSupportedProtocol(url)) {
            url = info.pageUrl;
        }
        if (!this.isSupportedProtocol(url)) {
            return;
        }
        this.triggerDownload(url, null, info.pageUrl, null, null);
    }

    onMenuClicked(info, tab) {
        if (info.menuItemId == "download-any-link") {
            this.sendLinkToJDM(info, tab);
        }
        if (info.menuItemId == "download-image-link") {
            this.sendImageToJDM(info, tab);
        }
        if (info.menuItemId == "page-video") {
            this.sendPageVideo((tab && tab.url) || info.pageUrl);
        }
        if (info.menuItemId == "link-video") {
            this.sendPageVideo(info.linkUrl);
        }
        if (info.menuItemId == "bulk-page" && tab) {
            this.openBulkPicker(tab.id, "all");
        }
        if (info.menuItemId == "bulk-selection" && tab) {
            this.openBulkPicker(tab.id, "selection");
        }
    }

    attachContextMenu() {
        browser.menus.create({
            id: 'download-any-link',
            title: "Download with JDM",
            contexts: ["link", "video", "audio", "all"]
        });

        browser.menus.create({
            id: 'download-image-link',
            title: "Download Image with JDM",
            contexts: ["image"]
        });

        // Hidden until JDM says it takes them (setPageVideo).
        browser.menus.create({
            id: 'page-video',
            title: "Download video from this page with JDM",
            contexts: ["page", "video", "frame"],
            visible: this.pageVideo
        });

        browser.menus.create({
            id: 'link-video',
            title: "Download video from this link with JDM",
            contexts: ["link"],
            visible: this.pageVideo
        });

        browser.menus.create({
            id: 'bulk-page',
            title: "Download all with JDM…",
            contexts: ["page"]
        });

        browser.menus.create({
            id: 'bulk-selection',
            title: "Download selected links with JDM…",
            contexts: ["selection"]
        });

        browser.menus.onClicked.addListener(this.onMenuClicked.bind(this));
    }

    onCommand(command, tab) {
        if (command === "page-video") {
            const send = t => t && this.sendPageVideo(t.url);
            // Older Firefox versions call the listener without the tab.
            if (tab) {
                send(tab);
            } else {
                chrome.tabs.query({ active: true, currentWindow: true }, tabs => send(tabs && tabs[0]));
            }
            return;
        }
        if (command !== "open-bulk") {
            return;
        }
        // Older Firefox versions call the listener without the tab.
        if (tab) {
            this.openBulkPicker(tab.id, "all");
            return;
        }
        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            if (tabs && tabs[0]) {
                this.openBulkPicker(tabs[0].id, "all");
            }
        });
    }

    /**
     * The picker gets a window of its own: the toolbar popup is too small for a long list, and closes
     * the moment it loses focus. It reads the tab itself, so nothing here has to wait for it.
     */
    openBulkPicker(tabId, mode) {
        if (typeof tabId !== "number" || tabId < 0) {
            return;
        }
        browser.windows.create({
            url: browser.runtime.getURL("app/bulk.html?tab=" + tabId + "&mode=" + encodeURIComponent(mode)),
            type: "popup",
            width: 700,
            height: 600
        });
    }

    /**
     * Hands JDM the links chosen in the bulk picker as one list. None of them were requested by the
     * browser, so - as for the context menu - the cookies are looked up, from the tab's own cookie
     * store so that a private window or a container tab sends its own cookies.
     *
     * A page can offer thousands of links that mostly share a handful of cookie sets, so the list is
     * sent grouped by cookie string, each string once, with the page as the one Referer:
     *
     *   { tabUrl, tabTitle, userAgent, referer,
     *     groups: [ { cookie?: "a=1; b=2", items: [ { url, filename?, mimeType?, fileSize? } ] } ] }
     *
     * A filename is only sent when it is not simply the URL's last segment (a download="" name).
     */
    async sendBatch(request) {
        if (!this.connector.isConnected()) {
            return { ok: false, notRunning: true, error: "JDM isn't running" };
        }
        let items = Array.isArray(request.items) ? request.items : [];
        items = items.filter(item => item && this.isSupportedProtocol(item.url)).slice(0, MAX_BATCH_ITEMS);
        if (items.length === 0) {
            return { ok: false, error: "nothing to send" };
        }
        let storeId = await this.cookieStoreOf(request.tabId);
        let pageHost = "";
        try {
            pageHost = new URL(request.pageUrl).hostname;
        } catch (err) {
            // no page URL: no first-party domain to pick under first-party isolation
        }
        let jar = await this.loadCookies(items.map(item => new URL(item.url)), storeId, pageHost);
        let groups = new Map();
        for (let item of items) {
            let u = new URL(item.url);
            let cookie = this.cookieHeader(jar, u);
            let entry = { url: item.url };
            if (item.filename && item.filename !== this.lastSegment(u)) {
                entry.filename = item.filename;
            }
            if (item.mimeType) {
                entry.mimeType = item.mimeType;
            }
            if (item.fileSize > 0) {
                entry.fileSize = item.fileSize;
            }
            if (!groups.has(cookie)) {
                groups.set(cookie, []);
            }
            groups.get(cookie).push(entry);
        }
        await this.connector.postMessage("/batch", {
            tabUrl: request.pageUrl,
            tabTitle: request.pageTitle,
            userAgent: navigator.userAgent,
            referer: request.pageUrl || undefined,
            groups: Array.from(groups, ([cookie, list]) => cookie ? { cookie: cookie, items: list } : { items: list })
        });
        // A failed post marks the connector disconnected, which is the one failure worth telling apart.
        if (!this.connector.isConnected()) {
            return { ok: false, notRunning: true, error: "JDM isn't running" };
        }
        return { ok: true, count: items.length };
    }

    /** The tab's cookie store: "firefox-default", "firefox-private" or a container's. */
    async cookieStoreOf(tabId) {
        try {
            let tab = await browser.tabs.get(tabId);
            return tab.cookieStoreId;
        } catch (err) {
            return undefined;
        }
    }

    /**
     * Every cookie that could apply to any of the URLs, in one call per base domain rather than one
     * per URL: getAll({domain}) returns the cookies of that domain and all its subdomains, which
     * covers each host and its parent domains. cookieHeader then picks out what applies to each URL.
     *
     * Only unpartitioned cookies are read (no partitionKey), as Chrome reads no CHIPS cookies: the
     * links were found in the top frame. With first-party isolation on, getAll throws unless given a
     * firstPartyDomain; then every isolation key is read and only the page's own is kept - the one
     * whose domain the page's host is, or ends in.
     */
    async loadCookies(urls, storeId, pageHost) {
        let bases = new Set(urls.map(u => this.baseDomainOf(u.hostname)));
        let lists = await Promise.all(Array.from(bases, async base => {
            let query = { domain: base };
            if (storeId) {
                query.storeId = storeId;
            }
            try {
                return await browser.cookies.getAll(query);
            } catch (err) {
                // first-party isolation
            }
            try {
                query.firstPartyDomain = null;
                let all = await browser.cookies.getAll(query);
                return all.filter(cookie => {
                    let fpd = cookie.firstPartyDomain;
                    return !fpd || pageHost === fpd || pageHost.endsWith("." + fpd);
                });
            } catch (err) {
                return [];
            }
        }));
        let jar = new Map();
        for (let cookie of lists.flat()) {
            jar.set(cookie.domain + "\n" + cookie.path + "\n" + cookie.name, cookie);
        }
        return Array.from(jar.values());
    }

    /**
     * The domain to query cookies by: the host's last two labels. Every cookie that can apply to a
     * host is set on the host or one of its parent domains, and all of those end in these two labels,
     * so getAll({domain}) on them never misses one. Under a two-level public suffix ("bbc.co.uk" ->
     * "co.uk") that fetches more than needed; cookieHeader drops the rest. Guessing the registrable
     * domain instead would miss cookies whenever the guess is too narrow ("files.net.ai" when
     * "net.ai" is a site of its own). IP addresses and single labels stay whole.
     */
    baseDomainOf(host) {
        if (/^[\d.]+$/.test(host) || host.indexOf(":") >= 0 || host.indexOf(".") < 0) {
            return host;
        }
        return host.split(".").slice(-2).join(".");
    }

    /** The Cookie header the browser would send to this URL, by the usual domain/path/secure rules. */
    cookieHeader(jar, u) {
        let host = u.hostname;
        let path = u.pathname || "/";
        let secure = u.protocol === "https:" || host === "localhost" || host === "127.0.0.1";
        let matched = jar.filter(cookie => {
            let domain = cookie.domain.replace(/^\./, "");
            if (cookie.hostOnly ? host !== domain : host !== domain && !host.endsWith("." + domain)) {
                return false;
            }
            if (cookie.secure && !secure) {
                return false;
            }
            let cp = cookie.path || "/";
            return path === cp || (path.startsWith(cp) && (cp.endsWith("/") || path.charAt(cp.length) === "/"));
        });
        // Longer paths first, as browsers order them.
        matched.sort((a, b) => (b.path || "").length - (a.path || "").length);
        return matched.map(cookie => cookie.name + "=" + cookie.value).join("; ");
    }

    lastSegment(u) {
        let last = u.pathname.slice(u.pathname.lastIndexOf("/") + 1);
        try {
            return decodeURIComponent(last);
        } catch (err) {
            return last;
        }
    }

    onTabActivated(activeInfo) {
        this.connector.tryConnect("tab activated");
        this.activeTabId = activeInfo.tabId + "";
        this.logger.log("Active tab: " + this.activeTabId);
        this.updateActionIcon();
    }
}
