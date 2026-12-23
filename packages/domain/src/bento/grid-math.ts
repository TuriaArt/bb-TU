import type {
  BentoMobilePriority,
  BentoTilePlacement,
  BentoWidgetSize,
  BentoWidgetSizingMeta,
  HydratedBentoTilePlacement,
} from "./types.js";

export function clampTileCols(
  w: number,
  maxCols: number,
  minCols = 1,
): number {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const safeMin = Math.max(1, Math.min(Math.floor(minCols), safeMaxCols));
  const safeW = Number.isFinite(w) ? Math.floor(w) : safeMin;
  return Math.min(safeMaxCols, Math.max(safeMin, safeW));
}

export function clampTileRows(h: number, minRows = 1): number {
  const safeMin = Math.max(1, Math.floor(minRows));
  const safeH = Number.isFinite(h) ? Math.floor(h) : safeMin;
  return Math.max(safeMin, safeH);
}

export function clampTileX(x: number, w: number, maxCols: number): number {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const maxX = Math.max(1, safeMaxCols - Math.max(1, Math.floor(w)) + 1);
  const safeX = Number.isFinite(x) ? Math.floor(x) : 1;
  return Math.min(maxX, Math.max(1, safeX));
}

export function clampTileY(y: number): number {
  const safeY = Number.isFinite(y) ? Math.floor(y) : 1;
  return Math.max(1, safeY);
}

export function sortPlacements(
  placements: readonly BentoTilePlacement[],
): BentoTilePlacement[] {
  return [...placements]
    .sort((left, right) => left.order - right.order)
    .map((placement, index) => ({ ...placement, order: index }));
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function hasValidCoordinates(
  placement: BentoTilePlacement,
): placement is HydratedBentoTilePlacement {
  return (
    typeof placement.x === "number" &&
    Number.isFinite(placement.x) &&
    placement.x >= 1 &&
    typeof placement.y === "number" &&
    Number.isFinite(placement.y) &&
    placement.y >= 1
  );
}

function findFirstAvailableCell(
  w: number,
  h: number,
  maxCols: number,
  placed: readonly HydratedBentoTilePlacement[],
): { x: number; y: number } {
  const maxX = Math.max(1, maxCols - w + 1);
  let y = 1;
  while (true) {
    for (let x = 1; x <= maxX; x += 1) {
      const candidate = { x, y, w, h };
      if (!placed.some((other) => rectsOverlap(candidate, other))) {
        return { x, y };
      }
    }
    y += 1;
  }
}

function pushDownToResolveCollisions(
  candidate: HydratedBentoTilePlacement,
  fixed: readonly HydratedBentoTilePlacement[],
): HydratedBentoTilePlacement {
  let currentY = candidate.y;
  while (true) {
    const rect = { x: candidate.x, y: currentY, w: candidate.w, h: candidate.h };
    let nextPushY: number | null = null;
    for (const blocker of fixed) {
      if (rectsOverlap(rect, blocker)) {
        const pushY = blocker.y + blocker.h;
        if (nextPushY === null || pushY > nextPushY) {
          nextPushY = pushY;
        }
      }
    }
    if (nextPushY === null) {
      return currentY === candidate.y
        ? candidate
        : { ...candidate, y: currentY };
    }
    currentY = nextPushY;
  }
}

export function hydratePlacements2D(
  placements: readonly BentoTilePlacement[],
  maxCols: number,
): HydratedBentoTilePlacement[] {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const sorted = sortPlacements(placements);

  const placed: HydratedBentoTilePlacement[] = [];
  const withCoords: HydratedBentoTilePlacement[] = [];
  const missingCoords: BentoTilePlacement[] = [];

  for (const placement of sorted) {
    const clampedW = clampTileCols(placement.w, safeMaxCols, 1);
    const clampedH = clampTileRows(placement.h, 1);
    const normalizedPlacement = { ...placement, w: clampedW, h: clampedH };
    if (hasValidCoordinates(placement)) {
      withCoords.push({
        ...normalizedPlacement,
        x: clampTileX(placement.x, clampedW, safeMaxCols),
        y: clampTileY(placement.y),
      });
    } else {
      missingCoords.push(normalizedPlacement);
    }
  }

  withCoords.sort(
    (left, right) =>
      left.y - right.y || left.x - right.x || left.order - right.order,
  );

  for (const candidate of withCoords) {
    placed.push(pushDownToResolveCollisions(candidate, placed));
  }

  for (const placement of missingCoords) {
    const pos = findFirstAvailableCell(
      placement.w,
      placement.h,
      safeMaxCols,
      placed,
    );
    placed.push({ ...placement, x: pos.x, y: pos.y });
  }

  const orderById = new Map(sorted.map((item, idx) => [item.id, idx]));
  return placed
    .sort(
      (left, right) =>
        (orderById.get(left.id) ?? left.order) -
        (orderById.get(right.id) ?? right.order),
    )
    .map((placement, index) => ({ ...placement, order: index }));
}

export function resolveCollisionsWithAnchor(
  anchor: HydratedBentoTilePlacement,
  others: readonly HydratedBentoTilePlacement[],
): HydratedBentoTilePlacement[] {
  const fixed: HydratedBentoTilePlacement[] = [anchor];
  const sortedOthers = [...others].sort(
    (left, right) =>
      left.y - right.y || left.x - right.x || left.order - right.order,
  );

  for (const other of sortedOthers) {
    fixed.push(pushDownToResolveCollisions(other, fixed));
  }

  return fixed
    .sort(
      (left, right) =>
        left.y - right.y || left.x - right.x || left.order - right.order,
    )
    .map((placement, index) => ({ ...placement, order: index }));
}

export function moveTileTo2D(
  placements: readonly BentoTilePlacement[],
  tileId: string,
  targetX: number,
  targetY: number,
  maxCols: number,
): HydratedBentoTilePlacement[] {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const hydrated = hydratePlacements2D(placements, safeMaxCols);
  const target = hydrated.find((item) => item.id === tileId);
  if (!target) return hydrated;

  const moved: HydratedBentoTilePlacement = {
    ...target,
    x: clampTileX(targetX, target.w, safeMaxCols),
    y: clampTileY(targetY),
  };
  const others = hydrated.filter((item) => item.id !== tileId);
  return resolveCollisionsWithAnchor(moved, others);
}

export function resizeTileTo2D(
  placements: readonly BentoTilePlacement[],
  tileId: string,
  nextW: number,
  nextH: number,
  maxCols: number,
  minCols = 1,
  minRows = 1,
): HydratedBentoTilePlacement[] {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const hydrated = hydratePlacements2D(placements, safeMaxCols);
  const target = hydrated.find((item) => item.id === tileId);
  if (!target) return hydrated;

  const clampedW = clampTileCols(nextW, safeMaxCols, minCols);
  const clampedH = clampTileRows(nextH, minRows);
  const clampedX = clampTileX(target.x, clampedW, safeMaxCols);
  const resized: HydratedBentoTilePlacement = {
    ...target,
    x: clampedX,
    w: clampedW,
    h: clampedH,
  };
  const others = hydrated.filter((item) => item.id !== tileId);
  return resolveCollisionsWithAnchor(resized, others);
}

export function clampPlacementsForCols(
  placements: readonly BentoTilePlacement[],
  maxCols: number,
  widgetsById?: ReadonlyMap<string, Pick<BentoWidgetSizingMeta, "minCols" | "minRows">>,
): HydratedBentoTilePlacement[] {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const clamped = sortPlacements(placements).map((placement) => {
    const meta = widgetsById?.get(placement.widgetId);
    const minCols = Math.min(meta?.minCols ?? 1, safeMaxCols);
    const minRows = meta?.minRows ?? 1;
    return {
      ...placement,
      w: clampTileCols(placement.w, safeMaxCols, minCols),
      h: clampTileRows(placement.h, minRows),
    };
  });
  return hydratePlacements2D(clamped, safeMaxCols);
}

export function getValidSizesForWidget(
  sizes: readonly BentoWidgetSize[],
  maxCols: number,
  minCols = 1,
  minRows = 1,
): BentoWidgetSize[] {
  const safeMaxCols = Math.max(1, Math.floor(maxCols));
  const safeMinCols = Math.max(1, Math.min(Math.floor(minCols), safeMaxCols));
  const safeMinRows = Math.max(1, Math.floor(minRows));

  const deduped: BentoWidgetSize[] = [];
  for (const [rawW, rawH] of sizes) {
    if (!Number.isFinite(rawW) || !Number.isFinite(rawH)) continue;
    const w = Math.floor(rawW);
    const h = Math.floor(rawH);
    if (w > safeMaxCols || w < safeMinCols || h < safeMinRows) continue;
    if (
      !deduped.some(([existingW, existingH]) => existingW === w && existingH === h)
    ) {
      deduped.push([w, h]);
    }
  }

  if (deduped.length === 0) {
    if (sizes.length > 0) {
      const fallback = sizes[0]!;
      deduped.push([
        clampTileCols(fallback[0], safeMaxCols, safeMinCols),
        clampTileRows(fallback[1], safeMinRows),
      ]);
    } else {
      deduped.push([safeMinCols, safeMinRows]);
    }
  }

  if (safeMaxCols === 4) {
    if (!deduped.some(([w, h]) => w === 4 && h === safeMinRows)) {
      deduped.push([4, safeMinRows]);
    }
    if (!deduped.some(([w, h]) => w === 2 && h === safeMinRows)) {
      deduped.push([2, safeMinRows]);
    }
  }

  return deduped;
}

export function cycleTileSize(
  currentW: number,
  currentH: number,
  sizes: readonly BentoWidgetSize[],
  maxCols: number,
  minCols = 1,
  minRows = 1,
): BentoWidgetSize {
  const validSizes = getValidSizesForWidget(sizes, maxCols, minCols, minRows);
  if (validSizes.length === 0) {
    return [
      clampTileCols(currentW, maxCols, minCols),
      clampTileRows(currentH, minRows),
    ];
  }
  const clampedW = clampTileCols(currentW, maxCols, minCols);
  const clampedH = clampTileRows(currentH, minRows);
  const currentIndex = validSizes.findIndex(
    ([w, h]) => w === clampedW && h === clampedH,
  );
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % validSizes.length;
  return validSizes[nextIndex] ?? validSizes[0]!;
}

interface AutoLayoutItem {
  placement: BentoTilePlacement;
  minW: number;
  minH: number;
  prefW: number;
  prefH: number;
}

function fitWidthsToCols(
  items: readonly AutoLayoutItem[],
  maxCols: number,
): number[] {
  const widths = items.map((item) => item.prefW);
  let sum = widths.reduce((total, width) => total + width, 0);

  while (sum > maxCols) {
    let bestIdx = -1;
    let bestSlack = 0;
    for (let index = widths.length - 1; index >= 0; index -= 1) {
      const slack = widths[index]! - items[index]!.minW;
      if (slack > bestSlack) {
        bestSlack = slack;
        bestIdx = index;
      }
    }
    if (bestIdx === -1) break;
    widths[bestIdx] = widths[bestIdx]! - 1;
    sum -= 1;
  }

  while (sum < maxCols) {
    let bestIdx = 0;
    let bestDeficit = -Infinity;
    for (let index = 0; index < widths.length; index += 1) {
      const deficit = items[index]!.prefW - widths[index]!;
      if (
        deficit > bestDeficit ||
        (deficit === bestDeficit && widths[index]! < widths[bestIdx]!)
      ) {
        bestDeficit = deficit;
        bestIdx = index;
      }
    }
    widths[bestIdx] = widths[bestIdx]! + 1;
    sum += 1;
  }

  return widths;
}

export function autoLayoutPlacements(
  placements: readonly BentoTilePlacement[],
  widgetsById: ReadonlyMap<
    string,
    Pick<BentoWidgetSizingMeta, "minCols" | "minRows">
  >,
  maxCols: number,
): HydratedBentoTilePlacement[] {
  if (placements.length === 0) return [];
  const safeMaxCols = Math.max(1, Math.floor(maxCols));

  const ordered = [...placements].sort((left, right) => {
    const leftY = hasValidCoordinates(left) ? left.y : Number.MAX_SAFE_INTEGER;
    const rightY = hasValidCoordinates(right)
      ? right.y
      : Number.MAX_SAFE_INTEGER;
    if (leftY !== rightY) return leftY - rightY;
    const leftX = hasValidCoordinates(left) ? left.x : Number.MAX_SAFE_INTEGER;
    const rightX = hasValidCoordinates(right)
      ? right.x
      : Number.MAX_SAFE_INTEGER;
    if (leftX !== rightX) return leftX - rightX;
    return left.order - right.order;
  });

  const items: AutoLayoutItem[] = ordered.map((placement) => {
    const meta = widgetsById.get(placement.widgetId);
    const minW = clampTileCols(meta?.minCols ?? 1, safeMaxCols, 1);
    const minH = clampTileRows(meta?.minRows ?? 1, 1);
    const prefW = clampTileCols(placement.w, safeMaxCols, minW);
    const prefH = clampTileRows(placement.h, minH);
    return { placement, minW, minH, prefW, prefH };
  });

  const count = items.length;
  const dp = new Array<number>(count + 1).fill(Infinity);
  const nextBreak = new Array<number>(count).fill(count);
  dp[count] = 0;

  for (let start = count - 1; start >= 0; start -= 1) {
    let minWidthSum = 0;
    for (let end = start + 1; end <= count; end += 1) {
      minWidthSum += items[end - 1]!.minW;
      if (minWidthSum > safeMaxCols) break;

      const slice = items.slice(start, end);
      const widths = fitWidthsToCols(slice, safeMaxCols);
      let bandH = 1;
      for (const item of slice) {
        if (item.prefH > bandH) bandH = item.prefH;
      }

      let widthCost = 0;
      let heightCost = 0;
      for (let idx = 0; idx < slice.length; idx += 1) {
        const diff = widths[idx]! - slice[idx]!.prefW;
        widthCost += diff * diff;
        heightCost += (bandH - slice[idx]!.prefH) * 1.5;
      }

      const candidateCost = widthCost + heightCost + 2 + dp[end]!;
      if (candidateCost < dp[start]!) {
        dp[start] = candidateCost;
        nextBreak[start] = end;
      }
    }
  }

  const result: HydratedBentoTilePlacement[] = [];
  let cursor = 0;
  let currentY = 1;

  while (cursor < count) {
    const end = nextBreak[cursor]!;
    const slice = items.slice(cursor, end);
    const widths = fitWidthsToCols(slice, safeMaxCols);
    let bandH = 1;
    for (const item of slice) {
      if (item.prefH > bandH) bandH = item.prefH;
    }

    let currentX = 1;
    for (let idx = 0; idx < slice.length; idx += 1) {
      const w = widths[idx]!;
      result.push({
        ...slice[idx]!.placement,
        x: currentX,
        y: currentY,
        w,
        h: bandH,
        order: result.length,
      });
      currentX += w;
    }

    currentY += bandH;
    cursor = end;
  }

  return result;
}

export function getMobilePriorityRank(
  meta?: { mobilePriority?: BentoMobilePriority },
): number {
  const priority = meta?.mobilePriority;
  if (priority === 1 || priority === 2 || priority === 3 || priority === 4) {
    return priority;
  }
  if (priority === "hidden") return 99;
  return 3;
}

export function autoLayoutMobileByPriority(
  placements: readonly BentoTilePlacement[],
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  options?: { byPriority?: boolean; preserveSizes?: boolean },
): HydratedBentoTilePlacement[] {
  if (placements.length === 0) return [];
  const byPriority = options?.byPriority !== false;
  const preserveSizes = options?.preserveSizes ?? false;

  const ordered = [...placements].sort((left, right) => {
    if (byPriority) {
      const leftRank = getMobilePriorityRank(widgetsById.get(left.widgetId));
      const rightRank = getMobilePriorityRank(widgetsById.get(right.widgetId));
      if (leftRank !== rightRank) return leftRank - rightRank;
    }
    const leftY = hasValidCoordinates(left) ? left.y : Number.MAX_SAFE_INTEGER;
    const rightY = hasValidCoordinates(right)
      ? right.y
      : Number.MAX_SAFE_INTEGER;
    if (leftY !== rightY) return leftY - rightY;
    const leftX = hasValidCoordinates(left) ? left.x : Number.MAX_SAFE_INTEGER;
    const rightX = hasValidCoordinates(right)
      ? right.x
      : Number.MAX_SAFE_INTEGER;
    if (leftX !== rightX) return leftX - rightX;
    return left.order - right.order;
  });

  const MOBILE_COLS = 4;
  const HALF_COL = 2;

  const normalized = ordered.map((placement) => {
    const meta = widgetsById.get(placement.widgetId);
    const minRows = meta?.minRows ?? 1;
    const w = preserveSizes
      ? clampTileCols(placement.w, MOBILE_COLS, 1)
      : meta?.mobileSize
        ? clampTileCols(meta.mobileSize[0], MOBILE_COLS, 1)
        : placement.w <= HALF_COL
          ? HALF_COL
          : MOBILE_COLS;
    const h = preserveSizes
      ? clampTileRows(placement.h, minRows)
      : meta?.mobileSize
        ? clampTileRows(meta.mobileSize[1], minRows)
        : clampTileRows(Math.min(4, placement.h), minRows);
    return { placement, w, h };
  });

  const result: HydratedBentoTilePlacement[] = [];
  let currentY = 1;
  let index = 0;

  while (index < normalized.length) {
    const current = normalized[index]!;
    if (current.w > HALF_COL) {
      result.push({
        ...current.placement,
        x: 1,
        y: currentY,
        w: current.w,
        h: current.h,
        order: result.length,
      });
      currentY += current.h;
      index += 1;
      continue;
    }

    const next = normalized[index + 1];
    if (next && next.w <= HALF_COL && current.w + next.w <= MOBILE_COLS) {
      const rowH = Math.max(current.h, next.h);
      result.push(
        {
          ...current.placement,
          x: 1,
          y: currentY,
          w: current.w,
          h: rowH,
          order: result.length,
        },
        {
          ...next.placement,
          x: 1 + current.w,
          y: currentY,
          w: next.w,
          h: rowH,
          order: result.length + 1,
        },
      );
      currentY += rowH;
      index += 2;
      continue;
    }

    result.push({
      ...current.placement,
      x: 1,
      y: currentY,
      w: MOBILE_COLS,
      h: current.h,
      order: result.length,
    });
    currentY += current.h;
    index += 1;
  }

  return result;
}
