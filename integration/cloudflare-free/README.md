# DOKDO FC — Cloudflare Workers Free preflight

This branch is an isolated diagnostic preparation, not a deployed data collector. The existing GitHub Pages URL and production branch are unchanged.

## Zero-cost rule
Use Workers Free only; do not enable Workers Paid, paid storage, paid domains, or automatic upgrades. No bindings, Cron Triggers, or public routes are configured. Free-plan exhaustion must result in a stopped task, not a purchase.

## Account setup required
Sign in at https://dash.cloudflare.com/ and choose Workers & Pages > Create application > Connect to GitHub. Authorize only insungmeta/dokdo-fc. Use worker name dokdo-fc-free-preflight, branch integration/cloudflare-free-preflight, root directory integration/cloudflare-free. Verify Workers Free before deploying. Keep non-production builds disabled. No API token should be pasted into chat or committed to Git.

## Diagnostic
The Worker is disabled by default and has no public route. Account owner must authorize any temporary diagnostic access and configure a secret DIAGNOSTIC_TOKEN securely. Only an ordinary fixed-target status-only request may be performed once for connectivity diagnosis, not to circumvent a source restriction. Disable immediately after the check. Do not retain or expose response bodies. No retry on 403, 429, timeout or redirects. A 200 response does not establish source permission or justify resuming automated collection. 

## Proposed later operation
15-minute match tick, 30-minute team/player tick, six-hour leaderboards; only with authorized data access, tested end-to-end ingestion and confirmed free-plan capacity. Do not change the existing GitHub EA denial lock. Data processing and verified archive merging remain in GitHub. The Worker must not automatically call blocked EA endpoints.

Official docs: https://developers.cloudflare.com/workers/platform/limits/
https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/
