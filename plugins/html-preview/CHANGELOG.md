# Changelog

## Local preview · December 2026

Before the first public release, the local preview renders HTML files above the built-in preview's 2 MiB and 50 MB limits.

- Load the page from a blob: URL in a sandboxed iframe, under the built-in preview's Content Security Policy.
- Give pages an in-memory localStorage and sessionStorage.
- Run pages on iOS and Android through Paseo's HtmlFrame.
- Add a bar with the file size, Reload, Open in browser and Show in folder.
