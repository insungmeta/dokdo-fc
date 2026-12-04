# DOKDO FC — OurProClub integration
## Permission record (2026-12-04)
Based on the club manager's screenshot of Franky's reply in the OurProClub support Discord, at approximately 15:58 Korea time:
- A future API will be free for non-commercial club websites.
- Detailed match statistics are planned; current division and skill rating are uncertain, and full player totals are unlikely but possible.
- Free automatic results end after 45 minutes without a new match; users may restart them.
- The operator expressly allowed the club to use data it receives from OurProClub in its own Discord server, in response to a question about automatic website updates with attribution.

This is permission from OurProClub, not a blanket authorization from EA or Discord. Retain the original permission screenshot privately; do not publish Discord messages, IDs, account credentials or raw chat logs. Credit OurProClub (https://ourproclub.app/) for records sourced from it.

## Staged operation
1. Keep /automode enabled while playing; use /matches after sessions to recover omissions (maximum 10 per match type).
2. Accept club-manager-submitted factual match and player statistics only. No automatic harvesting, self-bots, automatic slash-command invocation, channel-wide scraping, or access-control bypass. Discord Developer Policy sections 15 and 20 apply: https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy
3. Validate normalized, explicitly submitted data using tools/ourproclub_preflight.py. Validate match details against stable existing match IDs, source timestamps and confirmed player identities. Never infer a missing match ID, player ID, score or statistic.
4. Keep old records, and do not increment cumulative counters from match rows already covered by an existing aggregate. Distinguish source timestamps from publish timestamps. Current roster, division, rating and total player stats may be independently stale.
5. Test any supported, user-initiated Discord app integration in a dedicated channel after checking applicable Discord terms, access and external disclosure conditions. Do not enable automated message harvesting. Use only the permissions necessary and keep secrets in GitHub Actions secrets, never in source or chat.
6. Once the official OurProClub API is released and its actual terms and schema are verified, implement a rate-limited hourly adapter. Keep EA collection suspended while authorization/403 persists. No paid services.
7. Test on a separate branch; merge only after validating archive integrity, consent/publication scope, provenance and UI. Missing data stays unknown. Do not claim the site is current without fresh verified values.
