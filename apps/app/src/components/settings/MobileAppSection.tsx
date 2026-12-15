import { useTranslation } from "@bb/i18n/react";
import { PluginMobileSettingsSections } from "@/components/plugin/PluginSettingsSections";
import { MobilePlatformIcon } from "@bb/shared-ui/mobile-platform-icon";
import { MobileServerAccess } from "./MachineAccessSettings";
import { mobileAppDownloads } from "@bb/domain";
import { buttonVariants } from "@bb/shared-ui/button";
import { SettingsSection } from "@bb/shared-ui/settings-section";
import { useMobileAppReleases } from "@/hooks/queries/system-settings-queries";
import { getNativeShell } from "@/lib/native-shell";

export function MobileAppSection() {
  const { locale, t } = useTranslation();
  const releases = useMobileAppReleases();
  const android = releases.data?.android;
  const handshake = getNativeShell()?.handshake;
  return (
    <>
      <div
        className="space-y-8"
        aria-label={t("settings.mobile.downloadsAria", "Mobile app downloads")}
        role="group"
      >
        <SettingsSection
          title={
            <span className="flex items-center gap-2">
              <MobilePlatformIcon platform="ios" />
              iOS
            </span>
          }
          description={t(
            "settings.mobile.ios.description",
            "Available through TestFlight.",
          )}
          bodyClassName="space-y-4"
        >
          <p className="text-sm text-subtle-foreground">
            {t("settings.mobile.ios.instructionsBefore", "Install")}{" "}
            <a
              href="https://apps.apple.com/app/testflight/id899247664"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              TestFlight
            </a>
            {t(
              "settings.mobile.ios.instructionsAfter",
              ", then join the bb beta to install the app on your iPhone.",
            )}
          </p>
          <a
            href={mobileAppDownloads.ios}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("settings.mobile.ios.button", "Join iOS TestFlight")}
          </a>
        </SettingsSection>
        <SettingsSection
          title={
            <span className="flex items-center gap-2">
              <MobilePlatformIcon platform="android" />
              Android
            </span>
          }
          description={t(
            "settings.mobile.android.description",
            "Direct download for Android phones.",
          )}
          bodyClassName="space-y-4"
        >
          <p className="text-sm text-subtle-foreground">
            {t(
              "settings.mobile.android.instructions",
              "Download the APK and open it on your phone to install. Allow installation from your browser if prompted.",
            )}
          </p>
          <p className="text-sm text-subtle-foreground">
            {t(
              "settings.mobile.android.googlePlayNote",
              "Google Play access is under review. For now, return here for updates.",
            )}
          </p>
          {android ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-subtle-foreground">
                {t("settings.mobile.android.versionLabel", "Version")}
              </dt>
              <dd>
                {t(
                  "settings.mobile.android.versionValue",
                  "{version} (build {code})",
                  { version: android.version, code: android.versionCode },
                )}
              </dd>
              <dt className="text-subtle-foreground">
                {t("settings.mobile.android.updatedLabel", "Updated")}
              </dt>
              <dd>
                <time dateTime={android.updatedAt}>
                  {new Date(android.updatedAt).toLocaleDateString(
                    locale === "ru" ? "ru-RU" : undefined,
                    {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    },
                  )}
                </time>
              </dd>
              <dt className="text-subtle-foreground">
                {t(
                  "settings.mobile.android.sizeLabel",
                  "Download size",
                )}
              </dt>
              <dd>
                {t("settings.mobile.android.sizeValue", "{size} MB", {
                  size: Math.ceil(android.size / 1024 / 1024),
                })}
              </dd>
            </dl>
          ) : (
            <p className="text-sm text-subtle-foreground" role="status">
              {releases.isPending
                ? t(
                    "settings.mobile.android.checkingRelease",
                    "Checking the latest release…",
                  )
                : t(
                    "settings.mobile.android.releaseUnavailable",
                    "Release details are unavailable. You can still download the APK.",
                  )}
            </p>
          )}
          <a
            href={mobileAppDownloads.android}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("settings.mobile.android.downloadButton", "Download Android APK")}
          </a>
        </SettingsSection>
      </div>
      {!handshake && (
        <MobileServerAccess
          renderPluginSettings={(pluginId) => (
            <PluginMobileSettingsSections pluginId={pluginId} />
          )}
        />
      )}
    </>
  );
}
