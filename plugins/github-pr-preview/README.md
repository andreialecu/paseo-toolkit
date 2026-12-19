# GitHub PR & Issue Preview

Hover over a GitHub link in [Paseo](https://paseo.sh) to see what changed, whether a PR was approved, or how to reproduce a bug. Stay in the conversation until you need the full page.

**Requires [GitHub CLI](https://cli.github.com/) (`gh`) installed and signed in on the Paseo daemon host**, even for public repositories. Without it, links still open but previews are unavailable.

![A merged pull request in Paseo’s dark theme and the open issue it fixes in the light theme, shown with sample data](assets/preview.png)

**Paseo 0.21.5+** · Desktop and web · GitHub.com · Read-only GitHub access · [Changelog](CHANGELOG.md)

## Install

Run these commands as the user running the Paseo daemon. If you connect to a remote host, run them there.

1. [Install GitHub CLI](https://cli.github.com/) if needed, then check which GitHub account the host uses.

   ```sh
   gh --version
   gh auth status --hostname github.com
   ```

   If you need to sign in, run `gh auth login --hostname github.com`. The plugin uses that account for both public and private repositories.

2. From the directory containing `paseo-plugin.json`, install the plugin and check that its status is `running`.

   ```sh
   paseo plugin add "$PWD"
   paseo plugin ls github-pr-preview
   ```

   Keep this directory in place. Paseo loads the plugin from it. No build step is required for a local install.

## Try it in chat

Paste this into a Paseo conversation to get two clickable links.

```text
Show these as Markdown links:
https://github.com/getpaseo/paseo/pull/13322
https://github.com/getpaseo/paseo/issues/14002
```

Hover over a link or focus it with the keyboard. The card appears after a short pause and fills in as GitHub responds. Press **Esc** to dismiss it. Clicking still opens the original destination, including a specific file or comment.

| Where | What you can preview |
| --- | --- |
| Pull request link in chat | State, author, review decision, source and target branches, description, labels, files changed, and lines added or removed |
| Issue link in chat | State, author, description, labels, and comment count |
| PR number in the original workspace sidebar | The pull request associated with that workspace on the plugin’s host |

Cards follow the active Paseo theme. A plain number such as `#42` works only when Paseo renders it as a GitHub link. GitHub Enterprise Server domains and native mobile apps are currently unsupported.

## Access and privacy

The plugin sends the repository and item number to GitHub through `gh` when you hover or focus a supported link. For a sidebar badge, it first reads the workspace’s linked PR from Paseo. It does not send chat messages to GitHub or make changes to issues or pull requests.

The host caches up to 80 results in memory and reuses them for one minute. **On shared hosts, previews use the daemon’s GitHub account.** Enable the plugin only where everyone who can request previews should have that access.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The loading card disappears | Run `gh pr view URL` or `gh issue view URL` on the daemon host with the same link. Check that the daemon can find `gh` on its path. |
| Public links work, private links don’t | Check the active account with `gh auth status` and confirm it can read that repository. |
| Chat works, the sidebar doesn’t | Hover over the PR number in Paseo’s original sidebar. The workspace must have a linked PR on the same host. |
| Previews stopped after a Paseo update | Check `paseo plugin logs github-pr-preview`. The plugin relies on the structure of rendered links and workspace rows, which can change between releases. |

<details>
<summary>Local development</summary>

Using Node.js 24, install the development dependencies, check the TypeScript sources, and reload just this plugin.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run test:browser
paseo plugin reload github-pr-preview
```

The browser tests use Google Chrome and simulated GitHub responses. They do not need a GitHub account or a running daemon.

The [web client](client/web.ts) handles hover, focus and positioning. The [target resolver](client/target.ts) maps a sidebar badge to a workspace PR. The [server](server/read.ts) runs GitHub CLI and returns the fields defined in the [shared contract](shared/preview.ts).

To check a UI change, try both links above and a sidebar PR. Switch themes with a card open, then try a narrow window and a long repository name. The state and number should stay on one line.

</details>

## License

[MIT](LICENSE) © 2026 Andrei Alecu
