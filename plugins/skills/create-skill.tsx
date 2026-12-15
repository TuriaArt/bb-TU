import { useTranslation } from "@bb/i18n/react";
import { ResourceCreateButton } from "@bb/shared-ui/resource-list";
import { CREATE_SKILL_PROMPT } from "@bb/client-core";

export function CreateSkillButton({
  onCreate,
}: {
  onCreate: (prompt?: string) => void;
}) {
  const { t } = useTranslation();
  const examples = [
    {
      label: t("tools.skillsCreate.prReview.label", "PR review"),
      icon: "GitPullRequest" as const,
      description: t(
        "tools.skillsCreate.prReview.description",
        "reviews a GitHub PR, checks changed files, runs focused tests, and returns blocking findings first",
      ),
    },
    {
      label: t("tools.skillsCreate.releaseNotes.label", "Release notes"),
      icon: "FileText" as const,
      description: t(
        "tools.skillsCreate.releaseNotes.description",
        "turns merged PRs into concise customer-facing release notes with links and risk notes",
      ),
    },
    {
      label: t("tools.skillsCreate.incidentDebug.label", "Incident debug"),
      icon: "Bug" as const,
      description: t(
        "tools.skillsCreate.incidentDebug.description",
        "collects logs, recent deploys, and failing checks before proposing the smallest fix",
      ),
    },
  ].map((example) => ({
    ...example,
    prompt: CREATE_SKILL_PROMPT + example.description + ".",
  }));

  return (
    <ResourceCreateButton
      label={t("tools.skillsCreate.newSkill", "New bb skill")}
      templates={examples}
      onCreate={onCreate}
    />
  );
}
