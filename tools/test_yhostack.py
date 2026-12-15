import json
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timezone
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
        log_path = self.root / ".yhostack" / "tasks" / "payment-export.decisions.tsv"
        first_contents = task_path.read_text(encoding="utf-8")
        create_again = self.run_cli("task", "new", "--slug", "payment-export", "--title", "Different title")

        self.assertEqual(create.returncode, 0, create.stderr)
        self.assertEqual(create_again.returncode, 0, create_again.stderr)
        self.assertEqual(task_path.read_text(encoding="utf-8"), first_contents)
        self.assertEqual(log_path.read_text(encoding="utf-8"), "ts\tphase\tdecision\twhy\tevidence\tresult\n")
        self.assertIn("already exists", create_again.stdout.lower())

        logged = self.run_cli(
            "task", "log", "--slug", "payment-export", "--phase", "plan",
            "--decision", "kept the local record", "--why", "resume work safely",
            "--evidence", "docs/plan.md\nnext\tcell", "--result", "=HYPERLINK(example)",
        )
        self.assertEqual(logged.returncode, 0, logged.stderr)
        log_lines = log_path.read_text(encoding="utf-8").splitlines()
        self.assertEqual(len(log_lines), 2)
        self.assertEqual(log_lines[1].split("\t")[1:], [
            "plan", "kept the local record", "resume work safely", "docs/plan.md next cell", "'=HYPERLINK(example)",
        ])

        pending = self.run_cli("task", "archive", "--slug", "payment-export")
        self.assertEqual(pending.returncode, 2)
        self.assertEqual(task_path.read_text(encoding="utf-8"), first_contents)
        completed_contents = first_contents.replace(
            "- [ ]", "- [x] Criterion one (observed: 10 rows exported)\n- [X] Criterion two (observed: reopened CSV has 10 rows)"
        )
        completed_contents += "\n## Deferred\n- [ ] Outside this task\n"
        task_path.write_text(completed_contents, encoding="utf-8")
        archive = self.run_cli("task", "archive", "--slug", "payment-export")
        archived = list((self.root / ".yhostack" / "tasks" / "archive").rglob("payment-export.md"))
        archived_logs = list((self.root / ".yhostack" / "tasks" / "archive").rglob("payment-export.decisions.tsv"))
        archive_again = self.run_cli("task", "archive", "--slug", "payment-export")

        self.assertEqual(archive.returncode, 0, archive.stderr)
        self.assertEqual(len(archived), 1)
        self.assertEqual(len(archived_logs), 1)
        self.assertEqual(archived_logs[0].read_text(encoding="utf-8"), "\n".join(log_lines) + "\n")
        archived_contents = archived[0].read_text(encoding="utf-8")
        self.assertIn("status: archived", archived_contents)
        self.assertEqual(archived_contents.split("\n---\n", 1)[1], completed_contents.split("\n---\n", 1)[1])
        self.assertNotIn("payment-export", self.run_cli("task", "list").stdout)
        self.assertFalse(task_path.exists())
        self.assertFalse(log_path.exists())
        self.assertEqual(archive_again.returncode, 0, archive_again.stderr)
        self.assertIn("already archived", archive_again.stdout.lower())

    def test_session_context_refreshes_from_helper_records(self):
        def context():
            return subprocess.check_output(
                ["node", "-e", "console.log(require(process.argv[1]).sessionContext(process.cwd()))",
                 str(SCRIPT.with_name("session-context.cjs"))], cwd=self.root, encoding="utf-8"
            )

        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "resume", "--title", "Resume me").returncode, 0)
        self.assertIn(".yhostack/tasks/resume.md — Resume me", context())
        task = self.root / ".yhostack/tasks/resume.md"
        updated = task.read_text(encoding="utf-8").replace("## Next action", "## Next action\nReview results")
        task.write_text(updated.replace("- [ ]", "- [x] Confirm (observed: result verified)"), encoding="utf-8")
        self.assertIn("Next: Review results", context())
        self.assertEqual(self.run_cli("task", "archive", "--slug", "resume").returncode, 0)
        self.assertNotIn("Resume me", context())

    def test_task_log_requires_active_task(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        result = self.run_cli(
            "task", "log", "--slug", "missing", "--phase", "start",
            "--decision", "x", "--why", "y", "--evidence", "z", "--result", "open",
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("active task not found", result.stderr)
        self.assertFalse((self.root / ".yhostack" / "tasks" / "missing.decisions.tsv").exists())

    def test_task_log_refuses_to_append_to_malformed_history(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task").returncode, 0)
        log_path = self.root / ".yhostack" / "tasks" / "sample.decisions.tsv"
        original = "not a decision log\n"
        log_path.write_text(original, encoding="utf-8")

        result = self.run_cli(
            "task", "log", "--slug", "sample", "--phase", "build",
            "--decision", "decision", "--why", "reason", "--evidence", "src/file.py", "--result", "open",
        )

        self.assertEqual(result.returncode, 2)
        self.assertIn("invalid header", result.stderr)
        self.assertEqual(log_path.read_text(encoding="utf-8"), original)

    def test_task_log_cannot_forge_command_check_results(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task").returncode, 0)
        log_path = self.root / ".yhostack" / "tasks" / "sample.decisions.tsv"
        original = log_path.read_text(encoding="utf-8")

        result = self.run_cli(
            "task", "log", "--slug", "sample", "--phase", "check",
            "--decision", "export", "--why", "manual result", "--evidence", "claimed",
            "--result", "passed",
        )

        self.assertEqual(result.returncode, 2)
        self.assertIn("reserved", result.stderr)
        self.assertEqual(log_path.read_text(encoding="utf-8"), original)

    def test_task_new_refuses_orphaned_decision_log(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        log_path = self.root / ".yhostack" / "tasks" / "sample.decisions.tsv"
        log_path.write_text("ts\tphase\tdecision\twhy\tevidence\tresult\n", encoding="utf-8")

        result = self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task")

        self.assertEqual(result.returncode, 2)
        self.assertIn("decision log exists without an active task", result.stderr)
        self.assertFalse((self.root / ".yhostack" / "tasks" / "sample.md").exists())
        self.assertEqual(log_path.read_text(encoding="utf-8"), "ts\tphase\tdecision\twhy\tevidence\tresult\n")

    def test_task_archive_refuses_to_overwrite_either_archived_record(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task").returncode, 0)
        tasks = self.root / ".yhostack" / "tasks"
        task_path = tasks / "sample.md"
        task_contents = task_path.read_text(encoding="utf-8").replace("- [ ]", "- [x] Verified (observed: result saved)")
        task_path.write_text(task_contents, encoding="utf-8")
        log_path = tasks / "sample.decisions.tsv"
        log_contents = log_path.read_text(encoding="utf-8") + "2026-12-14T00:00:00Z\tstart\tkept\tbecause\tfixture.md\topen\n"
        log_path.write_text(log_contents, encoding="utf-8")
        archive_year = self.root / ".yhostack" / "tasks" / "archive" / datetime.now(timezone.utc).strftime("%Y")
        archive_year.mkdir(parents=True)
        (archive_year / "sample.decisions.tsv").write_text("keep", encoding="utf-8")

        result = self.run_cli("task", "archive", "--slug", "sample")

        self.assertEqual(result.returncode, 2)
        self.assertIn("archive destination already exists", result.stderr)
        self.assertEqual(task_path.read_text(encoding="utf-8"), task_contents)
        self.assertEqual(log_path.read_text(encoding="utf-8"), log_contents)
        self.assertEqual((archive_year / "sample.decisions.tsv").read_text(encoding="utf-8"), "keep")

    def test_task_log_rejects_linked_log(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task").returncode, 0)
        log_path = self.root / ".yhostack" / "tasks" / "sample.decisions.tsv"
        log_path.unlink()
        outside = self.root.parent / (self.root.name + "-outside-decisions.tsv")
        outside.write_text("keep", encoding="utf-8")
        self.addCleanup(lambda: outside.unlink(missing_ok=True))
        try:
            log_path.symlink_to(outside)
        except OSError as error:
            self.skipTest("symlinks unavailable: {}".format(error))

        result = self.run_cli(
            "task", "log", "--slug", "sample", "--phase", "build",
            "--decision", "decision", "--why", "reason", "--evidence", "src/file.py", "--result", "open",
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("refusing linked decision log", result.stderr)
        self.assertEqual(outside.read_text(encoding="utf-8"), "keep")

    def test_task_archive_refuses_incomplete_or_unstructured_acceptance_criteria(self):
        initialized = self.run_cli("init", "--apply")
        self.assertEqual(initialized.returncode, 0, initialized.stderr)
        tasks = self.root / ".yhostack" / "tasks"
        task_path = tasks / "sample.md"
        for section in ("## Goal\n- [x] Elsewhere", "## Acceptance criteria\n",
                        "## Acceptance criteria\n- plain text", "## Acceptance criteria\n- [x]",
                        "## Acceptance criteria\n- [x] No evidence",
                        "## Acceptance criteria\n- [x] Escapes (evidence: ../outside.txt)",
                        "## Acceptance criteria\n- [x] Done (evidence: ok.txt)\n- [ ] Pending",
                        "## Acceptance criteria\n- [x] Done (evidence: ok.txt)\n* malformed",
                        "## Acceptance criteria\n- [x] Done\n## Acceptance criteria\n- [ ] Pending"):
            with self.subTest(section=section):
                original = ("---\nid: sample\nstatus: active\n---\n" + section + "\n").encode()
                task_path.write_bytes(original)
                result = self.run_cli("task", "archive", "--slug", "sample")
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("Acceptance criteria", result.stderr)
                self.assertEqual(task_path.read_bytes(), original)
                self.assertEqual(list((tasks / "archive").iterdir()), [])

    def test_task_archive_requires_observed_or_passing_check(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        task_path = self.root / ".yhostack" / "tasks" / "sample.md"
        for proof in ('evidence: missing.txt', 'observed: ', 'check: export'):
            with self.subTest(proof=proof):
                contents = '---\nstatus: active\n---\n## Acceptance criteria\n- [x] Export all ({})\n'.format(proof)
                task_path.write_text(contents, encoding='utf-8')
                blocked = self.run_cli('task', 'archive', '--slug', 'sample')
                self.assertEqual(blocked.returncode, 2, blocked.stdout)
                self.assertEqual(task_path.read_text(encoding='utf-8'), contents)

        observed = '---\nstatus: active\n---\n## Acceptance criteria\n- [x] Export all (observed: reopened CSV has 10 rows)\n'
        task_path.write_text(observed, encoding='utf-8')
        accepted = self.run_cli('task', 'archive', '--slug', 'sample')
        self.assertEqual(accepted.returncode, 0, accepted.stderr)

    def test_checks_bind_archive_to_latest_run_in_this_task(self):
        self.assertEqual(self.run_cli('init', '--apply').returncode, 0)
        for slug in ('sample', 'other'):
            self.assertEqual(self.run_cli('task', 'new', '--slug', slug, '--title', 'Export').returncode, 0)
            task_path = self.root / '.yhostack' / 'tasks' / (slug + '.md')
            contents = task_path.read_text(encoding='utf-8').replace('- [ ]', '- [x] Export all (check: export)')
            task_path.write_text(contents, encoding='utf-8')
        for code in (0, 3, 0):
            job = json.dumps({'name': 'export', 'command': [sys.executable, '-c', 'raise SystemExit({})'.format(code)]})
            result = self.run_cli('checks', '--task', 'sample', '--job', job)
            self.assertEqual(result.returncode, int(code != 0), result.stderr)
            self.assertEqual(self.run_cli('task', 'archive', '--slug', 'other').returncode, 2)
            if code:
                blocked = self.run_cli('task', 'archive', '--slug', 'sample')
                self.assertEqual(blocked.returncode, 2)
                self.assertIn('export', blocked.stderr)
        archived = self.run_cli('task', 'archive', '--slug', 'sample')
        self.assertEqual(archived.returncode, 0, archived.stderr)
        log = next((self.root / '.yhostack/tasks/archive').rglob('sample.decisions.tsv'))
        log_contents = log.read_text(encoding='utf-8')
        self.assertIn('\tcheck\texport\t', log_contents)
        self.assertIn('\tpassed\n', log_contents)

    def test_checks_runs_independent_jobs_with_project_cwd_and_reports_failure(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        passed = self.run_cli(
            "checks", "--job", json.dumps({"name": "first", "command": [sys.executable, "-c", "print('proof')"]}),
            "--job", json.dumps({"name": "second", "command": [sys.executable, "-c", "raise SystemExit(3)"]}),
        )
        self.assertEqual(passed.returncode, 1)
        self.assertIn("Running 2 local checks with max concurrency 2", passed.stdout)
        self.assertIn("first: passed", passed.stdout)
        self.assertIn("proof", passed.stdout)
        self.assertIn("second: failed (3)", passed.stdout)

    def test_checks_rejects_invalid_commands_and_paths(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        self.assertEqual(self.run_cli("task", "new", "--slug", "sample", "--title", "Sample task").returncode, 0)
        log_path = self.root / ".yhostack" / "tasks" / "sample.decisions.tsv"
        original_log = log_path.read_text(encoding="utf-8")
        invalid_command = self.run_cli("checks", "--task", "sample", "--job", '{"name":"unsafe","command":"npm test"}')
        self.assertEqual(invalid_command.returncode, 2)
        self.assertEqual(log_path.read_text(encoding="utf-8"), original_log)
        invalid_cwd = self.run_cli("checks", "--task", "sample", "--job", json.dumps({"name": "escape", "command": [sys.executable, "-V"], "cwd": "../"}))
        self.assertEqual(invalid_cwd.returncode, 2)
        self.assertIn("stay inside the project", invalid_cwd.stderr)
        self.assertEqual(log_path.read_text(encoding="utf-8"), original_log)

    def test_blocked_archive_preserves_active_record(self):
        self.assertEqual(self.run_cli("init", "--apply").returncode, 0)
        tasks = self.root / ".yhostack" / "tasks"
        source = tasks / "sample.md"
        original = b"---\nstatus: active\n---\n## Acceptance criteria\n- [x] Done (observed: 10 rows exported)\n"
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
