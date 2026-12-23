import { useNavigate } from "react-router-dom";
import { Icon } from "@bb/shared-ui/icon";
import { PluginItemIcon } from "@/components/plugin/PluginIcon";
import { PluginSlotMount } from "@/components/plugin/PluginSlotMount";
import { usePluginDisplayName } from "@/lib/plugin-logos";
import type { BentoScope } from "@/lib/bento/types";
import type { PluginBentoWidgetSlot } from "@/lib/plugin-slots";

interface ExplicitPluginBentoWidgetBodyProps {
  slot: PluginBentoWidgetSlot;
  scope: BentoScope;
  projectId?: string;
  threadId?: string;
  tileId: string;
  width: number;
  height: number;
}

function ExplicitPluginBentoContent({
  slot,
  scope,
  projectId,
  threadId,
  width,
  height,
}: Omit<ExplicitPluginBentoWidgetBodyProps, "tileId">) {
  const WidgetComponent = slot.render;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <WidgetComponent
        scope={scope}
        {...(projectId !== undefined ? { projectId } : {})}
        {...(threadId !== undefined ? { threadId } : {})}
        width={width}
        height={height}
      />
    </div>
  );
}

export function ExplicitPluginBentoWidgetBody({
  slot,
  scope,
  projectId,
  threadId,
  tileId,
  width,
  height,
}: ExplicitPluginBentoWidgetBodyProps) {
  return (
    <PluginSlotMount
      key={`${slot.pluginId}/${slot.id}/${slot.generation}`}
      pluginId={slot.pluginId}
      slotKind="bentoWidget"
      slotId={slot.id}
      instanceId={tileId}
      crashResetKey={`${slot.generation}:${scope}:${projectId ?? ""}:${threadId ?? ""}`}
    >
      <ExplicitPluginBentoContent
        slot={slot}
        scope={scope}
        projectId={projectId}
        threadId={threadId}
        width={width}
        height={height}
      />
    </PluginSlotMount>
  );
}

export function AutoAdaptedPluginBentoWidgetBody({
  pluginId,
  panelTitle,
  panelIcon,
  openTarget,
  height = 2,
}: {
  pluginId: string;
  panelTitle: string;
  panelIcon: string;
  openTarget: string;
  height?: number;
}) {
  const navigate = useNavigate();
  const displayName = usePluginDisplayName(pluginId);

  if (height <= 2) {
    return (
      <div
        data-compact-plugin-tile="true"
        className="flex min-h-0 flex-1 items-center justify-between gap-2.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/50">
            <PluginItemIcon
              pluginId={pluginId}
              icon={panelIcon}
              className="size-4 text-foreground"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-foreground">
              {panelTitle}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full bg-success"
              />
              <span className="truncate">{displayName}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void navigate(openTarget)}
          className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/55 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          <span>Открыть</span>
          <Icon name="ArrowUpRight" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/80 bg-background/50">
          <PluginItemIcon
            pluginId={pluginId}
            icon={panelIcon}
            className="size-4 text-foreground"
          />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-medium text-foreground">
            {panelTitle}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-success"
            />
            <span className="truncate">{displayName} · Подключён</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="bb-bento-hide-narrow truncate text-[11px] text-muted-foreground">
          Вкладка плагина
        </span>
        <button
          type="button"
          onClick={() => void navigate(openTarget)}
          className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/55 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          <span>Открыть</span>
          <Icon name="ArrowUpRight" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
