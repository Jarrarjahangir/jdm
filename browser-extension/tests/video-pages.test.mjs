// Run with: node --test browser-extension/tests/video-pages.test.mjs
// The lists mirror xdm-app's UrlHelperTest (isVideoPageUrl): the extension and the app must agree on which
// addresses are the page of one video.
import test from "node:test";
import assert from "node:assert/strict";
import { isVideoPage, cleanTitle } from "../chrome-extension/video-pages.js";

test("recognises video pages", () => {
    for (const url of [
        "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
        "https://youtube.com/watch?v=aqz-KE-bpKQ&list=PL123&t=5s",
        "https://m.youtube.com/watch?v=aqz-KE-bpKQ",
        "https://music.youtube.com/watch?v=aqz-KE-bpKQ",
        "HTTPS://WWW.YOUTUBE.COM/watch?v=aqz-KE-bpKQ",
        "https://youtu.be/aqz-KE-bpKQ?si=abc",
        "https://www.youtube.com/shorts/abcdefghijk",
        "https://www.youtube.com/live/abcdefghijk",
        "https://www.youtube.com/embed/abcdefghijk",
        "https://www.youtube-nocookie.com/embed/abcdefghijk",
        "https://www.youtube.com/playlist?list=PL1234567890",
        "https://vimeo.com/76979871",
        "https://player.vimeo.com/video/76979871",
        "https://www.dailymotion.com/video/x7tgad0",
        "https://www.twitch.tv/videos/1234567890",
        "  https://youtu.be/aqz-KE-bpKQ  ",
    ]) {
        assert.equal(isVideoPage(url), true, url);
    }
});

test("leaves files and other pages alone", () => {
    for (const url of [
        "https://www.youtube.com/",
        "https://www.youtube.com/watch",
        "https://www.youtube.com/watch?v=",
        "https://www.youtube.com/playlist",
        "https://www.youtube.com/feed/subscriptions",
        "https://www.youtube.com/results?search_query=cats",
        "https://youtu.be/",
        "https://notyoutube.com/watch?v=aqz-KE-bpKQ",
        "https://youtube.com.example.net/watch?v=aqz-KE-bpKQ",
        "https://example.org/watch?v=aqz-KE-bpKQ",
        "https://example.org/videos/clip.mp4",
        "https://vimeo.com/",
        "https://vimeo.com/about",
        "https://www.twitch.tv/somechannel",
        "https://www.dailymotion.com/",
        "ftp://youtu.be/aqz-KE-bpKQ",
        "youtu.be/aqz-KE-bpKQ",
        "magnet:?xt=urn:btih:abc",
        "",
        undefined,
    ]) {
        assert.equal(isVideoPage(url), false, String(url));
    }
});

test("page titles lose the site suffix and the notification count", () => {
    assert.equal(cleanTitle("(3) Battery Test: OnePlus vs. Oppo - YouTube"), "Battery Test: OnePlus vs. Oppo");
    assert.equal(cleanTitle("Some clip | Vimeo"), "Some clip");
    assert.equal(cleanTitle("A - B - YouTube"), "A - B");
    assert.equal(cleanTitle("YouTube"), "YouTube");
    assert.equal(cleanTitle(undefined), "");
});
