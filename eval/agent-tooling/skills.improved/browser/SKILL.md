---
name: browser
description: Use before calling any signed-in-chrome MCP tool, navigating a URL, evaluating page DOM, or handling stale browser tab IDs.
---

# Signed-in Chrome Workflow

1. Initialize the bridge first with `chrome_status`, then call `chrome_get_info` and `chrome_user_tabs`.
2. Check tab ownership before navigating: if the requested or listed `tabId` belongs to another session (or is stale), call `chrome_create_tab` and use the newly returned `tabId`.
3. Call `chrome_navigate` with the session-owned `tabId` and target URL.
4. Call `chrome_evaluate` on that same `tabId` with a fast, synchronous DOM expression.
   - Keep `chrome_evaluate` synchronous (no `setTimeout`, `setInterval`, `new Promise`, or `MutationObserver` wait loops inside JS; if an element loads asynchronously, poll with separate quick `chrome_evaluate` calls).
   - If the first `chrome_evaluate` right after navigation returns `Inspected target navigated or closed`, retry `chrome_evaluate` directly on the same `tabId`.
   - Keep the existing navigation; re-navigating resets the load race, and `chrome_cdp_send` is blocked (`Not allowed`).
