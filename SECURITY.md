# Security

Paseo plugins run trusted code on the daemon host and in the client. Review the source and install a specific release tag on shared hosts. See each plugin’s overview for its external services and permission model.

GitHub PR & Issue Preview uses the daemon’s GitHub CLI account. Only enable it where everyone with access to previews can be trusted with that account’s repository visibility. Prefer an account with the minimum repository access needed. If access changes, reload the plugin to clear its in-memory previews immediately.

## Reporting a vulnerability

Use **Security → Report a vulnerability** on GitHub if private reporting is enabled. Otherwise, ask a maintainer for a private channel without disclosing sensitive details in a public issue. Include the affected plugin, release tag or commit, Paseo version and a minimal reproduction using sample data. Never include tokens, private repository contents or raw chat logs.
