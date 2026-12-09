package xdm

import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import xdm.app.utils.isVideoPageUrl
import xdm.app.utils.validateURL

class UrlHelperTest {
    @Test
    fun acceptsWhatBrowsersAccept() {
        assertTrue(validateURL("https://h.example/a/Show.S01E06.[Group.Com].mkv?download_token=d754"), "brackets in the path")
        assertTrue(validateURL("http://h.example/a b|c.zip"), "space and pipe in the path")
        assertTrue(validateURL("HTTPS://h.example/x"), "scheme case ignored")
    }

    @Test
    fun rejectsNonHttp() {
        assertFalse(validateURL("ftp://h.example/a.zip"), "ftp is not supported")
        assertFalse(validateURL("h.example/a.zip"), "no scheme")
        assertFalse(validateURL("https://"), "no host")
        assertFalse(validateURL(""), "empty")
    }

    @Test
    fun recognisesVideoPages() {
        listOf(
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
        ).forEach { assertTrue(isVideoPageUrl(it), it) }
    }

    @Test
    fun leavesFilesAndOtherPagesAlone() {
        listOf(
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
        ).forEach { assertFalse(isVideoPageUrl(it), it) }
    }
}
