import { useEffect, useState } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { BbDesktopAppIcon } from "@bb/desktop-contract";
import { cn } from "@bb/shared-ui/lib/utils";
import { Icon } from "@bb/shared-ui/icon";
import { SettingsWithControl } from "@bb/shared-ui/settings-section";
import { getBbDesktopInfo } from "@/lib/bb-desktop";

const APP_ICON_OPTIONS = [
  {
    id: "classic",
    labelKey: "settings.appearance.appIcon.classic",
    defaultLabel: "Classic",
    previewSrc: "/app-icons/classic.png",
  },
  {
    id: "prism",
    labelKey: "settings.appearance.appIcon.prism",
    defaultLabel: "Prism",
    previewSrc: "/app-icons/prism.png",
  },
  {
    id: "diamond",
    labelKey: "settings.appearance.appIcon.diamond",
    defaultLabel: "Diamond",
    previewSrc: "/app-icons/diamond.png",
  },
] as const satisfies readonly {
  id: BbDesktopAppIcon;
  labelKey:
    | "settings.appearance.appIcon.classic"
    | "settings.appearance.appIcon.prism"
    | "settings.appearance.appIcon.diamond";
  defaultLabel: string;
  previewSrc: string;
}[];

function getDesktopAppIconApi() {
  if (typeof window === "undefined") {
    return null;
  }
  const api = window.bbDesktop;
  if (
    typeof api?.getAppIcon !== "function" ||
    typeof api?.setAppIcon !== "function"
  ) {
    return null;
  }
  return api;
}

function getFallbackIcon(): BbDesktopAppIcon {
  const info = getBbDesktopInfo();
  return info?.platform === "windows" ? "prism" : "classic";
}

export function AppIconSettingsControl() {
  const { t } = useTranslation();
  const desktopApi = getDesktopAppIconApi();
  const [selectedIcon, setSelectedIcon] = useState<BbDesktopAppIcon>(
    getFallbackIcon,
  );
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (desktopApi?.getAppIcon === undefined) {
      return;
    }
    let cancelled = false;
    void desktopApi.getAppIcon().then((icon) => {
      if (!cancelled && icon !== null) {
        setSelectedIcon(icon);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [desktopApi]);

  if (desktopApi === null) {
    return null;
  }

  const desktopInfo = getBbDesktopInfo();
  const description =
    desktopInfo?.platform === "windows"
      ? t(
          "settings.appearance.appIcon.descriptionWindows",
          "Changes the app icon in the taskbar, Desktop shortcut, and Start Menu.",
        )
      : t(
          "settings.appearance.appIcon.descriptionMac",
          "Changes the GG icon in the Dock immediately.",
        );

  const handleSelect = async (icon: BbDesktopAppIcon) => {
    if (isUpdating || icon === selectedIcon || !desktopApi.setAppIcon) {
      return;
    }
    const previous = selectedIcon;
    setSelectedIcon(icon);
    setIsUpdating(true);
    let ok = false;
    try {
      ok = await desktopApi.setAppIcon(icon);
    } catch {
      ok = false;
    }
    if (!ok) {
      setSelectedIcon(previous);
    }
    setIsUpdating(false);
  };

  return (
    <SettingsWithControl
      label={t("settings.appearance.appIcon.label", "App icon")}
      description={description}
    >
      <div
        role="radiogroup"
        aria-label={t("settings.appearance.appIcon.label", "App icon")}
        className="flex flex-wrap items-center gap-2.5"
      >
        {APP_ICON_OPTIONS.map((option) => {
          const isSelected = selectedIcon === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={isUpdating}
              onClick={() => void handleSelect(option.id)}
              className={cn(
                "group relative flex w-[84px] cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                isSelected
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card/60 text-muted-foreground hover:border-border-strong hover:bg-state-hover hover:text-foreground",
              )}
            >
              <div className="relative flex size-12 items-center justify-center rounded-lg bg-muted/40 p-1">
                <img
                  src={option.previewSrc}
                  alt={t(option.labelKey, option.defaultLabel)}
                  className="size-full object-contain"
                  draggable={false}
                />
              </div>
              <span className="w-full truncate text-[11px] font-medium leading-tight">
                {t(option.labelKey, option.defaultLabel)}
              </span>
              {isSelected ? (
                <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Icon name="Check" className="size-2.5" aria-hidden />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </SettingsWithControl>
  );
}
