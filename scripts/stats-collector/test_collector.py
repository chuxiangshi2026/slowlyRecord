import importlib.util
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch


MODULE_PATH = Path(__file__).with_name("collector.py")
SPEC = importlib.util.spec_from_file_location("slowrecap_collector", MODULE_PATH)
collector = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(collector)


def event(name, platform, install_id, session_id, days_ago=0, version="1.3.13"):
    ts = (datetime.now() - timedelta(days=days_ago)).timestamp() * 1000
    return {
        "ts": int(ts),
        "name": name,
        "url": "/word",
        "platform": platform,
        "appVersion": version,
        "installId": install_id,
        "sessionId": session_id,
    }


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
        ]

        stats = collector.build_stats(30)

        self.assertEqual(stats["total"], 6)
        self.assertEqual(stats["uniques"], 3)
        self.assertEqual(stats["sessions"], 4)
        self.assertEqual(stats["today"], 5)
        self.assertEqual(stats["excludedEvents"], 4)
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


if __name__ == "__main__":
    unittest.main()
