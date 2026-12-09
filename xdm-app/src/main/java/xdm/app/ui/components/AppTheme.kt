package xdm.app.ui.components

import xdm.manager.DownloadCategory
import java.awt.Color
import javax.swing.UIManager

/**
 * Main-window colors. The values live in the theme overrides under `resources/xdm/app/themes/`
 * (one file per FlatLaf theme), so the light and dark palettes are data rather than branches on
 * `config.theme`. The fallbacks only matter if those files fail to load.
 */
object AppTheme {
    private fun color(key: String, fallback: String): Color =
        UIManager.getColor(key) ?: UIManager.getColor(fallback) ?: Color.GRAY

    /** Background of the download list and everything around it (toolbar, split pane). */
    val listBackground: Color get() = color("JDM.list.background", "Table.background")
    /** File name in a download row: a step softer than the normal text. */
    val listTitle: Color get() = color("JDM.list.titleForeground", "Label.foreground")
    val emptyIconColor: Color get() = color("JDM.list.emptyIconColor", "Panel.background")

    val sidebarBackground: Color get() = color("JDM.sidebar.background", "Panel.background")
    val sidebarBorder: Color get() = color("JDM.sidebar.borderColor", "Component.borderColor")
    val sidebarForeground: Color get() = color("JDM.sidebar.foreground", "Label.foreground")
    val sidebarSelectedForeground: Color get() = color("JDM.sidebar.selectedForeground", "Label.foreground")
    val sidebarSelection: Color get() = color("JDM.sidebar.selectionBackground", "Button.background")
    val sidebarHover: Color get() = color("JDM.sidebar.hoverBackground", "Button.background")
    val sidebarIcon: Color get() = color("JDM.sidebar.iconColor", "Label.disabledForeground")
    val sidebarSection: Color get() = color("JDM.sidebar.sectionForeground", "Label.disabledForeground")
    val sidebarCount: Color get() = color("JDM.sidebar.countForeground", "Label.disabledForeground")
    val sidebarSelectedCount: Color get() = color("JDM.sidebar.selectedCountForeground", "Label.foreground")

    val accent: Color get() = color("JDM.accent", "Component.accentColor")

    /** The one "happening now" colour (saffron): a running download's fill, its speed, the sidebar's active dot. */
    val live: Color get() = color("JDM.live", "ProgressBar.foreground")
    /** [live] as text: darker in the light theme so it reads on white. */
    val liveText: Color get() = color("JDM.liveText", "JDM.live")

    val pausedForeground: Color get() = color("JDM.list.pausedForeground", "Label.foreground")
    val pausedBackground: Color get() = color("JDM.list.pausedBackground", "Button.background")
    val failedForeground: Color get() = color("JDM.list.failedForeground", "Actions.Red")
    val failedBackground: Color get() = color("JDM.list.failedBackground", "Button.background")
    val seedingForeground: Color get() = color("JDM.list.seedingForeground", "Actions.Green")
    val seedingBackground: Color get() = color("JDM.list.seedingBackground", "Button.background")

    /** Classic list: the selected and hovered row's card, across the whole row. */
    val listSelectionBackground: Color get() = color("JDM.list.selectionBackground", "Table.selectionInactiveBackground")
    val listHoverBackground: Color get() = color("JDM.list.hoverBackground", "JDM.sidebar.hoverBackground")
    /** Classic list: the subtitle and the row button icons, normally and on the selected row's card. */
    val listInfoForeground: Color get() = UIManager.getColor("JDM.list.infoForeground") ?: Color.GRAY
    val listButtonColor: Color get() = Color.GRAY
    val listSelectedInfoForeground: Color get() = UIManager.getColor("JDM.list.selectedInfoForeground") ?: listInfoForeground
    val listSelectedButtonColor: Color get() = UIManager.getColor("JDM.list.selectedButtonColor") ?: listButtonColor

    /** Colors of a download row's round icon tile: [background] fill and [glyph] color. */
    data class Tile(val background: Color, val glyph: Color)

    /**
     * Tile for a download of [category] (null: a file no category claims). The fill is the
     * category color blended over the list background rather than a translucent color, so the
     * opaque badge panel paints cleanly.
     */
    fun tile(category: DownloadCategory?): Tile = tile(tileHue(category))

    fun tileHue(category: DownloadCategory?): Color = category?.let { categoryColor(it) } ?: otherColor

    /** [hovered] doubles the tint, for the tile under the mouse. */
    fun tile(hue: Color, hovered: Boolean = false): Tile {
        val tint = (UIManager.getInt("JDM.list.tileTint").takeIf { it > 0 } ?: 22) * (if (hovered) 2 else 1)
        val shade = UIManager.getInt("JDM.list.tileGlyphShade")
        return Tile(blend(listBackground, hue, tint / 100f), blend(hue, Color.BLACK, shade / 100f))
    }

    private val otherColor: Color get() = color("JDM.category.other", "Component.accentColor")

    /**
     * [c] composited over the list background as an opaque color: a translucent status pill fill
     * looks the same on the selection card as it does on an unselected row.
     */
    fun solidOverList(c: Color): Color =
        if (c.alpha == 255) c else blend(listBackground, Color(c.red, c.green, c.blue), c.alpha / 255f)

    private fun blend(c: Color, towards: Color, amount: Float): Color = Color(
        (c.red + (towards.red - c.red) * amount).toInt(),
        (c.green + (towards.green - c.green) * amount).toInt(),
        (c.blue + (towards.blue - c.blue) * amount).toInt()
    )

    private const val CUSTOM_HUES = 4

    /**
     * Color of a category (sidebar dot, Category combo dot, row tile): the one the user picked, else
     * the theme's: built-ins have their own hue, a user category takes one of the custom hues picked
     * from its id, so it keeps the same color across restarts and edits.
     */
    fun categoryColor(category: DownloadCategory): Color =
        category.color?.let { Color(it) }
            ?: UIManager.getColor("JDM.category.${category.id}")
            ?: UIManager.getColor("JDM.category.custom${Math.floorMod(category.id.hashCode(), CUSTOM_HUES) + 1}")
            ?: sidebarIcon
}
