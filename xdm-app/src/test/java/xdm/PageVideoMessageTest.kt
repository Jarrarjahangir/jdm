package xdm

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import xdm.integration.MAX_PAGE_VIDEO_URL_CHARS
import xdm.integration.PageVideoMessage
import xdm.integration.toPageVideoUrl

/**
 * The `/page-video` message: the page address the extension's "Download video from this page" sends.
 * It ends up as an argument of yt-dlp, so only a plain http(s) link may get through.
 */
class PageVideoMessageTest {
    private fun accepted(url: String?) = toPageVideoUrl(PageVideoMessage(url))

    @Test
    fun keepsPageLinksOfVideoSites() {
        listOf(
            "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
            "https://youtu.be/aqz-KE-bpKQ?t=42",
            "https://www.youtube.com/shorts/abcdefghijk",
            "https://www.youtube.com/playlist?list=PL1234567890",
            "http://example.org/videos/1",
        ).forEach { assertEquals(it, accepted(it), it) }
    }

    @Test
    fun trimsSurroundingWhitespace() {
        assertEquals("https://youtu.be/x", accepted("  https://youtu.be/x\n"))
    }

    @Test
    fun acceptsTheSchemeInAnyCase() {
        assertEquals("HTTPS://YouTube.com/watch?v=x", accepted("HTTPS://YouTube.com/watch?v=x"))
    }

    @Test
    fun refusesWhatIsNotAnHttpLink() {
        listOf(
            null,
            "",
            "   ",
            "file:///etc/passwd",
            "ftp://example.org/video.mp4",
            "javascript:alert(1)",
            "data:text/html,hello",
            // Would read as an option if it ever reached yt-dlp's command line without a scheme in front.
            "--exec",
            "-o /tmp/x",
            "youtube.com/watch?v=x",
        ).forEach { assertNull(accepted(it), "$it") }
    }

    @Test
    fun refusesALinkWithNoHost() {
        assertNull(accepted("https://"))
        assertNull(accepted("http:///watch?v=x"))
    }

    @Test
    fun refusesWhitespaceAndControlCharactersInsideTheLink() {
        assertNull(accepted("https://example.org/a b"))
        assertNull(accepted("https://example.org/a\nb"))
        assertNull(accepted("https://example.org/a\u0000b"))
        assertNull(accepted("https://example.org/a\tb"))
    }

    @Test
    fun takesALinkAtTheLengthLimitButNotBeyondIt() {
        val prefix = "https://example.org/"
        val atLimit = prefix + "a".repeat(MAX_PAGE_VIDEO_URL_CHARS - prefix.length)
        assertEquals(MAX_PAGE_VIDEO_URL_CHARS, atLimit.length)
        assertEquals(atLimit, accepted(atLimit))
        assertNull(accepted(atLimit + "a"))
    }
}
