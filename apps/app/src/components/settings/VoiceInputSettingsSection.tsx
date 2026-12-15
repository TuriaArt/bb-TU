import { useState, type ReactNode } from "react";
import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { Icon } from "@bb/shared-ui/icon";
import { Popover, PopoverTrigger } from "@bb/shared-ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@bb/shared-ui/tooltip";
import {
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import {
  useAudioInputDevices,
  type AudioInputDeviceOption,
} from "@/hooks/useAudioInputDevices";
import {
  useAudioInputDevicePreferenceValue,
  type PreferredAudioInputDeviceId,
} from "@/lib/audio-input-device-preference";
import { MicrophonePreferencesSplit } from "@/components/promptbox/MicrophonePreferencesSplit";
import { MicrophonePreferencesPopoverContent } from "@/components/promptbox/MicrophonePreferencesPopoverContent";
import { SETTINGS_DROPDOWN_TRIGGER_CLASS } from "./settings-dropdown";
import { WhisperApiSettingsCard } from "./WhisperApiSettingsCard";

interface VoiceInputSettingsSectionContentProps {
  devices: readonly AudioInputDeviceOption[];
  errorMessage: string | null;
  isLoading: boolean;
  isSupported: boolean;
  onRefresh: (requestPermission: boolean) => void;
  preferredDeviceId: PreferredAudioInputDeviceId;
}

function selectedMicrophoneLabel({
  devices,
  isSupported,
  preferredDeviceId,
  t,
}: {
  devices: readonly AudioInputDeviceOption[];
  isSupported: boolean;
  preferredDeviceId: PreferredAudioInputDeviceId;
  t: TranslatorFn;
}): string {
  if (!isSupported) {
    return t("settings.voice.unsupported", "Unsupported");
  }
  const systemDefaultLabel = t(
    "settings.voice.systemDefault",
    "System default",
  );
  if (preferredDeviceId === null) {
    return systemDefaultLabel;
  }
  return (
    devices.find((device) => device.deviceId === preferredDeviceId)?.label ??
    systemDefaultLabel
  );
}

function microphoneSettingDescription({
  devices,
  errorMessage,
  isLoading,
  isSupported,
  preferredDeviceId,
  onRequestAccess,
  t,
}: {
  devices: readonly AudioInputDeviceOption[];
  onRequestAccess: () => void;
  errorMessage: string | null;
  isLoading: boolean;
  isSupported: boolean;
  preferredDeviceId: PreferredAudioInputDeviceId;
  t: TranslatorFn;
}): ReactNode {
  if (!isSupported) {
    return t(
      "settings.voice.unsupportedDescription",
      "This browser does not expose microphone devices.",
    );
  }
  if (isLoading) {
    return t("settings.voice.loadingDescription", "Loading microphones.");
  }
  if (errorMessage !== null) {
    return errorMessage;
  }
  if (devices.length === 0) {
    return (
      <>
        <button
          type="button"
          className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          onClick={onRequestAccess}
        >
          {t("settings.voice.checkAccessLink", "Check microphone access")}
        </button>{" "}
        {t(
          "settings.voice.checkAccessSuffix",
          "to see available devices.",
        )}
      </>
    );
  }
  if (
    preferredDeviceId !== null &&
    devices.every((device) => device.deviceId !== preferredDeviceId)
  ) {
    return t(
      "settings.voice.disconnectedDescription",
      "Preferred microphone is disconnected. Using another input until it reconnects.",
    );
  }
  return t("settings.voice.defaultDescription", "Used for prompt voice input.");
}

export function VoiceInputSettingsSectionContent({
  devices,
  errorMessage,
  isLoading,
  isSupported,
  onRefresh,
  preferredDeviceId,
}: VoiceInputSettingsSectionContentProps) {
  const { t } = useTranslation();
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const triggerLabel = selectedMicrophoneLabel({
    devices,
    isSupported,
    preferredDeviceId,
    t,
  });
  const microphoneLabel = t("settings.voice.microphoneLabel", "Microphone");
  const loadAria = t("settings.voice.loadAria", "Load microphones");

  return (
    <SettingsSection
      title={t("settings.voice.title", "Voice input")}
      actionPlacement="inline"
      action={
        <Tooltip delayDuration={300} disableHoverableContent>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              disabled={!isSupported || isLoading}
              onClick={() => onRefresh(true)}
              aria-label={
                isLoading
                  ? t("settings.voice.loadingAria", "Loading microphones")
                  : loadAria
              }
            >
              <ActivityMotion
                motion="spin"
                active={isLoading}
                icon="RotateCcw"
                iconClassName="size-3.5"
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{loadAria}</TooltipContent>
        </Tooltip>
      }
    >
      <SettingsWithControl
        label={microphoneLabel}
        description={microphoneSettingDescription({
          onRequestAccess: () => onRefresh(true),
          devices,
          errorMessage,
          isLoading,
          isSupported,
          preferredDeviceId,
          t,
        })}
      >
        <Popover
          open={preferencesOpen}
          onOpenChange={(open) => {
            setPreferencesOpen(open);
            onRefresh(false);
          }}
        >
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
              {...MicrophonePreferencesSplit.intentProps}
              aria-label={microphoneLabel}
              disabled={!isSupported}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon name="Mic" className="size-3.5 shrink-0" />
                <span className="min-w-0 truncate">{triggerLabel}</span>
              </span>
              <Icon
                name="ChevronDown"
                className="size-3.5 text-muted-foreground"
              />
            </Button>
          </PopoverTrigger>
          <MicrophonePreferencesPopoverContent
            open={preferencesOpen}
            onClose={() => setPreferencesOpen(false)}
            warning={null}
            align="end"
            side="bottom"
          />
        </Popover>
      </SettingsWithControl>
      <WhisperApiSettingsCard />
    </SettingsSection>
  );
}

export function VoiceInputSettingsSection() {
  const preferredDeviceId = useAudioInputDevicePreferenceValue();
  const { devices, errorMessage, isLoading, isSupported, refresh } =
    useAudioInputDevices();

  return (
    <VoiceInputSettingsSectionContent
      devices={devices}
      errorMessage={errorMessage}
      isLoading={isLoading}
      isSupported={isSupported}
      onRefresh={(requestPermission) => {
        void refresh({ requestPermission });
      }}
      preferredDeviceId={preferredDeviceId}
    />
  );
}
