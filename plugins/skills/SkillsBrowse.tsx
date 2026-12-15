import { useState, type ReactNode } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { SkillSummary } from "@bb/server-contract";
import { ResourceInfiniteScrollSentinel } from "@bb/shared-ui/resource-pagination";
import { Skeleton } from "@bb/shared-ui/skeleton";
import {
  ResourceBrowseCard,
  ResourceBrowseGrid,
  ResourceCardStat,
  ResourceCollectionViewport,
  ResourceInstallControl,
  ResourceListState,
  ResourceOverflowMenu,
  ResourceToolbar,
  TOOLS_PAGE_BAND_CLASSES,
} from "@bb/shared-ui/resource-list";
import {
  formatInstallCount,
  formatRegistrySource,
  REGISTRY_PAGE_SIZE,
} from "./skills-registry";
import type { RegistrySkill, RegistrySkillDetail } from "./skills-registry";
import { cn } from "@bb/shared-ui/lib/utils";
import { SkillFile } from "./skill-file";
import { SkillDetailView } from "./SkillDetailView";

function RegistrySkillActions({
  skillName,
  onFork,
  presentation = "label",
}: {
  skillName: string;
  onFork: () => void;
  presentation?: "label" | "icon";
}) {
  const { t } = useTranslation();
  return (
    <ResourceInstallControl
      accessibleLabel={t(
        "tools.skillsBrowse.forkAriaLabel",
        "Fork {name} into a new bb skill",
        { name: skillName },
      )}
      label={t("tools.skillsBrowse.forkLabel", "Fork")}
      icon="Fork"
      presentation={presentation}
      tooltip={t("tools.skillsBrowse.forkTooltip", "Fork {name}", {
        name: skillName,
      })}
      onAction={onFork}
    />
  );
}

function RegistrySkillSocialProof({
  skill,
  installsKnown,
}: {
  skill: RegistrySkill;
  installsKnown: boolean;
}) {
  const { t } = useTranslation();
  const installs = formatInstallCount(skill.installs);
  const stars = skill.stars !== null ? formatInstallCount(skill.stars) : null;
  return (
    <span className="inline-flex flex-nowrap items-center gap-1 text-2xs leading-none">
      {installsKnown ? (
        <ResourceCardStat
          icon="Download"
          iconClassName="text-success"
          accessibleLabel={t(
            "tools.skillsBrowse.installsCount",
            "{count} installs",
            { count: installs },
          )}
        >
          {installs}
        </ResourceCardStat>
      ) : null}
      {stars !== null ? (
        <ResourceCardStat
          icon="Star"
          iconClassName="fill-attention/20 text-attention"
          accessibleLabel={t("tools.skillsBrowse.starsCount", "{count} stars", {
            count: stars,
          })}
        >
          {stars}
        </ResourceCardStat>
      ) : null}
    </span>
  );
}

function RegistrySkillSourceItem({
  skill,
  installsKnown,
  onFork,
  onSelect,
}: {
  skill: RegistrySkill;
  installsKnown: boolean;
  onFork: (skill: RegistrySkill) => void;
  onSelect: (skill: RegistrySkill) => void;
}) {
  const { t } = useTranslation();
  return (
    <ResourceBrowseCard
      title={skill.name}
      byline={t("tools.skillsBrowse.byAuthor", "by {source}", {
        source: formatRegistrySource(skill.source),
      })}
      description={skill.summary ?? undefined}
      openLabel={t("tools.skillsBrowse.viewDetails", "View details for {name}", {
        name: skill.name,
      })}
      onOpen={() => onSelect(skill)}
      headerAction={
        <RegistrySkillActions
          skillName={skill.name}
          onFork={() => onFork(skill)}
          presentation="icon"
        />
      }
      footerMeta={
        <RegistrySkillSocialProof skill={skill} installsKnown={installsKnown} />
      }
    />
  );
}

function RegistrySkillCardSkeleton({ skillName }: { skillName?: string }) {
  const { t } = useTranslation();
  const loadingLabel =
    skillName === undefined
      ? undefined
      : t("tools.skillsBrowse.loadingSkill", "Loading {name}", {
          name: skillName,
        });
  return (
    <div
      {...(loadingLabel === undefined
        ? { "aria-hidden": true }
        : { role: "status", "aria-label": loadingLabel })}
      className="grid min-h-28 w-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_1fr_auto] gap-2 rounded-lg border border-border bg-card p-3"
    >
      {loadingLabel === undefined ? null : (
        <span className="sr-only">{loadingLabel}</span>
      )}
      <Skeleton className="h-3.5 w-32 max-w-full self-center" />
      <Skeleton className="size-7 rounded-md" />
      <span className="col-span-2 row-start-2 space-y-1.5 self-center">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </span>
      <Skeleton className="h-3 w-28 max-w-full self-end" />
      <Skeleton className="h-3 w-20 self-end justify-self-end" />
    </div>
  );
}

export function RegistrySkillsBrowsePage({
  skills,
  pendingSkillIds,
  unknownInstallSkillIds,
  isLoading,
  loadingMore,
  hasMore,
  hasError,
  query,
  action,
  onRetry,
  onQueryChange,
  onLoadMore,
  onFork,
  onSelect,
}: {
  skills: readonly RegistrySkill[];
  pendingSkillIds: ReadonlySet<string>;
  unknownInstallSkillIds: ReadonlySet<string>;
  isLoading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  hasError: boolean;
  query: string;
  action?: ReactNode;
  onRetry?: () => void;
  onQueryChange: (query: string) => void;
  onLoadMore: () => void;
  onFork: (skill: RegistrySkill) => void;
  onSelect: (skill: RegistrySkill) => void;
}) {
  const { t } = useTranslation();
  return (
    <ResourceCollectionViewport
      scrollId="skills-browse-results"
      bandClassName={TOOLS_PAGE_BAND_CLASSES}
      toolbar={
        <ResourceToolbar
          searchValue={query}
          searchPlaceholder={t(
            "tools.skillsBrowse.searchPlaceholder",
            "Search skills",
          )}
          onSearchChange={onQueryChange}
          action={action}
        />
      }
    >
      <div className={cn("space-y-4", TOOLS_PAGE_BAND_CLASSES)}>
        {hasError && skills.length === 0 ? (
          <ResourceListState
            state="error"
            message={t(
              "tools.skillsBrowse.loadError",
              "Couldn't load skills.sh.",
            )}
            onRetry={onRetry}
          />
        ) : isLoading ? (
          <ResourceBrowseGrid>
            <span role="status" className="sr-only">
              {t(
                "tools.skillsBrowse.loadingList",
                "Loading skills.sh skills",
              )}
            </span>
            {Array.from({ length: REGISTRY_PAGE_SIZE }, (_, index) => (
              <RegistrySkillCardSkeleton key={index} />
            ))}
          </ResourceBrowseGrid>
        ) : skills.length === 0 ? (
          <ResourceListState
            state="empty"
            message={
              query.trim().length === 0
                ? t(
                    "tools.skillsBrowse.emptyList",
                    "No skills.sh resources available.",
                  )
                : t(
                    "tools.skillsBrowse.emptySearch",
                    'No skills.sh resources match "{query}"',
                    { query },
                  )
            }
          />
        ) : (
          <>
            <ResourceBrowseGrid>
              {skills.map((skill) =>
                pendingSkillIds.has(skill.id) ? (
                  <RegistrySkillCardSkeleton
                    key={skill.id}
                    skillName={skill.name}
                  />
                ) : (
                  <RegistrySkillSourceItem
                    key={skill.id}
                    skill={skill}
                    installsKnown={!unknownInstallSkillIds.has(skill.id)}
                    onFork={onFork}
                    onSelect={onSelect}
                  />
                ),
              )}
            </ResourceBrowseGrid>
            {hasError ? (
              <ResourceListState
                state="error"
                message={t(
                  "tools.skillsBrowse.loadMoreError",
                  "Couldn't load more from skills.sh.",
                )}
                onRetry={onRetry}
              />
            ) : null}
          </>
        )}
        {hasError || isLoading ? null : (
          <ResourceInfiniteScrollSentinel
            itemCount={skills.length}
            hasMore={hasMore}
            loading={loadingMore}
            onLoadMore={onLoadMore}
          />
        )}
      </div>
    </ResourceCollectionViewport>
  );
}

export function RegistrySkillDetailView({
  skill,
  detail,
  localSkill,
  localPath,
  onRetry,
  onFork,
  onEditLocalSkill,
}: {
  skill: RegistrySkill;
  detail: RegistrySkillDetail;
  localSkill: SkillSummary | null;
  localPath: string | null;
  onRetry: () => void;
  onFork: (skill: RegistrySkill) => void;
  onEditLocalSkill: (skill: SkillSummary) => void;
}) {
  const { t } = useTranslation();
  const [selectedPath, setSelectedPath] = useState("SKILL.md");
  const [selectedPathSkillId, setSelectedPathSkillId] = useState(skill.id);
  if (selectedPathSkillId !== skill.id) {
    setSelectedPathSkillId(skill.id);
    setSelectedPath("SKILL.md");
  }
  const files = detail?.files ?? [];
  const selectedFile =
    files.find((file) => file.path === selectedPath) ?? files[0] ?? null;
  const path = localPath ?? `skills.sh/${skill.source}/${skill.skillId}`;
  return (
    <SkillDetailView
      title={skill.name}
      path={path}
      pathHref={localPath === null ? skill.url : undefined}
      headerActions={
        <RegistrySkillActions
          skillName={skill.name}
          onFork={() => onFork(skill)}
        />
      }
      overflowMenu={
        localSkill !== null && localPath !== null ? (
          <SkillFile path={localPath}>
            {({ canOpen, open }) => (
              <ResourceOverflowMenu
                label={t("tools.pluginDetail.actionsAriaLabel", "{name} actions", {
                  name: skill.name,
                })}
                items={[
                  {
                    label: t("tools.pluginDetail.edit", "Edit"),
                    icon: "Edit",
                    onSelect: () => onEditLocalSkill(localSkill),
                  },
                  {
                    label: t("tools.pluginDetail.openSource", "Open source"),
                    icon: "ExternalLink",
                    disabled: !canOpen,
                    disabledReason: canOpen
                      ? undefined
                      : t(
                          "tools.pluginDetail.noEditorConfigured",
                          "No editor configured",
                        ),
                    onSelect: open,
                  },
                ]}
              />
            )}
          </SkillFile>
        ) : undefined
      }
      files={files.map((file) => file.path)}
      selectedPath={selectedFile?.path ?? selectedPath}
      onSelectFile={setSelectedPath}
      contentState={
        selectedFile
          ? { kind: "ready", content: selectedFile.contents }
          : {
              kind: "error",
              message: t(
                "tools.skillsBrowse.missingSkillMd",
                "The source does not include SKILL.md content.",
              ),
              onRetry,
            }
      }
    />
  );
}
