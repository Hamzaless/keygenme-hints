import json
import os
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import build


class PublicationTests(unittest.TestCase):
    def test_before_and_after_release(self):
        config = build.CHALLENGES[0]
        entries = [
            {"date": "2026-12-26", "en": "PUBLIC_EN", "tr": "PUBLIC_TR"},
            {"date": "2026-12-30", "en": "FUTURE_EN", "tr": "FUTURE_TR"},
        ]
        with patch.dict(os.environ, {config[-1]: json.dumps(entries)}, clear=True):
            self.assertEqual(build.build_challenge(config, date(2026, 12, 25))["hints"], [])
            result = build.build_challenge(config, date(2026, 12, 26))
            self.assertEqual(len(result["hints"]), 1)
            self.assertIn("PUBLIC_EN", json.dumps(result))
            self.assertNotIn("FUTURE_EN", json.dumps(result))
            self.assertNotIn("FUTURE_TR", json.dumps(result))
            self.assertEqual(len(build.build_challenge(config, date(2026, 12, 30))["hints"]), 2)

    def test_artifact_contains_only_approved_files_and_released_text(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            site = root / "site"
            site.mkdir()
            for name in ("index.html", "styles.css", "app.js", "visuals.js", "links.json"):
                (site / name).write_text("public asset")
            (site / "unlisted.txt").write_text("UNLISTED_PRIVATE")
            fake_secrets = {}
            for index, config in enumerate(build.CHALLENGES):
                fake_secrets[config[-1]] = json.dumps([
                    {"date": config[4], "en": f"FUTURE_{index}_EN", "tr": f"FUTURE_{index}_TR"}
                ])
            with patch.object(build, "ROOT", root), patch.object(build, "TODAY", date(2026, 12, 22)), patch.dict(os.environ, fake_secrets, clear=True):
                build.main()
            files = {p.name for p in (root / "dist").iterdir()}
            self.assertEqual(files, {"index.html", "styles.css", "app.js", "visuals.js", "links.json", "hints.json"})
            output = (root / "dist" / "hints.json").read_text()
            self.assertNotIn("FUTURE_", output)
            self.assertNotIn("UNLISTED_PRIVATE", output)
            self.assertTrue(all(not c["hints"] for c in json.loads(output)["challenges"]))

    def test_invalid_configuration_fails_without_printing_secret(self):
        config = build.CHALLENGES[0]
        entries = [{"date": "2026-12-25", "en": "DO_NOT_PRINT", "tr": "DO_NOT_PRINT"}]
        with patch.dict(os.environ, {config[-1]: json.dumps(entries)}, clear=True):
            with self.assertRaises(SystemExit) as err:
                build.build_challenge(config, date(2026, 12, 22))
            self.assertNotIn("DO_NOT_PRINT", str(err.exception))


if __name__ == "__main__":
    unittest.main()
