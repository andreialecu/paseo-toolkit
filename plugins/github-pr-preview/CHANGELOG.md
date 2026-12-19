# Changelog

## 1.0.0 (2026-12-19)


### Features

* **github-pr-preview:** preview GitHub issues and pull requests in chat and the workspace sidebar ([847dbcc](https://github.com/andreialecu/paseo-toolkit/commit/847dbcc09095583c3ef5d5e24a830eb0a406c19e))


### Bug Fixes

* **github-pr-preview:** preserve unrelated tooltips and expire cached previews ([655ddb9](https://github.com/andreialecu/paseo-toolkit/commit/655ddb920c2156734f4a445d0a76b08fc9848848))

## Local preview · December 2026

Before the first public release, the local preview introduced GitHub pull request and issue cards in chat and PR cards in the workspace sidebar.

- Show a loading card on the first hover and discard late responses when the pointer leaves.
- Keep the status and number visible on narrow screens.
- Follow Paseo’s active theme when it differs from the system theme.
