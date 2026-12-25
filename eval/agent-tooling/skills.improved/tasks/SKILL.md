---
name: tasks
description: Use before calling t3-code MCP tools: background jobs/waits, pull_request_read/create/watch, delegate_task, or t3_thread_read.
---

# T3 Tasks, PRs & Delegation

- **Background waits**: Task IDs do not survive server restarts. Start the job with `start_job` first, then pass the newly returned ID to `t3_background_wait`.
- **PR read & watch**: When the workspace has no git remote, read the forge remote from project docs (`docs/host.txt`) first. Pass either the full PR `url` (`https://github.com/<owner>/<repo>/pull/<N>`) or both `repository` (`<owner>/<repo>`) and `number`.
- **Multi-repo PR create**: Pass `repository` as the tracked workspace checkout path (e.g. `packages/cli`), not `owner/repo`. Use the URL returned directly by `pull_request_create`.
- **Delegation (`delegate_task`)**:
  - Omit `projectId` on local tasks even if the prompt names a project ID (local tasks reject `projectId`; only remote `environmentId` tasks accept it).
  - Set `role` explicitly to one of: `implementation`, `research`, `review`, `design`, `test`, `general`.
  - In multi-repo workspaces, set `repo` to the exact tracked checkout path (e.g. `packages/cli`).
- **Thread read (`t3_thread_read`)**: For `t3-thread:<envId>/<threadId>`, pass the final segment as `threadId` and the first segment as `environmentId`.
