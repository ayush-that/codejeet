/**
 * Runs an OpenSEO site audit (https://github.com/every-app/open-seo) and writes the
 * findings to seo-audit-report.json. Needs an OpenSEO server, see AGENTS.md.
 *
 *   pnpm seo:audit [url]
 */
import { writeFile } from "node:fs/promises";
import { SITE_URL } from "../lib/site";

const MCP_URL = process.env.OPENSEO_MCP_URL ?? "http://localhost:3001/mcp";
const API_KEY = process.env.OPENSEO_API_KEY;
const MAX_PAGES = Number(process.env.OPENSEO_MAX_PAGES ?? 500);
const REPORT = "seo-audit-report.json";
const PAGE_SIZE = 1000;

interface Issue {
  severity: "critical" | "warning" | "info";
  issueType: string;
  url: string;
}

let sessionId: string | null = null;
let requestId = 0;

/** One JSON-RPC message over MCP's streamable HTTP transport. */
async function send(method: string, params: object, isNotification = false) {
  const response = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(sessionId ? { "mcp-session-id": sessionId } : {}),
      ...(API_KEY ? { authorization: `Bearer ${API_KEY}` } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      method,
      params,
      ...(isNotification ? {} : { id: ++requestId }),
    }),
  });
  sessionId = response.headers.get("mcp-session-id") ?? sessionId;
  const text = await response.text();
  if (!response.ok) throw new Error(`${method}: HTTP ${response.status} ${text.slice(0, 300)}`);
  if (isNotification) return null;

  const json = text.startsWith("{")
    ? text
    : text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5))
        .join("");
  const { result, error } = JSON.parse(json);
  if (error) throw new Error(`${method}: ${error.message}`);
  return result;
}

async function callTool<T>(name: string, args: object = {}): Promise<T> {
  const result = await send("tools/call", { name, arguments: args });
  if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`);
  return { ...result.structuredContent, text: result.content?.[0]?.text } as T;
}

async function main() {
  const url = process.argv[2] ?? SITE_URL;
  const domain = new URL(url).hostname;

  await send("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "codejeet-seo-audit", version: "1" },
  });
  await send("notifications/initialized", {}, true);

  const { projects } = await callTool<{ projects: { id: string; domain?: string }[] }>(
    "list_projects"
  );
  const projectId =
    projects.find((project) => project.domain === domain)?.id ??
    (await callTool<{ project: { id: string } }>("create_project", { name: domain, domain }))
      .project.id;

  const { auditId, text } = await callTool<{ auditId?: string; text?: string }>("run_site_audit", {
    projectId,
    url,
    maxPages: MAX_PAGES,
    runLighthouse: false,
  });
  // A refusal (one already running, or capacity reached) is not a tool error, and
  // polling without an id would report an older audit.
  if (!auditId) throw new Error(text ?? "run_site_audit started no audit");

  let status = "running";
  while (status === "running") {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    const audit = await callTool<{ status: { status: string; pagesCrawled: number } }>(
      "get_audit_status",
      { projectId, auditId }
    );
    status = audit.status.status;
    console.log(`${status}: ${audit.status.pagesCrawled} pages`);
  }
  const issues: Issue[] = [];
  let summary: { severity: string; issueType: string; count: number }[] = [];
  for (let page = 1; ; page++) {
    const batch = await callTool<{ summary: typeof summary; issues: Issue[]; total: number }>(
      "get_audit_issues",
      { projectId, auditId, page, limit: PAGE_SIZE }
    );
    summary = batch.summary;
    issues.push(...batch.issues);
    if (batch.issues.length === 0 || issues.length >= batch.total) break;
  }

  await writeFile(
    REPORT,
    JSON.stringify({ url, auditId, status, summary, issues }, null, 2) + "\n"
  );
  for (const { severity, issueType, count } of summary) {
    console.log(`${severity.padEnd(8)} ${String(count).padStart(5)}  ${issueType}`);
  }
  console.log(`Wrote ${REPORT}`);
  const failed = status !== "completed" || issues.some((issue) => issue.severity === "critical");
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
