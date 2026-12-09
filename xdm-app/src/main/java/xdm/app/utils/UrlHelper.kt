package xdm.app.utils

import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import xdm.app.OS
import xdm.core.util.Logger
import java.awt.Desktop
import java.net.URI
import java.util.Locale
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/** JDM's home on GitHub: releases, the browser extension and the issue tracker. */
const val WEBSITE_URL = "https://github.com/Jarrarjahangir/jdm"
const val WEBSITE_HELP_URL = "$WEBSITE_URL#readme"

/** Help pages for download errors come from the Xtreme Download Manager project JDM is built on. */
const val ERROR_HELP_URL = "https://xtremedownloadmanager.com/help/errors"

/** Where the update button leads: the releases page. */
const val UPDATE_CHECK_PAGE_URL = "https://github.com/Jarrarjahangir/jdm/releases"

/**
 * An http(s) URL, parsed as browsers parse it. `java.net.URI` is stricter than browsers and servers
 * and refuses working links, e.g. with `[` or `]` in the file name.
 */
fun validateURL(url: String): Boolean = url.toHttpUrlOrNull() != null

private val SHORT_VIDEO_PATH = Regex("^/(shorts|live|embed|v)/[^/]+")
private val VIMEO_VIDEO_PATH = Regex("^/(video/)?\\d+")
private val TWITCH_VIDEO_PATH = Regex("^/videos/\\d+")

/**
 * Whether [url] is the web page of one video (or playlist) on a site whose pages yt-dlp turns into
 * downloadable formats, rather than a file. Fetched over plain HTTP such a link only saves the
 * page's HTML, so "New download" hands it to Video download instead. Deliberately narrow: only
 * address shapes that are unmistakably a video page, so that no ordinary file link is ever taken
 * for one. Any other site is still reachable through Video download from the menu.
 */
fun isVideoPageUrl(url: String): Boolean {
    val u = url.trim().toHttpUrlOrNull() ?: return false
    val host = u.host.lowercase(Locale.ROOT)
    fun on(domain: String) = host == domain || host.endsWith(".$domain")
    val path = u.encodedPath
    return when {
        host == "youtu.be" -> path.length > 1
        on("youtube.com") -> when (path) {
            "/watch" -> !u.queryParameter("v").isNullOrEmpty()
            "/playlist" -> !u.queryParameter("list").isNullOrEmpty()
            else -> SHORT_VIDEO_PATH.containsMatchIn(path)
        }
        on("youtube-nocookie.com") -> path.startsWith("/embed/") && path.length > "/embed/".length
        on("vimeo.com") -> VIMEO_VIDEO_PATH.containsMatchIn(path)
        on("dailymotion.com") -> path.startsWith("/video/") && path.length > "/video/".length
        on("twitch.tv") -> TWITCH_VIDEO_PATH.containsMatchIn(path)
        else -> false
    }
}

/**
 * Opens [url] in the default browser. Runs on its own thread: `Desktop.browse` can block for a moment
 * (and on some Linux desktops much longer). On Linux falls back to `xdg-open` when AWT has no BROWSE
 * action (JBR under XWayland on KDE reports none) or `browse` fails.
 */
fun openInDefaultBrowser(url: String) {
    thread(isDaemon = true, name = "open-url") {
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(URI(url))
                return@thread
            }
        } catch (e: Exception) {
            if (detectOS() != OS.Linux) {
                Logger.error("JDM", "Failed to open $url", e)
                return@thread
            }
            Logger.error("JDM", "Desktop.browse failed for $url, trying xdg-open", e)
        }
        if (detectOS() == OS.Linux) xdgOpen(url)
    }
}

/**
 * Runs `xdg-open` and logs a failing exit. On KDE/GNOME it hands off and exits at once, but its generic
 * path (`$BROWSER`, unknown desktop) runs a not-yet-running browser in the foreground, so the wait is
 * bounded: still running after the timeout means the browser started, and the process is left alone.
 */
private fun xdgOpen(url: String) {
    try {
        val p = ProcessBuilder("xdg-open", url)
            .redirectOutput(ProcessBuilder.Redirect.DISCARD)
            .redirectError(ProcessBuilder.Redirect.DISCARD)
            .start()
        if (p.waitFor(10, TimeUnit.SECONDS) && p.exitValue() != 0) {
            Logger.error("JDM", "xdg-open exited with ${p.exitValue()} for $url")
        }
    } catch (e: Exception) {
        Logger.error("JDM", "Failed to open $url", e)
    }
}
