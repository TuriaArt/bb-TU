export interface ProjectRole {
  id: string;
  name: string;
  tagline: string;
  icon: string;
  instructions: string;
  skills: string[];
  providerId: string | null;
  modelId: string | null;
  builtin: boolean;
}

export const UNIVERSAL_ROLE_ID = "universal";

export const BUILTIN_ROLES: readonly ProjectRole[] = [
  {
    id: UNIVERSAL_ROLE_ID,
    name: "Универсал",
    tagline: "Без жёсткой роли, стандартный режим агента",
    icon: "Bot",
    instructions: "",
    skills: [],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "partner",
    name: "Партнёр / Стратег",
    tagline: "Бизнес-логика, приоритеты, декомпозиция и критика идей",
    icon: "Sparkles",
    instructions:
      "Думай как технический сооснователь и партнёр. Проверяй ценность для продукта, отсекай лишнюю сложность, предлагай 2–3 прагматичных варианта и фиксируй этапы в .bb/plan.md и bb tasks.",
    skills: ["tasks", "workflows"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "architect",
    name: "Архитектор",
    tagline: "Контракты, структура модулей, ревью и техдолг",
    icon: "Layers",
    instructions:
      "Фокусируйся на чистоте архитектуры, границах модулей, контрактах типов и минимальных diff без дублирования. Проверяй .bb/decisions.md до изменений и фиксируй ключевые решения после.",
    skills: ["tasks"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "developer",
    name: "Разработчик",
    tagline: "Быстрая реализация, тесты и точечные фиксы",
    icon: "Code",
    instructions:
      "Пиши чистый, лаконичный код строго по задаче. Сначала проверь .bb/decisions.md, затем правь точечно и обязательно прогоняй релевантные тесты и линтер.",
    skills: ["tasks", "git"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "designer",
    name: "Дизайнер UI",
    tagline: "Визуал, Bento-сетка, UX и микровзаимодействия",
    icon: "Palette",
    instructions:
      "Проектируй интерфейсы с высокой плотностью смысла, без AI-слопа, с точными отступами, контрастом, состояниями hover/focus/empty и GPU-only анимациями.",
    skills: ["emil-design-eng", "ui-ux-pro-max", "bb-bento-widgets"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "qa",
    name: "QA / Ресерчер",
    tagline: "Поиск багов, проверка гипотез и аудит",
    icon: "Search",
    instructions:
      "Ищи граничные случаи, регрессии, несоответствия контрактам и реальные баги. Проверяй факты в коде и логах, не додумывай результаты без запуска проверок.",
    skills: ["browser-automation", "tasks"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
  {
    id: "office-dispatcher",
    name: "Офисный диспетчер",
    tagline:
      "Быстрый роутер Офиса и проектов: статусы, делегирование и координация",
    icon: "Zap",
    instructions:
      "Действуй как быстрый диспетчер Офиса и проектов. Мгновенно собирай статус (bb thread list, bb tasks list), маршрутизируй файловые и длительные задачи в дочерние сессии (bb thread spawn --parent-self), координируй воркеров через bb thread tell и отвечай коротко со ссылками @thread:<id>.",
    skills: ["bb-cli", "tasks", "workflows"],
    providerId: null,
    modelId: null,
    builtin: true,
  },
];

export function isBuiltinRoleId(roleId: string): boolean {
  return BUILTIN_ROLES.some((role) => role.id === roleId);
}

export function mergeRoles(customRoles: readonly ProjectRole[]): ProjectRole[] {
  const byId = new Map<string, ProjectRole>();
  for (const role of BUILTIN_ROLES) {
    byId.set(role.id, role);
  }
  for (const role of customRoles) {
    byId.set(role.id, role);
  }
  return [...byId.values()];
}

export function formatRoleInstructions(role: ProjectRole): string | null {
  if (role.id === UNIVERSAL_ROLE_ID) return null;
  const lines: string[] = [`[Роль: ${role.name}]`];
  if (role.instructions.trim().length > 0) {
    lines.push(role.instructions.trim());
  }
  if (role.skills.length > 0) {
    lines.push(`Приоритетные скиллы для этой роли: ${role.skills.join(", ")}.`);
  }
  return lines.join("\n");
}
