# Releasing a Paseo plugin

[The workflow](.github/workflows/plugins.yml) checks every plugin and runs [Release Please](https://github.com/googleapis/release-please-action) on successful pushes to `main`. Each plugin gets a separate pull request, changelog, Git tag and GitHub Release. The workflow never publishes to npm or submits a listing to Paseo.

## First push

1. Create an empty GitHub repository for this directory only. Use `main` as its default branch.
2. In **Settings → Actions → General → Workflow permissions**, enable **Allow GitHub Actions to create and approve pull requests**. The workflow uses the built-in token. Only the release job requests write permissions. A maintainer still reviews and merges the PR.
3. Push the local history. If the first run predates the permissions change, rerun **Actions → Plugins → Run workflow** on `main`.
4. Check the first release PR. The initial version is **1.0.0**. Until that PR merges, `0.0.0` is the local baseline.

## Day-to-day changes

Keep the commit that lands on `main` in [Conventional Commits](https://www.conventionalcommits.org/) format. With squash merges, use the PR title as the commit subject. Release Please assigns changes by file path. The scope helps people reading the history.

| Commit on main | Change after 1.0.0 |
| --- | --- |
| `fix(github-pr-preview): keep the status on one line` | 1.0.1 |
| `feat(github-pr-preview): preview linked issues` | 1.1.0 |
| `feat(github-pr-preview)!: require a newer Paseo SDK` | 2.0.0 |

A release PR collects changes until you merge it. Review its notes and the updated plugin package, lockfile and root version manifest. Keep the generated branch, title, labels and release headings intact. If GitHub asks for approval to run checks on a bot-created PR, approve the checks after reviewing the diff.

After the release PR merges, the next successful run on `main` creates the plugin tag and GitHub Release. For example, the first preview tag is `github-pr-preview-v1.0.0`. Verify the tag points to the merged commit. If the job fails, fix the cause and rerun it on `main` before creating any tags manually.

## Install a published version

Once the repository and tag exist, substitute the actual owner and repository below. The Git path selects just one plugin.

```sh
paseo plugin add git:OWNER/REPOSITORY:plugins/github-pr-preview --ref github-pr-preview-v1.0.0
```

Test that exact revision on a clean host. For the [Paseo registry](https://paseo.sh/docs/plugins/publishing.md), submit the public GitHub folder URL at that tag through the [submission form](https://github.com/getpaseo/plugins/issues/new?template=submit-plugin.yml). Registry review is separate from making a GitHub Release.

## Add a plugin

1. From the root, run `paseo plugin init "$PWD/plugins/my-plugin"`. Keep its manifest ID, directory name and release component identical. Use lowercase letters, digits and hyphens.
2. Inside the plugin, write the README, overview and local preview notes in `CHANGELOG.md`. Include the interface images referenced by the manifest. Copy the root LICENSE into the plugin and set `"license": "MIT"` in package.json. Set the package version to `0.0.0`, then run `npm install --ignore-scripts` and commit the plugin's own lockfile. Provide a `typecheck` script and a `test` script for automated tests. Add a `test:browser` script for UI regressions. Include README.md, OVERVIEW.md, CHANGELOG.md, runtime sources and media in the npm package. Keep all runtime imports inside the plugin or use Paseo's host libraries.
3. Add `"plugins/my-plugin": { "component": "my-plugin" }` under `packages` in [release-please-config.json](release-please-config.json). Add `"plugins/my-plugin": "0.0.0"` to [.release-please-manifest.json](.release-please-manifest.json).
4. Link the plugin from the root README. Run `node scripts/plugins.mjs` at the root and run the checks in the plugin directory. The CI matrix discovers the folder automatically.
5. Land the first plugin changes with a `feat(my-plugin): ...` commit. Subsequent versions are maintained by Release Please.
