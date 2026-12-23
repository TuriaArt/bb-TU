import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { observeSharedResize } from "@bb/shared-ui/lib/shared-resize-observer";
import { useAtomValue, useSetAtom } from "jotai";
import {
  bentoActiveDeviceAtom,
  bentoPreviewDeviceAtom,
} from "@/lib/bento/atoms";
import {
  clampTileX,
  clampTileY,
  getColsForDevice,
  getDeviceProfileForWidth,
  getGapForDevice,
  getValidSizesForWidget,
  moveTileTo2D,
  normalizeScopeDeviceLayouts,
  resizeTileTo2D,
  type HydratedBentoTilePlacement,
} from "@/lib/bento/grid-math";
import type {
  BentoDeviceLayoutsMap,
  BentoDeviceProfile,
  BentoScope,
  BentoScopeLayouts,
  BentoTilePlacement,
  BentoWidgetDefinition,
} from "@/lib/bento/types";
import { BentoTileShell } from "./BentoTileShell";

const MAX_DRAG_RESIZE_ROWS = 12;
const FALLBACK_CELL_WIDTH = 80;
const FALLBACK_CELL_HEIGHT = 70;

type ActiveInteraction =
  | {
      mode: "move";
      tileId: string;
      startClientX: number;
      startClientY: number;
      deltaX: number;
      deltaY: number;
      startX: number;
      startY: number;
      w: number;
      h: number;
      targetX: number;
      targetY: number;
      colPitch: number;
      rowPitch: number;
    }
  | {
      mode: "resize";
      tileId: string;
      startClientX: number;
      startClientY: number;
      startX: number;
      startY: number;
      startW: number;
      startH: number;
      minCols: number;
      minRows: number;
      targetW: number;
      targetH: number;
      colPitch: number;
      rowPitch: number;
    };

interface BentoGridProps {
  scope: BentoScope;
  scopeKey: string;
  scopeLayouts: BentoScopeLayouts | undefined;
  defaultDeviceLayouts: BentoDeviceLayoutsMap;
  widgetsById: ReadonlyMap<string, BentoWidgetDefinition>;
  isEditMode: boolean;
  onUpdateDevicePlacements: (
    device: BentoDeviceProfile,
    nextPlacements: BentoTilePlacement[],
  ) => void;
  onExpandWidget?: (widget: BentoWidgetDefinition) => void;
}

export function BentoGrid({
  scope,
  scopeKey,
  scopeLayouts,
  defaultDeviceLayouts,
  widgetsById,
  isEditMode,
  onUpdateDevicePlacements,
  onExpandWidget,
}: BentoGridProps) {
  const measureRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [measuredDevice, setMeasuredDevice] = useState<BentoDeviceProfile>(() => {
    if (typeof window === "undefined") return "desktop";
    return getDeviceProfileForWidth(window.innerWidth);
  });
  const setActiveDeviceAtom = useSetAtom(bentoActiveDeviceAtom);
  const previewDevice = useAtomValue(bentoPreviewDeviceAtom);

  const effectiveDevice: BentoDeviceProfile =
    isEditMode && previewDevice !== null ? previewDevice : measuredDevice;

  const [interaction, setInteraction] = useState<ActiveInteraction | null>(null);
  const interactionRef = useRef<ActiveInteraction | null>(null);

  const setLiveInteraction = useCallback((next: ActiveInteraction | null) => {
    interactionRef.current = next;
    setInteraction(next);
  }, []);

  useLayoutEffect(() => {
    const element = measureRef.current;
    if (!element) return;

    const updateFromWidth = (width: number) => {
      if (width <= 0) return;
      const nextDevice = getDeviceProfileForWidth(width);
      setMeasuredDevice((current) =>
        current === nextDevice ? current : nextDevice,
      );
    };

    updateFromWidth(element.getBoundingClientRect().width);

    if (typeof ResizeObserver === "undefined") return;
    return observeSharedResize(element, {
      read: () => element.getBoundingClientRect().width,
      write: updateFromWidth,
    });
  }, []);

  useEffect(() => {
    setActiveDeviceAtom(effectiveDevice);
  }, [effectiveDevice, setActiveDeviceAtom]);

  const activeInteraction = isEditMode ? interaction : null;
  const isInteracting = activeInteraction !== null;

  const deviceLayouts = useMemo(
    () =>
      normalizeScopeDeviceLayouts(
        scopeLayouts,
        defaultDeviceLayouts,
        widgetsById,
      ),
    [defaultDeviceLayouts, scopeLayouts, widgetsById],
  );

  const placements = deviceLayouts[effectiveDevice];
  const cols = getColsForDevice(effectiveDevice);
  const gap = getGapForDevice(effectiveDevice);

  const gridStyle = useMemo<CSSProperties>(
    () => ({
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gap: `${gap}px`,
    }),
    [cols, gap],
  );

  const measureCellPitch = useCallback(() => {
    const gridEl = gridRef.current;
    const fallbackCol = FALLBACK_CELL_WIDTH + gap;
    const fallbackRow = FALLBACK_CELL_HEIGHT + gap;
    if (!gridEl) {
      return { colPitch: fallbackCol, rowPitch: fallbackRow };
    }
    const gridRect = gridEl.getBoundingClientRect();
    const colPitch =
      gridRect.width > 0 ? (gridRect.width + gap) / cols : fallbackCol;

    let rowPitch = fallbackRow;
    const guideCell = gridEl.querySelector<HTMLElement>(
      '[data-bento-cell-guide="true"]',
    );
    const guideHeight = guideCell?.getBoundingClientRect().height ?? 0;
    if (guideHeight > 0) {
      rowPitch = guideHeight + gap;
    } else {
      const firstTile = gridEl.querySelector<HTMLElement>("[data-bento-tile]");
      const tileHeight = firstTile?.getBoundingClientRect().height ?? 0;
      const tileRows = Number(firstTile?.getAttribute("data-rows") ?? "1") || 1;
      if (tileHeight > 0) {
        rowPitch = (tileHeight + gap) / tileRows;
      }
    }

    return { colPitch, rowPitch };
  }, [cols, gap]);

  useEffect(() => {
    if (!isInteracting) return;

    const handlePointerMove = (event: PointerEvent) => {
      const current = interactionRef.current;
      if (!current) return;
      const deltaX = event.clientX - current.startClientX;
      const deltaY = event.clientY - current.startClientY;

      if (current.mode === "move") {
        const targetX = clampTileX(
          Math.round(current.startX + deltaX / current.colPitch),
          current.w,
          cols,
        );
        const targetY = clampTileY(
          Math.round(current.startY + deltaY / current.rowPitch),
        );
        setLiveInteraction({
          ...current,
          deltaX,
          deltaY,
          targetX,
          targetY,
        });
      } else {
        const maxW = Math.max(current.minCols, cols - current.startX + 1);
        const targetW = Math.min(
          maxW,
          Math.max(
            current.minCols,
            Math.round(current.startW + deltaX / current.colPitch),
          ),
        );
        const targetH = Math.min(
          MAX_DRAG_RESIZE_ROWS,
          Math.max(
            current.minRows,
            Math.round(current.startH + deltaY / current.rowPitch),
          ),
        );
        setLiveInteraction({
          ...current,
          targetW,
          targetH,
        });
      }
    };

    const handlePointerUp = () => {
      const current = interactionRef.current;
      setLiveInteraction(null);
      if (!current) return;

      if (current.mode === "move") {
        if (
          current.targetX !== current.startX ||
          current.targetY !== current.startY
        ) {
          onUpdateDevicePlacements(
            effectiveDevice,
            moveTileTo2D(
              placements,
              current.tileId,
              current.targetX,
              current.targetY,
              cols,
            ),
          );
        }
      } else if (
        current.targetW !== current.startW ||
        current.targetH !== current.startH
      ) {
        onUpdateDevicePlacements(
          effectiveDevice,
          resizeTileTo2D(
            placements,
            current.tileId,
            current.targetW,
            current.targetH,
            cols,
            current.minCols,
            current.minRows,
          ),
        );
      }
    };

    const handlePointerCancel = () => {
      setLiveInteraction(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [
    cols,
    effectiveDevice,
    isInteracting,
    onUpdateDevicePlacements,
    placements,
    setLiveInteraction,
  ]);

  const beginMove = useCallback(
    (
      placement: HydratedBentoTilePlacement,
      event: ReactPointerEvent<HTMLElement>,
    ) => {
      if (!isEditMode || event.button !== 0) return;
      event.preventDefault();
      const { colPitch, rowPitch } = measureCellPitch();
      setLiveInteraction({
        mode: "move",
        tileId: placement.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        deltaX: 0,
        deltaY: 0,
        startX: placement.x,
        startY: placement.y,
        w: placement.w,
        h: placement.h,
        targetX: placement.x,
        targetY: placement.y,
        colPitch,
        rowPitch,
      });
    },
    [isEditMode, measureCellPitch, setLiveInteraction],
  );

  const beginResize = useCallback(
    (
      placement: HydratedBentoTilePlacement,
      widget: BentoWidgetDefinition,
      event: ReactPointerEvent<HTMLButtonElement>,
    ) => {
      if (!isEditMode || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const { colPitch, rowPitch } = measureCellPitch();
      setLiveInteraction({
        mode: "resize",
        tileId: placement.id,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startX: placement.x,
        startY: placement.y,
        startW: placement.w,
        startH: placement.h,
        minCols: Math.min(widget.minCols, cols),
        minRows: widget.minRows ?? 1,
        targetW: placement.w,
        targetH: placement.h,
        colPitch,
        rowPitch,
      });
    },
    [cols, isEditMode, measureCellPitch, setLiveInteraction],
  );

  const handleDragHandleKeyDown = useCallback(
    (
      placement: HydratedBentoTilePlacement,
      event: ReactKeyboardEvent<HTMLElement>,
    ) => {
      if (!isEditMode) return;
      let dx = 0;
      let dy = 0;
      if (event.key === "ArrowLeft") dx = -1;
      else if (event.key === "ArrowRight") dx = 1;
      else if (event.key === "ArrowUp") dy = -1;
      else if (event.key === "ArrowDown") dy = 1;
      else return;

      event.preventDefault();
      const targetX = clampTileX(placement.x + dx, placement.w, cols);
      const targetY = clampTileY(placement.y + dy);
      if (targetX === placement.x && targetY === placement.y) return;

      onUpdateDevicePlacements(
        effectiveDevice,
        moveTileTo2D(placements, placement.id, targetX, targetY, cols),
      );
    },
    [cols, effectiveDevice, isEditMode, onUpdateDevicePlacements, placements],
  );

  const handleSelectSize = useCallback(
    (tileId: string, nextW: number, nextH: number) => {
      const target = placements.find((p) => p.id === tileId);
      if (!target) return;
      const widget = widgetsById.get(target.widgetId);
      if (!widget) return;

      onUpdateDevicePlacements(
        effectiveDevice,
        resizeTileTo2D(
          placements,
          tileId,
          nextW,
          nextH,
          cols,
          Math.min(widget.minCols, cols),
          widget.minRows ?? 1,
        ),
      );
    },
    [cols, effectiveDevice, onUpdateDevicePlacements, placements, widgetsById],
  );

  const handleRemoveTile = useCallback(
    (tileId: string) => {
      const nextPlacements = placements
        .filter((p) => p.id !== tileId)
        .map((p, index) => ({ ...p, order: index }));
      onUpdateDevicePlacements(effectiveDevice, nextPlacements);
    },
    [effectiveDevice, onUpdateDevicePlacements, placements],
  );

  const previewRect = useMemo(() => {
    if (!activeInteraction) return null;
    if (activeInteraction.mode === "move") {
      return {
        x: activeInteraction.targetX,
        y: activeInteraction.targetY,
        w: activeInteraction.w,
        h: activeInteraction.h,
      };
    }
    return {
      x: activeInteraction.startX,
      y: activeInteraction.startY,
      w: activeInteraction.targetW,
      h: activeInteraction.targetH,
    };
  }, [activeInteraction]);

  const guideRows = useMemo(() => {
    if (!isEditMode) return 0;
    const maxBottomRow = placements.reduce(
      (max, placement) => Math.max(max, placement.y + placement.h - 1),
      0,
    );
    const previewBottom = previewRect ? previewRect.y + previewRect.h - 1 : 0;
    return Math.max(12, maxBottomRow + 2, previewBottom + 1);
  }, [isEditMode, placements, previewRect]);

  const guideCells = useMemo(() => {
    if (!isEditMode || guideRows <= 0) return null;
    const cells: Array<{ col: number; row: number }> = [];
    for (let row = 1; row <= guideRows; row += 1) {
      for (let col = 1; col <= cols; col += 1) {
        cells.push({ col, row });
      }
    }
    return cells;
  }, [cols, guideRows, isEditMode]);

  const activePreviewMode =
    isEditMode && previewDevice !== null ? previewDevice : undefined;

  return (
    <div ref={measureRef} className="bb-bento-grid-measure">
      <div
        data-testid="bento-grid-wrapper"
        data-bento-device={effectiveDevice}
        data-preview-device={activePreviewMode}
        className="bb-bento-grid-wrapper"
      >
        <div
          ref={gridRef}
          className="bb-bento-grid"
          style={gridStyle}
          data-edit-mode={isEditMode ? "true" : undefined}
        >
        {guideCells?.map(({ col, row }) => (
          <div
            key={`guide-${row}-${col}`}
            aria-hidden="true"
            data-bento-cell-guide="true"
            className="bb-bento-grid-cell-guide"
            style={{
              gridColumn: `${col} / span 1`,
              gridRow: `${row} / span 1`,
            }}
          />
        ))}

        {previewRect ? (
          <div
            aria-hidden="true"
            data-testid="bento-grid-preview"
            className="bb-bento-grid-preview"
            style={{
              gridColumn: `${previewRect.x} / span ${previewRect.w}`,
              gridRow: `${previewRect.y} / span ${previewRect.h}`,
            }}
          />
        ) : null}

        {placements.map((placement) => {
          const widget = widgetsById.get(placement.widgetId);
          if (!widget) return null;
          const canExpand = Boolean(widget.openTarget && onExpandWidget);
          const validSizes = getValidSizesForWidget(
            widget.sizes,
            cols,
            Math.min(widget.minCols, cols),
            widget.minRows ?? 1,
          );
          const isMovingThis =
            activeInteraction?.mode === "move" &&
            activeInteraction.tileId === placement.id;
          const isResizingThis =
            activeInteraction?.mode === "resize" &&
            activeInteraction.tileId === placement.id;

          return (
            <BentoTileShell
              key={placement.id}
              tileId={placement.id}
              widgetId={widget.id}
              pluginId={widget.pluginId}
              title={widget.title}
              icon={widget.icon}
              x={placement.x}
              y={placement.y}
              w={placement.w}
              h={placement.h}
              displayW={isResizingThis ? activeInteraction.targetW : undefined}
              displayH={isResizingThis ? activeInteraction.targetH : undefined}
              isEditMode={isEditMode}
              isDragging={isMovingThis}
              isResizing={isResizingThis}
              frameless={widget.frameless}
              dragTransform={
                isMovingThis
                  ? {
                      x: activeInteraction.deltaX,
                      y: activeInteraction.deltaY,
                    }
                  : null
              }
              onExpand={
                canExpand ? () => onExpandWidget?.(widget) : undefined
              }
              availableSizes={validSizes}
              onSelectSize={
                validSizes.length > 1
                  ? (nextW, nextH) =>
                      handleSelectSize(placement.id, nextW, nextH)
                  : undefined
              }
              onDragHandlePointerDown={(event) => beginMove(placement, event)}
              onDragHandleKeyDown={(event) =>
                handleDragHandleKeyDown(placement, event)
              }
              onResizeHandlePointerDown={(event) =>
                beginResize(placement, widget, event)
              }
              onRemove={() => handleRemoveTile(placement.id)}
            >
              {widget.render({
                scope,
                scopeKey,
                tileId: placement.id,
                w: isResizingThis ? activeInteraction.targetW : placement.w,
                h: isResizingThis ? activeInteraction.targetH : placement.h,
                isEditMode,
              })}
            </BentoTileShell>
          );
        })}
        </div>
      </div>
    </div>
  );
}
