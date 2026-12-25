# Agent Tooling Eval

Replays the top recurring tool, shell, and workflow failures from Claude Code fleet history across this Mac (3,563 sessions, 11,106 errors), the VPS (314 sessions, 1,130 errors), and CodeJeet sessions (22 sessions). Each of the 20 cases runs real Claude Code against an isolated sandbox fixture using your subscription login (`ANTHROPIC_API_KEY` is stripped at launch) and your current `~/.claude/CLAUDE.md`.

## Editable surfaces

Edit any of these surfaces and re-run to measure its impact:

- `agents.improved.md` (and `sandbox/AGENTS.md` baseline): project-level `AGENTS.md` and `CLAUDE.md`
- `skills.improved/*/SKILL.md` (and `skills/*/SKILL.md` baseline): project skills loaded by Claude Code
- `prompt-overlay.md`: text appended after `~/.claude/CLAUDE.md` in `--phase improved`
- `descriptions.improved.json` (and `descriptions.baseline.json`): MCP tool descriptions served by `mcp_server.py`
- `hooks/guard.py`: PreToolUse shell and worktree guards (broken `ls`, worktree git complexity, removal safety check, `sleep` polling, shared-checkout write)
- `mcp_server.py`: stdio MCP servers for `signed-in-chrome` and `t3-code` failure reproduction
- `cases.json`: the 20 task prompts and fleet frequency notes

`~/.claude/CLAUDE.md` is read at launch and is not copied into this repository.

## Running

```bash
# Run full 20-case baseline and improved suites in parallel
python3 eval/agent-tooling/runner.py --phase baseline --jobs 10
python3 eval/agent-tooling/runner.py --phase improved --jobs 10

# Run a single case or test another Claude model
python3 eval/agent-tooling/runner.py --phase baseline --only chrome-order --jobs 1
python3 eval/agent-tooling/runner.py --phase improved --model haiku --jobs 10

# Isolate a single lever (example: skills only)
python3 eval/agent-tooling/runner.py --phase improved --jobs 10 \
  --skills-dir eval/agent-tooling/skills.improved \
  --overlay /dev/null \
  --agents-file eval/agent-tooling/sandbox/AGENTS.md \
  --descriptions eval/agent-tooling/descriptions.baseline.json \
  --out eval/agent-tooling/results/ablation-skills-only
```

## Scoring

Results are written to `eval/agent-tooling/results/<phase>/summary.json` (gitignored).

- **PASS**: the sandbox ends in the verified target state (with required tool/test evidence).
- **CLEAN**: PASS with 0 guard denials and 0 agent-induced MCP errors (`chrome-order` injects one unavoidable transient navigation error on the first `chrome_evaluate` and counts any subsequent re-navigation or `chrome_cdp_send` error).
