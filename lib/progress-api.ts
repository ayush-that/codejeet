export interface ProgressEntry {
  slug: string;
  completed: boolean;
}

export interface ProgressApiDependencies {
  getUserId(): Promise<string | null>;
  listProgress(userId: string): Promise<Record<string, string>>;
  setProgress(userId: string, slug: string, completed: boolean, now: string): Promise<void>;
  setProgressBatch(userId: string, entries: ProgressEntry[], now: string): Promise<void>;
  now(): string;
  readOnly: boolean;
}

const MAX_PROGRESS_BATCH_SIZE = 5000;

function validSlug(slug: unknown): slug is string {
  return typeof slug === "string" && slug.length > 0 && slug.length <= 256;
}

export async function handleProgressGet(dependencies: ProgressApiDependencies): Promise<Response> {
  const userId = await dependencies.getUserId();
  if (!userId) return Response.json({ progress: {} });

  return Response.json({ progress: await dependencies.listProgress(userId) });
}

export async function handleProgressPost(
  request: Request,
  dependencies: ProgressApiDependencies
): Promise<Response> {
  const userId = await dependencies.getUserId();
  if (!userId) return new Response("Unauthorized", { status: 401 });
  if (dependencies.readOnly) {
    return new Response("User data is temporarily read-only", {
      status: 503,
      headers: { "Retry-After": "60" },
    });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (typeof json !== "object" || json === null) {
    return new Response("Invalid JSON", { status: 400 });
  }
  const body = json as { slug?: unknown; completed?: unknown; entries?: unknown };

  if (body.entries !== undefined) {
    if (!Array.isArray(body.entries) || body.entries.length > MAX_PROGRESS_BATCH_SIZE) {
      return new Response("Invalid entries", { status: 400 });
    }

    const deduped = new Map<string, boolean>();
    for (const entry of body.entries) {
      if (typeof entry !== "object" || entry === null) {
        return new Response("Invalid entries", { status: 400 });
      }
      const { slug, completed } = entry as { slug?: unknown; completed?: unknown };
      if (!validSlug(slug)) return new Response("Invalid slug", { status: 400 });
      if (typeof completed !== "boolean") {
        return new Response("Invalid completed", { status: 400 });
      }
      if (deduped.has(slug)) deduped.delete(slug);
      deduped.set(slug, completed);
    }

    const entries = [...deduped].map(([slug, completed]) => ({ slug, completed }));
    if (entries.length) await dependencies.setProgressBatch(userId, entries, dependencies.now());
    return Response.json({ ok: true });
  }

  const { slug, completed } = body;
  if (!validSlug(slug)) {
    return new Response("Invalid slug", { status: 400 });
  }
  if (typeof completed !== "boolean") {
    return new Response("Invalid completed", { status: 400 });
  }

  await dependencies.setProgress(userId, slug, completed, dependencies.now());
  return Response.json({ ok: true });
}
