import { t } from "@bb/i18n";
import {
  getFileChangeAction,
  type FileChangeAction,
  type FileChangeDiffInput,
} from "@bb/text-utils";
import {
  formatTimelinePath,
  type TimelinePathDisplayMode,
} from "./timeline-path-display.js";

interface FormatFileChangePathArgs {
  change: FileChangeDiffInput;
  mode: TimelinePathDisplayMode;
}

export function getFileChangeActionPastTense(action: FileChangeAction): string {
  switch (action) {
    case "created":
      return t("threadView.fileChange.past.created", "Created");
    case "deleted":
      return t("threadView.fileChange.past.deleted", "Deleted");
    case "renamed":
      return t("threadView.fileChange.past.renamed", "Renamed");
    case "edited":
      return t("threadView.fileChange.past.edited", "Edited");
  }
}

export function getFileChangeActionPresentTense(
  action: FileChangeAction,
): string {
  switch (action) {
    case "created":
      return t("threadView.fileChange.present.created", "Creating");
    case "deleted":
      return t("threadView.fileChange.present.deleted", "Deleting");
    case "renamed":
      return t("threadView.fileChange.present.renamed", "Renaming");
    case "edited":
      return t("threadView.fileChange.present.edited", "Editing");
  }
}

export function getFileChangeActionInfinitive(
  action: FileChangeAction,
): string {
  switch (action) {
    case "created":
      return t("threadView.fileChange.infinitive.created", "create");
    case "deleted":
      return t("threadView.fileChange.infinitive.deleted", "delete");
    case "renamed":
      return t("threadView.fileChange.infinitive.renamed", "rename");
    case "edited":
      return t("threadView.fileChange.infinitive.edited", "edit");
  }
}

export function getFileChangeActionFailedTitle(
  action: FileChangeAction,
): string {
  switch (action) {
    case "created":
      return t("threadView.fileChange.failed.created", "Failed to create");
    case "deleted":
      return t("threadView.fileChange.failed.deleted", "Failed to delete");
    case "renamed":
      return t("threadView.fileChange.failed.renamed", "Failed to rename");
    case "edited":
      return t("threadView.fileChange.failed.edited", "Failed to edit");
  }
}

export function getFileChangeActionInterruptedTitle(
  action: FileChangeAction,
): string {
  switch (action) {
    case "created":
      return t(
        "threadView.fileChange.interrupted.created",
        "Interrupted while creating",
      );
    case "deleted":
      return t(
        "threadView.fileChange.interrupted.deleted",
        "Interrupted while deleting",
      );
    case "renamed":
      return t(
        "threadView.fileChange.interrupted.renamed",
        "Interrupted while renaming",
      );
    case "edited":
      return t(
        "threadView.fileChange.interrupted.edited",
        "Interrupted while editing",
      );
  }
}

export function formatFileChangePath({
  change,
  mode,
}: FormatFileChangePathArgs): string {
  const sourcePath = formatTimelinePath({ path: change.path, mode });
  if (!change.movePath) {
    return sourcePath;
  }
  if (getFileChangeAction(change) === "edited") {
    return formatTimelinePath({ path: change.movePath, mode });
  }
  return `${sourcePath} -> ${formatTimelinePath({
    path: change.movePath,
    mode,
  })}`;
}
