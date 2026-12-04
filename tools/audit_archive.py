"""Read-only archive audit. No network requests or production writes."""
import argparse
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {"goals":"goals", "assists":"assists", "passes":"passesMade",
          "tackles":"tacklesMade", "rating":"ratingAve", "redCards":"redCards"}
DETAIL_FIELDS = ("goals","assists","rating","position","passesMade","passAttempts",
                 "tacklesMade","tackleAttempts","saves","shots","playerId","secondsPlayed")

def norm(value):
    return str(value or "").strip().casefold()

def key(match):
    return (match.get("matchType"), str(match.get("matchId")))

def stamp(value):
    try:
        if isinstance(value, (int,float)):
            return datetime.fromtimestamp(value / 1000 if value > 1e12 else value, timezone.utc)
        dt = datetime.fromisoformat(value.replace("Z","+00:00"))
        return dt if dt.tzinfo else None
    except (ValueError, TypeError, AttributeError, OverflowError, OSError):
        return None

def audit(d, h, status, observation=None):
    for obj in (d,h):
        if obj.get("clubId") != 331042 or obj.get("platform") != "common-gen5":
            raise ValueError("Archive identity mismatch")
    if status.get("clubId") != 331042:
        raise ValueError("Status identity mismatch")
    if not all(isinstance(obj, list) for obj in (d.get("matches"),d.get("members"),h.get("changes"))):
        raise ValueError("Invalid archive lists")
    ms, members = d["matches"],d["members"]
    keys = Counter(key(m) for m in ms)
    duplicates = [list(k) for k,n in keys.items() if n>1]
    historical = {key(m) for c in h["changes"] for m in c.get("matches",[]) if m.get("matchId")}
    missing_history = sorted(historical-set(keys),key=str)
    names = Counter(norm(p.get("name")) for p in members)
    member_map = {norm(p.get("name")):p for p in members if names[norm(p.get("name"))]==1}
    detail_gaps=[]; groups={}; invalid_scores=[]; inconsistent=[]
    for m in ms:
        g=groups.setdefault(str(m.get("matchType")),{"matches":0,"bothRosters":0,"timestampMissing":0})
        g["matches"]+=1
        reasons=[]
        for field in ("players","opponentPlayers"):
            if not m.get(field): reasons.append(field)
        if m.get("players") and m.get("opponentPlayers"): g["bothRosters"]+=1
        if not stamp(m.get("timestamp")):
            reasons.append("timestamp");g["timestampMissing"]+=1
        if not m.get("matchId"): reasons.append("matchId")
        if not m.get("opponentId"): reasons.append("opponentId")
        if "dnf" not in m or m["dnf"] is None: reasons.append("dnf")
        if reasons: detail_gaps.append({"matchId":m.get("matchId"),"type":m.get("matchType"),"opponent":m.get("opponentName"),"missing":reasons})
        a,b=m.get("goals"),m.get("goalsAgainst")
        if not all(type(v) is int and v>=0 for v in (a,b)): invalid_scores.append(list(key(m)))
        elif m.get("dnf") is False and m.get("result") != ("win" if a>b else "loss" if a<b else "draw"):
            inconsistent.append(list(key(m)))
    players=[p for m in ms for p in (m.get("players") or [])]
    overall=d.get("overall") or {}
    totals=[overall.get(f) for f in ("gamesPlayed","wins","ties","losses")]
    wdl_ok=all(type(v) is int and v>=0 for v in totals) and totals[0]==sum(totals[1:])
    report={"schemaVersion":1,"mode":"read-only","matchCount":len(ms),"overallGamesPlayed":overall.get("gamesPlayed"),
            "countDifferenceNotVerifiedMissing":overall["gamesPlayed"]-len(ms) if type(overall.get("gamesPlayed")) is int else None,
            "byType":groups,"detailGaps":detail_gaps,"duplicateMatchKeys":duplicates,"invalidScores":invalid_scores,
            "scoreResultConflicts":inconsistent,"historyEntries":len(h["changes"]),
            "historicalMatchKeysMissing": [list(k) for k in missing_history],
            "memberCount":len(members),"zeroAppearanceMembers":sum(p.get("gamesPlayed")==0 for p in members),
            "duplicateMemberNames":[n for n,c in names.items() if n and c>1],
            "membersWithoutId":sum(not p.get("playerId") for p in members),
            "memberFieldGaps":{f:sum(p.get(f) is None for p in members) for f in ("gamesPlayed","goals","assists","ratingAve","passesMade","tacklesMade","passSuccessRate","tackleSuccessRate")},
            "playerMatchRows":len(players),"playerMatchFieldGaps":{f:sum(p.get(f) is None for p in players) for f in DETAIL_FIELDS},
            "overallWdlConsistent":wdl_ok,"currentDivisionRaw":(d.get("league") or {}).get("currentDivision"),
            "skillRating":overall.get("skillRating"),"eaLastSuccess":status.get("lastSuccess"),
            "ea403Sources":[k for k,v in status.get("sources",{}).items() if "403" in str(v.get("error") or "")],
            "comparison":None}
    if observation is not None:
        if observation.get("clubId")!=331042 or observation.get("platform")!="common-gen5" or observation.get("source")!="OurProClub":
            raise ValueError("Observation identity mismatch")
        # Relative hours are not exact kickoff times. Search the latest archive rows
        # only for plausible candidates; never match by name alone or fabricate IDs.
        leagues=[m for m in ms if m.get("matchType")=="leagueMatch"]
        def order(m):
            dt=stamp(m.get("timestamp"))
            # verifiedOn is a review date, not an actual kickoff time.
            dt=dt or stamp(str(m.get("verifiedOn",""))+"T00:00:00+09:00")
            return (dt.timestamp() if dt else 0,-(m.get("sourceOrder") or 0))
        recent=sorted(leagues,key=order,reverse=True)[:15]
        obs_time=stamp(observation.get("observedAt"))
        result_map={"w":"win","d":"draw","l":"loss"}
        checks=[]
        for row in observation.get("recentLeagueMatches",[]):
            candidates=[m for m in recent if norm(m.get("opponentName"))==norm(row.get("opponent")) and m.get("result")==result_map.get(row.get("result"))]
            # If a match has a real date, exclude clearly old records from this observation.
            hours=row.get("hoursAgo")
            if obs_time and type(hours) is int and hours>=0:
                candidates=[m for m in candidates if not stamp(m.get("timestamp")) or abs((obs_time-stamp(m["timestamp"])).total_seconds()/3600-hours)<=2]
            checks.append({"opponent":row.get("opponent"),"result":row.get("result"),
                           "status":"possible-match-unverified" if candidates else "no-recent-candidate",
                           "candidateIds":[m.get("matchId") for m in candidates]})
        discrepancies=[]; comparisons=0
        for kind,rows in observation.get("topPlayers",{}).items():
            field=FIELDS.get(kind)
            if not field: continue
            for row in rows:
                if not isinstance(row,list) or len(row)<2: continue
                p=member_map.get(norm(row[0])); old=p.get(field) if p else None
                comparisons+=1
                if old!=row[1]: discrepancies.append({"name":row[0],"field":field,"archive":old,"observed":row[1],"status":"definition-and-freshness-review"})
        report["comparison"]={"source":"OurProClub","observedAt":observation.get("observedAt"),
            "notProofOfUpstreamFreshness":True,"recentCandidates":checks,"playerComparisons":comparisons,
            "playerDifferences":discrepancies,
            "overallDifferences":[{"field":f,"archive":overall.get(f),"observed":v} for f,v in observation.get("overall",{}).items() if f!="observedAt" and overall.get(f)!=v],
            "observedRosterCount":(observation.get("rosterSummary") or {}).get("count"),
            "rosterCountsNotProofOfMembership":True}
    report["integrityIssues"]=len(duplicates)+len(missing_history)+len(invalid_scores)+len(inconsistent)+len(report["duplicateMemberNames"])+(not wdl_ok)
    return report

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--strict",action="store_true",help="Fail on hard integrity issues, not expected gaps")
    args=parser.parse_args()
    def read(name): return json.loads((ROOT/"data"/name).read_text(encoding="utf-8"))
    obs_path=ROOT/"data"/"ourproclub-observation.json"
    report=audit(read("dashboard.json"),read("history.json"),read("status.json"),
                 read("ourproclub-observation.json") if obs_path.exists() else None)
    print(json.dumps(report,ensure_ascii=False,indent=2))
    return 1 if args.strict and report["integrityIssues"] else 0

if __name__=="__main__":
    raise SystemExit(main())
