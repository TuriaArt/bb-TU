import { useState } from "react";
import {
  useRpc,
  type StandardSchemaV1InferOutput,
} from "@get-bb/plugin-sdk/app";
import {
  SettingsList,
  SettingsListMessage,
} from "@/components/ui/settings-section";
import { Switch } from "@/components/ui/switch";
import type { rpcContract } from "./server.js";
import { isRussianLocale, pluralRu, tr } from "./i18n.js";

type Contract = typeof rpcContract;
type ToolList = StandardSchemaV1InferOutput<Contract["tools.list"]["output"]>;
type Tool = ToolList["tools"][number];

export const TOOLS_SHOWN = 6;
const TRUNCATE_ABOVE = 8;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function firstLine(text: string | null): string | null {
  if (text === null) return null;
  const line = text.trim().split(/\r?\n/u)[0]?.trim() ?? "";
  return line === "" ? null : line;
}

function ToolRow({
  tool,
  pending,
  onSwitch,
}: {
  tool: Tool;
  pending: boolean;
  onSwitch(enabled: boolean): void;
}) {
  const line = firstLine(tool.description) ?? firstLine(tool.title);
  return (
    <div
      role="listitem"
      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-sm text-foreground">
          {tool.tool}
        </p>
        {line === null ? null : (
          <p
            className="truncate text-xs text-muted-foreground"
            title={tool.description ?? undefined}
          >
            {line}
          </p>
        )}
      </div>
      <Switch
        aria-label={tr(
          `${tool.tool} on for agents`,
          `${tool.tool} включён для агентов`,
        )}
        checked={tool.enabled}
        disabled={pending}
        onCheckedChange={onSwitch}
      />
    </div>
  );
}

export function ToolsTab({
  connectionId,
  listing,
  onSwitched,
}: {
  connectionId: string;
  listing: ToolList | null;
  onSwitched(tool: string, enabled: boolean): void;
}) {
  const rpc = useRpc<Contract>();
  const [showAll, setShowAll] = useState(false);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const toggle = async (tool: Tool, enabled: boolean): Promise<void> => {
    setPending((current) => new Set(current).add(tool.tool));
    setError(null);
    onSwitched(tool.tool, enabled);
    try {
      await rpc.call("tools.setEnabled", {
        connection: connectionId,
        tool: tool.tool,
        enabled,
      });
    } catch (switchError) {
      onSwitched(tool.tool, !enabled);
      setError(errorMessage(switchError));
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(tool.tool);
        return next;
      });
    }
  };

  if (listing === null) {
    return (
      <SettingsList label={tr("Tools", "Инструменты")}>
        <SettingsListMessage>
          {tr("Loading the tools…", "Загрузка инструментов…")}
        </SettingsListMessage>
      </SettingsList>
    );
  }
  if (listing.tools.length === 0) {
    return (
      <SettingsList label={tr("Tools", "Инструменты")}>
        <SettingsListMessage
          tone={listing.failed.length > 0 ? "error" : "muted"}
        >
          {listing.failed[0]?.error ??
            tr(
              "This server offers no tools.",
              "Этот сервер не предоставляет инструментов.",
            )}
        </SettingsListMessage>
      </SettingsList>
    );
  }
  const truncated = !showAll && listing.tools.length > TRUNCATE_ABOVE;
  const shown = truncated ? listing.tools.slice(0, TOOLS_SHOWN) : listing.tools;
  const off = listing.tools.filter((tool) => !tool.enabled).length;
  const totalToolsText = isRussianLocale()
    ? `${listing.tools.length} ${pluralRu(listing.tools.length, "инструмент", "инструмента", "инструментов")}`
    : listing.tools.length === 1
      ? "1 tool"
      : `${listing.tools.length} tools`;
  return (
    <div className="flex flex-col gap-3">
      <SettingsList label={tr("Tools", "Инструменты")}>
        {shown.map((tool) => (
          <ToolRow
            key={tool.name}
            tool={tool}
            pending={pending.has(tool.tool)}
            onSwitch={(enabled) => void toggle(tool, enabled)}
          />
        ))}
      </SettingsList>
      {error === null ? null : (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {truncated
          ? tr(
              `${TOOLS_SHOWN} of ${listing.tools.length} tools. `,
              `${TOOLS_SHOWN} из ${listing.tools.length} инструментов. `,
            )
          : `${totalToolsText}${off === 0 ? "" : tr(`, ${off} off`, `, выкл: ${off}`)}. `}
        {truncated ? (
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-2"
            onClick={() => setShowAll(true)}
          >
            {tr("Show all", "Показать все")}
          </button>
        ) : (
          tr(
            "A tool that is off is hidden from every agent.",
            "Выключенный инструмент скрыт от всех агентов.",
          )
        )}
      </p>
    </div>
  );
}
