"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import {
  MAX_NOTE_LENGTH,
  MAX_NOTES_BATCH_SIZE,
  clearLocalNote,
  fetchUserNotes,
  getLocalNote,
  getLocalNotes,
  getLocalNotesMeta,
  getLocalNoteTombstones,
  noteServerNowMs,
  reconcileNotes,
  reconcileSingleNote,
  saveLocalNotes,
  saveLocalNotesMeta,
  saveLocalNoteTombstones,
  setLocalNote,
  updateUserNote,
  updateUserNotesBatch,
} from "@/utils/notesUtils";

interface ProblemNotesImplProps {
  slug: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

let syncedFullNotesUserId: string | null = null;
const pendingRetrySlugs = new Set<string>();

export function ProblemNotesImpl({ slug }: ProblemNotesImplProps) {
  const { isSignedIn, user } = useUser();
  const userId = user?.id ?? null;
  const [initialNote] = useState(() => getLocalNote(slug));
  const [text, setText] = useState(initialNote);
  const [hasStored, setHasStored] = useState(Boolean(initialNote));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [activeSlug, setActiveSlug] = useState(slug);
  // Unsaved typing: skip setText from remote, but do not treat as a committed clear/save.
  const dirtyRef = useRef(false);
  // Save/clear only: local wins merge for these slugs and they are re-pushed after fetch.
  const committedSlugsRef = useRef(new Set<string>());
  // Bumps on every save/clear so a slow earlier request cannot apply after a later one.
  const mutationGenRef = useRef(0);
  const savingRef = useRef(false);
  const savedFlashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (activeSlug !== slug) {
    const stored = getLocalNote(slug);
    setActiveSlug(slug);
    setText(stored);
    setHasStored(Boolean(stored));
    setSaveState("idle");
  }

  useEffect(() => {
    dirtyRef.current = false;
  }, [slug]);

  useEffect(() => {
    if (!isSignedIn) {
      if (isSignedIn === false) {
        syncedFullNotesUserId = null;
        pendingRetrySlugs.clear();
      }
      // Drop session protection so a later sign-in uses LWW, not a stale save.
      committedSlugsRef.current.clear();
      return;
    }
    if (!userId) return;

    const useFullSync = syncedFullNotesUserId !== userId || pendingRetrySlugs.size > 0;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let slowRetries = 0;
    let syncDone = false;
    const maxAttempts = 3;
    const maxSlowRetries = 5;

    const scheduleRetry = (nextAttempt: number) => {
      if (cancelled || syncDone) return;
      if (nextAttempt > maxAttempts) {
        // Keep recovering from transient outages without requiring remount.
        if (slowRetries >= maxSlowRetries) return;
        slowRetries += 1;
        retryTimer = setTimeout(() => {
          if (!cancelled && !syncDone) void runSync(1);
        }, 30_000);
        return;
      }
      retryTimer = setTimeout(
        () => {
          if (!cancelled && !syncDone) void runSync(nextAttempt);
        },
        1000 * (nextAttempt - 1)
      );
    };

    const finishSync = (wasFullSync: boolean, clearedRetries?: readonly string[]) => {
      syncDone = true;
      syncedFullNotesUserId = userId;
      if (wasFullSync && clearedRetries) {
        for (const retriedSlug of clearedRetries) pendingRetrySlugs.delete(retriedSlug);
      } else {
        pendingRetrySlugs.delete(slug);
      }
      // Protection only covers in-flight sync; further conflicts use LWW timestamps.
      committedSlugsRef.current.clear();
    };

    const persistFullMerged = (settled: ReturnType<typeof reconcileNotes>) => {
      saveLocalNotes(settled.merged);
      saveLocalNotesMeta(settled.mergedMeta);
      saveLocalNoteTombstones(settled.mergedTombstones);
      const mergedNote = settled.merged[slug] ?? "";
      if (!dirtyRef.current) {
        setText(mergedNote);
      }
      setHasStored(Boolean(mergedNote));
    };

    const runFullSync = async (attempt: number) => {
      const retrySlugsAtStart = Array.from(pendingRetrySlugs);
      const result = await fetchUserNotes();
      if (cancelled) return;
      // Failed GET must not look like an empty account (would mass-upload local over cloud).
      if (!result.ok) {
        scheduleRetry(attempt + 1);
        return;
      }
      const resultNotes = result.notes;
      const resultUpdatedAt = result.updatedAt;
      const resultServerNowMs = noteServerNowMs(result.serverTime);
      const snapshotLocal = () =>
        reconcileNotes(
          getLocalNotes(),
          getLocalNotesMeta(),
          getLocalNoteTombstones(),
          resultNotes,
          resultUpdatedAt,
          committedSlugsRef.current,
          resultServerNowMs
        );

      // Upload until local reconcile is stable (covers concurrent save/clear mid-batch).
      // Map of slug -> last body successfully POSTed this sync.
      const uploaded = new Map<string, string>();
      const maxRounds = 5;
      let roundFailed = false;

      for (let round = 0; round < maxRounds; round++) {
        if (cancelled) return;
        const rec = snapshotLocal();
        const pending = Object.entries(rec.toUpload).filter(
          ([s, note]) => uploaded.get(s) !== note
        );

        if (pending.length === 0) {
          persistFullMerged(rec);
          if (!cancelled) finishSync(true, retrySlugsAtStart);
          return;
        }

        for (let index = 0; index < pending.length; index += MAX_NOTES_BATCH_SIZE) {
          if (cancelled) return;
          const chunk = pending.slice(index, index + MAX_NOTES_BATCH_SIZE);
          const ok = await updateUserNotesBatch(chunk.map(([s, note]) => ({ slug: s, note })));
          if (cancelled) return;
          if (!ok) {
            roundFailed = true;
            continue;
          }
          for (const [s, note] of chunk) uploaded.set(s, note);
        }

        // Keep local map current even if more rounds remain.
        persistFullMerged(snapshotLocal());
      }

      // Exhausted stabilize rounds and/or had POST failures.
      persistFullMerged(snapshotLocal());
      if (
        roundFailed ||
        Object.entries(snapshotLocal().toUpload).some(([s, n]) => uploaded.get(s) !== n)
      ) {
        scheduleRetry(attempt + 1);
        return;
      }
      if (!cancelled) finishSync(true, retrySlugsAtStart);
    };

    const persistSingleMerged = (settled: ReturnType<typeof reconcileSingleNote>) => {
      if (settled.changed) {
        saveLocalNotes(settled.nextNotes);
        saveLocalNotesMeta(settled.nextMeta);
        saveLocalNoteTombstones(settled.nextTombstones);
      }
      if (!dirtyRef.current) {
        setText(settled.mergedNote);
      }
      setHasStored(Boolean(settled.mergedNote));
    };

    const runSingleSync = async (attempt: number) => {
      const result = await fetchUserNotes(slug);
      if (cancelled) return;
      // Failed GET must not look like an empty remote note and delete local work.
      if (!result.ok) {
        scheduleRetry(attempt + 1);
        return;
      }
      const resultServerNowMs = noteServerNowMs(result.serverTime);
      const snapshotSingle = () =>
        reconcileSingleNote(
          slug,
          getLocalNotes(),
          getLocalNotesMeta(),
          getLocalNoteTombstones(),
          result.notes,
          result.updatedAt,
          committedSlugsRef.current,
          resultServerNowMs
        );

      const uploaded = new Map<string, string>();
      const maxRounds = 5;
      let roundFailed = false;

      for (let round = 0; round < maxRounds; round++) {
        if (cancelled) return;
        const rec = snapshotSingle();
        const noteToUpload = rec.toUpload;
        if (noteToUpload === undefined || uploaded.get(slug) === noteToUpload) {
          persistSingleMerged(rec);
          if (!cancelled) finishSync(false);
          return;
        }

        const ok = await updateUserNote(slug, noteToUpload);
        if (cancelled) return;
        if (!ok) {
          roundFailed = true;
          pendingRetrySlugs.add(slug);
        } else {
          uploaded.set(slug, noteToUpload);
          pendingRetrySlugs.delete(slug);
        }

        // Keep local state current even if more rounds remain.
        persistSingleMerged(snapshotSingle());
      }

      persistSingleMerged(snapshotSingle());
      const remainingUpload = snapshotSingle().toUpload;
      if (
        roundFailed ||
        (remainingUpload !== undefined && uploaded.get(slug) !== remainingUpload)
      ) {
        scheduleRetry(attempt + 1);
        return;
      }
      if (!cancelled) finishSync(false);
    };

    const runSync = async (attempt: number) => {
      if (syncDone) return;
      if (useFullSync) await runFullSync(attempt);
      else await runSingleSync(attempt);
    };

    void runSync(1);
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isSignedIn, userId, slug]);

  useEffect(() => {
    return () => {
      if (savedFlashTimer.current) clearTimeout(savedFlashTimer.current);
    };
  }, []);

  const flashSaved = useCallback(() => {
    setSaveState("saved");
    if (savedFlashTimer.current) clearTimeout(savedFlashTimer.current);
    savedFlashTimer.current = setTimeout(() => setSaveState("idle"), 1500);
  }, []);

  const handleSave = useCallback(async () => {
    if (savingRef.current) return;
    const gen = ++mutationGenRef.current;
    savingRef.current = true;
    dirtyRef.current = true;
    committedSlugsRef.current.add(slug);
    setSaveState("saving");
    const nextNotes = setLocalNote(slug, text);
    const savedNote = nextNotes[slug] ?? "";
    setHasStored(Boolean(savedNote));
    try {
      if (isSignedIn) {
        pendingRetrySlugs.add(slug);
        const ok = await updateUserNote(slug, text);
        if (ok) pendingRetrySlugs.delete(slug);
        if (gen !== mutationGenRef.current) return;
        if (!ok) {
          setSaveState("error");
          return;
        }
      }
      if (gen !== mutationGenRef.current) return;
      setText(savedNote);
      flashSaved();
    } catch {
      if (gen === mutationGenRef.current) setSaveState("error");
    } finally {
      if (gen === mutationGenRef.current) savingRef.current = false;
    }
  }, [slug, text, isSignedIn, flashSaved]);

  const handleClear = useCallback(async () => {
    if (savingRef.current) return;
    const gen = ++mutationGenRef.current;
    savingRef.current = true;
    dirtyRef.current = true;
    committedSlugsRef.current.add(slug);
    setSaveState("saving");
    const previous = getLocalNote(slug);
    clearLocalNote(slug);
    setText("");
    setHasStored(false);
    try {
      if (isSignedIn) {
        const ok = await updateUserNote(slug, "");
        if (gen !== mutationGenRef.current) return;
        if (!ok) {
          setLocalNote(slug, previous);
          setText(previous);
          setHasStored(Boolean(previous));
          setSaveState("error");
          return;
        }
      }
      if (gen !== mutationGenRef.current) return;
      flashSaved();
    } catch {
      if (gen === mutationGenRef.current) {
        setLocalNote(slug, previous);
        setText(previous);
        setHasStored(Boolean(previous));
        setSaveState("error");
      }
    } finally {
      if (gen === mutationGenRef.current) savingRef.current = false;
    }
  }, [slug, isSignedIn, flashSaved]);

  const remaining = MAX_NOTE_LENGTH - text.length;
  const busy = saveState === "saving";
  const statusLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "Saved"
        : saveState === "error"
          ? "Save failed"
          : null;

  return (
    <section
      className="mb-8 rounded-[2px] border border-border bg-card p-4"
      aria-labelledby="problem-notes-heading"
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="problem-notes-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Your notes
        </h2>
        <p className="text-xs text-muted-foreground">
          Private revision notes for this problem
          {isSignedIn ? " · synced to your account" : " · saved on this device"}
        </p>
      </div>

      <textarea
        value={text}
        onChange={(e) => {
          const next = e.target.value;
          if (next.length <= MAX_NOTE_LENGTH) {
            dirtyRef.current = true;
            setText(next);
          }
        }}
        placeholder="Patterns, edge cases, mistakes to avoid…"
        rows={5}
        maxLength={MAX_NOTE_LENGTH}
        disabled={busy}
        className="w-full resize-y rounded-[2px] border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
        aria-label="Personal note for this problem"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={() => void handleSave()} disabled={busy}>
          Save note
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void handleClear()}
          disabled={busy || (!text && !hasStored)}
        >
          Clear
        </Button>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          {statusLabel ? (
            <span
              className={
                saveState === "error"
                  ? "text-destructive"
                  : saveState === "saved"
                    ? "text-foreground"
                    : ""
              }
            >
              {statusLabel}
            </span>
          ) : (
            `${remaining} left`
          )}
        </span>
      </div>
    </section>
  );
}
