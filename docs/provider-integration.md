# Provider review core — DOKDO FC

Offline candidate merge for existing archived matches and explicitly verified new matches. No remote fetches or production archive writes. The prior OurProClub branch is the starting point.

- OurProClub: club-manager-submitted records only, based on reported operator permission, with verified equivalent definitions.
- Team-owned: club-manager-submitted own factual records only.
- FCClub.gg and ProClubsTracker: disabled until explicit permission and supported access terms are verified.
- EA direct: existing collector remains separately suspended.

Input: clubId 331042, platform common-gen5, source, acquisition "club-manager-submitted", approvedForPublication true, statDefinitionsVerified true, permissionReference (private reference, not a secret), observedAt ISO timestamp, matches array with exact matchType, matchId, opponentName, goals, goalsAgainst and known playerId/name plus explicitly observed supported fields. Verify equivalent definitions and identities before submitting. No inferred zeros, IDs, scores or timestamps. Review assertions are not automatic proof of accuracy or permission.

Run: node tools/provider_review.mjs input.json new-candidate.json

Output: review-only new JSON outside production data directory. Existing match IDs, score, opponent and player identity are cross-checked; conflicts are rejected; missing fields only are filled. Source provenance is retained. Cumulative totals, current roster and production history stay unchanged.

New match import requires allowNewMatches=true, independently checked matchIdentityVerified=true, actual ISO match timestamp, exact opponentId, score, explicit dnf=false and matching result. Review-only; DNF/unknown completion and probable legacy duplicates are rejected. Summary-only rows retain empty player arrays, never inferred zero statistics. Existing totals remain untouched; verification flags are reviewer attestations, not proof.

Future work: provider-specific mappings, current division/rating and cumulative snapshots, actual supported APIs after permission, separate review and deployment. No credentials in code, no automatic Discord harvesting, no access-control bypass, no paid services. Missing fields remain unknown.

## Aggregate snapshot review
Set kind to aggregate-snapshots and supply snapshots for overall (gamesPlayed, wins, ties, losses, goals, goalsAgainst), rating (skillRating), division (currentDivision, EA raw 1–6), memberTotals (gamesPlayed, goals, assists) or memberRating (averageRating and ratingAve). Each group requires exact reviewed existing baseline values, independently verified baselineAsOf and upstream asOf timestamps, equivalent season/scope, and explicit review attestations. Observation time is not upstream freshness. Existing player identity must be checked; ambiguous or unknown players are rejected. Older or conflicting observations, decreases in cumulative counts, and incomplete groups are rejected. No automatic roster removal, no match-derived increments, no live publication. Additional statistic mappings require separate verification. Review flags are attestations, not independent evidence. Production data remains untouched.

## Guarded publication
The manual Publish reviewed provider records workflow defaults to preview. Submit only normalized public facts (workflow inputs may be visible; do not supply secrets, screenshots, chat, or private evidence). Inspect the preview manifest and candidate archives. After confirming permissions and values, dispatch with publish=true, the identical submission, and both SHA256 hashes. It revalidates the current archives, requires exact hashes, rejects concurrent main changes, commits only dashboard/history and deploys Pages. No EA requests or EA status changes. No scheduled provider fetching. The public history appends the source observation and actual rating timestamp where applicable; previous rating trend is cleared if it is no longer valid. If Pages deployment fails after commit, data remains saved on main; rerun the standard permitted publication workflow. Full real publication requires an actual reviewed submission; synthetic CI is not a live deployment test.

## Read-only archive audit
Run `python tools/audit_archive.py --strict` or the DOKDO FC archive audit workflow (daily nominal 10:23 KST; GitHub may delay it). JSON reports are retained as Actions artifacts for seven days. Hard integrity failures include duplicate match keys, missing historical match keys, invalid scores, contradictory non-DNF results, duplicate member names, and inconsistent WDL. Missing fields, total-count differences, possible recent matches and provider discrepancies are review flags, not proof of loss or permission to overwrite. Relative times and opponent names do not prove match identity. Roster counts do not identify current members. The audit does not fetch external data or change archives.
