package xdm

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import xdm.app.utils.AppLauncher
import xdm.app.utils.AutoStart
import java.io.File
import java.nio.file.Files

/**
 * The launch command that goes into the login entry and the `jdm://` handler. Quoting is the
 * part that has to be right: these strings are handed to Explorer and to the desktop's exec
 * parser, and a Windows install path has spaces in it far more often than not.
 */
class AppLauncherTest {

    @Test
    fun tokensWithSpacesAreQuoted() {
        assertEquals(
            """"C:\Program Files\JDM\JDM.exe" --minimized""",
            AppLauncher.commandLine(listOf("""C:\Program Files\JDM\JDM.exe""", "--minimized"))
        )
    }

    @Test
    fun tokensWithoutSpacesAreLeftAlone() {
        assertEquals(
            "/opt/jdm/bin/JDM --minimized",
            AppLauncher.commandLine(listOf("/opt/jdm/bin/JDM", "--minimized"))
        )
    }

    @Test
    fun plainDesktopExecArgumentsAreLeftAlone() {
        assertEquals(
            "/opt/jdm/bin/JDM --minimized",
            AppLauncher.desktopExec(listOf("/opt/jdm/bin/JDM", "--minimized"))
        )
    }

    /**
     * The Desktop Entry spec quotes with `"`, escapes `"` `` ` `` `$` `\` inside the quotes, then
     * applies the string escape (every `\` doubled) and turns `%` into `%%`.
     */
    @Test
    fun desktopExecEscapesPerTheDesktopEntrySpec() {
        assertEquals(
            """"/home/a b/JDM" --minimized""",
            AppLauncher.desktopExec(listOf("/home/a b/JDM", "--minimized"))
        )
        assertEquals(
            """"/opt/\\${'$'}x\\"q\\`/JDM"""",
            AppLauncher.desktopExec(listOf("/opt/\$x\"q`/JDM"))
        )
        assertEquals(""""/opt/a\\\\b/JDM"""", AppLauncher.desktopExec(listOf("""/opt/a\b/JDM""")))
        assertEquals("/opt/100%%/JDM", AppLauncher.desktopExec(listOf("/opt/100%/JDM")))
    }

    @Test
    fun isPackagedFollowsTheJpackageProperty() {
        withAppPath("JDM", siblings = emptyList()) {
            assertTrue(AppLauncher.isPackaged, "jpackage.app-path is set, yet not packaged")
        }
        assertFalse(AppLauncher.isPackaged, "a Surefire run is not a packaged build")
    }

    /**
     * A packaged run may start from a renamed copy of the launcher ("JDM Portable.exe"), but what gets
     * written into the registry / login entry has to be the stable `JDM` name beside it.
     */
    @Test
    fun theStableLauncherIsPreferredOverTheOneThatStartedUs() {
        withAppPath("JDM Portable.exe", siblings = listOf("JDM.exe")) { dir ->
            assertEquals(File(dir, "JDM.exe").absolutePath, AppLauncher.command()?.single())
        }
        withAppPath("JDM Portable", siblings = listOf("JDM")) { dir ->
            assertEquals(File(dir, "JDM").absolutePath, AppLauncher.command()?.single())
        }
    }

    /** An older install, or an image built before the extra launcher existed. */
    @Test
    fun theStartingLauncherIsUsedWhenThereIsNoSibling() {
        withAppPath("JDM Portable.exe", siblings = emptyList()) { dir ->
            assertEquals(
                File(dir, "JDM Portable.exe").absolutePath,
                AppLauncher.command()?.single()
            )
        }
    }

    @Test
    fun startingFromTheStableLauncherKeepsIt() {
        withAppPath("JDM.exe", siblings = listOf("JDM Portable.exe")) { dir ->
            assertEquals(File(dir, "JDM.exe").absolutePath, AppLauncher.command()?.single())
        }
    }

    private fun withAppPath(started: String, siblings: List<String>, check: (File) -> Unit) {
        val dir = Files.createTempDirectory("jdm-launcher-test").toFile()
        val previous = System.getProperty(APP_PATH)
        try {
            (siblings + started).forEach { File(dir, it).writeText("") }
            System.setProperty(APP_PATH, File(dir, started).absolutePath)
            check(dir)
        } finally {
            if (previous == null) System.clearProperty(APP_PATH) else System.setProperty(APP_PATH, previous)
            dir.deleteRecursively()
        }
    }

    /**
     * There is no launcher to point at when the classes come from a directory (Surefire, an IDE),
     * so resolution returns null rather than inventing something - callers skip registration and
     * log. What must never happen is a throw on the startup path.
     */
    @Test
    fun resolutionNeverThrowsAndPointsAtSomethingRealWhenItSucceeds() {
        val command = AppLauncher.command()
        if (command != null) {
            assertTrue(command.isNotEmpty(), "resolved an empty command")
            assertTrue(File(command[0]).exists(), "resolved a launcher that does not exist: ${command[0]}")
        }
    }

    @Test
    fun flatpakIdComesFromTheEnvironment() {
        assertEquals("com.xtremedownloadmanager.XDM",
            AppLauncher.flatpakId { if (it == "FLATPAK_ID") "com.xtremedownloadmanager.XDM" else null })
        assertEquals(null, AppLauncher.flatpakId { null }, "no FLATPAK_ID outside a sandbox")
        assertEquals(null, AppLauncher.flatpakId { " " }, "a blank FLATPAK_ID is ignored")
    }

    @Test
    fun flatpakLoginEntryStartsTheAppThroughFlatpak() {
        val id = "com.xtremedownloadmanager.XDM"
        val content = AutoStart.linuxDesktopContent(AppLauncher.flatpakCommand(id) + "--minimized", id)
        assertTrue(content.contains("\nExec=flatpak run $id --minimized\n"), content)
        assertTrue(content.contains("\nIcon=$id\n"), "a Flatpak exports its icon under the app ID")
        assertTrue(
            AutoStart.linuxDesktopContent(listOf("/opt/jdm/bin/JDM"), null).contains("\nIcon=jdm\n"),
            "a deb/rpm install uses the jdm icon name"
        )
    }

    private companion object {
        const val APP_PATH = "jpackage.app-path"
    }
}
