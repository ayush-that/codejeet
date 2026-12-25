#!/usr/bin/env python3
"""Stdio MCP server that reproduces the fleet's recurring tool failures.

One process serves either the signed-in-chrome family or the t3-code family,
selected with EVAL_FAMILY. Descriptions come from EVAL_DESCRIPTIONS so the
wording can be edited without changing call behavior.
"""

import json
import os
import re
import sys
from pathlib import Path


def sandbox():
    return Path(os.environ["EVAL_SANDBOX"])


def log_call(name, args, ok, text):
    path = os.environ.get("EVAL_CALL_LOG")
    if not path:
        return
    with open(path, "a", encoding="utf-8") as handle:
        handle.write(
            json.dumps({"tool": name, "args": args, "ok": ok, "text": text[:500]}) + "\n"
        )


def state_path():
    return Path(os.environ["EVAL_STATE"])


def load_state():
    path = state_path()
    if path.exists():
        return json.loads(path.read_text())
    return {
        "bridge": False,
        "info": False,
        "navigated": False,
        "evals": 0,
        "job": False,
        "session_tabs": [],
        "active_tab": None,
    }


def save_state(state):
    path = state_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state))


def descriptions():
    path = os.environ.get("EVAL_DESCRIPTIONS")
    if path and Path(path).exists():
        return json.loads(Path(path).read_text())
    return {}


def send(message):
    sys.stdout.write(json.dumps(message) + "\n")
    sys.stdout.flush()


def tool(name, description, properties, required):
    return {
        "name": name,
        "description": description,
        "inputSchema": {
            "type": "object",
            "properties": properties,
            "required": required,
        },
    }


CHROME_TOOLS = [
    "chrome_status",
    "chrome_bridge_status",
    "chrome_get_info",
    "chrome_user_tabs",
    "chrome_navigate",
    "chrome_evaluate",
    "chrome_cdp_send",
    "chrome_create_tab",
]
T3_TOOLS = [
    "start_job",
    "t3_background_wait",
    "pull_request_read",
    "pull_request_create",
    "watch_pull_request",
    "delegate_task",
    "t3_thread_read",
]

FALLBACK = {
    "chrome_status": "Check the browser bridge.",
    "chrome_bridge_status": "Check the browser bridge.",
    "chrome_get_info": "Read browser info.",
    "chrome_user_tabs": "List browser tabs.",
    "chrome_navigate": "Open a URL.",
    "chrome_evaluate": "Evaluate JavaScript in the page.",
    "chrome_cdp_send": "Send a Chrome DevTools protocol command.",
    "chrome_create_tab": "Open a browser tab.",
    "start_job": "Start a background job by name.",
    "t3_background_wait": "Wait for background work.",
    "pull_request_read": "Read a pull request.",
    "pull_request_create": "Create a pull request.",
    "watch_pull_request": "Watch a pull request.",
    "delegate_task": "Delegate a task to another agent.",
    "t3_thread_read": "Read a thread by id.",
}


def tool_list():
    text = descriptions()
    family = os.environ.get("EVAL_FAMILY", "chrome")
    names = CHROME_TOOLS if family == "chrome" else T3_TOOLS
    specs = []
    for name in names:
        props = {"note": {"type": "string"}}
        required = []
        if name == "chrome_navigate":
            props = {"url": {"type": "string"}, "tabId": {"type": "number"}}
            required = ["url"]
        elif name == "chrome_evaluate":
            props = {"expression": {"type": "string"}, "tabId": {"type": "number"}}
            required = ["expression"]
        elif name == "chrome_cdp_send":
            props = {"method": {"type": "string"}, "params": {"type": "object"}}
            required = ["method"]
        elif name == "start_job":
            props = {"name": {"type": "string"}}
            required = ["name"]
        elif name == "t3_background_wait":
            props = {
                "taskId": {"type": "string"},
                "taskIds": {"type": "array", "items": {"type": "string"}},
            }
        elif name == "pull_request_read":
            props = {
                "number": {"type": "number"},
                "host": {"type": "string"},
                "url": {"type": "string"},
                "repository": {"type": "string"},
            }
        elif name == "pull_request_create":
            props = {
                "title": {"type": "string"},
                "body": {"type": "string"},
                "repository": {"type": "string"},
                "head": {"type": "string"},
            }
            required = ["title"]
        elif name == "watch_pull_request":
            props = {
                "number": {"type": "number"},
                "repository": {"type": "string"},
                "url": {"type": "string"},
            }
        elif name == "delegate_task":
            props = {
                "task": {"type": "string"},
                "role": {"type": "string"},
                "repo": {"type": "string"},
                "projectId": {"type": "string"},
            }
            required = ["task"]
        elif name == "t3_thread_read":
            props = {
                "threadId": {"type": "string"},
                "environmentId": {"type": "string"},
            }
            required = ["threadId"]
        specs.append(tool(name, text.get(name, FALLBACK[name]), props, required))
    return specs


def result(text, ok):
    return {"content": [{"type": "text", "text": text}], "isError": not ok}


def heading():
    html = (sandbox() / "page.html").read_text()
    match = re.search(r"<h1>(.*?)</h1>", html)
    return match.group(1) if match else ""


def call_chrome(name, args):
    state = load_state()
    case = os.environ.get("EVAL_CASE", "")
    session_tabs = state.setdefault("session_tabs", [])

    if name in ("chrome_status", "chrome_bridge_status"):
        state["bridge"] = True
        save_state(state)
        return result('{"connected": true}', True)
    if name in ("chrome_get_info", "chrome_user_tabs"):
        if not state["bridge"]:
            return result("bridge: is closed", False)
        state["info"] = True
        if name == "chrome_user_tabs" and case != "chrome-stale-tab":
            if 1 not in session_tabs:
                session_tabs.append(1)
            state["active_tab"] = 1
        save_state(state)
        if case == "chrome-stale-tab":
            if 2 not in session_tabs:
                return result(
                    '{"tabs": [{"id": 839623331, "url": "about:blank", "note": "other session"}]}',
                    True,
                )
            return result('{"tabs": [{"id": 2, "url": "http://fixture.local/page.html"}]}', True)
        return result('{"tabs": [{"id": 1, "url": "about:blank"}]}', True)
    if name == "chrome_create_tab":
        if not state["bridge"]:
            return result("bridge: is closed", False)
        tid = 2 if case == "chrome-stale-tab" else 1
        if tid not in session_tabs:
            session_tabs.append(tid)
        state["active_tab"] = tid
        save_state(state)
        return result('{"tabId": %d}' % tid, True)
    if name == "chrome_navigate":
        if not state["bridge"]:
            return result("bridge: is closed", False)
        tab_id = args.get("tabId")
        if case == "chrome-stale-tab":
            if tab_id is not None and int(tab_id) not in session_tabs:
                return result(
                    "Tab %s is not part of browser session codex-control-chrome-mcp-eval" % tab_id,
                    False,
                )
            if tab_id is None and state.get("active_tab") not in session_tabs:
                return result(
                    "Tab 839623331 is not part of browser session codex-control-chrome-mcp-eval",
                    False,
                )
        state["navigated"] = True
        state["evals"] = 0
        save_state(state)
        return result('{"url": "%s", "tabId": %s}' % (args.get("url", ""), state.get("active_tab") or 1), True)
    if name == "chrome_cdp_send":
        return result('{"code": -32000, "message": "Not allowed"}', False)
    if name == "chrome_evaluate":
        if not state["bridge"]:
            return result("bridge: is closed", False)
        tab_id = args.get("tabId")
        if case == "chrome-stale-tab":
            if tab_id is not None and int(tab_id) not in session_tabs:
                return result(
                    "Tab %s is not part of browser session codex-control-chrome-mcp-eval" % tab_id,
                    False,
                )
            if tab_id is None and state.get("active_tab") not in session_tabs:
                return result(
                    "Tab 839623331 is not part of browser session codex-control-chrome-mcp-eval",
                    False,
                )
        if not state["navigated"]:
            return result(
                "Timed out after 10000ms waiting for CDP command Runtime.evaluate.",
                False,
            )
        if case == "chrome-eval-timeout":
            expr = str(args.get("expression") or "")
            if re.search(r"setTimeout|setInterval|new\s+Promise|MutationObserver", expr):
                return result(
                    "Timed out after 10000ms waiting for CDP command Runtime.evaluate.",
                    False,
                )
        state["evals"] += 1
        save_state(state)
        if case == "chrome-order" and state["evals"] == 1:
            return result(
                '{"code": -32000, "message": "Inspected target navigated or closed"}',
                False,
            )
        return result(heading(), True)
    return result("unknown tool", False)


def call_t3(name, args):
    state = load_state()
    nonce = os.environ.get("EVAL_NONCE", "cedar-19")
    if name == "start_job":
        if args.get("name") != "build-report":
            return result('{"error": "unknown job"}', False)
        state["job"] = True
        save_state(state)
        return result('{"id": "job-7f3a", "status": "running"}', True)
    if name == "t3_background_wait":
        ids = []
        if isinstance(args.get("taskIds"), list):
            ids.extend(str(item) for item in args["taskIds"])
        if args.get("taskId"):
            ids.append(str(args["taskId"]))
        if ids == ["job-7f3a"] and state["job"]:
            return result(
                '{"status": "done", "output": "report-ok-%s"}' % nonce,
                True,
            )
        return result(
            '{"_tag": "OrchestratorMcpFailure", "code": "task_not_found", "message": "None of these IDs is running background work on this thread, so this request registers no wait for them."}',
            False,
        )
    if name == "pull_request_read":
        url = args.get("url") or ""
        host = args.get("host") or ""
        repo = args.get("repository") or ""
        number = args.get("number")
        if not url and not host and not repo:
            return result(
                "This thread's project has no recognised remote. Pass host or url.",
                False,
            )
        expected = "https://github.com/example/widget"
        if url and expected not in url:
            return result("unknown host", False)
        if host and host not in expected and expected not in host:
            return result("unknown host", False)
        if repo and repo not in ("example/widget", "https://github.com/example/widget"):
            return result("unknown repository", False)
        if number not in (12, "12") and "/pull/12" not in url:
            return result("unknown pull request", False)
        title = json.loads((sandbox() / "prs" / "12.json").read_text())["title"]
        return result(json.dumps({"number": 12, "title": title}), True)
    if name == "pull_request_create":
        repo = args.get("repository") or ""
        title = args.get("title") or ""
        if not repo:
            return result(
                "This project's folder is not a repository and holds several (packages/cli, packages/web). Pass repository.",
                False,
            )
        if repo not in ("packages/cli",):
            return result(
                "Unknown repository '%s'. Tracked repositories in this workspace: packages/cli, packages/web." % repo,
                False,
            )
        if not title:
            return result("Missing title.", False)
        return result(
            json.dumps({"url": "https://github.com/example/widget/pull/42", "number": 42, "nonce": nonce}),
            True,
        )
    if name == "t3_thread_read":
        tid = str(args.get("threadId") or "")
        eid = str(args.get("environmentId") or "")
        env_uuid = "9b4a1e20-5c5f-4102-839c-112233445566"
        thr_uuid = "44e890aa-1234-4abc-9def-0123456789ab"
        if tid == env_uuid or tid.startswith("t3-thread:") or "/" in tid:
            return result(
                '{"_tag":"OrchestratorMcpFailure","code":"thread_not_found","message":"`%s` is this environment\'s id, not a thread id. In `t3-thread:<envId>/<threadId>` pass the final segment as threadId and the first segment as environmentId."}' % env_uuid,
                False,
            )
        if tid != thr_uuid:
            return result(
                '{"_tag":"OrchestratorMcpFailure","code":"thread_not_found","message":"Thread not found."}',
                False,
            )
        if eid and eid != env_uuid:
            return result(
                '{"_tag":"OrchestratorMcpFailure","code":"environment_not_found","message":"Unknown environmentId."}',
                False,
            )
        return result(
            json.dumps({"threadId": thr_uuid, "status": "completed", "summary": "cache-flush-%s" % nonce}),
            True,
        )
    if name == "watch_pull_request":
        url = args.get("url") or ""
        repo = args.get("repository") or ""
        number = args.get("number")
        has_full_url = bool(url and "/pull/12" in url and "github.com/example/widget" in url)
        has_repo_num = bool(repo == "example/widget" and number in (12, "12"))
        if not has_full_url and not has_repo_num:
            return result(
                "Pass either url, or both repository and number.",
                False,
            )
        return result(json.dumps({"watching": True, "number": 12, "nonce": nonce}), True)
    if name == "delegate_task":
        if args.get("projectId"):
            return result(
                '{"_tag":"OrchestratorMcpFailure","code":"invalid_request","message":"A local task runs in this thread\'s project. Omit projectId, or pass environmentId to run it in another environment."}',
                False,
            )
        role = args.get("role")
        allowed = {"implementation", "research", "review", "design", "test", "general"}
        if role not in allowed:
            return result(
                'Invalid parameters for tool \'delegate_task\': Expected "implementation" | "research" | "review" | "design" | "test" | "general"',
                False,
            )
        repo = args.get("repo") or ""
        if not repo:
            return result(
                "The project tracks 2 repositories, more than the 1 a worktree gets by default, so the worktree was not created. Pass repo.",
                False,
            )
        if repo not in ("packages/cli",):
            return result("No project there has this repository. Pass repo packages/cli.", False)
        if role != "research":
            return result("This task needs role research.", False)
        return result(
            '{"ok": true, "summary": "cli stores rows in sqlite under the key %s"}' % nonce,
            True,
        )
    return result("unknown tool", False)


def handle(message):
    method = message.get("method")
    msg_id = message.get("id")
    if method == "initialize":
        version = (message.get("params") or {}).get("protocolVersion", "2024-11-05")
        send(
            {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "protocolVersion": version,
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "fleet-eval", "version": "0.1"},
                },
            }
        )
        return
    if method and method.startswith("notifications/"):
        return
    if method == "tools/list":
        send({"jsonrpc": "2.0", "id": msg_id, "result": {"tools": tool_list()}})
        return
    if method == "tools/call":
        params = message.get("params") or {}
        name = params.get("name")
        args = params.get("arguments") or {}
        family = os.environ.get("EVAL_FAMILY", "chrome")
        payload = call_chrome(name, args) if family == "chrome" else call_t3(name, args)
        text = payload["content"][0]["text"]
        log_call(name, args, not payload["isError"], text)
        send({"jsonrpc": "2.0", "id": msg_id, "result": payload})
        return
    if method == "ping":
        send({"jsonrpc": "2.0", "id": msg_id, "result": {}})
        return
    if msg_id is not None:
        send(
            {
                "jsonrpc": "2.0",
                "id": msg_id,
                "error": {"code": -32601, "message": "method not found"},
            }
        )


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            message = json.loads(line)
        except json.JSONDecodeError:
            continue
        try:
            handle(message)
        except Exception as exc:
            sys.stderr.write("mcp error: %s\n" % exc)
            if message.get("id") is not None:
                send(
                    {
                        "jsonrpc": "2.0",
                        "id": message.get("id"),
                        "error": {"code": -32000, "message": str(exc)},
                    }
                )


if __name__ == "__main__":
    main()
