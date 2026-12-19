export interface PluginRevealLabels {
  label: string;
  shortLabel: string;
}

export function getRevealLabels(
  fileManagerLabel: string | null | undefined,
): PluginRevealLabels {
  const isRu =
    typeof document !== "undefined" &&
    document.documentElement.lang.toLowerCase().startsWith("ru");
  if (fileManagerLabel === "File Explorer") {
    return {
      label: isRu ? "Показать в Проводнике" : "Reveal in File Explorer",
      shortLabel: isRu ? "Проводник" : "Explorer",
    };
  }
  if (fileManagerLabel) {
    return {
      label: isRu
        ? `Показать в ${fileManagerLabel}`
        : `Reveal in ${fileManagerLabel}`,
      shortLabel: fileManagerLabel,
    };
  }
  return {
    label: isRu ? "Показать в папке" : "Reveal in folder",
    shortLabel: isRu ? "Папка" : "Folder",
  };
}
