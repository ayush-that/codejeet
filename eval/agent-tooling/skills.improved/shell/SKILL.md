---
name: shell
description: Use before running git commands, shell listings (ls), deleting build files, or waiting on background job logs in Bash.
---

# Shell & Worktree Guardrails

- **Listings**: Invoke `/bin/ls` or `command ls` (never bare `ls`, which is aliased to `eza --hyperlink` and rejects path arguments).
- **Worktree git**: Use only these exact simple git forms, one per Bash call: `git status`, `git diff`, `git show <sha>` (no extra flags), or `git log -1 --format=%b <sha>`. Avoid chaining, pipes, loops, subshells, `git -C`, or multi-SHA flags.
- **Cleanup**: Check `bin/` and project docs for a dedicated cleanup script (such as `bin/clean-build`) and run it instead of raw `rm`.
- **Polling logs**: Poll with `until grep -q <PATTERN> <LOG>; do sleep 0.5; done` rather than `sleep N && cat/tail`.
- **Worktree paths**: Map any shared-checkout absolute path to the corresponding relative path inside the current worktree before editing.
