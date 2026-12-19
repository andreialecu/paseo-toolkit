# GitHub PR & Issue Preview

Pause on a github.com pull request or issue link in chat or the PR number on a workspace row. The card shows the author, branches, review decision, changed files, diff counts and a short description. Issues show the author, status, labels, description and comment count. Clicks still open the original link. Press Escape to dismiss.

Requires Paseo 0.21.5 or later on desktop or web. Install GitHub CLI on the machine running the daemon and sign in to github.com with an account that can read the repositories you want to preview.

Hovering or focusing a supported link sends the repository name and item number to GitHub through the host’s GitHub CLI. A sidebar lookup also reads the workspace’s linked PR. Everyone who can request previews on a shared host uses that host’s GitHub permissions, including private repository access.

The plugin keeps up to 80 previews in memory for one minute. It does not send chat messages to GitHub or change issues or pull requests. If a lookup fails, the original link still works.

The plugin depends on Paseo's rendered links and sidebar markup. Changes to those elements can require an update. Tested against the 0.21.5 SDK.
