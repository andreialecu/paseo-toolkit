# Large HTML Preview

Open an HTML file of any size in a [Paseo](https://paseo.sh) file tab and see the rendered page, with its scripts running. The page gets the same sandbox as Paseo's built-in preview.

**Paseo 0.21.5+** · Desktop, web, iOS and Android · Nothing leaves the machine · [Changelog](CHANGELOG.md)

## Motivation

Agents are good at writing self-contained HTML reports: a test coverage page, a profiler flame graph, a Playwright report, a data story with every row inlined as JSON so it opens without a server. These files grow fast. 300,000 table rows of 100 bytes each are already 30 MB of HTML.

Paseo's built-in HTML preview cannot open them. It hands the page to the iframe as a `data:` URL, and Electron refuses iframe navigations above 2 MiB of encoded URL. Because `encodeURIComponent` turns every `<`, `>`, quote and space into three characters or more, the real limit for a page with lots of markup is often under 1 MB. Above that, the tab shows "This file is too large to display". Above 50 MB the file tab refuses the file before the preview even tries, because Preview and Source share one size check meant for the code editor.

So the report the agent just made in this workspace opens only in a separate browser, outside the conversation that made it.

This plugin renders the same page from a `blob:` URL instead. A blob has no URL length cap, and the file's bytes go straight into it without being decoded into a JavaScript string. A 72 MB report with 800,000 rows opens in the tab.

The real fix belongs in Paseo: a blob URL for Preview, and a separate size limit for Source. Until that ships, this plugin fills the gap.

## Install

From the directory containing `paseo-plugin.json`, on the machine running the Paseo daemon:

```sh
paseo plugin add "$PWD"
paseo plugin ls html-preview
```

Keep the directory in place. Paseo loads the plugin from it, and no build step is needed.

## Use it

Open an `.html` or `.htm` file. Paseo opens its own preview first and asks once which panel you want. Choose **Large HTML Preview** and tick **Don't ask me again** to make it the default for that extension on this device. You can switch back at any time from **Open with** on the tab.

When the file changes on disk, the page reloads with the new version.

The bar above the page shows the file size and three buttons:

| Button | What it does |
| --- | --- |
| Reload | Runs the page again from scratch, scripts included |
| Open in browser | Opens the file in the default browser of the machine running the Paseo daemon |
| Show in folder | Shows the file in Finder, Explorer or the Linux file manager of that machine |

The last two run on the daemon host, so with a remote daemon they open there, not on your screen. Phones only get Reload.

## Security

Agent-written HTML is not trusted markup, so the plugin copies the policy of Paseo's built-in preview:

| Layer | Effect |
| --- | --- |
| iframe `sandbox="allow-scripts"` | Scripts run in an opaque origin. They cannot reach the Paseo app, its cookies or storage, or the top window. No popups, no downloads. |
| Content Security Policy | Inline scripts and styles run. `fetch`, XHR, WebSocket, remote scripts, images, fonts and form posts are refused. Images and fonts inlined as `data:` URLs still load. |
| Storage stand-in | `localStorage` and `sessionStorage` work in memory and are forgotten when the tab closes. |

The policy is placed before any of the page's own markup, so the page cannot opt out of it. As in Paseo's own preview, a page can still navigate itself, and no CSP directive prevents that.

On iOS and Android the page goes through Paseo's `HtmlFrame`, which adds its own CSP with no network, and turns storage, cookies and navigation off. Scripts run there too.

Open in browser and Show in folder call the plugin's daemon code. It accepts only an absolute path to an existing `.html` or `.htm` file, and runs `open`, `explorer.exe` or `xdg-open` with that path as an argument, never through a shell.

## Limits

- The whole file is read into memory and sent from the daemon to the app before it renders. Expect a short wait on large files, longer over a remote connection.
- Pages that load scripts or styles from a CDN will render without them. Inline them, or open the file in a browser.
- On iOS and Android the whole page goes to the WebView as text. Very large files can stay blank on a phone. The limit on phones has not been measured yet.

<details>
<summary>Local development</summary>

Use Node.js 24 and npm.

```sh
npm ci --ignore-scripts
npm run typecheck
npm run test:browser
```

The browser suite needs Google Chrome. It loads a 30 MB document through the same prologue and sandbox as the panel, and checks that scripts run, storage works in memory, and network requests are blocked.

</details>
