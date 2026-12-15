import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Audience, ProjectName } from "./access-text.js";
import { tr } from "./i18n.js";

const KINDS = ["project", "all", "some", "off"] as const;
type Kind = (typeof KINDS)[number];

function isKind(value: string): value is Kind {
  return KINDS.some((kind) => kind === value);
}

function Choice({
  id,
  value,
  title,
  detail,
  disabled,
}: {
  id: string;
  value: Kind;
  title: string;
  detail: string;
  disabled: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <RadioGroupItem
        id={id}
        value={value}
        disabled={disabled}
        className="mt-0.5"
        aria-describedby={`${id}-detail`}
      />
      <div className="min-w-0">
        <Label htmlFor={id} className="text-sm font-normal text-foreground">
          {title}
        </Label>
        <p id={`${id}-detail`} className="text-xs text-muted-foreground">
          {detail}
        </p>
      </div>
    </div>
  );
}

export function WhoCanUse({
  id,
  value,
  onChange,
  projects,
  homeProject,
  disabled = false,
}: {
  id: string;
  value: Audience;
  onChange(next: Audience): void;
  projects: readonly ProjectName[];
  homeProject: ProjectName | null;
  disabled?: boolean;
}) {
  const [picked, setPicked] = useState<readonly string[]>(
    value.kind === "some" ? value.projectIds : [],
  );
  const choose = (kind: Kind): void => {
    if (kind === "some") onChange({ kind, projectIds: picked });
    else if (kind === "project") {
      if (homeProject !== null) {
        onChange({ kind, projectId: homeProject.id });
      }
    } else onChange({ kind });
  };
  const toggle = (projectId: string, on: boolean): void => {
    const next = on
      ? [...picked.filter((candidate) => candidate !== projectId), projectId]
      : picked.filter((candidate) => candidate !== projectId);
    setPicked(next);
    onChange({ kind: "some", projectIds: next });
  };
  return (
    <RadioGroup
      aria-label={tr("Who can use it", "Кому доступно")}
      className="gap-3"
      value={value.kind}
      disabled={disabled}
      onValueChange={(next) => {
        if (isKind(next)) choose(next);
      }}
    >
      {homeProject === null ? null : (
        <Choice
          id={`${id}-project`}
          value="project"
          title={tr("This project only", "Только этот проект")}
          detail={tr(
            `Agents in ${homeProject.name}, and nowhere else.`,
            `Агенты в ${homeProject.name} и нигде больше.`,
          )}
          disabled={disabled}
        />
      )}
      <Choice
        id={`${id}-all`}
        value="all"
        title={tr("All projects", "Все проекты")}
        detail={tr(
          "Every agent, in every project.",
          "Все агенты в каждом проекте.",
        )}
        disabled={disabled}
      />
      <Choice
        id={`${id}-some`}
        value="some"
        title={tr("Only some projects", "Только выбранные проекты")}
        detail={
          value.kind === "some"
            ? tr("Agents in these projects:", "Агенты в этих проектах:")
            : tr("Pick them.", "Выберите проекты.")
        }
        disabled={disabled}
      />
      {value.kind === "some" ? (
        <div
          role="group"
          aria-label={tr("Projects", "Проекты")}
          className="-mt-1 ml-6.5 flex flex-col gap-1.5"
        >
          {projects.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {tr("No projects yet.", "Проектов пока нет.")}
            </p>
          ) : (
            projects.map((project) => {
              const checkboxId = `${id}-project-${project.id}`;
              return (
                <div key={project.id} className="flex items-center gap-2">
                  <Checkbox
                    id={checkboxId}
                    checked={value.projectIds.includes(project.id)}
                    disabled={disabled}
                    onCheckedChange={(checked) =>
                      toggle(project.id, checked === true)
                    }
                  />
                  <Label
                    htmlFor={checkboxId}
                    className="text-sm font-normal text-foreground"
                  >
                    {project.name}
                  </Label>
                </div>
              );
            })
          )}
        </div>
      ) : null}
      <Choice
        id={`${id}-off`}
        value="off"
        title={tr("Off until I turn it on", "Выключено, пока не включу")}
        detail={tr(
          "Switch it on per project or thread.",
          "Можно включить отдельно для проекта или треда.",
        )}
        disabled={disabled}
      />
    </RadioGroup>
  );
}
