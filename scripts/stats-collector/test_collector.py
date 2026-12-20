import importlib.util
import json
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch


MODULE_PATH = Path(__file__).with_name("collector.py")
SPEC = importlib.util.spec_from_file_location("slowrecap_collector", MODULE_PATH)
collector = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(collector)


def event(name, platform, install_id, session_id, days_ago=0, version="1.3.13", label=None, value=None):
    ts = (datetime.now() - timedelta(days=days_ago)).timestamp() * 1000
    e = {
        "ts": int(ts),
        "name": name,
        "url": "/word",
        "platform": platform,
        "appVersion": version,
        "installId": install_id,
        "sessionId": session_id,
    }
    if label is not None:
        e["data"] = {"label": label}
        if value is not None:
            e["data"]["value"] = value
    return e


class BuildStatsTest(unittest.TestCase):
    def setUp(self):
        collector._stats_cache.clear()

    @patch.object(collector, "load_stats")
    def test_build_stats_excludes_test_events_and_deduplicates_platform_activity(self, load_stats):
        load_stats.return_value = [
            event("app.launch", "web", "web-1", "session-1"),
            event("page.view", "web", "web-1", "session-1"),
            event("word.add", "web", "web-1", "session-2", days_ago=1),
            event("onboarding.view", "web", "web-2", "session-3"),
            event("app.launch", "utools", "utools-1", "session-4"),
            event("feature.focus_open", "utools", "utools-1", "session-4"),
            event("test.check", "utools", "utools-1", "session-4", version="test"),
            event("test.livecheck", "electron", "test-1", "session-5", version="test"),
            event("probe.invalid", "unknown", "", ""),
            event("page.view", "web", "script-1", "session-6", version="test"),
            event("healthcheck.test", "electron", "test-2", "session-7"),
            event("probe.monitor", "electron", "test-3", "session-8"),
            event("review.first_complete", "web", "web-1", "session-9", version="1.3.13"),
        ]

        stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 6)
        self.assertEqual(stats["uniques"], 3)
        self.assertEqual(stats["sessions"], 4)
        self.assertEqual(stats["today"], 5)
        self.assertEqual(stats["excludedEvents"], 7)
        self.assertEqual(stats["byPlatform"], [("web", 4), ("utools", 2)])
        self.assertEqual(stats["platformStats"], [
            {
                "platform": "web",
                "events": 4,
                "installs": 2,
                "sessions": 3,
                "launchInstalls": 1,
                "wordAddInstalls": 1,
                "focusInstalls": 0,
                "repeatDayInstalls": 1,
                "activeDays": 2,
            },
            {
                "platform": "utools",
                "events": 2,
                "installs": 1,
                "sessions": 1,
                "launchInstalls": 1,
                "wordAddInstalls": 0,
                "focusInstalls": 1,
                "repeatDayInstalls": 0,
                "activeDays": 1,
            },
        ])

    def test_monitor_events_are_not_business_events(self):
        self.assertTrue(collector.is_test_or_probe({"name": "healthcheck.test"}))
        self.assertTrue(collector.is_test_or_probe({"name": "probe.monitor"}))
        self.assertFalse(collector.should_store_event({"name": "healthcheck.test"}))
        self.assertFalse(collector.should_store_event({"name": "probe.monitor"}))
        self.assertTrue(collector.should_store_event({"name": "word.add"}))

    def test_error_data_drops_client_version(self):
        cleaned = collector.sanitize_data("bug.error", {
            "source": "js",
            "errorHash": "abc",
            "clientVersion": "8.0.2",
            "runtime": "1",
            "errorName": "Error",
        })
        self.assertNotIn("clientVersion", cleaned)
        self.assertEqual(cleaned["errorHash"], "abc")
        self.assertEqual(cleaned["source"], "js")

    def test_review_first_complete_version_and_platform_filter(self):
        self.assertFalse(collector.is_event_supported({"name": "review.first_complete", "platform": "web", "appVersion": "1.3.13"}))
        self.assertTrue(collector.is_event_supported({"name": "review.first_complete", "platform": "web", "appVersion": "1.3.14"}))
        self.assertFalse(collector.is_event_supported({"name": "review.first_complete", "platform": "mp-weixin", "appVersion": "1.3.14"}))

    def test_dashboard_adds_daily_funnel_return7d_and_errors(self):
        load = [
            event("word.add", "web", "a", "s1", days_ago=10),
            event("review.complete", "web", "a", "s2", days_ago=8),
            event("review.complete", "web", "a", "s3", days_ago=2),
            event("export.success", "web", "a", "s4", days_ago=1),
            event("bug.error", "web", "a", "s5", days_ago=1),
            event("source.landing", "web", "a", "s6", days_ago=0),
            event("reminder.subscribe", "web", "a", "s7", days_ago=0),
            event("word.add", "web", "b", "s8", days_ago=0),
        ]
        with patch.object(collector, "load_stats", return_value=load):
            stats = collector.build_stats(30)

        self.assertEqual(stats["return7d"]["eligible"], 1)
        self.assertEqual(stats["return7d"]["returned"], 1)
        self.assertEqual(stats["return7d"]["rate"], 100.0)
        self.assertEqual(stats["funnel"]["word.add"]["events"], 2)
        self.assertEqual(stats["funnel"]["word.add"]["installs"], 2)
        self.assertEqual(stats["funnel"]["review.complete"]["events"], 2)
        self.assertEqual(stats["funnel"]["export.success"]["events"], 1)
        self.assertEqual(stats["errorHashes"], [("unknown", 1)])
        self.assertEqual(stats["sources"], {"direct/unknown": {"events": 1, "installs": 1}})
        self.assertEqual(stats["reminders"]["reminder.subscribe"], {"events": 1, "installs": 1})
        self.assertEqual(stats["exports"], {"events": 1, "installs": 1})
        self.assertTrue(stats["dailyInstalls"])
        self.assertTrue(stats["activeInstalls"])


    def test_anomaly_word_add_install_day_is_excluded_and_reported(self):
        load = [
            event("app.launch", "electron", "burst-install-1", "s1"),
            event("page.view", "electron", "burst-install-1", "s1"),
            event("word.add", "electron", "burst-install-1", "s1"),
            event("word.add", "electron", "burst-install-1", "s1"),
            event("word.add", "electron", "burst-install-1", "s1"),
            event("app.launch", "web", "normal-1", "s2"),
        ]
        with patch.object(collector, "load_stats", return_value=load), \
                patch.object(collector, "load_excluded_installs", return_value={}), \
                patch.multiple(collector, ANOMALY_WORD_ADD_PER_DAY=3, ANOMALY_WORD_ADD_MAX_PAGE_VIEW=1,
                               ANOMALY_EVENTS_PER_DAY=100):
            stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 1)
        self.assertEqual(stats["excludedAnomalousEvents"], 5)
        self.assertEqual(stats["excludedEvents"], 0)
        self.assertEqual(len(stats["anomalousInstalls"]), 1)
        item = stats["anomalousInstalls"][0]
        self.assertEqual(item["id"], "burst-in")
        self.assertEqual(item["events"], 5)
        self.assertEqual(item["wordAdd"], 3)
        self.assertEqual(item["pageView"], 1)
        self.assertEqual(item["reason"], "word_add_burst")
        self.assertEqual(stats["byDayPlatform"]["web"], [(datetime.now().strftime("%Y-%m-%d"), 1)])
        self.assertNotIn("electron", stats["byDayPlatform"])

    def test_anomaly_events_burst_fallback_rule(self):
        load = [event("page.view", "electron", "heavy-install", "s1") for _ in range(5)]
        with patch.object(collector, "load_stats", return_value=load), \
                patch.object(collector, "load_excluded_installs", return_value={}), \
                patch.multiple(collector, ANOMALY_WORD_ADD_PER_DAY=100, ANOMALY_EVENTS_PER_DAY=5):
            stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 0)
        self.assertEqual(stats["excludedAnomalousEvents"], 5)
        self.assertEqual(stats["anomalousInstalls"][0]["reason"], "events_burst")

    def test_empty_install_ids_do_not_trigger_anomaly_buckets(self):
        load = [event("word.add", "web", "", "") for _ in range(4)]
        with patch.object(collector, "load_stats", return_value=load), \
                patch.object(collector, "load_excluded_installs", return_value={}), \
                patch.multiple(collector, ANOMALY_WORD_ADD_PER_DAY=1, ANOMALY_WORD_ADD_MAX_PAGE_VIEW=0):
            stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 4)
        self.assertEqual(stats["excludedAnomalousEvents"], 0)
        self.assertEqual(stats["anomalousInstalls"], [])

    def test_manual_exclusion_list_range_and_bad_file(self):
        day1 = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
        day0 = datetime.now().strftime("%Y-%m-%d")
        with tempfile.TemporaryDirectory() as td:
            fp = Path(td) / "excluded-installs.json"
            fp.write_text(json.dumps({
                "manual-1": {"from": day1, "to": day1, "reason": "self-test"},
            }), encoding="utf-8")
            load = [
                event("app.launch", "utools", "manual-1", "s1", days_ago=1),
                event("app.launch", "utools", "manual-1", "s2", days_ago=0),
                event("app.launch", "utools", "other", "s3"),
                event("app.launch", "utools", "web-1", "s4"),
            ]
            with patch.object(collector, "load_stats", return_value=load), \
                    patch.object(collector, "EXCLUDED_INSTALLS_FILE", str(fp)):
                stats = collector.build_stats(30)

            self.assertEqual(stats["total"], 3)  # manual-1 今天/其他安装保留
            self.assertEqual(stats["excludedAnomalousEvents"], 1)
            self.assertEqual(stats["anomalousInstalls"][0]["id"], "manual-1"[:8])
            self.assertEqual(stats["anomalousInstalls"][0]["day"], day1)
            self.assertEqual(stats["anomalousInstalls"][0]["reason"], "self-test")

            fp.write_text("{not-json", encoding="utf-8")
            with patch.object(collector, "EXCLUDED_INSTALLS_FILE", str(fp)):
                self.assertEqual(collector.load_excluded_installs(), {})

    def test_manual_exclusion_and_rule_hit_are_deduplicated(self):
        load = [
            event("page.view", "electron", "combined-1", "s1"),
            event("word.add", "electron", "combined-1", "s1"),
            event("word.add", "electron", "combined-1", "s1"),
        ]
        manual = {"combined-1": {"reason": "manual"}}
        with patch.object(collector, "load_stats", return_value=load), \
                patch.object(collector, "load_excluded_installs", return_value=manual), \
                patch.multiple(collector, ANOMALY_WORD_ADD_PER_DAY=2, ANOMALY_WORD_ADD_MAX_PAGE_VIEW=1):
            stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 0)
        self.assertEqual(stats["excludedAnomalousEvents"], 3)
        self.assertEqual(len(stats["anomalousInstalls"]), 1)
        self.assertEqual(stats["anomalousInstalls"][0]["reason"], "manual")

    def test_lab_mission_funnel_and_mature_return7d(self):
        load = [
            event("lab.start", "mp-weixin", "m1", "s1", days_ago=10, label="circuit-basic"),
            event("lab.step_complete", "mp-weixin", "m1", "s1", days_ago=10, label="circuit-basic:switch-on", value=1),
            event("lab.complete", "mp-weixin", "m1", "s1", days_ago=10, label="circuit-basic"),
            event("lab.card_save", "mp-weixin", "m1", "s1", days_ago=10, label="circuit-basic", value=3),
            event("quiz.complete", "mp-weixin", "m1", "s2", days_ago=10, label="lab:circuit-basic", value=3),
            event("review.complete", "mp-weixin", "m1", "s3", days_ago=10, label="lab:circuit-basic", value=3),
            event("review.complete", "mp-weixin", "m1", "s4", days_ago=4, label="lab:circuit-basic", value=3),
            event("lab.start", "mp-weixin", "m2", "s5", days_ago=1, label="circuit-basic"),
            event("lab.complete", "mp-weixin", "m2", "s5", days_ago=1, label="circuit-basic"),
            event("lab.complete", "mp-weixin", "m2", "s5", days_ago=1, version="test", label="circuit-basic"),
            event("lab.start", "web", "w1", "s6", days_ago=10, label="circuit-basic"),
        ]
        with patch.object(collector, "load_stats", return_value=load):
            stats = collector.build_stats(30)

        mission = stats["labMissions"]["circuit-basic"]
        self.assertEqual(mission["funnel"]["lab.start"], {"events": 3, "installs": 3})
        self.assertEqual(mission["funnel"]["lab.complete"], {"events": 2, "installs": 2})
        self.assertEqual(mission["funnel"]["lab.card_save"], {"events": 1, "installs": 1})
        self.assertEqual(mission["funnel"]["quiz.complete"], {"events": 1, "installs": 1})
        self.assertEqual(mission["funnel"]["review.complete"], {"events": 2, "installs": 1})
        self.assertEqual(mission["return7d"], {"eligible": 1, "returned": 1, "rate": 100.0})


if __name__ == "__main__":
    unittest.main()
