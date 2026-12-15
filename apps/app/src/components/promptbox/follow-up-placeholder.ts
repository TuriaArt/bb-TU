import { t } from "@bb/i18n";
import type { ThreadRuntimeDisplayStatus } from "@bb/domain";
import { assertNever } from "@bb/core-ui";

export function getFollowUpPromptPlaceholder(
  displayStatus: ThreadRuntimeDisplayStatus,
): string {
  switch (displayStatus) {
    case "provisioning":
      return t("promptbox.followUp.provisioning", "Setting up environment...");
    case "starting":
      return t("promptbox.followUp.starting", "Starting thread...");
    case "stopping":
      return t(
        "promptbox.followUp.stopping",
        "Queue a message to run after the stop",
      );
    case "waiting-for-host":
      return t(
        "promptbox.followUp.waitingForHost",
        "Queue a message for when the host reconnects",
      );
    case "error":
      return t("promptbox.followUp.error", "Send a follow-up message");
    case "pending":
    case "idle":
    case "active":
      return t(
        "promptbox.followUp.default",
        "Ask for a follow-up. @ to mention files, folders, sections, or threads",
      );
    default:
      return assertNever(displayStatus);
  }
}

export function getCompactFollowUpPromptPlaceholder(
  displayStatus: ThreadRuntimeDisplayStatus,
): string {
  switch (displayStatus) {
    case "provisioning":
      return t("promptbox.followUp.compact.provisioning", "Setting up...");
    case "starting":
      return t("promptbox.followUp.compact.starting", "Starting...");
    case "stopping":
      return t(
        "promptbox.followUp.compact.stopping",
        "Queue for after the stop",
      );
    case "waiting-for-host":
      return t(
        "promptbox.followUp.compact.waitingForHost",
        "Queue for when the host is back",
      );
    case "error":
      return t("promptbox.followUp.compact.error", "Send a follow-up");
    case "pending":
    case "idle":
    case "active":
      return t("promptbox.followUp.compact.default", "Ask a follow-up");
    default:
      return assertNever(displayStatus);
  }
}
