import { useTranslation } from "@bb/i18n/react";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useProfiles } from "@/app-shell";
import { describeError } from "@/lib/describe-error";
import { haptic } from "@/lib/haptics";
import type { ServerProfile } from "@/lib/profiles";
import {
  ActionSheet,
  confirmDestructive,
  GroupedRow,
  Icon,
  toast,
  useSheet,
  type ActionSheetAction,
} from "@/ui";
import { addServerHref, connectEnrollHref } from "../shell/hrefs";
import { GroupedScreen } from "./GroupedScreen";
import {
  HeaderIconButton,
  ICON_ROW_SEPARATOR_INSET,
  SettingsSection,
} from "./SettingsRows";

const IS_IOS = process.env.EXPO_OS === "ios";

export function ServersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { tokens } = useTheme();
  const { profiles, activeProfile, setActiveProfile, removeProfile } =
    useProfiles();
  const menu = useSheet();
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [target, setTarget] = useState<ServerProfile | null>(null);

  const addServer = () => router.push("/settings/servers/add");

  const activate = (profile: ServerProfile) => {
    if (profile.id === activeProfile?.id) return;
    setActiveProfile(profile.id).catch((error: unknown) => {
      toast.error(t("mobile.servers.switchError", "Could not switch server"), {
        description: describeError(error),
      });
    });
  };

  const remove = (profile: ServerProfile) => {
    removeProfile(profile.id)
      .then(() =>
        toast.success(
          t("mobile.servers.removedToast", "Removed {label}", {
            label: profile.label,
          }),
        ),
      )
      .catch((error: unknown) => {
        toast.error(
          t("mobile.servers.removeError", "Could not remove server"),
          {
            description: describeError(error),
          },
        );
      });
  };

  const confirmRemove = (profile: ServerProfile) =>
    confirmDestructive({
      title: t("mobile.servers.removeConfirmTitle", "Remove {label}?", {
        label: profile.label,
      }),
      message:
        profile.mode === "connect"
          ? t(
              "mobile.servers.removeConfirmConnect",
              "The app forgets this server and its device credential. The phone stays listed under Devices in the getbb.app dashboard until you remove it there.",
            )
          : t(
              "mobile.servers.removeConfirmDirect",
              "The app forgets this server. Nothing on the server changes.",
            ),
      actionLabel: t("mobile.common.remove", "Remove"),
      onConfirm: () => remove(profile),
    });

  const actionsFor = (profile: ServerProfile): ActionSheetAction[] => [
    ...(IS_IOS || profile.id !== activeProfile?.id
      ? [
          {
            key: "activate",
            label: t("mobile.servers.useThis", "Use this server"),
            icon: "Check" as const,
            disabled: profile.id === activeProfile?.id,
            onPress: () => activate(profile),
          },
        ]
      : []),
    {
      key: "reauth",
      label: t("mobile.banner.signInAgain", "Sign in again"),
      icon: "Lock" as const,
      onPress: () => {
        router.push(
          profile.mode === "connect"
            ? connectEnrollHref({ profileId: profile.id })
            : addServerHref({ profileId: profile.id }),
        );
      },
    },
    {
      key: "remove",
      label: t("mobile.common.remove", "Remove"),
      icon: "Trash2",
      destructive: true,
      dismissOnPress: IS_IOS,
      onPress: () => {
        if (IS_IOS) confirmRemove(profile);
        else setConfirmingRemoval(true);
      },
    },
  ];

  const openMenu = (profile: ServerProfile) => {
    haptic("impact-heavy");
    setTarget(profile);
    menu.present();
  };

  const addServerLabel = t("mobile.nav.addServer", "Add server");
  const connectLabel = t("mobile.nav.connect", "bb connect");
  const directLabel = t("mobile.servers.modeDirect", "Direct");

  return (
    <>
      {IS_IOS ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon="plus"
            accessibilityLabel={addServerLabel}
            onPress={addServer}
          />
        </Stack.Toolbar>
      ) : (
        <Stack.Screen
          options={{
            headerRight: () => (
              <HeaderIconButton
                icon="Plus"
                accessibilityLabel={addServerLabel}
                onPress={addServer}
                testID="servers-add"
              />
            ),
          }}
        />
      )}
      <GroupedScreen testID="servers-screen">
        {profiles.length === 0 ? (
          <SettingsSection
            footnote={t(
              "mobile.servers.emptyFootnote",
              "No servers saved yet. Pair through getbb.app or enter a direct URL.",
            )}
          >
            <GroupedRow
              title={addServerLabel}
              leading="Plus"
              leadingTone="primary"
              onPress={addServer}
            />
          </SettingsSection>
        ) : (
          <SettingsSection
            title={t("mobile.servers.savedTitle", "Saved servers")}
            separatorInset={ICON_ROW_SEPARATOR_INSET}
            footnote={
              IS_IOS
                ? t(
                    "mobile.servers.footnoteIos",
                    "Tap a server to make it active.",
                  )
                : t(
                    "mobile.servers.footnoteAndroid",
                    "Tap a server to make it active. Long-press for more.",
                  )
            }
          >
            {profiles.map((profile) => {
              const modeLabel =
                profile.mode === "connect" ? connectLabel : directLabel;
              return (
                <GroupedRow
                  key={profile.id}
                  title={profile.label}
                  subtitle={
                    IS_IOS
                      ? profile.mode === "connect"
                        ? `@${profile.handle} · ${profile.serverUrl}`
                        : profile.serverUrl
                      : profile.serverUrl
                          .replace(/^https?:\/\//, "")
                          .replace(/\/$/, "")
                  }
                  leading={profile.mode === "connect" ? "Globe" : "Laptop"}
                  value={IS_IOS ? modeLabel : undefined}
                  selected={profile.id === activeProfile?.id}
                  accessibilityLabel={`${profile.label}, ${modeLabel}, ${profile.serverUrl}`}
                  trailing={
                    IS_IOS ? (
                      profile.id === activeProfile?.id ? (
                        "checkmark"
                      ) : undefined
                    ) : (
                      <View className="h-6 w-6 items-center justify-center">
                        {profile.id === activeProfile?.id ? (
                          <Icon
                            name="CircleCheckFilled"
                            size={20}
                            color={tokens.success}
                          />
                        ) : null}
                      </View>
                    )
                  }
                  onPress={() => activate(profile)}
                  onLongPress={() => openMenu(profile)}
                  testID={`server-row-${profile.id}`}
                />
              );
            })}
          </SettingsSection>
        )}
      </GroupedScreen>

      <ActionSheet
        controller={menu}
        cancelLabel={
          IS_IOS || confirmingRemoval
            ? t("mobile.common.cancel", "Cancel")
            : null
        }
        status={
          !IS_IOS && !confirmingRemoval && target?.id === activeProfile?.id
            ? t("mobile.servers.current", "Current")
            : undefined
        }
        presentation={confirmingRemoval ? "prompt" : "menu"}
        title={
          confirmingRemoval
            ? t("mobile.servers.removeConfirmTitle", "Remove {label}?", {
                label: target?.label ?? "",
              })
            : target?.label
        }
        message={
          confirmingRemoval
            ? target?.mode === "connect"
              ? t(
                  "mobile.servers.removePromptConnect",
                  "This removes the server and its device credential from this phone. Remove the phone separately in getbb.app → Devices.",
                )
              : t(
                  "mobile.servers.removePromptDirect",
                  "This removes the server from this phone. Nothing on the server changes.",
                )
            : target?.serverUrl
        }
        actions={
          target
            ? confirmingRemoval
              ? [
                  {
                    key: "confirm-remove",
                    label: t("mobile.servers.removeServer", "Remove server"),
                    icon: "Trash2",
                    destructive: true,
                    onPress: () => remove(target),
                  },
                ]
              : actionsFor(target)
            : []
        }
        onDismiss={() => setConfirmingRemoval(false)}
      />
    </>
  );
}
