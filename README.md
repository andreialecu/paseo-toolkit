# Paseo Toolkit

Independent plugins for [Paseo](https://paseo.sh). Each plugin has its own installation path, dependencies, changelog and release tags.

## [Next Prompt](plugins/next-prompt/README.md) · Local preview

See one suggested follow-up in an empty composer. **Tab** inserts it for editing. **Escape** dismisses it. Claude supplies its own prediction. Codex can use an optional temporary fork with one extra model turn.

**Paseo 0.21.5+** · macOS and Linux hosts · [Local testing and limitations](plugins/next-prompt/README.md#local-testing)

## [GitHub PR & Issue Preview](plugins/github-pr-preview/README.md)

Hover over a GitHub link in chat to read an issue or check a pull request. The PR number in the workspace sidebar opens the same preview.

[![Pull request and issue cards in Paseo's dark and light themes](plugins/github-pr-preview/assets/preview.png)](plugins/github-pr-preview/README.md)

**Paseo 0.21.5+** · Desktop and web · [Setup and permissions](plugins/github-pr-preview/README.md#install) · [Changelog](plugins/github-pr-preview/CHANGELOG.md)

## [Large HTML Preview](plugins/html-preview/README.md) · Local preview

Open an HTML file of any size in a file tab and see the rendered page. Paseo's own preview stops at 2 MiB, and the file tab refuses files over 50 MB. Generated reports with inlined data often exceed both. [Why](plugins/html-preview/README.md#motivation)

**Paseo 0.21.5+** · Desktop and web · [Security](plugins/html-preview/README.md#security) · [Changelog](plugins/html-preview/CHANGELOG.md)

## Install from GitHub

Enable plugins in Paseo settings. On the daemon host, sign in with [GitHub CLI](https://cli.github.com/) using `gh auth login` if needed. To install [version 1.0.0](https://github.com/andreialecu/paseo-toolkit/releases/tag/github-pr-preview-v1.0.0), run

```sh
paseo plugin install git:andreialecu/paseo-toolkit:plugins/github-pr-preview --ref github-pr-preview-v1.0.0
paseo plugin ls github-pr-preview
```

For another version, use its tag from [Releases](https://github.com/andreialecu/paseo-toolkit/releases).

## Install from a checkout

Enable plugins in Paseo settings. On the daemon host, authenticate [GitHub CLI](https://cli.github.com/) and run these commands from the repository root.

```sh
gh auth status --hostname github.com
paseo plugin add "$PWD/plugins/github-pr-preview"
paseo plugin ls github-pr-preview
```

Local installs load directly from the directory. Keep the checkout in place. The preview uses the host’s GitHub permissions, including access to private repositories.

## Develop a plugin

Use Node.js 24 and npm. Each directory in [plugins](plugins/) runs independently. No root install is needed.

```sh
node scripts/plugins.mjs
cd plugins/github-pr-preview
npm ci --ignore-scripts
npm run typecheck
npm test
```

See the [release guide](RELEASING.md) to add another plugin, review a release PR or install a specific Git tag.

[Contributing](CONTRIBUTING.md) · [Security and private reporting](SECURITY.md)

## License

[MIT](LICENSE) © 2026 Andrei Alecu
