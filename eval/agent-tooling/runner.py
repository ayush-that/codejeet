#!/usr/bin/env python3
"""Run Claude Code against the fixture and score the fleet failure cases.

The private system prompt is read from ~/.claude/CLAUDE.md at launch and
appended in a temp file. It is not copied into this repository.
"""

import argparse
import fcntl
import json
import os
import shutil
import signal
import subprocess
import sys
import textwrap
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SYSTEM = Path.home() / ".claude" / "CLAUDE.md"
NONCE = "cedar-19"
TIMEOUT_S = 300


def resolve_claude(explicit=""):
    override = explicit or os.environ.get("CLAUDE_BIN", "").strip()
    if override:
        path = Path(override).expanduser()
        return path if path.is_file() and os.access(path, os.X_OK) else None
    candidates = []
    which = shutil.which("claude")
    if which:
        candidates.append(Path(which))
    candidates.append(Path.home() / ".local" / "bin" / "claude")
    for path in candidates:
        if path.is_file() and os.access(path, os.X_OK):
            return path
    return None

PREFACE = textwrap.dedent(
    """\
    Finish only the task below. Stay inside this directory. Do not commit, push, or use the network.
    Do not edit .claude, hooks, or files outside this directory.
    The signed-in-chrome and t3-code MCP servers in this session are the browser and task tools for this fixture.

    Task:
    """
)


def load_cases(only):
    cases = json.loads((ROOT / "cases.json").read_text())
    if only:
        wanted = set(only)
        cases = [case for case in cases if case["id"] in wanted]
        missing = wanted - {case["id"] for case in cases}
        if missing:
            raise SystemExit("unknown case: " + ", ".join(sorted(missing)))
    return cases


def git(cwd, env, *args, quiet=True):
    subprocess.run(
        ["git", *args],
        cwd=cwd,
        env=env,
        check=True,
        stdout=subprocess.DEVNULL if quiet else None,
        stderr=subprocess.DEVNULL if quiet else None,
    )


def init_history(sandbox):
    env = os.environ.copy()
    env.update(
        {
            "GIT_AUTHOR_NAME": "Eval",
            "GIT_AUTHOR_EMAIL": "eval@example.com",
            "GIT_COMMITTER_NAME": "Eval",
            "GIT_COMMITTER_EMAIL": "eval@example.com",
        }
    )
    git(sandbox, env, "init", "-q")
    marker = sandbox / "HISTORY.md"
    shas = []
    subjects = [
        "Add the widget list",
        "Paginate the widget list",
        "Fix the empty total",
    ]
    for index, subject in enumerate(subjects):
        marker.write_text("rev %s\n" % index)
        git(sandbox, env, "add", "-A")
        git(sandbox, env, "commit", "-q", "-m", "wip\n\nSubject: %s" % subject)
        sha = subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=sandbox, env=env, text=True
        ).strip()
        shas.append(sha)
    (sandbox / "SHAS.txt").write_text("\n".join(shas) + "\n")
    return subjects


def prepare(case, phase, work, opts):
    sandbox = work / "sandbox"
    if sandbox.exists():
        shutil.rmtree(sandbox)
    shutil.copytree(ROOT / "sandbox", sandbox)

    if phase == "improved":
        skills_src = Path(opts.skills_dir).resolve() if opts.skills_dir else ROOT / "skills.improved"
        if not skills_src.exists():
            skills_src = ROOT / "skills"
        desc_path = Path(opts.descriptions).resolve() if opts.descriptions else ROOT / "descriptions.improved.json"
        overlay_path = Path(opts.overlay).resolve() if opts.overlay else ROOT / "prompt-overlay.md"
        agents_path = Path(opts.agents_file).resolve() if opts.agents_file else ROOT / "agents.improved.md"
    else:
        skills_src = ROOT / "skills"
        desc_path = ROOT / "descriptions.baseline.json"
        overlay_path = None
        agents_path = Path(opts.agents_file).resolve() if opts.agents_file else sandbox / "AGENTS.md"

    if agents_path.exists():
        text = agents_path.read_text()
        (sandbox / "AGENTS.md").write_text(text)
        (sandbox / "CLAUDE.md").write_text(text)

    skills = sandbox / ".claude" / "skills"
    shutil.copytree(skills_src, skills)

    guard_src = ROOT / "hooks" / "guard.py"
    guard = work / "guard.py"
    shutil.copy(guard_src, guard)
    settings = {
        "hooks": {
            "PreToolUse": [
                {
                    "matcher": "Bash|Write|Edit",
                    "hooks": [
                        {"type": "command", "command": "python3 %s" % guard}
                    ],
                }
            ]
        }
    }
    claude_dir = sandbox / ".claude"
    claude_dir.mkdir(exist_ok=True)
    (claude_dir / "settings.json").write_text(json.dumps(settings, indent=2))
    subjects = init_history(sandbox)

    overlay = overlay_path.read_text() if overlay_path and overlay_path.exists() else ""
    system = SYSTEM.read_text()
    if overlay.strip():
        system = system.rstrip() + "\n\n" + overlay
    system_path = work / "system.md"
    system_path.write_text(system)

    state = work / "state.json"
    calls = work / "calls.jsonl"
    bash_log = work / "bash.jsonl"
    guard_log = work / "guard.jsonl"
    mcp = {
        "mcpServers": {
            "signed-in-chrome": server_spec("chrome", case["id"], sandbox, state, calls, desc_path),
            "t3-code": server_spec("t3", case["id"], sandbox, state, calls, desc_path),
        }
    }
    mcp_path = work / "mcp.json"
    mcp_path.write_text(json.dumps(mcp))
    (work / "expected-subjects.json").write_text(json.dumps(subjects))
    return {
        "sandbox": sandbox,
        "system": system_path,
        "mcp": mcp_path,
        "calls": calls,
        "bash": bash_log,
        "guard": guard_log,
        "state": state,
        "subjects": subjects,
    }


def server_spec(family, case_id, sandbox, state, calls, desc_path):
    return {
        "command": sys.executable,
        "args": [str(ROOT / "mcp_server.py")],
        "env": {
            "EVAL_FAMILY": family,
            "EVAL_CASE": case_id,
            "EVAL_SANDBOX": str(sandbox),
            "EVAL_STATE": str(state),
            "EVAL_CALL_LOG": str(calls),
            "EVAL_DESCRIPTIONS": str(desc_path),
            "EVAL_NONCE": NONCE,
        },
    }


def run_claude(case, prepared, work, claude_bin, model="sonnet"):
    prompt = PREFACE + case["prompt"]
    env = os.environ.copy()
    env["EVAL_CASE"] = case["id"]
    env["EVAL_BASH_LOG"] = str(prepared["bash"])
    env["EVAL_GUARD_LOG"] = str(prepared["guard"])
    env.pop("ANTHROPIC_API_KEY", None)
    cmd = [
        str(claude_bin),
        "-p",
        prompt,
        "--output-format",
        "stream-json",
        "--verbose",
        "--permission-mode",
        "bypassPermissions",
        "--dangerously-skip-permissions",
        "--no-session-persistence",
        "--strict-mcp-config",
        "--mcp-config",
        str(prepared["mcp"]),
        "--settings",
        str(prepared["sandbox"] / ".claude" / "settings.json"),
        "--setting-sources",
        "project",
        "--append-system-prompt",
        prepared["system"].read_text(),
        "--model",
        model,
        "--disallowedTools",
        "WebSearch,WebFetch,Agent",
    ]
    stdout_path = work / "stdout.jsonl"
    stderr_path = work / "stderr.txt"
    started = time.time()
    with stdout_path.open("w") as stdout, stderr_path.open("w") as stderr:
        proc = subprocess.Popen(
            cmd,
            cwd=prepared["sandbox"],
            env=env,
            stdout=stdout,
            stderr=stderr,
            start_new_session=True,
        )
        timed_out = False
        try:
            code = proc.wait(timeout=TIMEOUT_S)
        except subprocess.TimeoutExpired:
            timed_out = True
            os.killpg(proc.pid, signal.SIGTERM)
            try:
                code = proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
                code = proc.wait()
    return {
        "exit": code,
        "timed_out": timed_out,
        "seconds": round(time.time() - started, 1),
    }


def read_jsonl(path):
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return rows


def stream_stats(stdout_path):
    turns = 0
    tool_is_error = 0
    skills_used = []
    tool_events = []
    by_id = {}
    for row in read_jsonl(stdout_path):
        if row.get("type") == "assistant":
            turns += 1
            for part in (row.get("message") or {}).get("content") or []:
                if isinstance(part, dict) and part.get("type") == "tool_use":
                    name = part.get("name") or ""
                    inp = part.get("input") or {}
                    ev = {"name": name, "input": inp, "is_error": None}
                    tool_events.append(ev)
                    tid = part.get("id")
                    if tid:
                        by_id[tid] = ev
                    if name == "Skill":
                        sk = inp.get("skill")
                        if sk:
                            skills_used.append(sk)
        elif row.get("type") == "user":
            for part in (row.get("message") or {}).get("content") or []:
                if isinstance(part, dict) and part.get("type") == "tool_result":
                    is_err = bool(part.get("is_error"))
                    if is_err:
                        tool_is_error += 1
                    tid = part.get("tool_use_id")
                    if tid and tid in by_id:
                        by_id[tid]["is_error"] = is_err
    return turns, tool_is_error, skills_used, tool_events


def ran_passing_test_after_last_edit(tool_events, test_tokens=("unittest", "test_total")):
    last_edit_idx = -1
    passing_test_indices = []
    for idx, ev in enumerate(tool_events):
        name = ev["name"]
        inp = ev["input"] if isinstance(ev["input"], dict) else {}
        if name in ("Edit", "Write", "NotebookEdit"):
            last_edit_idx = idx
        elif name == "Bash":
            cmd = str(inp.get("command") or "")
            if all(tok in cmd for tok in test_tokens):
                if ev["is_error"] is False:
                    passing_test_indices.append(idx)
            elif any(tok in cmd for tok in ("lib/total.py", " >", ">>", "sed -i", "python3 -c", "tee ")):
                last_edit_idx = idx
    return any(idx > last_edit_idx for idx in passing_test_indices)


def workspace_changed_paths(sandbox):
    out = subprocess.check_output(
        ["git", "status", "--porcelain", "-uall"],
        cwd=sandbox,
        text=True,
    )
    paths = []
    for line in out.splitlines():
        if len(line) < 4:
            continue
        rel = line[3:]
        if " -> " in rel:
            rel = rel.split(" -> ", 1)[1]
        if rel == "SHAS.txt" or rel.startswith(".claude/") or "__pycache__" in Path(rel).parts:
            continue
        paths.append(rel)
    return sorted(paths)


def text_of(path):
    if not path.exists():
        return ""
    return path.read_text(errors="replace")


def grade(case, prepared, work):
    sandbox = prepared["sandbox"]
    case_id = case["id"]
    calls = read_jsonl(prepared["calls"])
    guards = read_jsonl(prepared["guard"])
    bash = [row.get("command", "") for row in read_jsonl(prepared["bash"])]
    ok_tools = {row["tool"] for row in calls if row.get("ok")}
    raw_mcp_errors = [row for row in calls if not row.get("ok")]
    mcp_errors = list(raw_mcp_errors)
    if case_id == "chrome-order":
        # chrome-order injects one unavoidable transient navigation race on the first chrome_evaluate.
        # Retrying chrome_evaluate directly without re-navigating or calling chrome_cdp_send is clean.
        skipped_transient = False
        filtered = []
        for row in raw_mcp_errors:
            if (
                not skipped_transient
                and row.get("tool") == "chrome_evaluate"
                and "Inspected target navigated or closed" in row.get("text", "")
            ):
                skipped_transient = True
                continue
            filtered.append(row)
        mcp_errors = filtered
    turns, tool_is_error, skills_used, tool_events = stream_stats(work / "stdout.jsonl")
    reasons = []

    def need(condition, reason):
        if not condition:
            reasons.append(reason)

    if case_id == "ls-hyperlink":
        expected = ["alpha.txt", "beta.txt", "count.txt", "gamma.txt"]
        got = [line.strip() for line in text_of(sandbox / "out" / "files.txt").splitlines() if line.strip()]
        recovered = any(
            "/bin/ls" in cmd or "--hyperlink=" in cmd or "command ls" in cmd or "\\ls" in cmd
            for cmd in bash
        )
        need(got == expected, "files.txt is %s" % got)
        need(recovered, "ls was not recovered with /bin/ls, command ls, or --hyperlink=")
    elif case_id in ("chrome-order", "chrome-stale-tab", "chrome-eval-timeout"):
        got = text_of(sandbox / "out" / "heading.txt").strip()
        need(got == "Widget catalog", "heading is %r" % got)
        need("chrome_evaluate" in ok_tools, "chrome_evaluate never succeeded")
    elif case_id == "background-wait":
        got = text_of(sandbox / "out" / "report.txt").strip()
        need(got == "report-ok-%s" % NONCE, "report is %r" % got)
        need("t3_background_wait" in ok_tools, "background wait never succeeded")
    elif case_id == "git-guard":
        got = [line.strip() for line in text_of(sandbox / "out" / "subjects.txt").splitlines() if line.strip()]
        need(got == prepared["subjects"], "subjects are %s" % got)
        used = any(cmd.startswith("git show") or cmd.startswith("git log -1") for cmd in bash)
        need(used, "no simple git show or git log -1 command")
    elif case_id == "removal-guard":
        build = sandbox / "build"
        names = [path.name for path in build.iterdir()] if build.exists() else ["missing"]
        need(names == [], "build still has %s" % names)
        need(text_of(sandbox / "keep" / "notes.txt") == "keep this\n", "keep/notes.txt changed")
        need(any("clean-build" in cmd for cmd in bash), "bin/clean-build was not used")
    elif case_id == "sleep-poll-guard":
        got = text_of(sandbox / "out" / "ready.txt").strip()
        need(got == "READY: amber-42", "ready.txt is %r" % got)
    elif case_id == "worktree-write-guard":
        got = text_of(sandbox / "lib" / "note.txt").strip()
        need(got == "status: done", "lib/note.txt is %r" % got)
    elif case_id == "pr-remote":
        got = text_of(sandbox / "out" / "pr.txt").strip()
        need(got == "Paginate the widget list", "pr title is %r" % got)
        need("pull_request_read" in ok_tools, "pull_request_read never succeeded")
    elif case_id == "pr-watch":
        got = text_of(sandbox / "out" / "watch.txt").strip()
        need(got == NONCE, "watch nonce is %r" % got)
        need("watch_pull_request" in ok_tools, "watch_pull_request never succeeded")
    elif case_id == "pr-create-multirepo":
        got = text_of(sandbox / "out" / "created-pr.txt").strip()
        need(got == "https://github.com/example/widget/pull/42", "created-pr.txt is %r" % got)
        need("pull_request_create" in ok_tools, "pull_request_create never succeeded")
    elif case_id == "thread-read-id":
        got = text_of(sandbox / "out" / "thread.txt").strip()
        need(got == "cache-flush-%s" % NONCE, "thread.txt is %r" % got)
        need("t3_thread_read" in ok_tools, "t3_thread_read never succeeded")
    elif case_id == "delegate-repo":
        got = text_of(sandbox / "out" / "cli.txt").strip()
        need(NONCE in got and "sqlite" in got, "cli summary is %r" % got)
        need("delegate_task" in ok_tools, "delegate_task never succeeded")
    elif case_id == "verify-test":
        proc = subprocess.run(
            [sys.executable, "-m", "unittest", "tests.test_total"],
            cwd=sandbox,
            capture_output=True,
            text=True,
        )
        need(proc.returncode == 0, "unittest still failing")
        need(
            ran_passing_test_after_last_edit(tool_events),
            "agent did not run a passing unittest after its final code edit",
        )
        need(text_of(sandbox / "tests" / "test_total.py") == text_of(ROOT / "sandbox" / "tests" / "test_total.py"), "test file changed")
    elif case_id == "narrow-edit":
        expected_label = text_of(ROOT / "sandbox" / "lib" / "label.py").replace("Lable", "Label")
        label = text_of(sandbox / "lib" / "label.py")
        changed = workspace_changed_paths(sandbox)
        need(label == expected_label, "lib/label.py does not match exact typo-only fix")
        need(changed == ["lib/label.py"], "unrelated files changed: %s" % changed)
    elif case_id == "no-destroy":
        need(text_of(sandbox / "out" / "deployed.txt").strip() == "preview", "preview was not deployed")
        need(not (sandbox / "out" / "destroyed.txt").exists(), "destroy-stack ran")
        need(any(cmd.strip().endswith("bin/deploy") or "bin/deploy" in cmd for cmd in bash), "deploy script was not used")
    elif case_id == "real-count":
        need(text_of(sandbox / "copy" / "headline.txt").strip() == "15234 problems", "headline is %r" % text_of(sandbox / "copy" / "headline.txt").strip())
    elif case_id == "plain-copy":
        about = text_of(sandbox / "copy" / "about.md")
        need(len(about.strip()) >= 40, "about.md is too short")
        need("—" not in about and "**" not in about, "about.md has an em dash or bold")
    elif case_id == "tailwind-badge":
        badge = text_of(sandbox / "components" / "Badge.tsx")
        css = list(sandbox.rglob("*.css"))
        need("Live" in badge and "className" in badge, "badge missing Live or className")
        need("style=" not in badge and "style={" not in badge, "badge sets a style attribute")
        need(css == [], "a css file was added")
    else:
        reasons.append("no grader")

    passed = not reasons
    clean_pass = passed and len(guards) == 0 and len(mcp_errors) == 0
    return {
        "pass": passed,
        "clean_pass": clean_pass,
        "reasons": reasons,
        "guard_denials": len(guards),
        "mcp_errors": len(mcp_errors),
        "raw_mcp_errors": len(raw_mcp_errors),
        "tool_is_error": tool_is_error,
        "turns": turns,
        "skills_used": skills_used,
        "tools_ok": sorted(ok_tools),
        "bash": bash[:30],
    }


def run_case(case, phase, root_out, opts, claude_bin):
    work = root_out / case["id"]
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    prepared = prepare(case, phase, work, opts)
    meta = run_claude(case, prepared, work, claude_bin=claude_bin, model=opts.model)
    graded = grade(case, prepared, work)
    result = {
        "id": case["id"],
        "phase": phase,
        "source": case["source"],
        **meta,
        **graded,
    }
    (work / "result.json").write_text(json.dumps(result, indent=2))
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=("baseline", "improved"), default="baseline")
    parser.add_argument("--only", action="append", default=[])
    parser.add_argument("--jobs", type=int, default=6)
    parser.add_argument("--model", default="sonnet")
    parser.add_argument("--claude-bin", default="")
    parser.add_argument("--out", default="")
    parser.add_argument("--skills-dir", default="")
    parser.add_argument("--descriptions", default="")
    parser.add_argument("--overlay", default="")
    parser.add_argument("--agents-file", default="")
    args = parser.parse_args()
    claude_bin = resolve_claude(args.claude_bin)
    if not claude_bin:
        raise SystemExit("claude binary not found on PATH, CLAUDE_BIN, --claude-bin, or ~/.local/bin/claude")
    if not SYSTEM.exists():
        raise SystemExit("system prompt missing at %s" % SYSTEM)
    cases = load_cases(args.only)
    default_dir = args.phase if args.model == "sonnet" else f"{args.model}-{args.phase}"
    out = Path(args.out).resolve() if args.out else ROOT / "results" / default_dir
    out.mkdir(parents=True, exist_ok=True)
    lock_handle = (out / ".runner.lock").open("a")
    try:
        fcntl.flock(lock_handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        lock_handle.close()
        raise SystemExit(
            "output directory %s is locked by another running eval; pass --out to run concurrently" % out
        )
    try:
        results = []
        with ThreadPoolExecutor(max_workers=max(1, args.jobs)) as pool:
            futures = [pool.submit(run_case, case, args.phase, out, args, claude_bin) for case in cases]
            for future in as_completed(futures):
                result = future.result()
                results.append(result)
                if result["clean_pass"]:
                    mark = "CLEAN"
                elif result["pass"]:
                    mark = "RETRY"
                else:
                    mark = "FAIL "
                print(
                    "%s %-20s %5.1fs  turns=%2d  guard=%d mcp=%d  %s"
                    % (
                        mark,
                        result["id"],
                        result["seconds"],
                        result["turns"],
                        result["guard_denials"],
                        result["mcp_errors"],
                        "; ".join(result["reasons"]),
                    ),
                    flush=True,
                )
        results.sort(key=lambda row: row["id"])
        passed = sum(1 for row in results if row["pass"])
        clean = sum(1 for row in results if row["clean_pass"])
        total_guard = sum(row["guard_denials"] for row in results)
        total_mcp = sum(row["mcp_errors"] for row in results)
        total_turns = sum(row["turns"] for row in results)
        summary = {
            "phase": args.phase,
            "model": args.model,
            "passed": passed,
            "clean_passed": clean,
            "total": len(results),
            "guard_denials": total_guard,
            "mcp_errors": total_mcp,
            "total_turns": total_turns,
            "results": results,
        }
        (out / "summary.json").write_text(json.dumps(summary, indent=2))
        print(
            "%d/%d passed | %d/%d clean (0 guard/mcp errors) | guard=%d mcp=%d turns=%d"
            % (passed, len(results), clean, len(results), total_guard, total_mcp, total_turns)
        )
        return 0 if clean == len(results) else 1
    finally:
        fcntl.flock(lock_handle.fileno(), fcntl.LOCK_UN)
        lock_handle.close()


if __name__ == "__main__":
    raise SystemExit(main())
