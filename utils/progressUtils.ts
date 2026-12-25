// Progress sync for signed-in users.
// Signed-out users keep using localStorage ("leetcode-checked-items") as before;
// this layer is purely additive on top of that.

// slug -> ISO solve timestamp
export type ProgressMap = Record<string, string>;

export async function fetchUserProgress(): Promise<ProgressMap | null> {
  try {
    const res = await fetch("/api/progress");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.progress || {};
  } catch (error) {
    console.error("fetchUserProgress failed:", error);
    return null;
  }
}

export interface ProgressEntry {
  slug: string;
  completed: boolean;
}

export function diffUnsyncedSlugs(
  checkedItems: Record<string, boolean>,
  remote: ProgressMap
): string[] {
  return Object.keys(checkedItems).filter(
    (slug) => checkedItems[slug] && !Object.hasOwn(remote, slug)
  );
}

export async function syncSignedInProgress(
  getLocalItems: () => Record<string, boolean>,
  isCancelled: () => boolean = () => false
): Promise<{ remote: ProgressMap | null; merged: boolean }> {
  const remote = await fetchUserProgress();
  if (remote === null || isCancelled()) return { remote, merged: false };

  const localOnly = diffUnsyncedSlugs(getLocalItems(), remote);
  if (!localOnly.length) return { remote, merged: true };
  return {
    remote,
    merged: await updateQuestionProgressBatch(localOnly.map((slug) => ({ slug, completed: true }))),
  };
}

export async function updateQuestionProgressBatch(entries: ProgressEntry[]): Promise<boolean> {
  if (!entries.length) return true;
  try {
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries }),
    });
    return res.ok;
  } catch (error) {
    console.error("updateQuestionProgressBatch failed:", error);
    return false;
  }
}

export async function updateQuestionProgress(slug: string, completed: boolean): Promise<boolean> {
  try {
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, completed }),
    });
    return res.ok;
  } catch (error) {
    console.error("updateQuestionProgress failed:", error);
    return false;
  }
}
