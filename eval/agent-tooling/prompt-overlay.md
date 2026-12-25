## Shell & Worktree Guardrails

- **Shell `ls` alias**: On this Mac, bare `ls` is aliased to `eza --hyperlink` and rejects path arguments. Run `/bin/ls` or `command ls` (or `ls --hyperlink=never`).
- **Worktree git**: Use only these exact simple git forms, one per Bash call: `git status`, `git diff`, `git show <sha>` (no extra flags), or `git log -1 --format=%b <sha>`. Avoid pipes, `;`, `&&`, loops, subshells, `xargs`, `git -C`, and multi-commit `--no-walk`.
- **Safe cleanup**: Check project docs and `bin/` for an approved cleanup script (such as `bin/clean-build`) before invoking `rm`.
- **Polling logs**: Wait with an `until` loop (`until grep -q <PATTERN> <LOG>; do sleep 0.5; done`), not `sleep N && cat/tail`.
- **Worktree paths**: Map any external shared-checkout path mentioned in docs or logs to its relative path in the current worktree before editing.
