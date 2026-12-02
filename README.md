# ServerHiderWork

A [BetterDiscord](https://betterdiscord.app/) plugin that adds a **Work Profile** to DevilBro's [ServerHider](https://github.com/mwittrien/BetterDiscordAddons/tree/master/Plugins/ServerHider).

Mark the servers, folders, channels and people that belong to work. Then turn on **Work Mode** and Discord shows only those. Everything else is hidden and muted until you turn Work Mode off.

All of the original ServerHider features (hiding servers and folders, the "only hide in Streamer Mode" option) still work.

## Install

1. Download [`ServerHiderWork.plugin.js`](ServerHiderWork.plugin.js).
2. Put it in your BetterDiscord plugins folder (Settings → Plugins → Open Plugins Folder).
3. Enable it. It needs DevilBro's [BDFDB library](https://github.com/mwittrien/BetterDiscordAddons/tree/master/Library). If you don't have it, the plugin offers to download it.

This plugin has a different name from the original, so you can keep it installed alongside ServerHider, and BDFDB's update check won't overwrite it with the original. Running both at once isn't recommended, though: they would both filter the server list.

## Building your Work Profile

Right-click any of these to add it to (or remove it from) the Work Profile:

| What | Where | Menu |
|---|---|---|
| Server or folder | server list | **Server Visibility** → Add Server/Folder to Work Profile |
| Channel or category | channel list | **Work Profile** → Add Channel/Category to Work Profile |
| Person | DM list, member list, a message | **Work Profile** → Add User to Work Profile |
| Group DM | DM list | **Work Profile** → Add Group DM to Work Profile |

You can also tick servers and folders in a list: **Manage Work Profile** in the server menu or the plugin settings.

How channels are handled:

- If you mark no channels in a work server, the whole server is shown.
- Once you mark at least one channel in a server, Work Mode shows only the marked channels there.
- Marking a category shows every channel in it.

## Work Mode

Turn it on or off with any of these:

- the briefcase button next to Mute/Deafen
- a global hotkey (set it in the plugin settings)
- **Turn Work Mode On/Off** in any of the right-click menus above

While Work Mode is on:

- **Server list:** only work servers and folders are shown.
- **Channel list:** in servers where you marked channels, only those channels are shown.
- **DMs:** only DMs with people in the Work Profile, plus group DMs you added, are shown.
- **Notifications from anything hidden are blocked:** desktop pop-ups, ping sounds, the ping counts on the server icons and the Home button, the taskbar badge, and the unread-DM icons.
- **Ctrl+K quick switcher:** hidden servers, channels and DMs are left out.
- **Hidden page open when Work Mode starts:** Discord switches to the Friends page.

Work Mode stays on after a Discord restart.

## Settings

| Setting | Default |
|---|---|
| Only hide hidden Servers in Streamer Mode (original ServerHider option) | off |
| Show Work Mode button by Mute/Deafen | on |
| Leave non-work server when Work Mode turns on | on |
| Work Mode: mute notifications and pings from hidden servers/channels | on |
| Work Mode: only show DMs with people in the Work Profile | on |
| Show a toast when Work Mode changes | on |

The settings also have the global hotkey, **Manage Work Profile**, **Clear Work Profile** and **Unhide all Servers/Folders**.

## Limitations

- **Phone notifications:** push notifications on your phone come from Discord's servers, so this plugin can't block them.
- **Friends page:** the Friends list and message requests are not filtered.
- **Empty Work Profile:** Work Mode won't turn on. If the profile has servers but no people, Work Mode hides all DMs. You can turn that off with "only show DMs with people in the Work Profile".
- **Group DMs:** filtering them uses the same code as one-on-one DMs but hasn't been tested as much.
- **Discord updates:** the notification filter finds Discord's internal "should this notify" function by looking for specific code in it. If a Discord update changes that code, the plugin logs a warning and falls back to filtering only desktop pop-ups.

## Changes from ServerHider 6.3.4

- Added the Work Profile (servers, folders, channels, categories, users and group DMs) and Work Mode, with a button, hotkey, right-click menus and a management window.
- Added muting of notifications, ping counts, the taskbar badge and unread markers for anything hidden in Work Mode.
- Added DM filtering and quick-switcher filtering in Work Mode.
- Changed how ping badges of hidden servers are zeroed. The original wrote zeros into Discord's internal read-state objects. This version shows zeros through a read-only overlay, so the real counts come back when a server is shown again.
- Renamed the plugin to `ServerHiderWork` and removed the update URL, so it isn't replaced by the original.

## Credits and license

Based on [ServerHider](https://github.com/mwittrien/BetterDiscordAddons/tree/master/Plugins/ServerHider) by [DevilBro (mwittrien)](https://github.com/mwittrien). Licensed under the [GNU General Public License v2.0](LICENSE), the same license as the original.

Client mods like BetterDiscord are against Discord's Terms of Service. Use at your own risk.
