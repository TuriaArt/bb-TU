import { useTranslation } from "@bb/i18n/react";
import { TooltipProvider } from "@bb/shared-ui/tooltip";
import { ShowcaseExampleCard } from "@/components/showcase-hero/ShowcaseArchetypeCards";
import {
  BROWSE_ARCHETYPES,
  UTILITY_EXAMPLES,
  briefPrompt,
} from "@bb/client-core";

export function BrowseArchetypeCards({
  onCreate,
}: {
  onCreate: (prompt: string) => void;
}) {
  const { t } = useTranslation();
  const archetypes = BROWSE_ARCHETYPES;
  const utilityExamples = UTILITY_EXAMPLES;
  return (
    <TooltipProvider delayDuration={250}>
      <section>
        <h3 className="text-xs font-medium text-subtle-foreground">
          {t("pluginsUi.browseHero.startFromExample", "Start from an example")}
        </h3>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-2">
          {archetypes.map((archetype) => (
            <ShowcaseExampleCard
              key={archetype.id}
              icon={archetype.icon}
              title={archetype.title}
              description={archetype.hook}
              accentToken={archetype.accentToken}
              onClick={() => onCreate(briefPrompt(archetype))}
            />
          ))}
        </div>
        <h4 className="mt-5 text-2xs font-medium text-subtle-foreground">
          {t(
            "pluginsUi.browseHero.exploreCapabilities",
            "Explore plugin capabilities",
          )}
        </h4>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-2">
          {utilityExamples.map((example) => (
            <ShowcaseExampleCard
              key={example.id}
              icon={example.icon}
              title={example.label}
              description={example.brief}
              tooltip={briefPrompt(example)}
              onClick={() => onCreate(briefPrompt(example))}
            />
          ))}
        </div>
      </section>
    </TooltipProvider>
  );
}
