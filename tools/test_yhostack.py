import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).with_name("yhostack.py")


class YhostackCliTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, str(SCRIPT), "--root", str(self.root), *args],
            capture_output=True,
            text=True,
            check=False,
        )

    def test_init_defaults_to_preview_without_writing(self):
        result = self.run_cli("init")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("preview", result.stdout.lower())
        self.assertFalse((self.root / ".yhostack").exists())

    def test_init_apply_creates_minimal_config_idempotently(self):
        result = self.run_cli("init", "--apply")
        config_path = self.root / ".yhostack" / "config.json"

        self.assertEqual(result.returncode, 0, result.stderr)
        config = json.loads(config_path.read_text(encoding="utf-8"))
        self.assertEqual(config["version"], 1)
        self.assertEqual(config["contexts"], [])
        self.assertEqual(config["workflow"]["max_concurrency"], 20)
        self.assertTrue((self.root / config["tasks_dir"] / "archive").is_dir())

        config["owner"] = "keep"
        config_path.write_text(json.dumps(config), encoding="utf-8")
        again = self.run_cli("init", "--apply")
        self.assertEqual(again.returncode, 0, again.stderr)
        self.assertEqual(json.loads(config_path.read_text(encoding="utf-8"))["owner"], "keep")

    def test_config_set_changes_only_the_concurrency_limit(self):
        initialized = self.run_cli("init", "--apply")
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        config_path = self.root / ".yhostack" / "config.json"
        config = json.loads(config_path.read_text(encoding="utf-8"))
        config["owner"] = "keep"
        config_path.write_text(json.dumps(config), encoding="utf-8")

        changed = self.run_cli("config", "set", "--max-concurrency", "8")
        self.assertEqual(changed.returncode, 0, changed.stderr)
        updated = json.loads(config_path.read_text(encoding="utf-8"))
        self.assertEqual(updated["workflow"]["max_concurrency"], 8)
        self.assertEqual(updated["owner"], "keep")
        self.assertEqual(json.loads(self.run_cli("config", "show").stdout), updated)

        for value in ("0", "65"):
            invalid = self.run_cli("config", "set", "--max-concurrency", value)
            self.assertEqual(invalid.returncode, 2)
            self.assertEqual(json.loads(config_path.read_text(encoding="utf-8")), updated)

        config["workflow"]["max_concurrency"] = True
        config_path.write_text(json.dumps(config), encoding="utf-8")
        malformed = self.run_cli("config", "show")
        self.assertEqual(malformed.returncode, 2)
        self.assertIn("max_concurrency", malformed.stderr)

    def test_context_selects_ancestor_and_matching_guidance_only(self):

        (self.root / "CLAUDE.md").write_text("root instructions", encoding="utf-8")
        (self.root / "src" / "billing").mkdir(parents=True)
        (self.root / "src" / "AGENTS.md").write_text("src instructions", encoding="utf-8")
        (self.root / "docs").mkdir()
        (self.root / "docs" / "billing.md").write_text("billing guide", encoding="utf-8")
        (self.root / "docs" / "other.md").write_text("other guide", encoding="utf-8")
        rules_dir = self.root / ".claude" / "rules"
        rules_dir.mkdir(parents=True)
        (rules_dir / "global.md").write_text("Always-on project rule", encoding="utf-8")
        (rules_dir / "billing.md").write_text(
            '---\npaths:\n  - "src/billing/**/*.py"\n---\nBilling rule', encoding="utf-8"
        )
        (rules_dir / "other.md").write_text(
            '---\npaths: "src/other/**"\n---\nOther rule', encoding="utf-8"
        )
        config_dir = self.root / ".yhostack"
        config_dir.mkdir()
        (config_dir / "config.json").write_text(
            json.dumps(
                {
                    "version": 1,
                    "tasks_dir": ".yhostack/tasks",
                    "contexts": [
                        {
                            "name": "billing",
                            "paths": ["src/billing/**"],
                            "guides": ["docs/billing.md", "docs/missing.md"],
                        },
                        {
                            "name": "other",
                            "paths": ["src/other/**"],
                            "guides": ["docs/other.md"],
                        },
                    ],
                }
            ),
            encoding="utf-8",
        )

        result = self.run_cli("context", "src/billing/handler.py")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("CLAUDE.md", result.stdout)
        self.assertIn("src/AGENTS.md", result.stdout)
        self.assertIn("docs/billing.md", result.stdout)
        self.assertIn(".claude/rules/global.md", result.stdout)
        self.assertIn(".claude/rules/billing.md", result.stdout)
        self.assertNotIn("docs/other.md", result.stdout)
        self.assertNotIn(".claude/rules/other.md", result.stdout)
        self.assertNotIn("missing.md", result.stdout)

    def test_task_new_is_idempotent_and_archive_is_idempotent(self):
        initialized = self.run_cli("init", "--apply")
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        create = self.run_cli("task", "new", "--slug", "payment-export", "--title", "Payment export")
        task_path = self.root / ".yhostack" / "tasks" / "payment-export.md"
        first_contents = task_path.read_text(encoding="utf-8")
        create_again = self.run_cli("task", "new", "--slug", "payment-export", "--title", "Different title")

        self.assertEqual(create.returncode, 0, create.stderr)
        self.assertEqual(create_again.returncode, 0, create_again.stderr)
        self.assertEqual(task_path.read_text(encoding="utf-8"), first_contents)
        self.assertIn("already exists", create_again.stdout.lower())

        pending = self.run_cli("task", "archive", "--slug", "payment-export")
        self.assertEqual(pending.returncode, 2)
        self.assertEqual(task_path.read_text(encoding="utf-8"), first_contents)
        completed_contents = first_contents.replace("- [ ]", "- [x] Criterion one\n- [X] Criterion two")
        completed_contents += "\n## Deferred\n- [ ] Outside this task\n"
        task_path.write_text(completed_contents, encoding="utf-8")
        archive = self.run_cli("task", "archive", "--slug", "payment-export")
        archived = list((self.root / ".yhostack" / "tasks" / "archive").rglob("payment-export.md"))
        archive_again = self.run_cli("task", "archive", "--slug", "payment-export")

        self.assertEqual(archive.returncode, 0, archive.stderr)
        self.assertEqual(len(archived), 1)
        archived_contents = archived[0].read_text(encoding="utf-8")
        self.assertIn("status: archived", archived_contents)
        self.assertEqual(archived_contents.split("\n---\n", 1)[1], completed_contents.split("\n---\n", 1)[1])
        self.assertNotIn("payment-export", self.run_cli("task", "list").stdout)
        self.assertFalse(task_path.exists())
        self.assertEqual(archive_again.returncode, 0, archive_again.stderr)
        self.assertIn("already archived", archive_again.stdout.lower())

    def test_task_archive_refuses_incomplete_or_unstructured_acceptance_criteria(self):
        initialized = self.run_cli("init", "--apply")
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        tasks = self.root / ".yhostack" / "tasks"
        task_path = tasks / "sample.md"
        for section in ("## Goal\n- [x] Elsewhere", "## Acceptance criteria\n",
                        "## Acceptance criteria\n- plain text", "## Acceptance criteria\n- [x]",
                        "## Acceptance criteria\n- [x] Done\n- [ ] Pending",
                        "## Acceptance criteria\n- [x] Done\n* malformed",
                        "## Acceptance criteria\n- [x] Done\n## Acceptance criteria\n- [ ] Pending"):
            with self.subTest(section=section):
                original = ("---\nid: sample\nstatus: active\n---\n" + section + "\n").encode()
                task_path.write_bytes(original)
                result = self.run_cli("task", "archive", "--slug", "sample")
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("Acceptance criteria", result.stderr)
                self.assertEqual(task_path.read_bytes(), original)
                self.assertEqual(list((tasks / "archive").iterdir()), [])

    def test_blocked_archive_preserves_active_record(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        tasks = self.root / ".yhostack" / "tasks"
        source = tasks / "sample.md"
        original = b"---\nstatus: active\n---\n## Acceptance criteria\n- [x] Done\n"
        source.write_bytes(original)
        (tasks / "archive").rmdir()
        (tasks / "archive").write_bytes(b"occupied")
        self.assertEqual(self.run_cli("task", "archive", "--slug", "sample").returncode, 2)
        self.assertEqual(source.read_bytes(), original)
        self.assertEqual((tasks / "archive").read_bytes(), b"occupied")

    def test_task_slug_cannot_escape_configured_task_directory(self):
        initialized = self.run_cli("init", "--apply")
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        result = self.run_cli("task", "new", "--slug", "../outside", "--title", "No escape")

        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.root / ".yhostack" / "tasks" / "outside.md").exists())


if __name__ == "__main__":
    unittest.main()
