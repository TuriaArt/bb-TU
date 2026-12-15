import { t as translate } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type { SystemCliCommandStatus } from "@bb/server-contract";
import { Button } from "@bb/shared-ui/button";
import {
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import { useChangeCliCommand } from "@/hooks/mutations/settings-page-mutations";
import { useCliCommandStatus } from "@/hooks/queries/system-settings-queries";

const CLI_COMMAND_SETTING_LABEL = "bb CLI";

interface CliCommandSettingsSectionContentProps {
  onChange: (change: "install" | "remove") => void;
  pending: boolean;
  status: SystemCliCommandStatus;
}

export function describeCliCommandStatus(
  status: SystemCliCommandStatus,
): string {
  if (status.installedPath !== null) {
    return status.onPath
      ? translate(
          "settings.cliCommand.installedOnPath",
          "Installed at {path}. You can control bb from any terminal, and so can agents outside bb, such as Claude Code or Codex.",
          { path: status.installedPath },
        )
      : translate(
          "settings.cliCommand.installedOffPath",
          "Installed at {path}, but its folder is not on your PATH. Add the folder to your PATH to use bb outside bb.",
          { path: status.installedPath },
        );
  }
  if (status.shadowedBy === null) {
    return translate(
      "settings.cliCommand.notInstalled",
      "Install the bb CLI for use outside bb. You can control bb from any terminal, and so can agents outside bb, such as Claude Code or Codex. Threads in bb already have it.",
    );
  }
  if (status.shadowedBy.source === "npm") {
    return translate(
      "settings.cliCommand.shadowedNpm",
      "Already installed for use outside bb at {path}, by npm.",
      { path: status.shadowedBy.path },
    );
  }
  if (status.shadowedBy.source === "machine") {
    return translate(
      "settings.cliCommand.shadowedMachine",
      "The bb machine on this computer added a bb at {path} that can run an older bb. Install replaces it with this one.",
      { path: status.shadowedBy.path },
    );
  }
  return translate(
    "settings.cliCommand.shadowedOther",
    "Another bb at {path} comes first on your PATH. Remove it to install this one.",
    { path: status.shadowedBy.path },
  );
}

export function CliCommandSettingsSectionContent({
  onChange,
  pending,
  status,
}: CliCommandSettingsSectionContentProps) {
  const { t } = useTranslation();
  const installed = status.installedPath !== null;
  return (
    <SettingsSection
      title={t("settings.cliCommand.sectionTitle", "Command line")}
    >
      <SettingsWithControl
        controlPlacement="trailing"
        label={t("settings.cliCommand.label", CLI_COMMAND_SETTING_LABEL)}
        {...(installed
          ? { labelBadge: t("settings.cliCommand.installedBadge", "Installed") }
          : {})}
        description={describeCliCommandStatus(status)}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={
            pending ||
            (!installed &&
              status.shadowedBy !== null &&
              status.shadowedBy.source !== "machine")
          }
          onClick={() => onChange(installed ? "remove" : "install")}
          aria-label={
            installed
              ? t("settings.cliCommand.removeAria", "Remove bb CLI")
              : t("settings.cliCommand.installAria", "Install bb CLI")
          }
        >
          {installed
            ? t("settings.cliCommand.remove", "Remove")
            : t("settings.cliCommand.install", "Install")}
        </Button>
      </SettingsWithControl>
    </SettingsSection>
  );
}

export function CliCommandSettingsSection() {
  const statusQuery = useCliCommandStatus();
  const changeCliCommand = useChangeCliCommand();
  const status = statusQuery.data;
  if (status === undefined || !status.supported) {
    return null;
  }

  return (
    <CliCommandSettingsSectionContent
      status={status}
      pending={changeCliCommand.isPending || statusQuery.isRefetching}
      onChange={(change) =>
        changeCliCommand.mutate(change, {
          onSettled: () => {
            void statusQuery.refetch();
          },
        })
      }
    />
  );
}
