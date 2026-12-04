"""Read-only preflight for an explicitly authorized OurProClub export.

This is DOKDO FC's proposed normalized input format, NOT an OurProClub API.
No network requests, credentials, Discord automation or archive writes.
Use only after written permission covering the input and its intended reuse.
Run: python tools/ourproclub_preflight.py /path/to/normalized-export.json
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CLUB_ID = 331042
PLATFORM = "common-gen5"
COUNTERS = ("gamesPlayed", "wins", "ties", "losses", "goals", "goalsAgainst")
PLAYER_COUNTERS = ("gamesPlayed", "goals", "assists")
MATCH_TYPES = {"leagueMatch", "friendlyMatch", "playoffMatch"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def nonnegative_int(value):
    return type(value) is int and value >= 0


def stamp(value):
    require(isinstance(value, str), "Missing observation timestamp")
    result = datetime.fromisoformat(value.replace("Z", "+00:00"))
    require(result.tzinfo is not None, "Timestamp must include timezone")
    require(result <= datetime.now(timezone.utc), "Timestamp is in the future")
    return result


def match_key(row):
    require(isinstance(row, dict), "Invalid match row")
    require(row.get("matchType") in MATCH_TYPES, "Unknown match type")
    value = row.get("matchId")
    require(type(value) in (str, int) and str(value).strip(), "Missing stable match ID")
    return row["matchType"], str(value)


def validate(candidate, archived):
    require(isinstance(candidate, dict), "Invalid export")
    require(candidate.get("source") == "OurProClub", "Unexpected source")
    for doc in (candidate, archived):
        require(doc.get("clubId") == CLUB_ID, "Wrong club")
        require(doc.get("platform") == PLATFORM, "Wrong platform")
    stamp(candidate.get("observedAt"))
    require(isinstance(candidate.get("permissionReference"), str)
            and candidate["permissionReference"].strip(), "Written permission reference required")
    # A reference is not proof; the operator must independently check its scope.
    warnings = []
    totals = candidate.get("overall")
    delta = {}
    if totals is not None:
        require(isinstance(totals, dict), "Invalid overall snapshot")
        require(totals.get("clubId", CLUB_ID) == CLUB_ID, "Wrong overall club")
        for field in COUNTERS:
            require(nonnegative_int(totals.get(field)), "Invalid counter: " + field)
            old = archived.get("overall", {}).get(field)
            if nonnegative_int(old):
                delta[field] = totals[field] - old
                if delta[field] < 0:
                    warnings.append("Overall regression: " + field)
        require(totals["gamesPlayed"] == totals["wins"] + totals["ties"] + totals["losses"],
                "Overall match counts do not reconcile")
    members = candidate.get("members", [])
    require(isinstance(members, list), "Invalid members")
    old_members = {str(m.get("name", "")).casefold(): m
                   for m in archived.get("members", []) if isinstance(m, dict)}
    names = set()
    for member in members:
        require(isinstance(member, dict), "Invalid member")
        require(isinstance(member.get("name"), str) and member["name"].strip(),
                "EA member identifier required")
        name = member["name"].strip().casefold()
        require(name not in names, "Duplicate member: " + name)
        names.add(name)
        for field in PLAYER_COUNTERS:
            if field not in member:
                warnings.append("Missing member counter: " + name + "/" + field)
                continue
            require(nonnegative_int(member[field]), "Invalid member counter: " + field)
            old = old_members.get(name, {}).get(field)
            if nonnegative_int(old) and member[field] < old:
                warnings.append("Member regression: " + name + "/" + field)
        if name not in old_members:
            warnings.append("Unmatched member identifier: " + name)
    rows = candidate.get("matches", [])
    require(isinstance(rows, list), "Invalid matches")
    keys = [match_key(row) for row in rows]
    require(len(keys) == len(set(keys)), "Duplicate match IDs in input")
    old_keys = {match_key(row) for row in archived.get("matches", [])}
    require(totals is not None or bool(members) or bool(rows), "No usable records")
    return {
        "mode": "read-only",
        "eligibleForAutomaticPublish": False,
        "permissionVerified": False,
        "clubId": CLUB_ID,
        "overallDelta": delta,
        "memberRows": len(members),
        "missingArchivedMembers": len(set(old_members) - names) if "members" in candidate else None,
        "newMatchIds": len(set(keys) - old_keys),
        "existingMatchIds": len(set(keys) & old_keys),
        "warnings": warnings,
        "note": "No changes written. Verify permission, timestamps, roster, match contents and history before any merge."
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    try:
        candidate = json.loads(args.export.read_text(encoding="utf-8"))
        archived = json.loads((ROOT / "data/dashboard.json").read_text(encoding="utf-8"))
        report = validate(candidate, archived)
    except (ValueError, OSError, TypeError, KeyError) as exc:
        parser.exit(2, f"Rejected: {exc}\n")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 1 if report["warnings"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
