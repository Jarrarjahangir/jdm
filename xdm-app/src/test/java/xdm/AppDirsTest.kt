package xdm

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import xdm.app.OS
import xdm.app.utils.AppDirs
import java.io.File

/** The per-OS state folder, and the overrides the recording scripts and XDG rely on. */
class AppDirsTest {

    private val home = File("/home/u").path

    private fun resolve(os: OS, override: String? = null, vararg env: Pair<String, String>) =
        AppDirs.resolve(os, override, home, mapOf(*env)::get)

    @Test
    fun windowsUsesLocalAppData() {
        assertEquals(
            File("""C:\Users\u\AppData\Local""", "jdm"),
            resolve(OS.Windows, null, "LOCALAPPDATA" to """C:\Users\u\AppData\Local""", "APPDATA" to "roaming"),
        )
    }

    @Test
    fun windowsFallsBackToAppDataThenHome() {
        assertEquals(File("roaming", "jdm"), resolve(OS.Windows, null, "APPDATA" to "roaming"))
        assertEquals(File(home, "jdm"), resolve(OS.Windows))
    }

    @Test
    fun macUsesApplicationSupport() {
        assertEquals(File(home, "Library/Application Support/jdm"), resolve(OS.MacOS))
    }

    @Test
    fun linuxUsesXdgDataHome() {
        assertEquals(File(home, ".local/share/jdm"), resolve(OS.Linux))
        assertEquals(File("/data/u", "jdm"), resolve(OS.Linux, null, "XDG_DATA_HOME" to "/data/u"))
        assertEquals(
            File(home, ".local/share/jdm"), resolve(OS.Linux, null, "XDG_DATA_HOME" to "rel/dir"),
            "a relative XDG_DATA_HOME is invalid and ignored"
        )
    }

    @Test
    fun propertyOverridesEveryOs() {
        OS.entries.forEach {
            assertEquals(File("/tmp/rec/jdm").absoluteFile, resolve(it, "/tmp/rec/jdm", "LOCALAPPDATA" to "x"), "$it")
        }
        assertEquals(File(home, ".local/share/jdm"), resolve(OS.Linux, " "), "a blank override is ignored")
    }
}
