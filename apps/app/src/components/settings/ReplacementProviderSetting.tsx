import { useTranslation } from "@bb/i18n/react";
import {
  AUTOMATIC_REPLACEMENT_PROVIDER,
  BUILT_IN_REPLACEMENT_PROVIDER,
  effectiveReplacementPreference,
  findAutomaticReplacement,
  replacementProviderKey,
  type ExclusiveRule,
} from "@/lib/plugin-replacement-preference";
import { useBbPluginIds } from "@/lib/plugin-slots";
import {
  ChoiceDropdownSetting,
  type ChoiceDropdownOption,
} from "@bb/shared-ui/settings-choice-dropdown";

interface ReplacementProviderSlot {
  pluginId: string;
  id: string;
  title: string;
  description?: string;
}

export interface BuiltInChoice {
  title: string;
  description: string;
}

export function ReplacementProviderSetting({
  label,
  description,
  triggerAriaLabel,
  builtIn,
  rule,
  slots,
  value,
  onSelect,
}: {
  label: string;
  description: string | null;
  triggerAriaLabel: string;
  builtIn: BuiltInChoice | null;
  rule: ExclusiveRule;
  slots: readonly ReplacementProviderSlot[];
  value: string;
  onSelect: (value: string) => void;
}) {
  const { t } = useTranslation();
  const bbPluginIds = useBbPluginIds();
  const isBundled = (slot: ReplacementProviderSlot) =>
    bbPluginIds.has(slot.pluginId);
  const automaticProvider =
    rule.automatic === "ranked"
      ? findAutomaticReplacement(slots, bbPluginIds)
      : undefined;
  if (slots.length === 0) return null;
  const automaticOption: ChoiceDropdownOption =
    rule.automatic === "none"
      ? {
          key: AUTOMATIC_REPLACEMENT_PROVIDER,
          title: t(
            "settings.pluginChoices.replacement.notChosenTitle",
            "Not chosen",
          ),
          description: t(
            "settings.pluginChoices.replacement.notChosenDescription",
            "Shows a plugin picker in the message, with the directive text, until you pick a plugin.",
          ),
        }
      : {
          key: AUTOMATIC_REPLACEMENT_PROVIDER,
          title: t(
            "settings.pluginChoices.replacement.automaticTitle",
            "Automatic",
          ),
          description:
            automaticProvider === undefined
              ? t(
                  "settings.pluginChoices.replacement.chooses",
                  "Chooses {target}.",
                  { target: builtIn?.title ?? "bb" },
                )
              : t(
                  "settings.pluginChoices.replacement.choosesWithSource",
                  "Chooses {title} ({source}).",
                  {
                    title: automaticProvider.title,
                    source: isBundled(automaticProvider)
                      ? t("settings.pluginChoices.replacement.fromBb", "from bb")
                      : automaticProvider.pluginId,
                  },
                ),
        };
  const sharedTitles = new Set(
    slots
      .filter((slot, index) =>
        slots.some(
          (other, otherIndex) =>
            otherIndex !== index && other.title === slot.title,
        ),
      )
      .map((slot) => slot.title),
  );
  const titleOf = (slot: ReplacementProviderSlot) =>
    sharedTitles.has(slot.title)
      ? `${slot.title} (${slot.pluginId})`
      : slot.title;
  const optionFor = (slot: ReplacementProviderSlot): ChoiceDropdownOption =>
    isBundled(slot)
      ? {
          key: replacementProviderKey(slot),
          title: t(
            "settings.pluginChoices.replacement.titleFromBb",
            "{title} (from bb)",
            { title: titleOf(slot) },
          ),
          description:
            slot.description ??
            t(
              "settings.pluginChoices.replacement.fromPlugin",
              "From the {pluginId} plugin.",
              { pluginId: slot.pluginId },
            ),
        }
      : {
          key: replacementProviderKey(slot),
          title: titleOf(slot),
          description:
            slot.description === undefined
              ? t(
                  "settings.pluginChoices.replacement.fromPlugin",
                  "From the {pluginId} plugin.",
                  { pluginId: slot.pluginId },
                )
              : t(
                  "settings.pluginChoices.replacement.pluginWithDescription",
                  "{pluginId} plugin. {description}",
                  { pluginId: slot.pluginId, description: slot.description },
                ),
        };
  const options = [
    automaticOption,
    ...slots.filter((slot) => !isBundled(slot)).map(optionFor),
    ...slots.filter(isBundled).map(optionFor),
    ...(rule.builtin && builtIn !== null
      ? [{ key: BUILT_IN_REPLACEMENT_PROVIDER, ...builtIn }]
      : []),
  ];
  const effective = effectiveReplacementPreference(slots, value, rule);
  const selected =
    options.find((option) => option.key === effective) ?? automaticOption;

  return (
    <ChoiceDropdownSetting
      label={label}
      description={description}
      triggerAriaLabel={triggerAriaLabel}
      options={options}
      selected={selected}
      onSelect={onSelect}
    />
  );
}
