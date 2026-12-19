# GitHub PR & Issue Preview

Pause on a github.com pull request or issue link in chat or the PR number on a workspace row. The card shows the author, branches, review decision, changed files, diff counts and a short description. Issues show the author, status, labels, description and comment count. Clicks still open the original link. Press Escape to dismiss.

Desktop and web only. Uses the host's GitHub CLI account. The plugin reads GitHub details on demand, caches up to 80 results in process memory for reuse for one minute and makes no GitHub changes. When access fails, the original Paseo behavior remains available.

The plugin depends on Paseo's rendered links and sidebar markup. Changes to those elements can require an update. Tested against the 0.21.5 SDK.
