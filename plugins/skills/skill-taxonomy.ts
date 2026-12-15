import { t } from "@bb/i18n";
import type {
  EditableSkillScope,
  SkillScope,
  SkillSummary,
} from "@bb/server-contract";

function skillRootLabel(
  scope: Exclude<SkillScope, "provider-user" | "provider-project">,
): string {
  switch (scope) {
    case "bb-builtin":
      return t("tools.skillTaxonomy.builtin", "Built-in");
    case "bb-user":
      return t("tools.skillTaxonomy.bbUser", "bb · user");
    case "bb-project":
      return t("tools.skillTaxonomy.bbProject", "bb · project");
    case "shared-user":
      return t("tools.skillTaxonomy.sharedUser", "Shared · user");
    case "shared-project":
      return t("tools.skillTaxonomy.sharedProject", "Shared · project");
    case "plugin":
      return t("tools.skillTaxonomy.plugin", "Plugin");
  }
}

export function skillScopeLabel(
  skill: Pick<SkillSummary, "scope" | "providers">,
  providerDisplayName?: string,
): string {
  if (skill.scope === "provider-user" || skill.scope === "provider-project") {
    const root =
      skill.scope === "provider-user"
        ? t("tools.skillTaxonomy.scopeUser", "user")
        : t("tools.skillTaxonomy.scopeProject", "project");
    const [provider, ...others] = skill.providers;
    const providerLabel =
      providerDisplayName ??
      (provider === undefined || others.length > 0
        ? t("tools.skillTaxonomy.shared", "Shared")
        : provider);
    return `${providerLabel} · ${root}`;
  }
  return skillRootLabel(skill.scope);
}

export function isSkillEditable(
  skill: SkillSummary,
): skill is SkillSummary & { scope: EditableSkillScope } {
  switch (skill.scope) {
    case "bb-user":
    case "bb-project":
      return true;
    case "provider-user":
    case "provider-project":
      return skill.manageable;
    case "shared-user":
    case "shared-project":
    case "bb-builtin":
    case "plugin":
      return false;
  }
}
