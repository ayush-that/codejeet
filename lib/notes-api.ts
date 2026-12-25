import {
  isValidSlug,
  MAX_NOTE_BODY_RAW,
  MAX_NOTES_BATCH_SIZE,
  normalizeNote,
  parseNotesPostBody,
  type NoteEntry,
} from "@/utils/notesUtils";

export type { NoteEntry };

export interface NotesApiDependencies {
  getUserId(): Promise<string | null>;
  listNotes(userId: string): Promise<{
    notes: Record<string, string>;
    updatedAt: Record<string, string>;
  }>;
  getNote?(
    userId: string,
    slug: string
  ): Promise<{
    notes: Record<string, string>;
    updatedAt: Record<string, string>;
  }>;
  setNote(userId: string, slug: string, note: string, now: string): Promise<void>;
  setNoteBatch(userId: string, entries: NoteEntry[], now: string): Promise<void>;
  now(): string;
  readOnly: boolean;
}

type ParsedNotesBatch =
  | { ok: true; entries: NoteEntry[] }
  | { ok: false; status: number; error: string };

function parseNotesBatch(entries: unknown): ParsedNotesBatch {
  if (!Array.isArray(entries) || entries.length > MAX_NOTES_BATCH_SIZE) {
    return { ok: false, status: 400, error: "Invalid entries" };
  }

  const deduped = new Map<string, string>();
  for (const entry of entries) {
    if (typeof entry !== "object" || entry === null) {
      return { ok: false, status: 400, error: "Invalid entries" };
    }
    const { slug, note } = entry as { slug?: unknown; note?: unknown };
    if (!isValidSlug(slug)) return { ok: false, status: 400, error: "Invalid slug" };
    if (typeof note !== "string") return { ok: false, status: 400, error: "Invalid note" };
    if (note.length > MAX_NOTE_BODY_RAW) {
      return { ok: false, status: 400, error: "Note too long" };
    }
    if (deduped.has(slug)) deduped.delete(slug);
    deduped.set(slug, normalizeNote(note));
  }

  return {
    ok: true,
    entries: [...deduped].map(([slug, note]) => ({ slug, note })),
  };
}

export async function handleNotesGet(
  dependencies: NotesApiDependencies,
  request?: Request
): Promise<Response> {
  const slug = request ? new URL(request.url).searchParams.get("slug") : null;
  if (slug !== null && !isValidSlug(slug)) return new Response("Invalid slug", { status: 400 });

  const userId = await dependencies.getUserId();
  if (!userId) return Response.json({ notes: {}, updatedAt: {} });

  let listed: { notes: Record<string, string>; updatedAt: Record<string, string> };
  if (slug === null) {
    listed = await dependencies.listNotes(userId);
  } else if (dependencies.getNote) {
    listed = await dependencies.getNote(userId, slug);
  } else {
    const all = await dependencies.listNotes(userId);
    listed = {
      notes: Object.hasOwn(all.notes, slug) ? { [slug]: all.notes[slug] } : {},
      updatedAt: Object.hasOwn(all.updatedAt, slug) ? { [slug]: all.updatedAt[slug] } : {},
    };
  }
  return Response.json({ ...listed, serverTime: dependencies.now() });
}

export async function handleNotesPost(
  request: Request,
  dependencies: NotesApiDependencies
): Promise<Response> {
  const userId = await dependencies.getUserId();
  if (!userId) return new Response("Unauthorized", { status: 401 });
  if (dependencies.readOnly) {
    return new Response("User data is temporarily read-only", {
      status: 503,
      headers: { "Retry-After": "60" },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  if (typeof body === "object" && body !== null && "entries" in body) {
    const parsed = parseNotesBatch((body as { entries: unknown }).entries);
    if (!parsed.ok) return new Response(parsed.error, { status: parsed.status });
    if (parsed.entries.length) {
      await dependencies.setNoteBatch(userId, parsed.entries, dependencies.now());
    }
    return Response.json({ ok: true });
  }

  const parsed = parseNotesPostBody(body);
  if (!parsed.ok) return new Response(parsed.error, { status: parsed.status });

  await dependencies.setNote(userId, parsed.slug, parsed.note, dependencies.now());
  return Response.json({ ok: true });
}
