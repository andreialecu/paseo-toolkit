# Large HTML Preview

Opens HTML files of any size in a file tab as a rendered page. Paseo's built-in preview passes the page through a data: URL, which Electron caps at 2 MiB, and the file tab refuses files over 50 MB. Generated reports with inlined data often exceed both. This panel loads the file from a blob: URL instead, so a 72 MB report renders in the tab.

The first time you open an .html or .htm file, Paseo asks which panel to use. Choose Large HTML Preview and tick "Don't ask me again" to keep it as the default.

The page runs in an iframe sandboxed with allow-scripts only, under the same Content Security Policy as Paseo's built-in preview. Inline scripts and styles run. Network requests and remote resources are blocked, and localStorage works in memory only. The plugin reads the file through Paseo and sends nothing anywhere.

A bar above the page shows the file size and has Reload, Open in browser and Show in folder. The last two run on the machine hosting the Paseo daemon, using open, explorer.exe or xdg-open, and accept only an existing .html or .htm file.

Requires Paseo 0.21.5 or later on desktop, web, iOS or Android. On phones the page runs in Paseo's HtmlFrame, under its own CSP, and very large files can stay blank. The whole file is held in memory while the tab is open.
