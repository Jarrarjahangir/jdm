"use strict";

/**
 * Which page addresses are the page of one video: the ones the popup and the player button offer
 * "Download" on. Mirrors isVideoPageUrl in JDM (UrlHelper.kt), and is deliberately narrow, so an
 * ordinary page is never mistaken for a video. Any other site is still reachable through the popup's
 * "Download video from this page" entry and the right-click menu.
 */
const SHORT_VIDEO_PATH = /^\/(shorts|live|embed|v)\/[^/]+/;
const VIMEO_VIDEO_PATH = /^\/(video\/)?\d+/;
const TWITCH_VIDEO_PATH = /^\/videos\/\d+/;

export function isVideoPage(url) {
    let u;
    try {
        u = new URL(String(url).trim());
    } catch (e) {
        return false;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") {
        return false;
    }
    const host = u.hostname.toLowerCase();
    const path = u.pathname;
    const on = domain => host === domain || host.endsWith("." + domain);
    if (host === "youtu.be") {
        return path.length > 1;
    }
    if (on("youtube.com")) {
        if (path === "/watch") {
            return !!u.searchParams.get("v");
        }
        if (path === "/playlist") {
            return !!u.searchParams.get("list");
        }
        return SHORT_VIDEO_PATH.test(path);
    }
    if (on("youtube-nocookie.com")) {
        return path.startsWith("/embed/") && path.length > "/embed/".length;
    }
    if (on("vimeo.com")) {
        return VIMEO_VIDEO_PATH.test(path);
    }
    if (on("dailymotion.com")) {
        return path.startsWith("/video/") && path.length > "/video/".length;
    }
    if (on("twitch.tv")) {
        return TWITCH_VIDEO_PATH.test(path);
    }
    return false;
}

/** A page title without the site's suffix ("Some video - YouTube" becomes "Some video"). */
export function cleanTitle(title) {
    return String(title || "")
        .replace(/^\(\d+\)\s*/, "")
        .replace(/\s*[-|–—]\s*(YouTube|Vimeo|Dailymotion|Twitch)\s*$/i, "")
        .trim();
}
