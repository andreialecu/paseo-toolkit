# Large HTML Preview

Opens HTML files of any size in a file tab as a rendered page. Paseo's built-in preview passes the page through a data: URL, which Electron caps at 2 MiB, and the file tab refuses files over 50 MB. Generated reports with inlined data often exceed both. This panel loads the file from a blob: URL instead, so a 72 MB report renders in the tab.

The first time you open an .html or .htm file, Paseo asks which panel to use. Choose Large HTML Preview and tick "Don't ask me again" to keep it as the default.

The page runs in an iframe sandboxed with allow-scripts only, under the same Content Security Policy as Paseo's built-in preview. Inline scripts and styles run. Network requests and remote resources are blocked, and localStorage works in memory only. The plugin has no server code. It reads the file through Paseo and sends nothing anywhere.

Requires Paseo 0.21.5 or later. Desktop and web run the page's scripts. On iOS and Android the page renders as static HTML in Paseo's document viewer, which keeps JavaScript off, so charts drawn by scripts stay empty. The whole file is held in memory while the tab is open.
