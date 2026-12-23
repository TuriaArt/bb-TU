import {
  BENTO_GRID_VERSION,
  scalePlacementV1ToV2,
  type BentoDeviceLayoutsMap,
  type BentoMobilePriority,
  type BentoPluginCatalogItem,
  type BentoPluginCatalogSource,
  type BentoScope,
  type BentoWidgetCatalogMeta,
  type BentoWidgetSize,
  type HydratedBentoTilePlacement,
} from "./types.js";

function scaleWidgetMetaV1ToV2(
  meta: BentoWidgetCatalogMeta,
): BentoWidgetCatalogMeta {
  return {
    ...meta,
    sizes: meta.sizes.map(([w, h]): BentoWidgetSize => [w * 2, h * 2]),
    minCols: Math.max(2, meta.minCols * 2 - (meta.minCols >= 3 ? 2 : 0)),
    minRows: Math.max(2, (meta.minRows ?? 1) * 2 - ((meta.minRows ?? 1) >= 2 ? 1 : 0)),
    ...(meta.mobileSize
      ? { mobileSize: [meta.mobileSize[0] * 2, meta.mobileSize[1] * 2] as const }
      : {}),
  };
}

export const DEFAULT_EXPLICIT_PLUGIN_WIDGET_SIZES: readonly BentoWidgetSize[] =
  [
    [4, 2],
    [6, 2],
    [8, 2],
    [6, 4],
    [8, 4],
  ];

export const DEFAULT_AUTO_PLUGIN_WIDGET_SIZES: readonly BentoWidgetSize[] = [
  [4, 2],
  [6, 2],
  [8, 2],
  [6, 4],
];

export const BUILTIN_OFFICE_WIDGET_CATALOG: readonly BentoWidgetCatalogMeta[] = (
  [
    {
      id: "office-orchestrator",
      title: "Глава офиса",
      description: "AI-оркестратор поверх всех проектов и активных сессий",
      icon: "Bot",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [5, 2],
        [6, 2],
        [4, 3],
      ],
      minCols: 3,
      minRows: 2,
      openTarget: "/?compose=1",
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "office-projects",
      title: "Проекты",
      description: "Активные проекты, количество тредов и быстрый переход",
      icon: "Folder",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [6, 2],
        [4, 3],
        [3, 3],
        [2, 3],
      ],
      minCols: 2,
      minRows: 2,
      openTarget: "/projects",
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "office-pulse",
      title: "Пульс",
      description: "Треды, ожидающие ответа или с непрочитанным результатом",
      icon: "BellDot",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [6, 2],
        [4, 3],
        [3, 3],
        [2, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "office-briefing",
      title: "Брифинг штаба",
      description:
        "Проактивная сводка Офиса: пульс проектов, задачи needs-me, автоматизации и сигналы MCP",
      icon: "FileText",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [6, 2],
        [4, 3],
        [2, 2],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "office-recent",
      title: "Недавние",
      description: "Последние активные сессии со статусами в реальном времени",
      icon: "Clock",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [6, 2],
        [4, 3],
        [3, 3],
        [2, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 2,
      mobileSize: [2, 2],
    },
    {
      id: "office-plugins",
      title: "Плагины",
      description: "Установленные панели навигации и инструменты плагинов",
      icon: "Plug02",
      scopes: ["office"],
      sizes: [
        [4, 1],
        [3, 1],
        [6, 1],
        [2, 2],
        [4, 2],
        [3, 2],
        [2, 3],
      ],
      minCols: 2,
      openTarget: "/plugins",
      mobilePriority: 4,
      mobileSize: [2, 1],
    },
    {
      id: "office-quick-actions",
      title: "Быстрые действия",
      description: "Новый тред, палитра команд, настройки и навыки",
      icon: "Zap",
      scopes: ["office"],
      sizes: [
        [4, 1],
        [3, 1],
        [6, 1],
        [2, 2],
        [2, 3],
      ],
      minCols: 2,
      minRows: 1,
      mobilePriority: 4,
      mobileSize: [2, 1],
    },
    {
      id: "office-media-cover",
      title: "Обложка / Медиа",
      description: "Безрамочное фото, GIF или видео на всю плитку",
      icon: "Image",
      scopes: ["office"],
      sizes: [
        [8, 1],
        [8, 2],
        [6, 2],
        [4, 2],
        [4, 1],
        [3, 2],
        [2, 2],
        [2, 1],
      ],
      minCols: 2,
      minRows: 1,
      frameless: true,
      allowMultiple: true,
      mobilePriority: "hidden",
      mobileSize: [2, 1],
    },
    {
      id: "office-notes",
      title: "Заметки и фокус",
      description: "Быстрый чеклист и заметки Офиса",
      icon: "FileText",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [4, 3],
        [3, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 3,
      mobileSize: [2, 2],
    },
    {
      id: "office-error-demo",
      title: "Диагностика изоляции",
      description: "Демо-виджет для проверки per-tile ErrorBoundary",
      icon: "Bug",
      scopes: ["office"],
      sizes: [
        [2, 1],
        [3, 1],
        [2, 2],
        [4, 2],
      ],
      minCols: 2,
      mobilePriority: "hidden",
      mobileSize: [2, 1],
    },
  ] satisfies readonly BentoWidgetCatalogMeta[]
).map(scaleWidgetMetaV1ToV2);

export const BUILTIN_PROJECT_WIDGET_CATALOG: readonly BentoWidgetCatalogMeta[] = (
  [
    {
      id: "project-anchor",
      title: "Якорь проекта",
      description:
        "Цель, текущая фаза и быстрый доступ к .bb/plan.md и .bb/decisions.md",
      icon: "Compass",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [5, 2],
        [6, 2],
        [4, 3],
      ],
      minCols: 3,
      minRows: 2,
      mobilePriority: 2,
      mobileSize: [2, 2],
    },
    {
      id: "project-orchestrator",
      title: "Оркестратор проекта",
      description: "AI-оркестратор сессий и задач этого проекта",
      icon: "Bot",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [5, 2],
        [6, 2],
        [4, 3],
      ],
      minCols: 3,
      minRows: 2,
      openTarget: "/?compose=1",
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "project-sessions",
      title: "Сессии проекта",
      description: "Активные треды проекта, статусы и быстрый запуск",
      icon: "MessageSquare",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [5, 2],
        [6, 2],
        [4, 3],
        [3, 3],
        [2, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "project-pulse",
      title: "Пульс проекта",
      description: "Ожидающие ответа и непрочитанные треды этого проекта",
      icon: "BellDot",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [5, 2],
        [6, 2],
        [4, 3],
        [3, 3],
        [2, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 1,
      mobileSize: [2, 2],
    },
    {
      id: "project-plugins",
      title: "Плагины проекта",
      description: "Установленные панели и инструменты плагинов",
      icon: "Plug02",
      scopes: ["project"],
      sizes: [
        [4, 1],
        [3, 1],
        [6, 1],
        [2, 2],
        [4, 2],
        [3, 2],
        [2, 3],
      ],
      minCols: 2,
      openTarget: "/plugins",
      mobilePriority: 4,
      mobileSize: [2, 1],
    },
    {
      id: "project-quick-actions",
      title: "Быстрые действия",
      description: "Новая сессия, команды, настройки проекта и возврат в Офис",
      icon: "Zap",
      scopes: ["project"],
      sizes: [
        [4, 1],
        [3, 1],
        [6, 1],
        [2, 2],
        [2, 3],
      ],
      minCols: 2,
      minRows: 1,
      mobilePriority: 4,
      mobileSize: [2, 1],
    },
    {
      id: "project-media-cover",
      title: "Обложка / Медиа",
      description: "Безрамочное фото, GIF или видео на всю плитку",
      icon: "Image",
      scopes: ["project"],
      sizes: [
        [8, 1],
        [8, 2],
        [6, 2],
        [4, 2],
        [4, 1],
        [3, 2],
        [2, 2],
        [2, 1],
      ],
      minCols: 2,
      minRows: 1,
      frameless: true,
      allowMultiple: true,
      mobilePriority: "hidden",
      mobileSize: [2, 1],
    },
    {
      id: "project-notes",
      title: "Заметки проекта",
      description: "Чеклист, идеи и ссылки внутри проекта",
      icon: "FileText",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [4, 3],
        [3, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 3,
      mobileSize: [2, 2],
    },
    {
      id: "project-conflict-radar",
      title: "Радар конфликтов",
      description:
        "Пересечения изменённых файлов между параллельными сессиями проекта до мержа",
      icon: "AlertTriangle",
      scopes: ["project"],
      sizes: [
        [4, 2],
        [3, 2],
        [2, 2],
        [4, 3],
      ],
      minCols: 2,
      minRows: 2,
      mobilePriority: 2,
      mobileSize: [2, 2],
    },
  ] satisfies readonly BentoWidgetCatalogMeta[]
).map(scaleWidgetMetaV1ToV2);

export const OFFICE_WIDGET_META_BY_ID: ReadonlyMap<
  string,
  BentoWidgetCatalogMeta
> = new Map(BUILTIN_OFFICE_WIDGET_CATALOG.map((widget) => [widget.id, widget]));

export const PROJECT_WIDGET_META_BY_ID: ReadonlyMap<
  string,
  BentoWidgetCatalogMeta
> = new Map(
  BUILTIN_PROJECT_WIDGET_CATALOG.map((widget) => [widget.id, widget]),
);

export const DEFAULT_OFFICE_PLACEMENTS_DESKTOP: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-office-orchestrator",
      widgetId: "office-orchestrator",
      x: 1,
      y: 1,
      w: 4,
      h: 2,
      order: 0,
    },
    {
      id: "tile-office-projects",
      widgetId: "office-projects",
      x: 5,
      y: 1,
      w: 4,
      h: 2,
      order: 1,
    },
    {
      id: "tile-office-pulse",
      widgetId: "office-pulse",
      x: 1,
      y: 3,
      w: 4,
      h: 2,
      order: 2,
    },
    {
      id: "tile-office-recent",
      widgetId: "office-recent",
      x: 5,
      y: 3,
      w: 4,
      h: 2,
      order: 3,
    },
    {
      id: "tile-office-plugins",
      widgetId: "office-plugins",
      x: 1,
      y: 5,
      w: 4,
      h: 1,
      order: 4,
    },
    {
      id: "tile-office-quick-actions",
      widgetId: "office-quick-actions",
      x: 5,
      y: 5,
      w: 4,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_OFFICE_PLACEMENTS_TABLET: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-office-orchestrator",
      widgetId: "office-orchestrator",
      x: 1,
      y: 1,
      w: 3,
      h: 2,
      order: 0,
    },
    {
      id: "tile-office-projects",
      widgetId: "office-projects",
      x: 4,
      y: 1,
      w: 3,
      h: 2,
      order: 1,
    },
    {
      id: "tile-office-pulse",
      widgetId: "office-pulse",
      x: 1,
      y: 3,
      w: 3,
      h: 2,
      order: 2,
    },
    {
      id: "tile-office-recent",
      widgetId: "office-recent",
      x: 4,
      y: 3,
      w: 3,
      h: 2,
      order: 3,
    },
    {
      id: "tile-office-plugins",
      widgetId: "office-plugins",
      x: 1,
      y: 5,
      w: 3,
      h: 1,
      order: 4,
    },
    {
      id: "tile-office-quick-actions",
      widgetId: "office-quick-actions",
      x: 4,
      y: 5,
      w: 3,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_OFFICE_PLACEMENTS_MOBILE: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-office-orchestrator",
      widgetId: "office-orchestrator",
      x: 1,
      y: 1,
      w: 2,
      h: 2,
      order: 0,
    },
    {
      id: "tile-office-pulse",
      widgetId: "office-pulse",
      x: 1,
      y: 3,
      w: 2,
      h: 2,
      order: 1,
    },
    {
      id: "tile-office-projects",
      widgetId: "office-projects",
      x: 1,
      y: 5,
      w: 2,
      h: 2,
      order: 2,
    },
    {
      id: "tile-office-recent",
      widgetId: "office-recent",
      x: 1,
      y: 7,
      w: 2,
      h: 2,
      order: 3,
    },
    {
      id: "tile-office-quick-actions",
      widgetId: "office-quick-actions",
      x: 1,
      y: 9,
      w: 2,
      h: 1,
      order: 4,
    },
    {
      id: "tile-office-plugins",
      widgetId: "office-plugins",
      x: 1,
      y: 10,
      w: 2,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_OFFICE_DEVICE_LAYOUTS: BentoDeviceLayoutsMap = {
  gridVersion: BENTO_GRID_VERSION,
  mobile: DEFAULT_OFFICE_PLACEMENTS_MOBILE.map((p) => ({ ...p })),
  tablet: DEFAULT_OFFICE_PLACEMENTS_TABLET.map((p) => ({ ...p })),
  desktop: DEFAULT_OFFICE_PLACEMENTS_DESKTOP.map((p) => ({ ...p })),
};

export const DEFAULT_PROJECT_PLACEMENTS_DESKTOP: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-project-orchestrator",
      widgetId: "project-orchestrator",
      x: 1,
      y: 1,
      w: 4,
      h: 2,
      order: 0,
    },
    {
      id: "tile-project-anchor",
      widgetId: "project-anchor",
      x: 5,
      y: 1,
      w: 4,
      h: 2,
      order: 1,
    },
    {
      id: "tile-project-sessions",
      widgetId: "project-sessions",
      x: 1,
      y: 3,
      w: 4,
      h: 2,
      order: 2,
    },
    {
      id: "tile-project-pulse",
      widgetId: "project-pulse",
      x: 5,
      y: 3,
      w: 4,
      h: 2,
      order: 3,
    },
    {
      id: "tile-project-plugins",
      widgetId: "project-plugins",
      x: 1,
      y: 5,
      w: 4,
      h: 1,
      order: 4,
    },
    {
      id: "tile-project-quick-actions",
      widgetId: "project-quick-actions",
      x: 5,
      y: 5,
      w: 4,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_PROJECT_PLACEMENTS_TABLET: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-project-orchestrator",
      widgetId: "project-orchestrator",
      x: 1,
      y: 1,
      w: 3,
      h: 2,
      order: 0,
    },
    {
      id: "tile-project-anchor",
      widgetId: "project-anchor",
      x: 4,
      y: 1,
      w: 3,
      h: 2,
      order: 1,
    },
    {
      id: "tile-project-sessions",
      widgetId: "project-sessions",
      x: 1,
      y: 3,
      w: 3,
      h: 2,
      order: 2,
    },
    {
      id: "tile-project-pulse",
      widgetId: "project-pulse",
      x: 4,
      y: 3,
      w: 3,
      h: 2,
      order: 3,
    },
    {
      id: "tile-project-plugins",
      widgetId: "project-plugins",
      x: 1,
      y: 5,
      w: 3,
      h: 1,
      order: 4,
    },
    {
      id: "tile-project-quick-actions",
      widgetId: "project-quick-actions",
      x: 4,
      y: 5,
      w: 3,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_PROJECT_PLACEMENTS_MOBILE: readonly HydratedBentoTilePlacement[] =
  [
    {
      id: "tile-project-orchestrator",
      widgetId: "project-orchestrator",
      x: 1,
      y: 1,
      w: 2,
      h: 2,
      order: 0,
    },
    {
      id: "tile-project-pulse",
      widgetId: "project-pulse",
      x: 1,
      y: 3,
      w: 2,
      h: 2,
      order: 1,
    },
    {
      id: "tile-project-sessions",
      widgetId: "project-sessions",
      x: 1,
      y: 5,
      w: 2,
      h: 2,
      order: 2,
    },
    {
      id: "tile-project-anchor",
      widgetId: "project-anchor",
      x: 1,
      y: 7,
      w: 2,
      h: 2,
      order: 3,
    },
    {
      id: "tile-project-quick-actions",
      widgetId: "project-quick-actions",
      x: 1,
      y: 9,
      w: 2,
      h: 1,
      order: 4,
    },
    {
      id: "tile-project-plugins",
      widgetId: "project-plugins",
      x: 1,
      y: 10,
      w: 2,
      h: 1,
      order: 5,
    },
  ].map((p) => scalePlacementV1ToV2(p) as HydratedBentoTilePlacement);

export const DEFAULT_PROJECT_DEVICE_LAYOUTS: BentoDeviceLayoutsMap = {
  gridVersion: BENTO_GRID_VERSION,
  mobile: DEFAULT_PROJECT_PLACEMENTS_MOBILE.map((p) => ({ ...p })),
  tablet: DEFAULT_PROJECT_PLACEMENTS_TABLET.map((p) => ({ ...p })),
  desktop: DEFAULT_PROJECT_PLACEMENTS_DESKTOP.map((p) => ({ ...p })),
};

function resolvePluginPanelOpenTarget(pluginId: string, path: string): string {
  const cleanPanelPath = path.replace(/^\/+/u, "");
  return `/plugins/${encodeURIComponent(pluginId)}/${cleanPanelPath
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/")}`;
}

export function buildPluginBentoWidgetCatalogMeta({
  scope,
  projectId,
  plugins,
}: {
  scope: BentoScope;
  projectId?: string;
  plugins: readonly BentoPluginCatalogSource[];
}): BentoPluginCatalogItem[] {
  const items: BentoPluginCatalogItem[] = [];

  for (const plugin of plugins) {
    let hasExplicitForScope = false;

    for (const widget of plugin.bentoWidgets ?? []) {
      if (!widget.scopes.includes(scope)) continue;
      if (
        scope === "project" &&
        widget.projectIds !== undefined &&
        widget.projectIds.length > 0 &&
        (projectId === undefined || !widget.projectIds.includes(projectId))
      ) {
        continue;
      }
      hasExplicitForScope = true;
      const trimmedTarget = widget.openTarget?.trim();
      const openTarget = trimmedTarget
        ? trimmedTarget.startsWith("/")
          ? trimmedTarget
          : resolvePluginPanelOpenTarget(plugin.pluginId, trimmedTarget)
        : undefined;

      items.push({
        id: `plugin:${plugin.pluginId}:${widget.id}`,
        pluginId: plugin.pluginId,
        title: widget.title,
        description:
          widget.description ?? `Виджет плагина ${plugin.pluginLabel}`,
        icon: widget.icon ?? plugin.pluginIcon ?? "Plug02",
        scopes: widget.scopes,
        sizes:
          widget.sizes && widget.sizes.length > 0
            ? widget.sizes.map(([w, h]): BentoWidgetSize => [w * 2, h * 2])
            : DEFAULT_EXPLICIT_PLUGIN_WIDGET_SIZES,
        minCols: (widget.minCols ?? 2) * 2,
        minRows: (widget.minRows ?? 1) * 2,
        mobilePriority: (widget.mobilePriority ?? 2) as BentoMobilePriority,
        ...(widget.mobileSize !== undefined
          ? {
              mobileSize: [
                widget.mobileSize[0] * 2,
                widget.mobileSize[1] * 2,
              ] as const,
            }
          : {}),
        ...(widget.projectIds !== undefined
          ? { projectIds: widget.projectIds }
          : {}),
        ...(openTarget !== undefined ? { openTarget } : {}),
        source: "plugin",
      });
    }

    if (!hasExplicitForScope) {
      for (const panel of plugin.navPanels ?? []) {
        if (panel.hideFromNavigation === true) continue;
        items.push({
          id: `plugin-auto:${plugin.pluginId}:${panel.id}`,
          pluginId: plugin.pluginId,
          title: panel.title,
          description: `Вкладка плагина ${plugin.pluginLabel}`,
          icon: panel.icon ?? plugin.pluginIcon ?? "Plug02",
          scopes: ["office", "project", "session"],
          sizes: DEFAULT_AUTO_PLUGIN_WIDGET_SIZES,
          minCols: 4,
          minRows: 2,
          mobilePriority: 3,
          mobileSize: [4, 2],
          openTarget: resolvePluginPanelOpenTarget(plugin.pluginId, panel.path),
          source: "plugin-auto",
        });
      }
    }
  }

  return items;
}
