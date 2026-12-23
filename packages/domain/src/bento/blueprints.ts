import { z } from "zod";
import { PROJECT_WIDGET_META_BY_ID } from "./catalogs.js";
import {
  autoLayoutMobileByPriority,
  clampTileCols,
  clampTileRows,
  hydratePlacements2D,
} from "./grid-math.js";
import { buildProjectPresetDeviceLayouts } from "./presets.js";
import {
  BENTO_GRID_VERSION,
  getColsForDevice,
  type BentoDeviceLayoutsMap,
  type BentoMobilePriority,
  type BentoProjectPresetId,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
} from "./types.js";

export const BENTO_BLUEPRINT_CUSTOM_WIDGET_ID_REGEX = /^[a-z][a-z0-9-]{1,40}$/;

export const bentoMobilePrioritySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal("hidden"),
]);

export const bentoProjectPresetIdSchema = z.enum([
  "code",
  "ops",
  "studio",
  "hybrid",
]);

export const bentoBlueprintExtraWidgetSchema = z.object({
  widgetId: z.string().trim().min(1),
  wDesktop: z.number().int().min(1).max(16).optional(),
  h: z.number().int().min(1).max(12).optional(),
  mobilePriority: bentoMobilePrioritySchema.optional(),
});

export const bentoBlueprintRoleSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/u, "Role id must match ^[a-z0-9-]+$"),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(160).default(""),
  icon: z.string().trim().min(1).default("User"),
  instructions: z.string().trim().max(2000).default(""),
  skills: z.array(z.string().trim().min(1)).optional(),
  providerId: z.string().trim().min(1).nullable().optional(),
  modelId: z.string().trim().min(1).nullable().optional(),
});

export const bentoBlueprintCustomWidgetTemplateSchema = z.enum([
  "kpi-pulse",
  "checklist-board",
  "links-hub",
]);

export const bentoBlueprintCustomWidgetSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(
      BENTO_BLUEPRINT_CUSTOM_WIDGET_ID_REGEX,
      "Custom widget id must match ^[a-z][a-z0-9-]{1,40}$",
    ),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(200),
  icon: z.string().trim().min(1).default("Sparkles"),
  scopes: z.array(z.enum(["office", "project"])).min(1),
  mobilePriority: bentoMobilePrioritySchema,
  template: bentoBlueprintCustomWidgetTemplateSchema,
});

export const bentoWorkspaceBlueprintSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/u, "Blueprint id must match ^[a-z0-9-]+$"),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(300),
  icon: z.string().trim().min(1).default("Layers"),
  version: z.literal(1),
  preset: bentoProjectPresetIdSchema,
  extraWidgets: z.array(bentoBlueprintExtraWidgetSchema).optional(),
  roles: z.array(bentoBlueprintRoleSchema).default([]),
  skills: z.object({
    recommended: z.array(z.string().trim().min(1)).default([]),
    local: z.array(z.string().trim().min(1)).optional(),
  }),
  mcp: z.object({
    recommendedServers: z.array(z.string().trim().min(1)).default([]),
    allowConnectedMatching: z.boolean().optional(),
  }),
  memoryTemplate: z
    .object({
      goal: z.string().trim().min(1),
      phase: z.string().trim().min(1),
    })
    .optional(),
  customWidget: bentoBlueprintCustomWidgetSchema.optional(),
});

export type BentoBlueprintCustomWidgetTemplate = z.infer<
  typeof bentoBlueprintCustomWidgetTemplateSchema
>;
export type BentoBlueprintExtraWidget = z.infer<
  typeof bentoBlueprintExtraWidgetSchema
>;
export type BentoBlueprintRole = z.infer<typeof bentoBlueprintRoleSchema>;
export type BentoBlueprintCustomWidget = z.infer<
  typeof bentoBlueprintCustomWidgetSchema
>;
export type BentoWorkspaceBlueprint = z.infer<
  typeof bentoWorkspaceBlueprintSchema
>;

export const BUILTIN_WORKSPACE_BLUEPRINTS: readonly BentoWorkspaceBlueprint[] =
  [
    {
      id: "fullstack-engineering",
      name: "Инженерный спринт",
      description:
        "Контур разработки: архитектор, ревьюер и инженер, 3-device раскладка Код, задачи, git и виджет пульса спринта.",
      icon: "Code",
      version: 1,
      preset: "code",
      roles: [
        {
          id: "sprint-architect",
          name: "Архитектор спринта",
          description: "Границы модулей, контракты типов и ревью решений",
          icon: "Layers",
          instructions:
            "Проверяй .bb/decisions.md перед изменениями, держи границы модулей чистыми, фиксируй ключевые контракты и избегай дублирования.",
          skills: ["tasks", "git"],
          providerId: null,
          modelId: null,
        },
        {
          id: "sprint-reviewer",
          name: "Ревьюер кода",
          description: "Поиск регрессий, граничных случаев и проверка тестов",
          icon: "ShieldCheck",
          instructions:
            "Проверяй диффы на корректность, гонки, утечки, обработку ошибок и полноту тестов. Не пропускай непроверенные утверждения.",
          skills: ["git", "tasks"],
          providerId: null,
          modelId: null,
        },
        {
          id: "sprint-engineer",
          name: "Инженер реализации",
          description: "Быстрая реализация фич, тестов и прогон typecheck",
          icon: "Terminal",
          instructions:
            "Реализуй задачи точечно, переиспользуй существующие хелперы и обязательно запускай vitest и typecheck после правок.",
          skills: ["git", "tasks", "workflows"],
          providerId: null,
          modelId: null,
        },
      ],
      skills: {
        recommended: ["git", "tasks", "workflows"],
      },
      mcp: {
        recommendedServers: ["github", "linear"],
        allowConnectedMatching: true,
      },
      memoryTemplate: {
        goal: "Поставлять надёжные изменения в рамках текущего инженерного спринта без регрессий.",
        phase: "Этап 1 — Архитектура и планирование спринта",
      },
      customWidget: {
        id: "sprint-pulse",
        title: "Пульс спринта",
        description:
          "Компактные метрики спринта: открытые задачи, PR и статус сборки.",
        icon: "Activity",
        scopes: ["project"],
        mobilePriority: 1,
        template: "kpi-pulse",
      },
    },
    {
      id: "product-ops",
      name: "Операционный штаб",
      description:
        "Координация продукта и процессов: партнёр и диспетчер на bb-harness, раскладка Дело, docs, automations и чеклист-доска.",
      icon: "Zap",
      version: 1,
      preset: "ops",
      roles: [
        {
          id: "ops-partner",
          name: "Продуктовый партнёр",
          description: "Приоритеты, декомпозиция целей и контроль рисков",
          icon: "Sparkles",
          instructions:
            "Оценивай продуктовый эффект, отсекай лишнюю сложность, фиксируй этапы в .bb/plan.md и отслеживай блокеры в bb tasks.",
          skills: ["tasks", "docs"],
          providerId: null,
          modelId: null,
        },
        {
          id: "ops-dispatcher",
          name: "Офисный диспетчер",
          description: "Быстрый серверный роутер на bb-harness для координации",
          icon: "Zap",
          instructions:
            "Действуй как быстрый операционный диспетчер: собирай сводки из bb tasks и тредов, распределяй подзадачи и отвечай кратко.",
          skills: ["tasks", "docs", "automations"],
          providerId: "bb-harness",
          modelId: null,
        },
      ],
      skills: {
        recommended: ["tasks", "docs", "automations"],
      },
      mcp: {
        recommendedServers: ["notion", "slack"],
        allowConnectedMatching: true,
      },
      memoryTemplate: {
        goal: "Синхронизировать продуктовую операционку, задачи и регулярные автоматизации команды.",
        phase: "Этап 1 — Операционный контур",
      },
      customWidget: {
        id: "ops-checklist",
        title: "Операционный чеклист",
        description:
          "Быстрый интерактивный чеклист регулярных операционных действий.",
        icon: "CheckSquare",
        scopes: ["project", "office"],
        mobilePriority: 2,
        template: "checklist-board",
      },
    },
    {
      id: "design-studio",
      name: "Дизайн-студия",
      description:
        "Визуальное проектирование и UI: арт-директор и UI-инженер, раскладка Студия, inline-vis, browser-automation и хаб ссылок.",
      icon: "Palette",
      version: 1,
      preset: "studio",
      roles: [
        {
          id: "studio-art-director",
          name: "Арт-директор",
          description:
            "Визуальный язык, композиция, иерархия и анти-слоп аудит",
          icon: "Palette",
          instructions:
            "Следи за целостностью дизайн-системы, плотностью информации, контрастом и отсутствием шаблонных AI-паттернов.",
          skills: ["inline-vis", "image-studio"],
          providerId: null,
          modelId: null,
        },
        {
          id: "studio-ui-engineer",
          name: "UI-инженер",
          description:
            "Верстка по токенам, микровзаимодействия и проверка в браузере",
          icon: "Layout",
          instructions:
            "Реализуй интерфейсы на токенах BB, проверяй состояния hover/focus/empty и адаптивы на 3 устройствах через browser-automation.",
          skills: ["inline-vis", "browser-automation"],
          providerId: null,
          modelId: null,
        },
      ],
      skills: {
        recommended: ["inline-vis", "browser-automation", "image-studio"],
      },
      mcp: {
        recommendedServers: ["figma"],
        allowConnectedMatching: true,
      },
      memoryTemplate: {
        goal: "Собрать и отполировать визуальную систему интерфейса с проверкой на всех экранах.",
        phase: "Этап 1 — Визуальная система и прототипы",
      },
      customWidget: {
        id: "studio-links",
        title: "Референсы и макеты",
        description:
          "Быстрые ссылки на дизайн-систему, Figma-макеты и визуальные стенды.",
        icon: "Link",
        scopes: ["project"],
        mobilePriority: 2,
        template: "links-hub",
      },
    },
    {
      id: "research-radar",
      name: "Исследовательский радар",
      description:
        "Ресерч и проверка гипотез: аналитик и критик, гибридная раскладка, docs, memory, browser-automation и радар гипотез.",
      icon: "Search",
      version: 1,
      preset: "hybrid",
      roles: [
        {
          id: "radar-analyst",
          name: "Аналитик-ресерчер",
          description:
            "Сбор первоисточников, сравнение вариантов и фиксация фактов",
          icon: "Search",
          instructions:
            "Собирай проверяемые факты из кода, документации и веба, структурируй выводы и сохраняй устойчивые знания в bb memory.",
          skills: ["docs", "memory", "browser-automation"],
          providerId: null,
          modelId: null,
        },
        {
          id: "radar-critic",
          name: "Критик гипотез",
          description: "Поиск слабых мест, контрпримеров и проверка допущений",
          icon: "AlertCircle",
          instructions:
            "Проверяй гипотезы на логические пробелы, скрытые ограничения и альтернативные сценарии до начала реализации.",
          skills: ["docs", "memory"],
          providerId: null,
          modelId: null,
        },
      ],
      skills: {
        recommended: ["docs", "memory", "browser-automation"],
      },
      mcp: {
        recommendedServers: ["brave-search", "github"],
        allowConnectedMatching: true,
      },
      memoryTemplate: {
        goal: "Систематизировать исследования, проверять гипотезы и накапливать базу знаний проекта.",
        phase: "Этап 1 — Сбор фактов и гипотез",
      },
      customWidget: {
        id: "radar-kpi",
        title: "Радар гипотез",
        description:
          "Сводка активных гипотез, проверенных источников и открытых вопросов.",
        icon: "Radar",
        scopes: ["project", "office"],
        mobilePriority: 1,
        template: "kpi-pulse",
      },
    },
  ];

export function listBuiltinWorkspaceBlueprints(): readonly BentoWorkspaceBlueprint[] {
  return BUILTIN_WORKSPACE_BLUEPRINTS;
}

export function findBuiltinWorkspaceBlueprint(
  id: string,
): BentoWorkspaceBlueprint | undefined {
  return BUILTIN_WORKSPACE_BLUEPRINTS.find((bp) => bp.id === id);
}

export function parseWorkspaceBlueprint(raw: unknown): BentoWorkspaceBlueprint {
  const result = bentoWorkspaceBlueprintSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }
  const details = result.error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
  throw new Error(`Invalid workspace blueprint: ${details}`);
}

export interface BuildBlueprintDeviceLayoutsOptions {
  includeCustomWidgetId?: string;
}

export function buildBlueprintDeviceLayouts(
  blueprint: BentoWorkspaceBlueprint,
  widgetsById: ReadonlyMap<
    string,
    Partial<BentoWidgetSizingMeta>
  > = PROJECT_WIDGET_META_BY_ID,
  options: BuildBlueprintDeviceLayoutsOptions = {},
): BentoDeviceLayoutsMap {
  const presetId: BentoProjectPresetId = blueprint.preset;
  const base = buildProjectPresetDeviceLayouts(presetId, widgetsById);

  const additions: Array<{
    widgetId: string;
    wDesktop: number;
    h: number;
    mobilePriority?: BentoMobilePriority;
  }> = [
    ...(blueprint.extraWidgets ?? []).map((item) => ({
      widgetId: item.widgetId,
      wDesktop: item.wDesktop ?? 4,
      h: item.h ?? 2,
      ...(item.mobilePriority !== undefined
        ? { mobilePriority: item.mobilePriority }
        : {}),
    })),
  ];

  if (options.includeCustomWidgetId) {
    additions.push({
      widgetId: options.includeCustomWidgetId,
      wDesktop: 4,
      h: 2,
      ...(blueprint.customWidget
        ? { mobilePriority: blueprint.customWidget.mobilePriority }
        : {}),
    });
  }

  if (additions.length === 0) {
    return base;
  }

  const sizingMap = new Map<string, Partial<BentoWidgetSizingMeta>>(
    widgetsById,
  );
  for (const item of additions) {
    if (!sizingMap.has(item.widgetId)) {
      sizingMap.set(item.widgetId, {
        minCols: 4,
        minRows: 2,
        ...(item.mobilePriority !== undefined
          ? { mobilePriority: item.mobilePriority }
          : {}),
      });
    } else if (item.mobilePriority !== undefined) {
      const existing = sizingMap.get(item.widgetId)!;
      sizingMap.set(item.widgetId, {
        ...existing,
        mobilePriority: item.mobilePriority,
      });
    }
  }

  const appendForCols = (
    existing: BentoTilePlacement[],
    cols: number,
  ): BentoTilePlacement[] => {
    const scale = cols / 8;
    const next: BentoTilePlacement[] = [...existing];
    const seen = new Set(existing.map((tile) => tile.widgetId));
    for (const item of additions) {
      if (seen.has(item.widgetId)) continue;
      seen.add(item.widgetId);
      const meta = sizingMap.get(item.widgetId);
      const minCols = Math.min(meta?.minCols ?? 4, cols);
      const minRows = meta?.minRows ?? 2;
      next.push({
        id: `tile-bp-${item.widgetId}`,
        widgetId: item.widgetId,
        w: clampTileCols(Math.round(item.wDesktop * scale), cols, minCols),
        h: clampTileRows(item.h * 2, minRows),
        order: next.length,
      });
    }
    return next;
  };

  const mobileTiles: BentoTilePlacement[] = [...base.mobile];
  const seenMobile = new Set(mobileTiles.map((tile) => tile.widgetId));
  for (const item of additions) {
    if (seenMobile.has(item.widgetId)) continue;
    const meta = sizingMap.get(item.widgetId);
    const priority = item.mobilePriority ?? meta?.mobilePriority;
    if (priority === "hidden") continue;
    seenMobile.add(item.widgetId);
    mobileTiles.push({
      id: `tile-bp-${item.widgetId}`,
      widgetId: item.widgetId,
      w: meta?.mobileSize?.[0] ?? 4,
      h: meta?.mobileSize?.[1] ?? clampTileRows(item.h * 2, meta?.minRows ?? 2),
      order: mobileTiles.length,
    });
  }

  return {
    gridVersion: BENTO_GRID_VERSION,
    desktop: hydratePlacements2D(
      appendForCols(base.desktop, getColsForDevice("desktop")),
      getColsForDevice("desktop"),
    ),
    tablet: hydratePlacements2D(
      appendForCols(base.tablet, getColsForDevice("tablet")),
      getColsForDevice("tablet"),
    ),
    mobile: autoLayoutMobileByPriority(mobileTiles, sizingMap, {
      byPriority: true,
      preserveSizes: false,
    }),
  };
}
