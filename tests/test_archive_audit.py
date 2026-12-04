import unittest
from tools.audit_archive import audit

class AuditTests(unittest.TestCase):
    def fixtures(self):
        identity={"clubId":331042,"platform":"common-gen5"}
        m={"matchType":"leagueMatch","matchId":123,"opponentId":99,"opponentName":"Example","goals":2,"goalsAgainst":1,"result":"win","dnf":False,"timestamp":"2026-11-02T01:00:00Z","players":[{"name":"A","goals":2}],"opponentPlayers":[{"name":"B"}]}
        d={**identity,"overall":{"gamesPlayed":2,"wins":1,"ties":1,"losses":0},"matches":[m],"members":[{"name":"A","goals":2}]}
        h={**identity,"changes":[{"matches":[m.copy()]}]}
        s={"clubId":331042,"sources":{"club":{"error":"HTTP 403"}}}
        o={**identity,"source":"OurProClub","observedAt":"2026-11-02T02:00:00Z","recentLeagueMatches":[{"opponent":"Example","result":"w","hoursAgo":1},{"opponent":"Unknown","result":"d","hoursAgo":2}],"topPlayers":{"goals":[["A",3]]}}
        return d,h,s,o
    def test_audit_expected_gaps_are_not_hard_failures(self):
        d,h,s,o=self.fixtures()
        r=audit(d,h,s,o)
        self.assertEqual(r["integrityIssues"],0)
        self.assertEqual(r["countDifferenceNotVerifiedMissing"],1)
        self.assertEqual(r["comparison"]["recentCandidates"][0]["status"],"possible-match-unverified")
        self.assertEqual(r["comparison"]["recentCandidates"][1]["status"],"no-recent-candidate")
        self.assertEqual(len(r["comparison"]["playerDifferences"]),1)
        self.assertEqual(r["ea403Sources"],["club"])
    def test_integrity_errors_detected(self):
        d,h,s,o=self.fixtures()
        d["matches"].append(dict(d["matches"][0]))
        d["matches"][0]["result"]="loss"
        h["changes"][0]["matches"].append({"matchType":"leagueMatch","matchId":999})
        self.assertEqual(audit(d,h,s,o)["integrityIssues"],3)
    def test_old_opponent_not_considered_recent(self):
        d,h,s,o=self.fixtures()
        d["matches"][0]["timestamp"]="2026-10-01T01:00:00Z"
        self.assertEqual(audit(d,h,s,o)["comparison"]["recentCandidates"][0]["status"],"no-recent-candidate")
    def test_missing_details_remain_unknown(self):
        d,h,s,o=self.fixtures()
        d["matches"][0].pop("timestamp")
        d["matches"][0]["players"]=[]
        r=audit(d,h,s,o)
        self.assertEqual(r["detailGaps"][0]["missing"],["players","timestamp"])
        self.assertEqual(r["integrityIssues"],0)
    def test_wrong_club_rejected(self):
        d,h,s,o=self.fixtures()
        o["clubId"]=1
        with self.assertRaises(ValueError): audit(d,h,s,o)
