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
