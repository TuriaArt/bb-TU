import { z } from "zod";
import {
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  clampTileCols,
  clampTileRows,
} from "./grid-math.js";
import {
  getColsForDevice,
  type BentoDeviceProfile,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
} from "./types.js";

export const BENTO_ATTENTION_MODE_IDS = [
  "default",
  "triage",
  "focus",
  "review",
  "mobile-remote",
] as const;

export const bentoAttentionModeSchema = z.enum(BENTO_ATTENTION_MODE_IDS);
export type BentoAttentionModeId = z.infer<typeof bentoAttentionModeSchema>;

export interface BentoAttentionModeSpec {
  id: BentoAttentionModeId;
  label: string;
  shortLabel: string;
  description: string;
  icon: string;
  shortcutDigit: "0" | "1" | "2" | "3" | "4";
  officeWidgets: readonly string[];
  projectWidgets: readonly string[];
}

export const BENTO_ATTENTION_MODES: readonly BentoAttentionModeSpec[] = [
  {
    id: "default",
    label: "Обычный",
    shortLabel: "Обычный",
    description: "Ваша сохранённая раскладка без изменений",
    icon: "GridView",
    shortcutDigit: "0",
    officeWidgets: [],
    projectWidgets: [],
  },
  {
    id: "triage",
    label: "Утро / Триаж",
    shortLabel: "Триаж",
    description: "Брифинг, пульс, активные проекты и оркестратор",
    icon: "Coffee",
    shortcutDigit: "1",
    officeWidgets: [
      "office-briefing",
      "office-pulse",
      "office-projects",
      "office-orchestrator",
    ],
    projectWidgets: [
      "project-pulse",
      "project-orchestrator",
      "project-sessions",
      "project-conflict-radar",
    ],
  },
  {
    id: "focus",
    label: "Глубокий фокус",
    shortLabel: "Фокус",
    description: "Только оркестратор, ключевые сессии и заметки",
    icon: "Target",
    shortcutDigit: "2",
    officeWidgets: ["office-orchestrator", "office-projects"],
    projectWidgets: [
      "project-orchestrator",
      "project-sessions",
      "project-notes",
    ],
  },
  {
    id: "review",
    label: "Ревью / Релиз",
    shortLabel: "Ревью",
    description: "Конфликты, пульс, недавние сессии и закреплённые артефакты",
    icon: "GitPullRequest",
    shortcutDigit: "3",
    officeWidgets: [
      "office-briefing",
      "office-pulse",
      "office-recent",
      "pinned-artifact:*",
    ],
    projectWidgets: [
      "project-conflict-radar",
      "project-sessions",
      "project-pulse",
      "pinned-artifact:*",
      "project-orchestrator",
    ],
  },
  {
    id: "mobile-remote",
    label: "Мобильный пульт",
    shortLabel: "Пульт",
    description: "Компактный пульт управления оркестратором и сигналами",
    icon: "Smartphone",
    shortcutDigit: "4",
    officeWidgets: ["office-orchestrator", "office-briefing", "office-pulse"],
    projectWidgets: [
      "project-orchestrator",
      "project-sessions",
      "project-pulse",
    ],
  },
];

const MODE_SPEC_BY_ID = new Map<BentoAttentionModeId, BentoAttentionModeSpec>(
  BENTO_ATTENTION_MODES.map((spec) => [spec.id, spec]),
);

export function getBentoAttentionModeSpec(
  mode: BentoAttentionModeId,
): BentoAttentionModeSpec {
  return MODE_SPEC_BY_ID.get(mode) ?? BENTO_ATTENTION_MODES[0]!;
}

export interface ApplyAttentionModeParams {
  placements: readonly BentoTilePlacement[];
  mode: BentoAttentionModeId;
  scope: "office" | "project";
  device: BentoDeviceProfile;
  widgetsById?: ReadonlyMap<
    string,
    Pick<BentoWidgetSizingMeta, "minCols"> &
      Partial<Omit<BentoWidgetSizingMeta, "minCols">>
  >;
}

function matchesWidgetPattern(widgetId: string, pattern: string): boolean {
  if (pattern.endsWith("*")) {
    return widgetId.startsWith(pattern.slice(0, -1));
  }
  return widgetId === pattern;
}

function findPatternPriority(
  widgetId: string,
  patterns: readonly string[],
): number {
  for (let index = 0; index < patterns.length; index += 1) {
    if (matchesWidgetPattern(widgetId, patterns[index]!)) {
      return index;
    }
  }
  return -1;
}

export function applyAttentionModeToPlacements({
  placements,
  mode,
  scope,
  device,
  widgetsById,
}: ApplyAttentionModeParams): BentoTilePlacement[] {
  if (mode === "default") {
    return [...placements];
  }

  const spec = getBentoAttentionModeSpec(mode);
  const patterns =
    scope === "office" ? spec.officeWidgets : spec.projectWidgets;

  const matched: Array<{
    placement: BentoTilePlacement;
    priority: number;
  }> = [];
  const presentWidgetIds = new Set<string>();

  for (const placement of placements) {
    const priority = findPatternPriority(placement.widgetId, patterns);
    if (priority === -1) continue;
    presentWidgetIds.add(placement.widgetId);
    matched.push({ placement, priority });
  }

  for (let priority = 0; priority < patterns.length; priority += 1) {
    const pattern = patterns[priority]!;
    if (pattern.endsWith("*")) continue;
    if (presentWidgetIds.has(pattern)) continue;
    const meta = widgetsById?.get(pattern);
    if (!meta) continue;

    const defaultSize = meta.sizes?.[0];
    const minCols = meta.minCols ?? 2;
    const minRows = meta.minRows ?? 2;
    const w = defaultSize?.[0] ?? Math.max(minCols, 2);
    const h = defaultSize?.[1] ?? Math.max(minRows, 2);

    matched.push({
      placement: {
        id: `mode-${mode}-${pattern}`,
        widgetId: pattern,
        w,
        h,
        order: priority,
      },
      priority,
    });
    presentWidgetIds.add(pattern);
  }

  if (matched.length === 0) {
    return [...placements];
  }

  matched.sort(
    (left, right) =>
      left.priority - right.priority ||
      left.placement.order - right.placement.order,
  );

  const maxCols = getColsForDevice(device);
  const prioritized: BentoTilePlacement[] = matched.map(
    ({ placement }, index) => {
      const meta = widgetsById?.get(placement.widgetId);
      const minCols = meta?.minCols ?? 1;
      const minRows = meta?.minRows ?? 1;
      const baseW = clampTileCols(placement.w, maxCols, minCols);
      const focusW =
        mode === "focus" && device !== "mobile" && index === 0
          ? clampTileCols(
              Math.max(baseW, Math.ceil(maxCols * 0.5)),
              maxCols,
              minCols,
            )
          : baseW;
      return {
        id: placement.id,
        widgetId: placement.widgetId,
        w: focusW,
        h: clampTileRows(placement.h, minRows),
        order: index,
      };
    },
  );

  if (device === "mobile") {
    return autoLayoutMobileByPriority(prioritized, widgetsById ?? new Map(), {
      byPriority: false,
    });
  }

  return autoLayoutPlacements(prioritized, widgetsById ?? new Map(), maxCols);
}

const ATTENTION_MODE_COMMAND_MAX_LENGTH = 72;

const ATTENTION_MODE_COMMAND_PATTERNS: Readonly<
  Record<BentoAttentionModeId, readonly string[]>
> = {
  default: [
    "обычный",
    "обычный режим",
    "режим обычный",
    "сбрось режим",
    "сбросить режим",
    "выключи режим",
    "выключить режим",
    "отключи режим",
    "верни раскладку",
    "вернуть раскладку",
    "default",
    "default mode",
    "/mode default",
    "/mode обычный",
  ],
  triage: [
    "утро",
    "триаж",
    "утро триаж",
    "режим триаж",
    "режим триажа",
    "режим утро",
    "включи триаж",
    "включить триаж",
    "включи утро",
    "triage",
    "triage mode",
    "/mode triage",
  ],
  focus: [
    "глубокий фокус",
    "фокус",
    "режим фокус",
    "режим фокуса",
    "режим глубокий фокус",
    "включи фокус",
    "включить фокус",
    "включи глубокий фокус",
    "focus",
    "focus mode",
    "/mode focus",
  ],
  review: [
    "ревью",
    "релиз",
    "ревью релиз",
    "режим ревью",
    "режим релиза",
    "включи ревью",
    "включить ревью",
    "включи релиз",
    "review",
    "review mode",
    "/mode review",
  ],
  "mobile-remote": [
    "мобильный пульт",
    "пульт",
    "режим пульт",
    "режим пульта",
    "режим мобильный пульт",
    "включи пульт",
    "включить пульт",
    "включи мобильный пульт",
    "mobile remote",
    "mobile-remote",
    "remote mode",
    "/mode mobile-remote",
  ],
};

function normalizeCommandText(raw: string): string {
  const trimmed = raw.trim().toLowerCase().replaceAll("ё", "е");
  if (trimmed.startsWith("/mode")) {
    return trimmed
      .replace(/[.,!?;:«»"'()[\]]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return trimmed
    .replace(/[.,!?;:«»"'()[\]/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchAttentionModeCommand(
  text: string,
): BentoAttentionModeId | null {
  const trimmed = text.trim();
  if (
    trimmed.includes("?") ||
    !trimmed ||
    trimmed.length > ATTENTION_MODE_COMMAND_MAX_LENGTH
  ) {
    return null;
  }
  const normalized = normalizeCommandText(trimmed);
  if (!normalized) return null;

  for (const modeId of BENTO_ATTENTION_MODE_IDS) {
    if (ATTENTION_MODE_COMMAND_PATTERNS[modeId].includes(normalized)) {
      return modeId;
    }
  }
  return null;
}
