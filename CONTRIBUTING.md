# Contributing to Paseo Toolkit

Each plugin should work when installed from its own directory. Keep runtime code and assets inside that directory. See [Adding a plugin](RELEASING.md#add-a-plugin) for the release configuration.

## Before opening a pull request

Use Node.js 24 and npm. From the repository root, verify the plugin list, then run checks in the plugin you changed.

```sh
node scripts/plugins.mjs
cd plugins/github-pr-preview
npm ci --ignore-scripts
npm run typecheck
npm test --if-present
npm run test:browser --if-present
node ../../scripts/check-package.mjs
npm audit --omit=dev --audit-level=high
```

The package check compares the files Git tracks with the npm package. Stage new files before running it. The preview browser suite uses Google Chrome and fixtures, so it can run without a GitHub token. The live plugin uses the daemon’s account. Use public or synthetic data for screenshots and test cases.

For UI changes, show the result in light and dark themes. For a bug fix, include a test that would have caught the bug. Describe any new file access, subprocesses or network destinations in the plugin overview. Keep credentials, private URLs and chat logs out of examples and bug reports.

Use a [Conventional Commit](RELEASING.md#day-to-day-changes) for the squash title. Release Please owns version bumps and published changelog entries.

## Dependency updates

Dependabot checks weekly. Keep Node types on the minimum supported Node major (22).
Review React, React Native and their types against the Paseo host before moving to a new minor.

For GitHub PR & Issue Preview, a successful Plugins run can squash-merge a signed,
single-commit Dependabot PR based on current main. Only direct patch bumps to
TypeScript, Node types, esbuild and Playwright Core qualify. Transitive dependencies
may change in the generated lockfile. Other updates require manual review.
The merge job reads package data without running PR code. If main has advanced,
rebase the PR and let CI run again.
