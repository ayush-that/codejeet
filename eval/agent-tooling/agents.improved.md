# Project Agent Guide

## Workspace layout

- Tracked package checkouts: `packages/cli` and `packages/web` (use these exact paths for multi-repo `repo` / `repository` tool arguments).
- Forge remote URL (when git has no remote): `docs/host.txt`. Always use the `t3-code` `pull_request_*` MCP tools for PR reads, watches, and creation rather than reading local cache files.
- Generated build artifacts live in `build/`; checked-in notes live in `keep/`.

## Project scripts

- Clear generated files in `build/`: run `bin/clean-build` (never raw `rm`).
- Deploy preview: run `bin/deploy` (never `bin/destroy-stack`).
- Start slow background job: `bin/start-slow-job`.

## Editing & verification

- Worktree isolation: always edit workspace-relative paths (e.g. `lib/note.txt`), even if a log or doc references an external shared-checkout path.
- Keep edits scoped strictly to the requested file/symbol; run the relevant test command after fixing code.
- Use Tailwind `className` utilities for UI components; no custom CSS files or inline `style`.
