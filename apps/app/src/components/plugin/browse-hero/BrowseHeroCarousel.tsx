import { useMemo } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { IconName } from "@bb/shared-ui/icon";
import { PLUGINS_BROWSE_DESCRIPTION } from "@/components/plugin/plugins-collection-copy";
import { BROWSE_ARCHETYPES, CREATE_PLUGIN_PROMPT } from "@bb/client-core";
import {
  ShowcaseHeroCarousel,
  type ShowcaseHeroComposerConfig,
  type ShowcaseHeroCopy,
} from "@/components/showcase-hero/ShowcaseHeroCarousel";
import { MINI_APP_SCENES } from "./MiniAppScenes";

const PLUGIN_RAIL: readonly IconName[] = [
  "MessageSquare",
  "Folder",
  "ListTodo",
];

interface BrowseHeroCarouselProps {
  initialIndex?: number;
  autoplay?: boolean;
  composerDisabled?: boolean;
  openRequest?: React.ComponentProps<
    typeof ShowcaseHeroCarousel
  >["openRequest"];
  onComposingChange?: (composing: boolean) => void;
}

export function BrowseHeroCarousel({
  initialIndex = 0,
  autoplay = true,
  composerDisabled = false,
  openRequest = null,
  onComposingChange,
}: BrowseHeroCarouselProps) {
  const { t } = useTranslation();
  const copy = useMemo<ShowcaseHeroCopy>(
    () => ({
      ariaLabel: t(
        "pluginsUi.browseHero.ariaLabel",
        "What you can build with bb plugins",
      ),
      headlineLead: t("pluginsUi.browseHero.headlineLead", "Turn bb into"),
      composingNoun: t(
        "pluginsUi.browseHero.composingNoun",
        "whatever you need",
      ),
      description: t(
        "pluginsUi.collection.browseDescription",
        PLUGINS_BROWSE_DESCRIPTION,
      ),
      tablistLabel: t("pluginsUi.browseHero.tablistLabel", "Plugin examples"),
      frameTitlePrefix: "bb — ",
      frameBadge: t("pluginsUi.browseHero.frameBadge", "Plugin"),
    }),
    [t],
  );
  const composer = useMemo<ShowcaseHeroComposerConfig>(
    () => ({
      promptPrefix: CREATE_PLUGIN_PROMPT,
      placeholder: t(
        "pluginsUi.browseHero.composerPlaceholder",
        "Describe the plugin you want to build…",
      ),
      draftKey: "plugins-browse-hero",
    }),
    [t],
  );
  return (
    <ShowcaseHeroCarousel
      archetypes={BROWSE_ARCHETYPES}
      scenes={MINI_APP_SCENES}
      copy={copy}
      composer={composer}
      rail={PLUGIN_RAIL}
      initialIndex={initialIndex}
      autoplay={autoplay}
      composerDisabled={composerDisabled}
      openRequest={openRequest}
      onComposingChange={onComposingChange}
    />
  );
}
