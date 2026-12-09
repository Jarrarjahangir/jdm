"use strict";

/**
 * A "Download" button on the YouTube player. YouTube plays through its own streaming player, so there
 * is no file for the extension to capture; the button hands JDM the page's address instead, and JDM
 * reads the page (yt-dlp) and lists the qualities.
 *
 * Nothing from the page is read except the address, which the background script takes from the tab
 * itself. The button is plain DOM built here (no page-supplied text), styled by player-button.css.
 * YouTube is a single-page app, so the button is re-checked after every navigation and DOM change.
 */
(() => {
    if (window.__jdmPlayerButton) {
        return;
    }
    window.__jdmPlayerButton = true;

    const ID = "jdm-player-button";
    const SVG_NS = "http://www.w3.org/2000/svg";
    /** How long a note ("Opening JDM") stays on the button. */
    const NOTE_MS = 3200;

    let timer = 0;
    let noteTimer = 0;

    function onVideoPage() {
        const path = location.pathname;
        return path === "/watch" || /^\/live\/[^/]+/.test(path);
    }

    function icon() {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2.4");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        svg.setAttribute("aria-hidden", "true");
        for (const d of ["M12 3v11", "M7.5 10.5 12 15l4.5-4.5", "M4 19h16"]) {
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", d);
            svg.appendChild(path);
        }
        return svg;
    }

    function setLabel(button, text) {
        button.querySelector("span").textContent = text;
    }

    function note(button, text) {
        setLabel(button, text);
        button.classList.add("jdm-note");
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => {
            setLabel(button, "Download");
            button.classList.remove("jdm-note");
        }, NOTE_MS);
    }

    function onPress(button) {
        try {
            chrome.runtime.sendMessage({ type: "page-video" }, response => {
                if (chrome.runtime.lastError || !response) {
                    note(button, "Reload the page to use JDM");
                    return;
                }
                note(button, {
                    "sent": "Opening in JDM",
                    "not-running": "Start JDM first",
                    "old": "Update JDM first"
                }[response.result] || "Start JDM first");
            });
        } catch (e) {
            // The extension was updated or reloaded under this page: its old script has no way back.
            note(button, "Reload the page to use JDM");
        }
    }

    function build() {
        const button = document.createElement("button");
        button.id = ID;
        button.type = "button";
        button.title = "Download this video with JDM";
        button.appendChild(icon());
        const label = document.createElement("span");
        label.textContent = "Download";
        button.appendChild(label);
        // The player pauses on a click and goes fullscreen on a double click: keep both away from it.
        for (const type of ["mousedown", "mouseup", "pointerdown", "pointerup", "dblclick", "contextmenu"]) {
            button.addEventListener(type, e => e.stopPropagation());
        }
        button.addEventListener("click", e => {
            e.stopPropagation();
            e.preventDefault();
            onPress(button);
        });
        return button;
    }

    function sync() {
        timer = 0;
        const existing = document.getElementById(ID);
        const player = document.getElementById("movie_player");
        if (!onVideoPage() || !player) {
            existing && existing.remove();
            return;
        }
        if (existing && existing.parentElement === player) {
            return;
        }
        existing && existing.remove();
        // The user may have turned browser monitoring off in the popup: then the extension stays out of the page.
        try {
            chrome.runtime.sendMessage({ type: "player-button" }, response => {
                if (chrome.runtime.lastError || !response || response.show === false) {
                    return;
                }
                const current = document.getElementById("movie_player");
                if (onVideoPage() && current && !document.getElementById(ID)) {
                    current.appendChild(build());
                }
            });
        } catch (e) {
            // Extension reloaded under the page: nothing to do until the page is reloaded.
        }
    }

    function schedule() {
        if (!timer) {
            timer = setTimeout(sync, 250);
        }
    }

    document.addEventListener("yt-navigate-finish", schedule);
    window.addEventListener("popstate", schedule);
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    schedule();
})();
