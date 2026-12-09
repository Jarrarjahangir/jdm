package xdm.app.utils

import xdm.app.OS
import xdm.app.utils.win.Win32Registry
import xdm.core.util.Logger

/**
 * Registers the `jdm://` URL scheme for the current Windows user, so the browser extension can start JDM
 * with `jdm://launch` when the app is not running (the extension's "JDM is not running" page).
 *
 * Linux packages declare the scheme in their .desktop file and the macOS bundle in its Info.plist, but the
 * Windows installer cannot, so the app does it itself: three values under `HKCU\Software\Classes\jdm`,
 * written only when they are missing or point at another launcher (a moved or reinstalled copy). Nothing
 * needs elevation, and nothing is written outside a packaged build.
 */
object SchemeRegistration {
    private const val KEY = "Software\\Classes\\jdm"

    fun ensure() {
        if (detectOS() != OS.Windows || !AppLauncher.isPackaged) return
        runCatching {
            val exe = AppLauncher.command()?.singleOrNull() ?: return
            val command = "\"$exe\" \"%1\""
            val open = "$KEY\\shell\\open\\command"
            if (Win32Registry.getString(open, "") == command) return
            val ok = Win32Registry.setString(KEY, "", "URL:JDM") &&
                Win32Registry.setString(KEY, "URL Protocol", "") &&
                Win32Registry.setString(open, "", command)
            Logger.info("jdm:// scheme registered for this user: $ok")
        }.onFailure { Logger.error("Could not register the jdm:// scheme", it) }
    }
}
