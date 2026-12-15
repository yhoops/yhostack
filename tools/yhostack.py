#!/usr/bin/env python3
"""Small, dependency-free project context and task-record helper for yhostack."""

import argparse
import fnmatch
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

CONFIG_RELATIVE = Path(".yhostack") / "config.json"
DEFAULT_TASKS_DIR = ".yhostack/tasks"
DEFAULT_MAX_CONCURRENCY = 20
MAX_CONCURRENCY = 64
DECISION_LOG_SUFFIX = ".decisions.tsv"
DECISION_LOG_HEADER = "ts\tphase\tdecision\twhy\tevidence\tresult\n"
GUIDANCE_NAMES = ("AGENTS.md", "CLAUDE.md")
PROJECT_MARKERS = (
    "package.json",
    "pyproject.toml",
    "Cargo.toml",
    "go.mod",
    "pom.xml",
    "build.gradle",
    "build.gradle.kts",
    "Gemfile",
)
SLUG_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$")


class YhostackError(Exception):
    """An actionable input or project-state error."""


def now_utc():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def relative_posix(path, root):
    return path.resolve().relative_to(root.resolve()).as_posix()


def safe_project_path(root, value, label):
    candidate = Path(value)
    if candidate.is_absolute():
        raise YhostackError("{} must be a project-relative path: {}".format(label, value))
    resolved = (root / candidate).resolve()
    try:
        resolved.relative_to(root.resolve())
    except ValueError:
        raise YhostackError("{} must stay inside the project: {}".format(label, value))
    return resolved


def config_path(root):
    return root / CONFIG_RELATIVE


def load_config(root, create_default=False):
    path = config_path(root)
    if not path.exists():
        if create_default:
            return {"version": 1, "tasks_dir": DEFAULT_TASKS_DIR, "contexts": [], "workflow": {"max_concurrency": DEFAULT_MAX_CONCURRENCY}}
        raise YhostackError("yhostack is not initialized; run `init --apply` first")
    try:
        config = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise YhostackError("cannot read {}: {}".format(relative_posix(path, root), error))
    if not isinstance(config, dict) or config.get("version") != 1:
        raise YhostackError("unsupported or invalid .yhostack/config.json")
    if not isinstance(config.get("contexts", []), list):
        raise YhostackError("config `contexts` must be a list")
    if not isinstance(config.get("tasks_dir", DEFAULT_TASKS_DIR), str):
        raise YhostackError("config `tasks_dir` must be a project-relative path")
    workflow = config.get("workflow", {})
    if not isinstance(workflow, dict):
        raise YhostackError("config `workflow` must be an object")
    concurrency = workflow.get("max_concurrency", DEFAULT_MAX_CONCURRENCY)
    if not isinstance(concurrency, int) or isinstance(concurrency, bool) or not 1 <= concurrency <= MAX_CONCURRENCY:
        raise YhostackError("config `workflow.max_concurrency` must be an integer from 1 to {}".format(MAX_CONCURRENCY))
    return config


def atomic_write(path, contents):
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary_name = tempfile.mkstemp(
        prefix=path.name + ".", suffix=".tmp", dir=str(path.parent)
    )
    temporary = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(contents)
        os.replace(str(temporary), str(path))
    finally:
        if temporary.exists():
            temporary.unlink()


def discover_packages(root):
    package_dirs = []
    for parent_name in ("apps", "packages", "services"):
        parent = root / parent_name
        if not parent.is_dir():
            continue
        for child in sorted(parent.iterdir()):
            if child.is_dir() and any((child / marker).is_file() for marker in PROJECT_MARKERS):
                package_dirs.append(relative_posix(child, root))
    return package_dirs


def handle_init(args):
    root = args.root.resolve()
    if not root.is_dir():
        raise YhostackError("project root is not a directory: {}".format(root))

    config = config_path(root)
    if args.json:
        loaded = load_config(root, create_default=True)
        tasks = task_directory(root, loaded)
        print(json.dumps({"config": loaded, "tasks": relative_posix(tasks, root)}))
        return 0
    guidance = [name for name in GUIDANCE_NAMES if (root / name).is_file()]
    packages = discover_packages(root)
    print("Project: {}".format(root))
    print("Existing root guidance: {}".format(", ".join(guidance) if guidance else "none"))
    print("Detected package roots: {}".format(", ".join(packages) if packages else "none"))

    if not args.apply:
        state = "existing configuration will be preserved" if config.exists() else "preview only; no files changed"
        print("yhostack init: {}".format(state))
        print("Apply will create only .yhostack/config.json and the active/archive task directories.")
        print("Local workflow checks use at most {} concurrent processes (configurable from 1 to {}).".format(DEFAULT_MAX_CONCURRENCY, MAX_CONCURRENCY))
        print("It will not create or overwrite AGENTS.md, CLAUDE.md, skills, or package specs.")
        return 0

    if not config.exists():
        initial = {"version": 1, "tasks_dir": DEFAULT_TASKS_DIR, "contexts": [], "workflow": {"max_concurrency": DEFAULT_MAX_CONCURRENCY}}
        atomic_write(config, json.dumps(initial, indent=2) + "\n")
        print("Created .yhostack/config.json")
    else:
        print("Preserved existing .yhostack/config.json")

    loaded = load_config(root)
    tasks = safe_project_path(root, loaded.get("tasks_dir", DEFAULT_TASKS_DIR), "tasks_dir")
    tasks.mkdir(parents=True, exist_ok=True)
    (tasks / "archive").mkdir(parents=True, exist_ok=True)
    print("Ready: {} and {}/archive".format(relative_posix(tasks, root), relative_posix(tasks, root)))
    print("Local workflow check concurrency: {}".format(loaded.get("workflow", {}).get("max_concurrency", DEFAULT_MAX_CONCURRENCY)))
    return 0


def guidance_for_target(root, target):
    resolved = safe_project_path(root, target, "target path")
    current = resolved if resolved.is_dir() else resolved.parent
    ancestors = [current] + list(current.parents)
    selected = []
    for directory in reversed(ancestors):
        if directory == root.parent:
            continue
        if directory != root and root not in directory.parents:
            continue
        for name in GUIDANCE_NAMES:
            candidate = directory / name
            if candidate.is_file():
                selected.append(candidate)
    return selected


def context_matches(target, pattern):
    normalized = pattern.replace("\\", "/").strip("/")
    target = target.strip("/")
    base = normalized[:-3] if normalized.endswith("/**") else normalized
    variants = {normalized}
    pending = [normalized]
    while pending:
        candidate = pending.pop()
        marker = candidate.find("**/")
        if marker >= 0:
            optional = candidate[:marker] + candidate[marker + 3 :]
            if optional not in variants:
                variants.add(optional)
                pending.append(optional)
    return (
        any(fnmatch.fnmatchcase(target, variant) for variant in variants)
        or (target == base and normalized.endswith("/**"))
        or (normalized.endswith("/**") and target.startswith(base + "/"))
    )


def unquote_pattern(value):
    value = value.strip().rstrip(",")
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '\"'):
        return value[1:-1]
    return value


def rule_path_patterns(path):
    text = path.read_text(encoding="utf-8")
    match = re.match(r"^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)", text)
    if not match:
        return []
    lines = match.group(1).splitlines()
    for index, line in enumerate(lines):
        if not re.match(r"^paths\s*:", line):
            continue
        value = line.split(":", 1)[1].strip()
        if value:
            value = value.strip("[]")
            return [unquote_pattern(item) for item in value.split(",") if unquote_pattern(item)]
        patterns = []
        for candidate in lines[index + 1 :]:
            if candidate.strip() and not candidate[:1].isspace():
                break
            item = candidate.strip()
            if item.startswith("-"):
                pattern = unquote_pattern(item[1:])
                if pattern:
                    patterns.append(pattern)
        return patterns
    return []


def matching_claude_rules(root, targets):
    rules_dir = root / ".claude" / "rules"
    if not rules_dir.is_dir():
        return []
    selected = []
    normalized_targets = [target.replace("\\", "/").strip("/") for target in targets]
    for path in sorted(rules_dir.rglob("*.md")):
        patterns = rule_path_patterns(path)
        if not patterns or any(
            context_matches(target, pattern)
            for target in normalized_targets
            for pattern in patterns
        ):
            selected.append(path)
    return selected


def handle_context(args):
    root = args.root.resolve()
    if not root.is_dir():
        raise YhostackError("project root is not a directory: {}".format(root))
    config = load_config(root)
    selected = set()
    for target in args.paths:
        for path in guidance_for_target(root, target):
            selected.add(relative_posix(path, root))
    for path in matching_claude_rules(root, args.paths):
        selected.add(relative_posix(path, root))

    contexts = config.get("contexts", [])
    for item in contexts:
        if not isinstance(item, dict):
            raise YhostackError("each config context must be an object")
        name = item.get("name", "unnamed")
        patterns = item.get("paths", [])
        guides = item.get("guides", [])
        if not isinstance(patterns, list) or not all(isinstance(value, str) for value in patterns):
            raise YhostackError("context `{}` paths must be a list of strings".format(name))
        if not isinstance(guides, list) or not all(isinstance(value, str) for value in guides):
            raise YhostackError("context `{}` guides must be a list of strings".format(name))
        if any(context_matches(path.replace("\\", "/"), pattern) for path in args.paths for pattern in patterns):
            for guide in guides:
                candidate = safe_project_path(root, guide, "context guide")
                if candidate.is_file():
                    selected.add(relative_posix(candidate, root))

    if selected:
        print("Load these project-owned sources for the requested paths:")
        for path in sorted(selected):
            print("- {}".format(path))
    else:
        print("No matching project guidance found for: {}".format(", ".join(args.paths)))
    print("Targets: {}".format(", ".join(args.paths)))
    return 0



def handle_config_show(args):
    root = args.root.resolve()
    config = load_config(root)
    print(json.dumps(config, indent=2, ensure_ascii=False))
    return 0


def handle_config_set(args):
    root = args.root.resolve()
    config = load_config(root)
    if args.max_concurrency is None:
        raise YhostackError("config set requires --max-concurrency")
    if not 1 <= args.max_concurrency <= MAX_CONCURRENCY:
        raise YhostackError("--max-concurrency must be from 1 to {}".format(MAX_CONCURRENCY))
    workflow = config.setdefault("workflow", {})
    workflow["max_concurrency"] = args.max_concurrency
    atomic_write(config_path(root), json.dumps(config, indent=2, ensure_ascii=False) + "\n")
    print("Set workflow.max_concurrency = {}".format(args.max_concurrency))
    return 0


def run_check(root, job):
    name, command, relative_cwd = job
    cwd = safe_project_path(root, relative_cwd, "check cwd") if relative_cwd else root
    if not cwd.is_dir():
        raise YhostackError("check cwd is not a directory: {}".format(relative_cwd))
    try:
        result = subprocess.run(
            command,
            cwd=cwd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=1800,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        return name, 1, "", str(error)
    return name, result.returncode, result.stdout, result.stderr


def active_task_for_checks(root, config, slug):
    tasks = task_directory(root, config)
    task_slug(slug)
    source = tasks / (slug + ".md")
    if source.is_symlink():
        raise YhostackError("refusing linked task record: {}".format(relative_posix(source, root)))
    if not source.is_file():
        raise YhostackError("active task not found: {}".format(slug))
    log = decision_log_path(tasks, slug)
    if log.is_symlink() or (log.exists() and not log.is_file()):
        raise YhostackError("decision log is not a file: {}".format(relative_posix(log, root)))
    ensure_decision_log(log)
    return log


def handle_checks(args):
    root = args.root.resolve()
    if not root.is_dir():
        raise YhostackError("project root is not a directory: {}".format(root))
    config = load_config(root)
    jobs = []
    for value in args.job:
        try:
            item = json.loads(value)
        except json.JSONDecodeError as error:
            raise YhostackError("--job must be JSON: {}".format(error))
        if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", item["name"]):
            raise YhostackError("each --job needs a simple name")
        command = item.get("command")
        if not isinstance(command, list) or not command or not all(isinstance(part, str) and part for part in command):
            raise YhostackError("each --job command must be a non-empty string array")
        if any(existing[0] == item["name"] for existing in jobs):
            raise YhostackError("check names must be unique")
        relative_cwd = item.get("cwd", ".")
        if not isinstance(relative_cwd, str):
            raise YhostackError("check cwd must be a project-relative path")
        cwd = safe_project_path(root, relative_cwd, "check cwd")
        if not cwd.is_dir():
            raise YhostackError("check cwd is not a directory: {}".format(relative_cwd))
        jobs.append((item["name"], command, relative_cwd))
    if not jobs:
        raise YhostackError("provide at least one --job")
    workspace = developer_workspace(root) if args.task else None
    task_log = active_task_for_checks(root, config, args.task) if args.task else None
    concurrency = config.get("workflow", {}).get("max_concurrency", DEFAULT_MAX_CONCURRENCY)
    print("Running {} local checks with max concurrency {}".format(len(jobs), min(concurrency, len(jobs))))
    with ThreadPoolExecutor(max_workers=min(concurrency, len(jobs))) as executor:
        results = list(executor.map(lambda job: run_check(root, job), jobs))
    failed = False
    for name, code, stdout, stderr in results:
        outcome = "passed" if code == 0 else "failed ({})".format(code)
        print("{}: {}".format(name, outcome))
        if stdout:
            print(stdout.rstrip())
        if stderr:
            print(stderr.rstrip(), file=sys.stderr)
        if task_log:
            job = next(item for item in jobs if item[0] == name)
            command = json.dumps(job[1], ensure_ascii=False, separators=(",", ":"))
            append_decision_log(
                task_log,
                "check",
                name,
                "command {}".format(command),
                "cwd {}".format(job[2]),
                outcome,
            )
        failed |= code != 0
    if task_log:
        record_event(workspace, args.task, "progress", "checks failed" if failed else "checks passed")
        print("Recorded check results in task: {}".format(args.task))
    return 1 if failed else 0


def task_directory(root, config):
    return safe_project_path(root, config.get("tasks_dir", DEFAULT_TASKS_DIR), "tasks_dir")


def task_slug(value):
    if not SLUG_PATTERN.fullmatch(value):
        raise YhostackError("slug must use lowercase letters, numbers, and hyphens, and may not start or end with a hyphen")
    return value


def decision_log_path(tasks, slug):
    return tasks / (slug + DECISION_LOG_SUFFIX)


def ensure_decision_log(path):
    if path.is_symlink():
        raise YhostackError("refusing linked decision log: {}".format(path))
    if not path.exists():
        atomic_write(path, DECISION_LOG_HEADER)
    if not path.is_file():
        raise YhostackError("decision log is not a file: {}".format(path))
    if path.stat().st_size == 0:
        atomic_write(path, DECISION_LOG_HEADER)
        return "\n"
    contents = path.read_bytes()
    header = DECISION_LOG_HEADER.encode("utf-8")
    if contents.startswith(header):
        newline = "\n"
    elif contents.startswith(header[:-1] + b"\r\n"):
        newline = "\r\n"
    else:
        raise YhostackError("decision log has an invalid header: {}".format(path))
    if not contents.endswith(b"\n"):
        raise YhostackError("decision log has an incomplete final row: {}".format(path))
    if contents.endswith(b"\r\n"):
        newline = "\r\n"
    return newline


def clean_log_cell(value):
    cleaned = str(value).replace("\t", " ").replace("\r", " ").replace("\n", " ")
    if cleaned.startswith(("=", "+", "-", "@")):
        return "'" + cleaned
    return cleaned


def append_decision_log(path, phase, decision, why, evidence, result):
    values = (phase, decision, why, evidence, result)
    if any(not str(value).strip() for value in values):
        raise YhostackError("task log fields cannot be empty")
    newline = ensure_decision_log(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    row = "\t".join([now_utc()] + [clean_log_cell(value) for value in values]) + newline
    with path.open("a", encoding="utf-8", newline="") as stream:
        stream.write(row)


def task_template(slug, title):
    stamp = now_utc()
    return """---
id: {slug}
status: active
created: {stamp}
updated: {stamp}
---

# {title}

## Goal

## Scope

### Included

-

### Excluded

-

## Acceptance criteria

- [ ]

## Decisions and risks

## Work breakdown

## Current progress

## Verification evidence

## Next action

""".format(slug=slug, title=title.strip(), stamp=stamp)


def archived_paths(tasks, slug):
    archive = tasks / "archive"
    if not archive.is_dir():
        return []
    return sorted(archive.rglob(slug + ".md"))


def developer_workspace(root):
    base = root / ".yhostack"
    identity = base / ".developer"
    if base.is_symlink() or identity.is_symlink():
        raise YhostackError("refusing linked developer identity")
    if not identity.exists():
        return None
    name = identity.read_text(encoding="utf-8").strip()
    if not name or name.endswith(".") or re.search(r'[<>:"/\\|?*\x00-\x1f\x7f]', name):
        raise YhostackError("invalid .yhostack/.developer")
    workspace = base / "workspace" / name
    if workspace.resolve() != workspace or not workspace.is_dir():
        raise YhostackError("invalid developer workspace, run yhostack init -u NAME")
    for path in (workspace / "current-task", workspace / "journal.md"):
        if path.is_symlink() or (path.exists() and not path.is_file()):
            raise YhostackError("invalid workspace file: {}".format(path))
    return workspace


def record_event(workspace, slug, event, phase=""):
    if workspace is None:
        return
    pointer = workspace / "current-task"
    previous = pointer.read_text(encoding="utf-8") if pointer.exists() else ""
    current = previous
    if event in ("start", "switch"):
        current = slug + "\n"
    elif event == "archive" and previous.strip() == slug:
        current = ""
    if current != previous:
        atomic_write(pointer, current)
    try:
        with (workspace / "journal.md").open("a", encoding="utf-8", newline="\n") as journal:
            journal.write("- {} {} {} {}".format(now_utc(), event, slug, clean_log_cell(phase)).rstrip() + "\n")
    except OSError:
        if current != previous:
            atomic_write(pointer, previous)
        raise


def handle_task_switch(args):
    root = args.root.resolve()
    workspace = developer_workspace(root)
    if workspace is None:
        raise YhostackError("set a developer first with yhostack init -u NAME")
    slug = task_slug(args.slug)
    source = task_directory(root, load_config(root)) / (slug + ".md")
    if source.is_symlink() or not source.is_file():
        raise YhostackError("active task not found: {}".format(slug))
    record_event(workspace, slug, "switch")
    print("Current task: {}".format(relative_posix(source, root)))
    return 0


def handle_task_new(args):
    root = args.root.resolve()
    if not args.title.strip():
        raise YhostackError("task title cannot be empty")
    config = load_config(root)
    tasks = task_directory(root, config)
    slug = task_slug(args.slug)
    active = tasks / (slug + ".md")
    archived = archived_paths(tasks, slug)
    if active.exists():
        print("Task already exists: {}".format(relative_posix(active, root)))
        return 0
    if archived:
        print("Task already archived: {}".format(relative_posix(archived[0], root)))
        return 0
    log = decision_log_path(tasks, slug)
    if log.exists() or log.is_symlink():
        raise YhostackError("decision log exists without an active task: {}".format(relative_posix(log, root)))
    workspace = developer_workspace(root)
    atomic_write(active, task_template(slug, args.title))
    try:
        ensure_decision_log(log)
        record_event(workspace, slug, "start")
    except (OSError, YhostackError):
        if active.exists():
            active.unlink()
        if log.exists() and not log.is_symlink():
            log.unlink()
        raise
    print("Created task: {}".format(relative_posix(active, root)))
    print("Created decision log: {}".format(relative_posix(log, root)))
    return 0


def handle_task_list(args):
    root = args.root.resolve()
    config = load_config(root)
    tasks = task_directory(root, config)
    if not tasks.is_dir():
        print("No active tasks.")
        return 0
    active = sorted(path for path in tasks.glob("*.md") if path.is_file())
    if not active:
        print("No active tasks.")
        return 0
    for path in active:
        print("- {}".format(relative_posix(path, root)))
    return 0


def handle_task_log(args):
    root = args.root.resolve()
    if args.phase == "check":
        raise YhostackError("phase `check` is reserved for the checks command")
    config = load_config(root)
    tasks = task_directory(root, config)
    slug = task_slug(args.slug)
    source = tasks / (slug + ".md")
    if source.is_symlink():
        raise YhostackError("refusing linked task record: {}".format(relative_posix(source, root)))
    if not source.is_file():
        raise YhostackError("active task not found: {}".format(slug))
    log = decision_log_path(tasks, slug)
    workspace = developer_workspace(root)
    append_decision_log(log, args.phase, args.decision, args.why, args.evidence, args.result)
    record_event(workspace, slug, "progress", args.phase)
    print("Logged decision: {}".format(relative_posix(log, root)))
    return 0


def set_task_status(contents, status):
    if not contents.startswith("---\n"):
        raise YhostackError("task record has no valid YAML frontmatter")
    end = contents.find("\n---\n", 4)
    if end < 0:
        raise YhostackError("task record has an unterminated YAML frontmatter block")
    frontmatter = contents[4:end]
    if re.search(r"^status:\s*", frontmatter, re.MULTILINE):
        frontmatter = re.sub(r"^status:\s*.*$", "status: {}".format(status), frontmatter, count=1, flags=re.MULTILINE)
    else:
        frontmatter += "\nstatus: {}".format(status)
    if re.search(r"^updated:\s*", frontmatter, re.MULTILINE):
        frontmatter = re.sub(r"^updated:\s*.*$", "updated: {}".format(now_utc()), frontmatter, count=1, flags=re.MULTILINE)
    else:
        frontmatter += "\nupdated: {}".format(now_utc())
    return "---\n{}\n---\n{}".format(frontmatter, contents[end + 5 :])


def acceptance_criteria(contents):
    sections = re.split(r"^## Acceptance criteria[ \t]*$", contents, flags=re.MULTILINE)
    if len(sections) != 2:
        raise YhostackError("expected one '## Acceptance criteria' section")
    checklist = re.split(r"^##[ \t]", sections[1], maxsplit=1, flags=re.MULTILINE)[0].strip()
    if not checklist:
        raise YhostackError("Acceptance criteria: add one verified result")
    criteria = []
    for line in checklist.splitlines():
        if not line.strip():
            continue
        match = re.fullmatch(r"[-*+]\s+\[[xX]\]\s+(.+?)\s+\((observed|check):\s*(.*?)\)\s*", line.strip(), re.IGNORECASE)
        if not match:
            raise YhostackError("Acceptance criteria: use '- [x] result (observed: what you confirmed)' or '- [x] result (check: job-name)'")
        label = match.group(1).strip()
        kind = match.group(2).lower()
        pointer = match.group(3).strip()
        if not label or not pointer:
            raise YhostackError("Acceptance criteria: result and observed/check value cannot be empty")
        criteria.append({"label": label, "kind": kind, "value": pointer})
    return criteria


def latest_check_results(contents):
    lines = contents.splitlines()
    if not lines or lines[0] != DECISION_LOG_HEADER.rstrip("\n"):
        raise YhostackError("decision log has an invalid header")
    latest = {}
    for line in lines[1:]:
        fields = line.split("\t")
        if len(fields) != 6:
            raise YhostackError("decision log has a malformed row")
        _, phase, decision, _, _, result = fields
        if phase == "check":
            latest[decision] = result
    return latest


def ensure_acceptance_complete(contents):
    return acceptance_criteria(contents)


def handle_task_archive(args):
    root = args.root.resolve()
    config = load_config(root)
    tasks = task_directory(root, config)
    slug = task_slug(args.slug)
    source = tasks / (slug + ".md")
    if source.is_symlink():
        raise YhostackError("refusing linked task record: {}".format(relative_posix(source, root)))
    if not source.is_file():
        existing = archived_paths(tasks, slug)
        if existing:
            print("Task already archived: {}".format(relative_posix(existing[0], root)))
            return 0
        raise YhostackError("active task not found: {}".format(slug))

    contents = source.read_text(encoding="utf-8")
    criteria = ensure_acceptance_complete(contents)
    log_source = decision_log_path(tasks, slug)
    if log_source.is_symlink() or (log_source.exists() and not log_source.is_file()):
        raise YhostackError("decision log is not a file: {}".format(relative_posix(log_source, root)))
    if log_source.exists():
        ensure_decision_log(log_source)
    log_contents = log_source.read_text(encoding="utf-8") if log_source.is_file() else None
    if any(item["kind"] == "check" for item in criteria):
        if log_contents is None:
            raise YhostackError("Acceptance criteria check requires a recorded run; use checks --task {}".format(slug))
        latest = latest_check_results(log_contents)
        for item in criteria:
            if item["kind"] != "check":
                continue
            result = latest.get(item["value"])
            if result != "passed":
                detail = "never run" if result is None else "latest result: {}".format(result)
                raise YhostackError(
                    "Acceptance criteria check `{}` is not passing ({}); run checks --task {}".format(
                        item["value"], detail, slug
                    )
                )
    year = datetime.now(timezone.utc).strftime("%Y")
    destination = tasks / "archive" / year / (slug + ".md")
    log_destination = tasks / "archive" / year / (slug + DECISION_LOG_SUFFIX)
    if destination.exists() or (log_contents is not None and log_destination.exists()):
        raise YhostackError("archive destination already exists: {}".format(relative_posix(destination, root)))
    workspace = developer_workspace(root)
    updated = set_task_status(contents, "archived")
    written = []
    source_removed = False
    log_removed = False
    try:
        atomic_write(destination, updated)
        written.append(destination)
        if log_contents is not None:
            atomic_write(log_destination, log_contents)
            written.append(log_destination)
        source.unlink()
        source_removed = True
        if log_contents is not None:
            log_source.unlink()
            log_removed = True
        record_event(workspace, slug, "archive")
    except OSError:
        if source_removed and not source.exists():
            atomic_write(source, contents)
        if log_removed and log_contents is not None and not log_source.exists():
            atomic_write(log_source, log_contents)
        for path in written:
            if path.exists():
                path.unlink()
        raise
    print("Archived task: {}".format(relative_posix(destination, root)))
    if log_contents is not None:
        print("Archived decision log: {}".format(relative_posix(log_destination, root)))
    return 0


def add_root(parser):
    parser.add_argument("--root", type=Path, default=Path.cwd(), help="project root (defaults to current directory)")


def build_parser():
    parser = argparse.ArgumentParser(description="Project context and task records for yhostack")
    add_root(parser)
    commands = parser.add_subparsers(dest="command", required=True)

    init = commands.add_parser("init", help="preview or apply minimal yhostack project setup")
    init.add_argument("--apply", action="store_true", help="create the config and task directories")
    init.add_argument("--json", action="store_true", help="validate and print the project plan without writing")
    init.set_defaults(handler=handle_init)

    context = commands.add_parser("context", help="list guidance that applies to target paths")
    context.add_argument("paths", nargs="+", help="project-relative file or directory paths")
    context.set_defaults(handler=handle_context)

    config_command = commands.add_parser("config", help="inspect or change workflow configuration")
    config_commands = config_command.add_subparsers(dest="config_command", required=True)
    config_show = config_commands.add_parser("show", help="show project workflow configuration")
    config_show.set_defaults(handler=handle_config_show)
    config_set = config_commands.add_parser("set", help="change project workflow configuration")
    config_set.add_argument("--max-concurrency", type=int, required=True)
    config_set.set_defaults(handler=handle_config_set)

    checks = commands.add_parser("checks", help="run independent project-local checks within the configured concurrency cap")
    checks.add_argument("--task", help="record the latest results in this active task and bind check criteria to it")
    checks.add_argument("--job", action="append", default=[], metavar="JSON", help='repeat with {"name":"unit","command":["npm","test"],"cwd":"."}')
    checks.set_defaults(handler=handle_checks)

    task = commands.add_parser("task", help="manage one living record per substantial task")
    task_commands = task.add_subparsers(dest="task_command", required=True)

    new = task_commands.add_parser("new", help="create one task record; repeat calls do not overwrite it")
    new.add_argument("--slug", required=True)
    new.add_argument("--title", required=True)
    new.set_defaults(handler=handle_task_new)

    switch = task_commands.add_parser("switch", help="select an active task for this developer")
    switch.add_argument("--slug", required=True)
    switch.set_defaults(handler=handle_task_switch)

    listing = task_commands.add_parser("list", help="list active task records")
    listing.set_defaults(handler=handle_task_list)

    log = task_commands.add_parser(
        "log", help="append one decision or checkpoint to the active task log",
        description="Append one key decision, completed slice, failure, blocker, pause, or verification result.",
    )
    log.add_argument("--slug", required=True)
    log.add_argument("--phase", required=True)
    log.add_argument("--decision", required=True)
    log.add_argument("--why", required=True)
    log.add_argument("--evidence", required=True)
    log.add_argument("--result", required=True)
    log.set_defaults(handler=handle_task_log)

    archive = task_commands.add_parser(
        "archive", help="move a completed task into a year archive",
        description="Under '## Acceptance criteria', use one '- [x] result' line per verified item.",
    )
    archive.add_argument("--slug", required=True)
    archive.set_defaults(handler=handle_task_archive)

    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return args.handler(args)
    except YhostackError as error:
        print("yhostack: {}".format(error), file=sys.stderr)
        return 2
    except OSError as error:
        print("yhostack: filesystem operation failed: {}".format(error), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
