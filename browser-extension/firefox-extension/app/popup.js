"use strict";

/** Previews asked of JDM at once; matches the connection pool of its manifest client. */
const PREVIEW_CONCURRENCY = 5;
const PREVIEWS_KEY = "showPreviews";

/**
 * The toolbar popup: the videos JDM has detected in the active tab, and the monitoring and preview
 * toggles.
 *
 * Everything that comes from a web page (titles, sizes) is written with textContent, never
 * innerHTML - the list is built from page-supplied strings.
 */
class VideoPopup {
    constructor() {
        this.items = [];
        this.showPreviews = true;
        /** Preview loads by item id, so a redrawn list does not ask JDM again. */
        this.loads = new Map();
        this.queue = [];
        this.running = 0;
    }

    run() {
        document.addEventListener('DOMContentLoaded', this.onLoad.bind(this), false);
    }

    onLoad() {
        // The preference first, so the list is drawn once with or without previews.
        chrome.storage.local.get(PREVIEWS_KEY, stored => {
            // On unless the user turned it off.
            this.showPreviews = !!chrome.runtime.lastError || !stored || stored[PREVIEWS_KEY] !== false;
            document.getElementById("previews").checked = this.showPreviews;
            chrome.runtime.sendMessage({ type: "stat" }, this.onMsg.bind(this));
        });

        document.getElementById("previews").addEventListener('change', e => {
            this.showPreviews = e.target.checked;
            chrome.storage.local.set({ [PREVIEWS_KEY]: this.showPreviews });
            this.renderList(this.items);
        });

        document.getElementById("chk").addEventListener('change', e => {
            chrome.runtime.sendMessage({ type: "cmd", enabled: e.target.checked });
            window.close();
        });

        // The picker opens in a window of its own (App.openBulkPicker) for the tab behind the popup.
        document.getElementById('bulk').addEventListener('click', () => {
            chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
                if (tabs && tabs[0]) {
                    chrome.runtime.sendMessage({ type: "bulk", tabId: tabs[0].id });
                }
                window.close();
            });
        });

        // JDM reads the page itself (yt-dlp): YouTube and other sites that have no file to capture.
        document.getElementById('pageVideo').addEventListener('click', () => {
            chrome.runtime.sendMessage({ type: "page-video" });
            window.close();
        });

        // The page itself is the video (YouTube and the like): JDM reads the page, which is how those are downloaded.
        document.getElementById('pageCardBtn').addEventListener('click', () => {
            chrome.runtime.sendMessage({ type: "page-video" }, response => {
                const result = !chrome.runtime.lastError && response ? response.result : "not-running";
                if (result === "sent") {
                    window.close();
                } else {
                    this.showCardNote(result);
                }
            });
        });

        document.getElementById('clear').addEventListener('click', () => {
            chrome.runtime.sendMessage({ type: "clear" });
            window.close();
        });

        // Used to be an alert(), which is a jarring thing for a popup to do; the explanation now
        // expands in place.
        const format = document.getElementById('format');
        const hint = document.getElementById('formatHint');
        format.addEventListener('click', () => {
            const show = hint.hidden;
            hint.hidden = !show;
            format.setAttribute('aria-expanded', show ? 'true' : 'false');
        });
    }

    onMsg(response) {
        if (chrome.runtime.lastError || !response) {
            return;
        }
        document.getElementById("chk").checked = response.enabled === true;
        // On a video page the card above the list does the same job, so the footer entry steps aside.
        document.getElementById("pageVideo").hidden = response.pageVideo !== true || response.videoPage === true;
        this.renderCard(response);

        // Connected to an JDM older than the extension expects: suggest updating it.
        if (response.outdated) {
            if (response.xdmVersion) {
                document.getElementById("outdatedVersion").textContent = "JDM " + response.xdmVersion;
            }
            if (response.updateUrl) {
                document.getElementById("outdatedLink").href = response.updateUrl;
            }
            document.getElementById("outdated").hidden = false;
            // An older JDM has no previews to offer.
            document.getElementById("previewsToggle").hidden = true;
        }

        const list = response.list || [];
        this.items = list;
        this.renderList(list);

        document.getElementById('empty').hidden = list.length > 0 || response.videoPage === true;
        document.getElementById('actions').hidden = list.length === 0;
    }

    /** The "Video on this page" card: shown on the page of a single video, with its title and a Download button. */
    renderCard(response) {
        const card = document.getElementById("pageCard");
        card.hidden = response.videoPage !== true;
        if (card.hidden) {
            return;
        }
        document.getElementById("pageCardTitle").textContent = response.pageTitle || "This video";
        if (response.connected !== true) {
            this.showCardNote("not-running");
        } else if (response.pageVideo !== true) {
            this.showCardNote("old");
        }
    }

    /** Why Download did nothing, in words; the popup stays open so the note can be read. */
    showCardNote(result) {
        const note = document.getElementById("pageCardNote");
        note.textContent = result === "old"
            ? "This JDM cannot read pages yet. Update JDM, then try again."
            : "JDM is not running. Start JDM, then press Download.";
        note.hidden = false;
    }

    renderList(items) {
        const list = document.getElementById("list");
        const template = document.getElementById("rowTemplate");
        list.replaceChildren();
        // Newest capture first, matching the order the list used to be built in.
        items.slice().reverse().forEach(item => {
            const row = template.content.cloneNode(true);
            const button = row.querySelector('.video-item');
            const badge = row.querySelector('.format-badge:not(.kind-badge)');
            const meta = this.splitInfo(item.info);

            row.querySelector('.video-title').textContent = this.titleOf(item.text, meta.format);
            if (meta.format) {
                badge.textContent = meta.format;
                badge.hidden = false;
            }
            row.querySelector('.video-size').textContent = meta.rest;
            button.title = item.text;
            button.addEventListener('click', () => {
                chrome.runtime.sendMessage({ type: "vid", itemId: item.id });
                window.close();
            });
            // A subtitle file gets a caption icon, so it isn't mistaken for a video.
            if (item.subtitle) {
                row.querySelector('.thumb').classList.add('subtitle');
            }
            // JDM has this stream's playlist text from the page: it downloads even where the site
            // allows the playlist link only once. A tick on the thumbnail (CSS, so a preview keeps it).
            if (item.playlistCaptured) {
                const thumb = row.querySelector('.thumb');
                thumb.classList.add('captured');
                thumb.title = item.playlistHint || "";
            }
            // JDM's translated "Subtitle" (or another kind), before the format badge.
            if (item.badge) {
                const kind = row.querySelector('.kind-badge');
                kind.textContent = item.badge;
                kind.hidden = false;
            }
            // Only single MP4 files are previewable (JDM decides); never HLS or segmented DASH.
            if (item.previewable && this.showPreviews) {
                this.preview(item.id, row.querySelector('.thumb'));
            }
            list.appendChild(row);
        });
    }

    /**
     * The video's first keyframe in place of the icon (FramePreviews), so captures on a page with
     * many videos can be told apart. A preview kept from earlier is shown straight away; others are
     * asked of JDM, [PREVIEW_CONCURRENCY] at a time.
     */
    preview(id, thumb) {
        thumb.classList.add('loading');
        this.loadPreview(id).then(images => {
            thumb.classList.remove('loading');
            this.showPreview(thumb, images && images[0]);
        }).catch(err => {
            thumb.classList.remove('loading');
            thumb.title = "Preview unavailable: " + (err && err.message ? err.message : err);
        });
    }

    loadPreview(id) {
        let load = this.loads.get(id);
        if (!load) {
            load = FramePreviews.cached(id).then(images =>
                images && images.length ? images : this.enqueue(() => FramePreviews.load(id)));
            this.loads.set(id, load);
        }
        return load;
    }

    enqueue(task) {
        return new Promise((resolve, reject) => {
            this.queue.push({ task, resolve, reject });
            this.pump();
        });
    }

    pump() {
        while (this.running < PREVIEW_CONCURRENCY && this.queue.length) {
            const { task, resolve, reject } = this.queue.shift();
            this.running++;
            task().then(resolve, reject).finally(() => {
                this.running--;
                this.pump();
            });
        }
    }

    showPreview(thumb, image) {
        if (!image) {
            return;
        }
        const img = document.createElement('img');
        img.alt = "";
        img.src = image;
        thumb.replaceChildren(img);
        thumb.classList.add('has-preview');
    }

    /**
     * JDM describes a capture as something like "[mp4] 1.4 MB". Split the container off so it can
     * be shown as a badge - with several captures of the same page, the format and size are the
     * only things that tell them apart. Anything that doesn't match is shown as-is.
     */
    splitInfo(info) {
        const text = (info || "").trim();
        const match = /^\[([^\]]{1,12})\]\s*(.*)$/.exec(text);
        return match ? { format: match[1].trim(), rest: match[2].trim() } : { format: "", rest: text };
    }

    /** Drops the extension when the badge already says it, e.g. "clip.mp4" + [MP4] -> "clip". */
    titleOf(name, format) {
        const text = name || "";
        if (!format) {
            return text;
        }
        const suffix = "." + format.toLowerCase();
        return text.toLowerCase().endsWith(suffix) ? text.slice(0, -suffix.length) : text;
    }
}

var popup = new VideoPopup();
popup.run();
