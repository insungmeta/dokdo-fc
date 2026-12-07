import json
import tempfile
import unittest
from urllib.error import HTTPError
from email.message import Message
from unittest.mock import patch
from pathlib import Path
from datetime import datetime, timedelta, timezone

from collect import (
    CLUB_ID, PLATFORM, base, collect, key, merge, merge_members, _same,
    rating_trend, SOURCE_INTERVAL_MINUTES, source_due, retry_deadline, possible_match_gap,
    needs_match_details, PacedApi, API_TIMEOUT_SECONDS, MIN_CALL_GAP_SECONDS,
    MatchResponseCache, error_diagnostics,
)


class FakeApi:
    def __init__(self, **kwargs):
        pass

    def get_club_details(self, club_id):
        return [{"clubName": "DOKDO FC", "clubId": club_id}]

    def get_club_overall_stats(self, club_id):
        return [{"gamesPlayed": 11, "wins": 6, "goals": 17, "skillRating": 1400}]

    def search_club_by_name(self, club_name, scope="current_season", max_result_count=None):
        if scope == "current_season":
            return [
                {"clubId": 987654, "clubName": club_name, "currentDivision": "1"},
                {"clubId": CLUB_ID, "clubName": club_name, "currentDivision": "5",
                 "bestDivision": "3", "points": "43"},
            ]
        if scope == "all_time":
            return [
                {"clubId": 987654, "clubName": club_name, "currentDivision": "1"},
                {"clubId": CLUB_ID, "clubName": club_name, "currentDivision": "5",
                 "bestDivision": "2", "points": "130"},
            ]
        raise AssertionError("Unexpected leaderboard scope")

    def get_member_stats(self, club_id):
        return [{"name": "PLAYER", "goals": 8, "assists": 4, "gamesPlayed": 11}]

    def get_member_career_stats(self, club_id):
        return [{"name": "PLAYER", "goals": 20}]

    def get_club_matches(self, club_id, match_type, count):
        if match_type != "leagueMatch":
            return []
        return [{
            "matchId": "202", "matchType": match_type, "clubId": club_id,
            "opponentId": 99, "opponentName": "Team Two",
            "goals": 2, "goalsAgainst": 0, "timestamp": 200,
        }]

    def get_match_players(self, club_id, match_type, count, **kwargs):
        if match_type != "leagueMatch":
            return []
        assert kwargs["both_teams"] is True
        assert kwargs["include_events"] is True
        return [
            {"matchId": "202", "clubId": CLUB_ID, "playerId": 1,
             "name": "PLAYER", "position": "goalkeeper", "saves": 3},
            {"matchId": "202", "clubId": 99, "playerId": 9,
             "name": "OPPONENT HUMAN", "position": "forward", "goals": 0},
        ]


class CollectorTests(unittest.TestCase):
    def test_config(self):
        self.assertEqual(base()["clubId"], CLUB_ID)

    def test_prepared_source_intervals(self):
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        light = {"club", "overall", "members"}
        matches = {"leagueMatch", "friendlyMatch", "playoffMatch"}
        self.assertEqual(set(SOURCE_INTERVAL_MINUTES.values()), {15, 30, 360})
        for source, interval in SOURCE_INTERVAL_MINUTES.items():
            self.assertEqual(interval, 15 if source in matches else 30 if source in light else 360)
        sources = {k: {"lastAttempt": at.isoformat()} for k in SOURCE_INTERVAL_MINUTES}
        for minutes, expected in [(14, set()), (15, matches), (29, matches), (30, light | matches),
                                  (60, light | matches), (359, light | matches),
                                  (360, set(SOURCE_INTERVAL_MINUTES))]:
            self.assertEqual({k for k in sources if source_due(k, sources, at + timedelta(minutes=minutes))}, expected)

    def test_scheduled_collection_only_queries_due_sources(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
            first = collect(FakeApi, path, scheduled=True, approved=True, now_at=at)
            second = collect(FakeApi, path, scheduled=True, approved=True,
                             now_at=at + timedelta(minutes=15))
            for key, interval in SOURCE_INTERVAL_MINUTES.items():
                self.assertEqual(second["sync"]["sources"][key]["lastAttempt"],
                    (at + timedelta(minutes=15)).isoformat() if interval == 15 else first["sync"]["sources"][key]["lastAttempt"])
            self.assertEqual(first["matches"], second["matches"])

    def test_403_stops_remaining_calls_and_requires_explicit_resume(self):
        calls = []
        class Denied(FakeApi):
            def get_club_details(self, *args):
                calls.append("club")
                raise RuntimeError("HTTP 403 Forbidden")
            def get_club_overall_stats(self, *args):
                calls.append("overall")
                return super().get_club_overall_stats(*args)
            def get_member_stats(self, *args):
                calls.append("members")
                return super().get_member_stats(*args)
            def get_club_matches(self, *args, **kwargs):
                calls.append("matches")
                return super().get_club_matches(*args, **kwargs)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            initial = collect(FakeApi, path)
            result = collect(Denied, path, scheduled=True, approved=True, authorized_resume=True)
            self.assertEqual(calls, ["club"])
            self.assertTrue(result["sync"]["collectionPaused"])
            self.assertEqual(initial["matches"], result["matches"])
            status = json.loads((path.parent / "status.json").read_text())
            self.assertTrue(status["collectionPaused"])
            before = path.read_bytes()
            collect(Denied, path, scheduled=True, approved=True)
            self.assertEqual(calls, ["club"])
            self.assertEqual(path.read_bytes(), before)
            resumed = collect(FakeApi, path, scheduled=True, approved=True, authorized_resume=True)
            self.assertFalse(resumed["sync"]["collectionPaused"])
            self.assertEqual(resumed["matches"], initial["matches"])

    def test_no_approval_means_no_api_call(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            def should_not_run(**kwargs):
                raise AssertionError("API called without approval")
            collect(should_not_run, path, scheduled=True)
            self.assertFalse(path.exists())

    def test_retry_after_and_exponential_backoff(self):
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        class Limited(RuntimeError):
            status_code = 429
            headers = {"Retry-After": "10800"}
        self.assertEqual(retry_deadline(Limited("limited"), at, 1), at + timedelta(hours=3))
        self.assertEqual(retry_deadline(RuntimeError("HTTP 429"), at, 1), at + timedelta(hours=1))
        self.assertEqual(retry_deadline(RuntimeError("HTTP 503"), at, 1), at + timedelta(minutes=30))
        self.assertEqual(retry_deadline(RuntimeError("HTTP 503"), at, 2), at + timedelta(hours=1))

    def test_transient_failure_stops_remaining_calls_and_cools_down(self):
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        for code, minutes in [(429, 60), (503, 30)]:
            calls = []
            class Busy(FakeApi):
                def get_club_details(self, *args):
                    calls.append("club")
                    raise RuntimeError("HTTP " + str(code))
                def get_club_overall_stats(self, *args):
                    calls.append("overall")
                    return super().get_club_overall_stats(*args)
                def get_club_matches(self, *args, **kwargs):
                    calls.append("match")
                    return super().get_club_matches(*args, **kwargs)
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "dashboard.json"
                initial = collect(FakeApi, path)
                result = collect(Busy, path, scheduled=True, approved=True,
                                 authorized_resume=True, now_at=at)
                self.assertEqual(calls, ["club"])
                self.assertEqual(initial["matches"], result["matches"])
                self.assertEqual(result["sync"]["retryNotBefore"],
                                 (at + timedelta(minutes=minutes)).isoformat())
                before = path.read_bytes()
                collect(Busy, path, scheduled=True, approved=True,
                        now_at=at + timedelta(minutes=minutes-1))
                self.assertEqual(calls, ["club"])
                self.assertEqual(path.read_bytes(), before)
                # Club info has its own 30-minute minimum interval as well.
                retry_at = at + timedelta(minutes=max(30, minutes))
                repeated = collect(Busy, path, scheduled=True, approved=True,
                                   now_at=retry_at)
                self.assertEqual(calls, ["club", "club"])
                self.assertEqual(repeated["sync"]["retryNotBefore"],
                                 (retry_at + timedelta(minutes=minutes*2)).isoformat())

    def test_cached_both_rosters_skip_duplicate_even_after_six_hours(self):
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        calls = []
        class Counting(FakeApi):
            def get_match_players(self, *args, **kwargs):
                calls.append(kwargs["match_type"])
                return super().get_match_players(*args, **kwargs)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            first = collect(Counting, path, scheduled=True, approved=True, now_at=at)
            second = collect(Counting, path, scheduled=True, approved=True,
                             now_at=at + timedelta(minutes=15))
            self.assertEqual(calls, ["leagueMatch"])
            self.assertEqual(first["matches"], second["matches"])
            collect(Counting, path, scheduled=True, approved=True,
                    now_at=at + timedelta(hours=1))
            self.assertEqual(calls, ["leagueMatch"])
            third = collect(Counting, path, scheduled=True, approved=True,
                            now_at=at + timedelta(hours=6))
            self.assertEqual(calls, ["leagueMatch"])
            self.assertEqual(first["matches"], third["matches"])

    def test_missing_roster_retry_and_changed_score(self):
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        recent = FakeApi().get_club_matches(CLUB_ID, "leagueMatch", 10)
        saved = [dict(recent[0], players=[{"playerId": 1}], opponentPlayers=[])]
        source = {"lastDetailAttempt": at.isoformat(), "state": "ok"}
        self.assertFalse(needs_match_details(recent, "leagueMatch", saved, source, at + timedelta(hours=1)))
        self.assertTrue(needs_match_details(recent, "leagueMatch", saved, source, at + timedelta(hours=6)))
        changed = [dict(recent[0], goals=3)]
        self.assertTrue(needs_match_details(changed, "leagueMatch", saved, source, at))
        self.assertTrue(needs_match_details(recent, "leagueMatch", [], source, at))

    def test_client_method_pacing_with_fake_clock(self):
        self.assertEqual(API_TIMEOUT_SECONDS, 30)
        self.assertEqual(MIN_CALL_GAP_SECONDS, 5)
        now = [0.0]
        waits = []
        def sleep(seconds):
            waits.append(seconds)
            now[0] += seconds
        api = PacedApi(FakeApi(), clock=lambda: now[0], sleep=sleep)
        api.get_club_details(CLUB_ID)
        api.get_club_overall_stats(CLUB_ID)
        now[0] += 2
        api.get_member_stats(CLUB_ID)
        self.assertEqual(waits, [5.0, 3.0])

    def test_match_response_cache_reuses_and_isolates_successful_payloads(self):
        class RawClient:
            platform = PLATFORM
            def __init__(self):
                self.calls = []
            def get_json(self, endpoint, params=None):
                self.calls.append((endpoint, params))
                if params and params.get("fail"):
                    raise RuntimeError("HTTP 403")
                return [{"players": {"1": {"2": {"goals": 1}}}}]
        class Cached(MatchResponseCache, RawClient):
            pass
        api = Cached()
        params = {"clubIds": CLUB_ID, "matchType": "leagueMatch"}
        first = api.get_json("clubs/matches", params)
        first[0]["players"]["1"]["2"]["goals"] = 99
        self.assertEqual(api.get_json("clubs/matches", dict(reversed(list(params.items()))))[0]["players"]["1"]["2"]["goals"], 1)
        self.assertEqual(len(api.calls), 1)
        api.get_json("clubs/matches", dict(params, matchType="friendlyMatch"))
        self.assertEqual(len(api.calls), 2)
        for _ in range(2):
            with self.assertRaises(RuntimeError):
                api.get_json("clubs/matches", dict(params, fail=True))
        self.assertEqual(len(api.calls), 4)
        for _ in range(2):
            api.get_json("clubs/info", params)
        self.assertEqual(len(api.calls), 6)
        self.assertEqual(len(Cached().calls), 0)

    def test_real_client_two_match_views_one_mock_http_call(self):
        from fc_clubs_api import FC27API
        class Cached(MatchResponseCache, FC27API):
            pass
        payload = [{
            "matchId": "202", "timestamp": 200,
            "clubs": {str(CLUB_ID): {"goals": "2", "goalsAgainst": "1"},
                      "99": {"goals": "1", "goalsAgainst": "2"}},
            "players": {str(CLUB_ID): {"1": {"playername": "PLAYER", "goals": "2"}},
                        "99": {"9": {"playername": "OPPONENT", "goals": "1"}}},
        }]
        with patch("fc_clubs_api.client.request_json", return_value=payload) as request:
            api = Cached(output="records")
            matches = api.get_club_matches(CLUB_ID, match_type="leagueMatch", count=10)
            players = api.get_match_players(CLUB_ID, match_type="leagueMatch", count=10,
                                            both_teams=True, include_events=True)
            self.assertEqual(request.call_count, 1)
            self.assertEqual(matches[0]["goals"], 2)
            self.assertEqual(len(players), 2)

    def test_wrapped_http_headers_and_retry_after(self):
        from fc_clubs_api.exceptions import FC27HTTPError
        at = datetime(2026, 12, 2, 1, 0, tzinfo=timezone.utc)
        headers = Message()
        headers["Retry-After"] = "10800"
        headers["X-Request-ID"] = "test-id-123"
        headers["Set-Cookie"] = "secret"
        try:
            try:
                raise HTTPError("https://example.invalid", 429, "Too Many Requests", headers, None)
            except HTTPError:
                raise FC27HTTPError(429, "https://example.invalid") from None
        except FC27HTTPError as exc:
            self.assertEqual(retry_deadline(exc, at, 1), at + timedelta(hours=3))
            self.assertEqual(error_diagnostics(exc), {
                "type": "FC27HTTPError", "status": 429,
                "responseHeaders": {"retry-after": "10800", "x-request-id": "test-id-123"},
            })

    def test_nested_http_denial_and_diagnostic_ids(self):
        from collect import access_denied, error_diagnostics, transient_code
        headers = Message()
        headers["X-Akamai-Request-ID"] = "test-123.456"
        headers["Set-Cookie"] = "never-log-this"
        try:
            try:
                raise HTTPError("https://example.invalid", 403, "Forbidden", headers, None)
            except HTTPError as inner:
                raise RuntimeError("wrapped request failed") from inner
        except RuntimeError as exc:
            self.assertTrue(access_denied(exc))
            self.assertIsNone(transient_code(exc))
            self.assertEqual(error_diagnostics(exc), {
                "type": "RuntimeError", "status": 403,
                "responseHeaders": {"x-akamai-request-id": "test-123.456"},
            })

    def test_possible_match_gap_full_window_without_overlap(self):
        kind = "leagueMatch"
        saved = [{"matchId": "1", "matchType": kind}]
        new = [{"matchId": str(i)} for i in range(2, 12)]
        self.assertTrue(possible_match_gap(new, kind, saved))
        self.assertFalse(possible_match_gap(new[:9], kind, saved))
        self.assertFalse(possible_match_gap(new[:9] + [{"matchId": "1"}], kind, saved))
        self.assertFalse(possible_match_gap(new, kind, []))

    def test_production_missing_dashboard_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            with self.assertRaises(FileNotFoundError):
                collect(path=path, scheduled=True, approved=True)

    def test_dedupe_and_keep_detailed_players(self):
        old = {
            "matchId": "10", "matchType": "leagueMatch", "timestamp": 100,
            "opponentName": "Team One", "players": [
                {"playerId": 1, "clubId": CLUB_ID, "name": "PLAYER",
                 "saves": 3, "throughBallAssists": 1}
            ],
            "opponentPlayers": [
                {"playerId": 9, "clubId": 99, "name": "OPPONENT",
                 "passesCompletedCross": 4}
            ],
        }
        new = {
            "matchId": "10", "matchType": "leagueMatch", "timestamp": 100,
            "players": [{"playerId": 1, "clubId": CLUB_ID, "name": "PLAYER", "rating": 9.1}],
            "opponentPlayers": [],
        }
        saved = merge([old], [new])
        self.assertEqual(len(saved), 1)
        self.assertEqual(saved[0]["opponentName"], "Team One")
        self.assertEqual(saved[0]["players"][0]["saves"], 3)
        self.assertEqual(saved[0]["players"][0]["rating"], 9.1)
        self.assertEqual(saved[0]["players"][0]["throughBallAssists"], 1)
        self.assertEqual(saved[0]["opponentPlayers"][0]["passesCompletedCross"], 4)

    def test_iso_datetime_is_same_as_saved_timestamp(self):
        # FC27 client supplies datetime; GitHub JSON stores ISO strings.
        instant = datetime(2026, 11, 10, 1, 55, 1, tzinfo=timezone.utc)
        self.assertTrue(_same(
            {"matchId": 20, "timestamp": instant},
            {"timestamp": instant.isoformat(), "matchId": 20},
        ))

    def test_members_do_not_disappear(self):
        prior = [{"name": "FORMER", "goals": 8, "cleanSheetsGK": 1},
                 {"name": "PLAYER", "goals": 5, "assists": 2}]
        now = [{"name": "PLAYER", "goals": 6}]
        updated = merge_members(prior, now)
        self.assertEqual(len(updated), 2)
        self.assertEqual(updated[0]["goals"], 8)
        self.assertEqual(updated[1]["goals"], 6)
        self.assertEqual(updated[1]["assists"], 2)

    def test_bootstrap_keep_historic_and_append_updates(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            previous = base()
            previous["matches"] = [{
                "matchId": "101", "matchType": "leagueMatch",
                "timestamp": 100, "opponentName": "Old Opponent",
                "players": [{"name": "OLD GK", "saves": 5}],
            }]
            previous["members"] = [{"name": "OLD GK", "cleanSheetsGK": 4}]
            previous["overall"] = {"gamesPlayed": 10, "wins": 5}
            previous["sync"]["lastSuccess"] = "2026-11-10T00:00:00Z"
            path.write_text(json.dumps(previous), encoding="utf-8")

            d = collect(FakeApi, path)
            history_path = Path(directory) / "history.json"
            archive = json.loads(history_path.read_text(encoding="utf-8"))
            self.assertEqual(len(d["matches"]), 2)
            self.assertEqual(d["league"]["currentDivision"], 5)
            self.assertEqual(int(d["league"]["bestDivision"]), 3)
            self.assertEqual(int(d["leagueAllTime"]["bestDivision"]), 2)
            self.assertEqual(d["league"]["clubId"], CLUB_ID)
            self.assertEqual(d["leagueAllTime"]["clubId"], CLUB_ID)
            self.assertEqual(len(d["members"]), 2)
            self.assertEqual(d["matches"][-1]["players"][0]["saves"], 5)
            self.assertEqual(d["matches"][0]["opponentPlayers"][0]["name"], "OPPONENT HUMAN")
            self.assertEqual(len(archive["changes"]), 2)
            self.assertEqual(archive["changes"][0]["kind"], "preserved-baseline")
            self.assertEqual(archive["changes"][0]["matches"][0]["matchId"], "101")
            self.assertEqual(archive["changes"][1]["matches"][0]["matchId"], "202")
            self.assertEqual(archive["changes"][1]["members"][0]["goals"], 8)
            self.assertEqual(archive["changes"][1]["league"]["currentDivision"], 5)
            self.assertEqual(int(archive["changes"][1]["leagueAllTime"]["bestDivision"]), 2)

            # Identical information should not create duplicate history events.
            collect(FakeApi, path)
            archive2 = json.loads(history_path.read_text(encoding="utf-8"))
            self.assertEqual(len(archive2["changes"]), 2)
            self.assertEqual(len(json.loads(path.read_text())["matches"]), 2)

    def test_source_freshness_and_small_status_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            first_run = collect(FakeApi, path)
            status_path = path.parent / "status.json"
            self.assertTrue(status_path.exists())
            status = json.loads(status_path.read_text(encoding="utf-8"))
            self.assertEqual(status["clubId"], CLUB_ID)
            self.assertEqual(status["revision"], first_run["sync"]["revision"])
            self.assertEqual(status["sources"]["league"]["state"], "ok")
            self.assertEqual(status["sources"]["members"]["state"], "ok")
            self.assertEqual(status["sources"]["leagueMatch"]["state"], "ok")
            self.assertEqual(status["sources"]["league"]["lastSuccess"],
                             first_run["sync"]["sources"]["league"]["lastSuccess"])
            next_run = collect(FakeApi, path)
            self.assertEqual(next_run["sync"]["revision"], first_run["sync"]["revision"])

    def test_failed_division_lookup_keeps_old_data_and_shows_warning(self):
        class MissingLeague(FakeApi):
            def search_club_by_name(self, *args, **kwargs):
                raise RuntimeError("EA leaderboard unavailable")

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            initial = collect(FakeApi, path)
            former_division = initial["league"]["currentDivision"]
            former_success = initial["sync"]["sources"]["league"]["lastSuccess"]
            updated = collect(MissingLeague, path)
            self.assertEqual(updated["league"]["currentDivision"], former_division)
            league_state = updated["sync"]["sources"]["league"]
            self.assertEqual(league_state["state"], "error")
            self.assertEqual(league_state["lastSuccess"], former_success)
            status = json.loads((path.parent / "status.json").read_text(encoding="utf-8"))
            self.assertTrue(status["partial"])
            self.assertEqual(status["sources"]["league"]["state"], "error")

    def test_rating_change_uses_real_previous_value_until_week_exists(self):
        history = {"changes": [
            {"at": "2026-11-10T07:52:12Z", "overall": {"skillRating": 1425}},
            {"at": "2026-11-11T17:23:03Z", "overall": {"skillRating": 1423}},
            {"at": "2026-11-11T18:11:28Z", "overall": {"skillRating": 1408}},
            {"at": "2026-11-11T23:58:28Z", "matches": [{"matchId": 1}]},
        ]}
        result = rating_trend(
            {"skillRating": 1408}, history, "2026-11-12T00:40:00Z"
        )
        self.assertEqual(result["period"], "previous")
        self.assertEqual(result["baseline"], 1423)
        self.assertEqual(result["current"], 1408)
        self.assertEqual(result["delta"], -15)
        self.assertEqual(result["baselineAt"], "2026-11-11T17:23:03+00:00")

    def test_rating_change_week_requires_full_observed_week(self):
        history = {"changes": [
            {"at": "2026-11-02T12:00:00Z", "overall": {"skillRating": 1220}},
            {"at": "2026-11-05T12:00:00Z", "overall": {"skillRating": 1360}},
            {"at": "2026-11-11T16:00:00Z", "overall": {"skillRating": 1395}},
            {"at": "2026-11-12T00:00:00Z", "overall": {"skillRating": 1408}},
        ]}
        result = rating_trend(
            {"skillRating": 1408}, history, "2026-11-12T12:00:00Z"
        )
        self.assertEqual(result["period"], "7d")
        self.assertEqual(result["baseline"], 1360)
        self.assertEqual(result["delta"], 48)
        self.assertEqual(result["baselineAt"], "2026-11-05T12:00:00+00:00")

    def test_rating_change_never_invents_a_baseline(self):
        now = "2026-11-12T12:00:00Z"
        self.assertIsNone(rating_trend({"skillRating": 1408}, {"changes": []}, now))
        self.assertIsNone(rating_trend(
            {"skillRating": 1408},
            {"changes": [{"at": now, "overall": {"skillRating": 1408}}]},
            now,
        ))
        self.assertIsNone(rating_trend({}, {"changes": []}, now))

    def test_archive_missing_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            previous = base()
            previous["archiveVersion"] = 1
            path.write_text(json.dumps(previous), encoding="utf-8")
            with self.assertRaises(FileNotFoundError):
                collect(FakeApi, path)

    def test_no_fabrication_when_api_down(self):
        def unavailable(**kwargs):
            raise RuntimeError("offline")
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "dashboard.json"
            result = collect(unavailable, path)
            self.assertEqual(result["matches"], [])
            self.assertIsNone(result["sync"]["lastSuccess"])
            self.assertIn("offline", result["sync"]["error"])
            saved = json.loads((Path(directory) / "history.json").read_text())
            self.assertEqual(saved["changes"], [])


if __name__ == "__main__":
    unittest.main()
