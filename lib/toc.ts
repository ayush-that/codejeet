export const TOC_ACTIVE_TOP_OFFSET = 100;

export function resolveActiveHeadingFromPositions(
  positions: ReadonlyArray<{ id: string; top: number }>,
  topThreshold = TOC_ACTIVE_TOP_OFFSET
): string {
  if (positions.length === 0) return "";
  let current = positions[0].id;
  for (const pos of positions) {
    if (pos.top <= topThreshold) current = pos.id;
    else break;
  }
  return current;
}

export function resolveActiveHeadingId(
  orderedIds: string[],
  visibleTops: ReadonlyMap<string, number>,
  exited: ReadonlyArray<{ id: string; top: number }>,
  currentId: string,
  topThreshold = TOC_ACTIVE_TOP_OFFSET
): string {
  if (orderedIds.length === 0) return "";

  for (let i = 0; i < orderedIds.length; i++) {
    const id = orderedIds[i];
    const top = visibleTops.get(id);
    if (top !== undefined) {
      if (top <= topThreshold) return id;
      return i > 0 ? orderedIds[i - 1] : orderedIds[0];
    }
  }

  let lastExitedTopIdx = -1;
  let firstExitedBottomIdx = Number.POSITIVE_INFINITY;
  for (const entry of exited) {
    const idx = orderedIds.indexOf(entry.id);
    if (idx === -1) continue;
    if (entry.top <= topThreshold) {
      if (idx > lastExitedTopIdx) lastExitedTopIdx = idx;
    } else if (idx < firstExitedBottomIdx) {
      firstExitedBottomIdx = idx;
    }
  }

  if (lastExitedTopIdx >= 0) return orderedIds[lastExitedTopIdx];
  if (Number.isFinite(firstExitedBottomIdx)) {
    return firstExitedBottomIdx > 0 ? orderedIds[firstExitedBottomIdx - 1] : orderedIds[0];
  }
  return currentId || orderedIds[0];
}
