# DOKDO FC — rights, privacy and Google Play release review

Review date: 2026-11-12 (KST). This is an engineering risk review, not a legal opinion or confirmation of licensing.

## Required before the public Android release

1. **EA data access and redistribution permission — unresolved / high.** The repository previously called undocumented EA Clubs endpoints through the unofficial MIT-licensed `fc-clubs-api` library. The library's MIT license covers the client's code only, not EA's backend data or authorization to collect and republish it. EA User Agreement and Content Policy restrict unauthorized access/extraction. EA's July 2026 official Community API announcement concerned selected approved sites and initially Ultimate Team account data; it does not certify this Clubs feed. Obtain permission covering the actual endpoints, automated collection frequency, archived/season stats and public re-use, or replace with a licensed or voluntarily supplied source. The club owner elected to resume a **best-effort 5-minute collector** while EA's answer is pending. **This does not resolve the high risk or establish permission**; pause immediately if EA refuses, the site is challenged, or the source restricts access. Set repository variable `DFC_PAUSE_COLLECTION=true` to stop further scheduled collector runs.
2. **Gamer tags and privacy rights — unresolved / high.** Team and opponent pseudonyms, performance and disciplinary records could identify people. Confirm member permissions, set up an accessible private contact and a way to suppress/remove archived data and Git history as reasonably possible. The current data is publicly committed to Git and may have been cloned; hiding a webpage is not full deletion.
3. **Developer identity and privacy contact — unresolved / medium.** Google Play requires a published, accurate privacy policy and contact mechanism. The site publishes bilingual privacy.html and legal.html, but the operator must provide a functioning private email or equivalent personal-data contact before Play submission. Do not submit placeholder details.
4. **DFC crest and banner ownership — confirm / medium.** These SVG files are self-contained club artwork in this repository, not EA logos. Confirm creator permission/rights and uniqueness. Never copy EA FC logos, game art, players' portraits, branded opponent crests or stadium screenshots without permission.
5. **App metadata and privacy/Data safety — confirm / medium.** Publish as `DOKDO FC`, independent fan statistics, without official-EA framing. Do not claim direct EA partnership or live authorised feed. Declare any third-party requests, analytics, cookies, board login and notifications accurately. Native app should ask only for INTERNET; no location, contacts, media, microphone or device identifiers.

## Changes applied to the current website

- Added persistent non-affiliation and rights-review wording, plus accessible bilingual legal and privacy pages linked from the home and archived pages.
- Removed hot-linked EA/opponent emblems from the current dashboard, replacing them with generated neutral initials.
- Removed the game trademark from the DFC-designed social banner and main home/app manifest titles.
- Updated the site to disclose unofficial 5-minute best-effort refreshing and unresolved EA authorization.
- The EA collector was originally held behind an authorization variable; following the owner's explicit 2026-11-12 request, the refresh was set to 5 minutes and a separate `DFC_PAUSE_COLLECTION` emergency stop was provided. Previously collected data remains intact. This is not legal approval.
- Documented GitHub Pages hosting, GitHub issue board, third-party fonts on archived page, disabled OneSignal configuration, retention and requests to review gamer-tag exposure.

## Must not claim

- That an independent DFC disclaimer grants the right to collect or republish EA data.
- That the official EA FC Community API authorizes Pro Clubs access, absent written proof.
- That HTTPS, Play Protect or a free app guarantees there are zero legal or security risks.
- That consent of one team owner automatically covers every teammate or opposing player's personally identifiable information.
- That stopping new data collection clears all already-published or previously-cloned archived statistics.

## External references

- [EA Content Policy](https://help.ea.com/en/articles/security-and-rules/ea-content-policy/)
- [EA User Agreement](https://www.ea.com/legal/user-agreement)
- [EA FC Community API announcement (July 2026)](https://www.ea.com/games/ea-sports-fc/news/pitch-notes-fc26-community-api-update)
- [Python unofficial API package](https://pypi.org/project/fc-clubs-api/)
- [Google Play User Data & Privacy Policy](https://support.google.com/googleplay/android-developer/answer/10144311)

## Follow-up ownership tasks

- Await written response to the EA Korea permission inquiries for both the website and possible Android app. Keep the independent non-commercial site under review, pause if EA prohibits access, and replace the source with an expressly licensed route if required.
- Ask club members about their public gamer tags; provide a private support email and process deletion/opt-out cases.
- Verify ownership of DFC SVG illustrations and any user-contributed text/images.
- Audit Google Play policy and create a signed Android App Bundle only after rights, support contact and data declarations are complete.

## 2026-12-07 — current operating controls (supersedes previous cadence)

- Direct automated EA collection suspended after HTTP 403; do not rotate hosts to circumvent restrictions. 15-minute scheduler alone is not a licensed data supply. No new publishing from a disputed source until reviewed. Historical EA-derived records still require a separate retention/publication rights review.
- Independent analytics: no radar/hexagon chart imitation, external artwork, code, text or copied interface. Use own typography, horizontal metric tracks, observed values, explicit sample sizes and missing data. Do not launch expanded player profiling until publication basis and privacy risks are reviewed, especially former members and opponents.
- Rights requests: use public issues only to ask for a private route (no personal evidence). Confirm private operator contact before declaring a complete process. Log affected URL/record, minimal private verification, access basis, statutory deadline, action, and response; hold affected new publication; promptly assess public files and Git history, backups, caches and re-import suppression. Document outcomes privately. A disclaimer is not a license or immunity. Current public data may already have been cloned. No blanket deletion guarantee.
- Confirm source rights, asset licenses, lawful basis for identifiable players, retention, privacy contact and request handling before release; review after changes. This is a risk-control checklist, not a claim that all legal requirements are satisfied.

- Record Lab release: local computation from existing public archive only, no new upstream fetch or collection, no automatic player profiling list/ranking, user-selectable archived names (not current membership claims), local opt-in baseline and clear action, local PNG creation only. Existing data rights and personal-data publication basis remain unresolved; user-requested display does not itself establish consent from the player. No new third-party source, identity enrichment or opponent profiles. Review/limit affected display and data upon rights requests. Weekly personal awards, public share feed and expanded profiling require separate review.

- Visual play analysis: independently implemented charts calculated only from existing archived match-event fields; no third-party collection or copied graphics. Advanced pass direction and length partitions validate success/failure against stored event totals; unavailable or inconsistent rows excluded, sample counts shown. Zone recoveries/losses are event counts, not possession time, tracking or pass coordinates. Detailed player statistics remain partial archive observations, not cumulative career values. Unofficial event-label interpretation; further data collection/rights require separate review.
