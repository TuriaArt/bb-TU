import { useEffect, useState } from "react";
import { Icon, type IconName } from "@bb/shared-ui/icon";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";

export interface BentoProjectRole {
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

export const DEFAULT_PROJECT_ROLES: readonly BentoProjectRole[] = [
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

export function formatRoleAgentPrefix(
  role: BentoProjectRole | null | undefined,
): string | null {
  if (!role || role.id === UNIVERSAL_ROLE_ID) return null;
  const lines = [`[Роль сессии: ${role.name}]`];
  if (role.instructions.trim().length > 0) {
    lines.push(role.instructions.trim());
  }
  if (role.skills.length > 0) {
    lines.push(`Приоритетные скиллы: ${role.skills.join(", ")}.`);
  }
  return lines.join("\n");
}

function safeRoleIcon(name: string): IconName {
  if (
    name === "Bot" ||
    name === "Sparkles" ||
    name === "Layers" ||
    name === "Code" ||
    name === "Palette" ||
    name === "Search" ||
    name === "Zap" ||
    name === "User"
  ) {
    return name;
  }
  return "User";
}

export function BentoRolePicker({
  selectedRoleId,
  onSelectRole,
  compact = false,
  testId = "bento-role-picker-trigger",
}: {
  selectedRoleId: string;
  onSelectRole: (role: BentoProjectRole) => void;
  compact?: boolean;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [roles, setRoles] = useState<readonly BentoProjectRole[]>(
    DEFAULT_PROJECT_ROLES,
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftTagline, setDraftTagline] = useState("");
  const [draftInstructions, setDraftInstructions] = useState("");
  const [draftSkills, setDraftSkills] = useState("");
  const [draftModelId, setDraftModelId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void callPluginRpc(fetch, "custom-instructions", "listRoles", null)
      .then((res) => {
        if (!active) return;
        const payload = res as { roles?: BentoProjectRole[] };
        if (Array.isArray(payload.roles) && payload.roles.length > 0) {
          setRoles(payload.roles);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeRole =
    roles.find((r) => r.id === selectedRoleId) ??
    roles[0] ??
    DEFAULT_PROJECT_ROLES[0]!;

  const handleCreateCustomRole = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = draftName.trim();
    if (!name || saving) return;
    setSaving(true);
    const id = `custom_${name
      .toLowerCase()
      .replace(/[^a-z0-9а-яё]+/giu, "_")
      .slice(0, 24)}_${Date.now().toString(36)}`;
    const newRole: BentoProjectRole = {
      id,
      name,
      tagline: draftTagline.trim(),
      icon: "User",
      instructions: draftInstructions.trim(),
      skills: draftSkills
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
      providerId: null,
      modelId: draftModelId.trim() || null,
      builtin: false,
    };
    await callPluginRpc(fetch, "custom-instructions", "saveRole", {
      role: newRole,
    })
      .then((raw) => {
        const res = raw as { roles?: BentoProjectRole[] };
        if (Array.isArray(res.roles)) {
          setRoles(res.roles);
        }
        onSelectRole(newRole);
        setEditorOpen(false);
        setDraftName("");
        setDraftTagline("");
        setDraftInstructions("");
        setDraftSkills("");
        setDraftModelId("");
        setSaving(false);
      })
      .catch(() => {
        setSaving(false);
      });
  };

  const handleDeleteCustomRole = async (
    event: React.MouseEvent,
    roleId: string,
  ) => {
    event.stopPropagation();
    const res = (await callPluginRpc(
      fetch,
      "custom-instructions",
      "deleteRole",
      { roleId },
    )) as { roles?: BentoProjectRole[] };
    if (Array.isArray(res.roles)) {
      setRoles(res.roles);
    }
    if (selectedRoleId === roleId) {
      const fallback = DEFAULT_PROJECT_ROLES[0]!;
      onSelectRole(fallback);
    }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid={testId}
            title={`Роль сессии: ${activeRole.name}`}
            className={cn(
              "bb-bento-pressable inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border transition-colors",
              compact
                ? "h-7 max-w-[130px] border-border/70 bg-surface-raised/80 px-2 text-2xs font-medium"
                : "h-7 max-w-[160px] border-border bg-background/70 px-2 text-xs font-medium",
              activeRole.id !== UNIVERSAL_ROLE_ID
                ? "border-primary/40 bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
            )}
          >
            <Icon
              name={safeRoleIcon(activeRole.icon)}
              className="size-3 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">{activeRole.name}</span>
            <Icon
              name="ChevronDown"
              className="size-3 shrink-0 opacity-70"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="bb-bento-popover w-72 p-2"
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="bb-bento-kicker">Роль сессии</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setEditorOpen(true);
              }}
              className="bb-bento-pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-2xs font-medium text-primary hover:bg-primary/10"
            >
              <Icon name="Plus" className="size-3" aria-hidden="true" />
              <span>Своя роль</span>
            </button>
          </div>
          <div className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
            {roles.map((role) => {
              const isSelected = role.id === activeRole.id;
              return (
                <div
                  key={role.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onSelectRole(role);
                    setOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (isNonImeKey(e, "Enter") || e.key === " ") {
                      e.preventDefault();
                      onSelectRole(role);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                    isSelected
                      ? "bg-primary/15 text-foreground"
                      : "hover:bg-state-hover",
                  )}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <Icon
                      name={safeRoleIcon(role.icon)}
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        isSelected ? "text-primary" : "text-muted-foreground",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-foreground">
                        {role.name}
                      </div>
                      {role.tagline ? (
                        <div className="line-clamp-1 text-2xs text-muted-foreground">
                          {role.tagline}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {!role.builtin ? (
                    <button
                      type="button"
                      title="Удалить роль"
                      onClick={(e) => void handleDeleteCustomRole(e, role.id)}
                      className="mt-0.5 shrink-0 rounded p-0.5 text-muted-foreground hover:text-destructive"
                    >
                      <Icon
                        name="Trash2"
                        className="size-3"
                        aria-hidden="true"
                      />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Создать свою роль</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => void handleCreateCustomRole(e)}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-foreground">
                Название роли
              </label>
              <input
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Например: Продуктовый маркетолог"
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-foreground">
                Короткое описание
              </label>
              <input
                type="text"
                value={draftTagline}
                onChange={(e) => setDraftTagline(e.target.value)}
                placeholder="Тексты, позиционирование, лендинги"
                className="h-8 rounded-md border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-foreground">
                Системная инструкция роли
              </label>
              <textarea
                rows={4}
                value={draftInstructions}
                onChange={(e) => setDraftInstructions(e.target.value)}
                placeholder="Как агент должен думать, какие критерии качества проверять…"
                className="rounded-md border border-border bg-background p-2.5 text-xs outline-none focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-foreground">
                  Скиллы (через запятую)
                </label>
                <input
                  type="text"
                  value={draftSkills}
                  onChange={(e) => setDraftSkills(e.target.value)}
                  placeholder="tasks, emil-design-eng"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-foreground">
                  Модель (опц.)
                </label>
                <input
                  type="text"
                  value={draftModelId}
                  onChange={(e) => setDraftModelId(e.target.value)}
                  placeholder="По умолчанию"
                  className="h-8 rounded-md border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-8 cursor-pointer rounded-md border border-border px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving || draftName.trim().length === 0}
                className="h-8 cursor-pointer rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
              >
                {saving ? "Сохранение…" : "Сохранить роль"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
