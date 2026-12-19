import type { TranslatorFn } from "@bb/i18n/react";

export interface RevealInFileManagerLabels {
  label: string;
  shortLabel: string;
}

export function getRevealInFileManagerLabels(
  translate: TranslatorFn,
  fileManagerLabel: string | null | undefined,
): RevealInFileManagerLabels {
  if (fileManagerLabel === "File Explorer") {
    return {
      label: translate(
        "panels.filePreview.revealInExplorer",
        "Reveal in File Explorer",
      ),
      shortLabel: translate(
        "panels.filePreview.revealShortExplorer",
        "Explorer",
      ),
    };
  }
  if (fileManagerLabel) {
    return {
      label: translate(
        "panels.filePreview.revealInFileManager",
        "Reveal in {name}",
        { name: fileManagerLabel },
      ),
      shortLabel: fileManagerLabel,
    };
  }
  return {
    label: translate("panels.filePreview.revealInFolder", "Reveal in folder"),
    shortLabel: translate("panels.filePreview.revealShortFolder", "Folder"),
  };
}
