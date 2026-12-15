import { useMemo, useState } from "react";
import { t as translate, tp as translatePlural } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type { Host } from "@bb/domain";
import type {
  CliSkillMachineStatus,
  SystemCliSkillsStatusResponse,
  SystemInstallCliSkillsResponse,
} from "@bb/server-contract";
import { Button } from "@bb/shared-ui/button";
import {
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import { appToast } from "@/components/ui/app-toast";
import { InstallCliSkillsDialog } from "@/components/settings/InstallCliSkillsDialog";
import { useInstallCliSkills } from "@/hooks/mutations/settings-page-mutations";
import { selectHosts, useHosts } from "@/hooks/queries/host-queries";
import { useCliSkillsStatus } from "@/hooks/queries/system-settings-queries";

const CLI_SKILLS_SETTING_LABEL = "bb CLI skills";

interface CliSkillsSettingsSectionContentProps {
  hasConnectedMachine: boolean;
  onOpenPicker: () => void;
  pending: boolean;
  statusBadge: string | null;
}

function installDescription(
  hasConnectedMachine: boolean,
  t: (
    key:
      | "settings.cliSkills.descriptionConnected"
      | "settings.cliSkills.descriptionDisconnected",
    defaultMessage: string,
  ) => string,
): string {
  return hasConnectedMachine
    ? t(
        "settings.cliSkills.descriptionConnected",
        "Install them into ~/.agents/skills and ~/.claude/skills so agents outside bb can use the bb CLI.",
      )
    : t(
        "settings.cliSkills.descriptionDisconnected",
        "Connect a machine to install them into ~/.agents/skills and ~/.claude/skills.",
      );
}

export function summarizeMachineStatuses(
  statuses: readonly CliSkillMachineStatus[],
): string | null {
  const known = statuses.filter((status) => status !== "unknown");
  if (known.length === 0) return null;
  const installed = known.filter((status) => status === "installed").length;
  if (installed === known.length) {
    return known.length > 1
      ? translatePlural(
          "settings.cliSkills.installedMachines",
          known.length,
          {
            one: "Installed on {count} machine",
            other: "Installed on {count} machines",
          },
          { count: known.length },
        )
      : translate("settings.cliSkills.installedBadge", "Installed");
  }
  if (installed > 0) {
    const total = translatePlural(
      "settings.cliSkills.totalMachines",
      known.length,
      { one: "{count} machine", other: "{count} machines" },
      { count: known.length },
    );
    return translate(
      "settings.cliSkills.installedPartial",
      "Installed on {installed} of {total}",
      { installed, total },
    );
  }
  return known.some((status) => status === "outdated")
    ? translate("settings.cliSkills.outdatedBadge", "Out of date")
    : translate("settings.cliSkills.notInstalledBadge", "Not installed");
}

export function CliSkillsSettingsSectionContent({
  hasConnectedMachine,
  onOpenPicker,
  pending,
  statusBadge,
}: CliSkillsSettingsSectionContentProps) {
  const { t } = useTranslation();
  return (
    <SettingsSection title={t("settings.cliSkills.sectionTitle", "Skills")}>
      <SettingsWithControl
        controlPlacement="trailing"
        label={t("settings.cliSkills.label", CLI_SKILLS_SETTING_LABEL)}
        {...(statusBadge === null ? {} : { labelBadge: statusBadge })}
        description={installDescription(hasConnectedMachine, t)}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasConnectedMachine || pending}
          onClick={onOpenPicker}
          aria-label={t(
            "settings.cliSkills.installAria",
            "Install bb CLI skills",
          )}
        >
          {pending
            ? t("settings.cliSkills.installing", "Installing…")
            : t("settings.cliSkills.install", "Install")}
        </Button>
      </SettingsWithControl>
    </SettingsSection>
  );
}

function reportInstallResults(result: SystemInstallCliSkillsResponse): void {
  const installed = result.results.filter((entry) => entry.ok);
  const failed = result.results.filter((entry) => !entry.ok);
  if (installed.length > 0) {
    appToast.success(
      translate(
        "settings.cliSkills.toastInstalled",
        "Installed the bb CLI skills on {hosts}",
        {
          hosts: installed.map((entry) => entry.hostName).join(", "),
        },
      ),
    );
  }
  for (const entry of failed) {
    appToast.error(`${entry.hostName}: ${entry.errorMessage}`);
  }
}

function statusByHostId(
  status: SystemCliSkillsStatusResponse | undefined,
): ReadonlyMap<string, CliSkillMachineStatus> {
  return new Map(
    (status?.machines ?? []).map((machine) => [machine.hostId, machine.status]),
  );
}

export function CliSkillsSettingsSection() {
  const hostsQuery = useHosts();
  const statusQuery = useCliSkillsStatus();
  const installCliSkills = useInstallCliSkills();
  const [pickerOpen, setPickerOpen] = useState(false);
  const hosts: readonly Host[] = useMemo(
    () => selectHosts(hostsQuery.data, "persistent"),
    [hostsQuery.data],
  );
  const statuses = statusByHostId(statusQuery.data);

  return (
    <>
      <CliSkillsSettingsSectionContent
        hasConnectedMachine={hosts.some((host) => host.status === "connected")}
        pending={installCliSkills.isPending}
        statusBadge={summarizeMachineStatuses([...statuses.values()])}
        onOpenPicker={() => setPickerOpen(true)}
      />
      <InstallCliSkillsDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        hosts={hosts}
        statusByHostId={statuses}
        pending={installCliSkills.isPending}
        onCancel={() => setPickerOpen(false)}
        onInstall={(hostIds) =>
          installCliSkills.mutate(
            { hostIds },
            {
              onSuccess: (result) => {
                setPickerOpen(false);
                reportInstallResults(result);
                void statusQuery.refetch();
              },
            },
          )
        }
      />
    </>
  );
}
