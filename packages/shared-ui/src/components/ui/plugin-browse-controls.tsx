import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { t as translate } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { Icon, type IconName } from "./icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "../../lib/utils";
import {
  ResourceControlButton,
  ResourceMultiSelectMenu,
  ResourceMultiSelectMenuItems,
  ResourceSortMenu,
  ResourceSortMenuItems,
  ResourceToolbar,
  type ResourceOption,
} from "./resource-list";
import { useLatestRef } from "../../hooks/useLatestRef";
import { useScrollOverflowState } from "./use-scroll-overflow-state";
import type {
  PluginBrowseSort,
  PluginBrowseCategoryOption,
  PluginBrowseSortDirection,
} from "../../lib/plugin-browse";

const PLUGIN_BROWSE_SORTS = [
  "name",
  "recently-added",
  "most-installed",
] as const satisfies readonly PluginBrowseSort[];

function getPluginBrowseSortLabels(): Record<PluginBrowseSort, string> {
  return {
    name: translate("pluginsUi.browseControls.sort.name", "Name"),
    "recently-added": translate(
      "pluginsUi.browseControls.sort.published",
      "Published",
    ),
    "most-installed": translate(
      "pluginsUi.browseControls.sort.installs",
      "Installs",
    ),
  };
}

const PLUGIN_BROWSE_SORT_ICONS: Record<
  PluginBrowseSort,
  Record<PluginBrowseSortDirection, IconName>
> = {
  name: { asc: "SortingAZ02", desc: "SortingZA01" },
  "recently-added": { asc: "ClockArrowUp", desc: "ClockArrowDown" },
  "most-installed": { asc: "SortingOneNine", desc: "SortingNineOne" },
};

function getPluginBrowseSortDirections(): Record<
  PluginBrowseSort,
  Record<PluginBrowseSortDirection, string>
> {
  return {
    name: {
      asc: translate("pluginsUi.browseControls.dir.nameAsc", "A–Z"),
      desc: translate("pluginsUi.browseControls.dir.nameDesc", "Z–A"),
    },
    "recently-added": {
      asc: translate("pluginsUi.browseControls.dir.oldest", "Oldest first"),
      desc: translate("pluginsUi.browseControls.dir.newest", "Newest first"),
    },
    "most-installed": {
      asc: translate("pluginsUi.browseControls.dir.fewest", "Fewest first"),
      desc: translate("pluginsUi.browseControls.dir.most", "Most first"),
    },
  };
}

export function pluginBrowseSortOptions(
  hasInstallCounts: boolean,
  selected: PluginBrowseSort | null = null,
  direction: PluginBrowseSortDirection = "asc",
) {
  const sortLabels = getPluginBrowseSortLabels();
  return PLUGIN_BROWSE_SORTS.map((sort) => {
    const optionDirection =
      sort === selected ? direction : sort === "name" ? "asc" : "desc";
    return {
      id: sort,
      label: sortLabels[sort],
      leading: (
        <Icon
          name={PLUGIN_BROWSE_SORT_ICONS[sort][optionDirection]}
          className="size-4"
        />
      ),
      disabled: sort === "most-installed" && !hasInstallCounts,
    };
  });
}

export function PluginCollectionToolbar({
  query,
  selectedCategories,
  categoryOptions,
  showCategoryFilter = true,
  sort,
  sortDirection,
  installsKnown,
  changeSearchParams,
  searchPlaceholder,
  action,
  sourceFilter,
}: {
  searchPlaceholder?: string;
  action?: ReactNode;
  sourceFilter?: {
    options: readonly ResourceOption[];
    selectedValues: readonly string[];
    onChange: (values: string[]) => void;
  };
  query: string;
  selectedCategories: readonly string[];
  categoryOptions: readonly PluginBrowseCategoryOption[];
  showCategoryFilter?: boolean;
  sort: PluginBrowseSort | null;
  sortDirection: PluginBrowseSortDirection;
  installsKnown: boolean;
  changeSearchParams: (change: (next: URLSearchParams) => void) => void;
}) {
  const { t } = useTranslation();
  const resolvedSearchPlaceholder =
    searchPlaceholder ??
    t("pluginsUi.browseControls.searchLabel", "Search plugins");
  const defaultLabel = t("pluginsUi.browseControls.default", "Default");
  const allLabel = t("pluginsUi.browseControls.all", "All");
  const sortLabels = getPluginBrowseSortLabels();
  const sortDirections = getPluginBrowseSortDirections();
  const search = usePluginSearchDraft(query, changeSearchParams);
  const sortProps = {
    value: sort,
    direction: sortDirection,
    compact: true,
    clearInFooter: true,
    showHeading: false,
    placeholderLabel: defaultLabel,
    options: pluginBrowseSortOptions(installsKnown, sort, sortDirection),
    onChange: (value: string) =>
      changeSearchParams((next) => {
        if (value === sort) {
          next.set("direction", sortDirection === "asc" ? "desc" : "asc");
        } else {
          next.set("sort", value);
          next.set("direction", value === "name" ? "asc" : "desc");
        }
      }),
    onClear: () =>
      changeSearchParams((next) => {
        next.delete("sort");
        next.delete("direction");
      }),
  };
  const categoryProps = {
    value: selectedCategories,
    options: categoryOptions,
    onChange: (values: string[]) =>
      changeSearchParams((next) => {
        next.delete("category");
        for (const value of values) next.append("category", value);
      }),
  };
  const sourceProps = sourceFilter
    ? {
        ...sourceFilter,
        label: t("pluginsUi.browseControls.source", "Source"),
        icon: "Download" as const,
        compact: true,
        clearInFooter: true,
        showHeading: false,
      }
    : null;
  const sortIcon =
    sort === null
      ? "ArrowUpDown"
      : PLUGIN_BROWSE_SORT_ICONS[sort][sortDirection];
  const sortSummary =
    sort === null
      ? defaultLabel
      : `${sortLabels[sort]} · ${sortDirections[sort][sortDirection]}`;
  const controls = [
    ...(showCategoryFilter
      ? [
          {
            id: "category",
            label: t("pluginsUi.browseControls.category", "Category"),
            icon: "SlidersHorizontal",
            active: selectedCategories.length > 0,
            summary:
              categoryOptions
                .filter((option) => selectedCategories.includes(option.id))
                .map((option) => option.label)
                .join(", ") || allLabel,
            content: <PluginCategoryOptions {...categoryProps} />,
          } satisfies PluginControlPage,
        ]
      : []),
    ...(sourceProps
      ? [
          {
            id: "source",
            label: t("pluginsUi.browseControls.source", "Source"),
            icon: sourceProps.icon,
            active: sourceProps.selectedValues.length > 0,
            summary:
              sourceProps.options
                .filter((option) =>
                  sourceProps.selectedValues.includes(option.id),
                )
                .map((option) => option.label)
                .join(", ") || allLabel,
            content: <ResourceMultiSelectMenuItems {...sourceProps} />,
          } satisfies PluginControlPage,
        ]
      : []),
    {
      id: "sort",
      label: t("pluginsUi.browseControls.sortLabel", "Sort"),
      icon: sortIcon,
      active: sort !== null,
      summary: sortSummary,
      content: <ResourceSortMenuItems {...sortProps} />,
    },
  ] satisfies PluginControlPage[];

  return (
    <div className="w-full">
      <ResourceToolbar
        compact
        expandSearchOnFocus
        action={action}
        searchValue={search.value}
        searchLabel={resolvedSearchPlaceholder}
        searchPlaceholder={t(
          "pluginsUi.browseControls.searchPlaceholder",
          "Search plugins...",
        )}
        onSearchChange={search.change}
        controls={
          <>
            {showCategoryFilter ? (
              <PluginBrowseCategoryFilter {...categoryProps} />
            ) : null}
            {sourceProps ? (
              <ResourceMultiSelectMenu {...sourceProps} showLabel />
            ) : null}
            <ResourceSortMenu
              {...sortProps}
              showLabel
              triggerIcon={sortIcon}
              tooltip={t(
                "pluginsUi.browseControls.sortTooltip",
                "Sort: {summary}",
                { summary: sortSummary },
              )}
            />
          </>
        }
        combinedControls={
          controls.length > 1 ? (
            <PluginControlsMenu pages={controls} />
          ) : undefined
        }
      />
    </div>
  );
}

const SEARCH_COMMIT_DELAY_MS = 200;

function usePluginSearchDraft(
  query: string,
  changeSearchParams: (change: (next: URLSearchParams) => void) => void,
) {
  const changeSearchParamsRef = useLatestRef(changeSearchParams);
  const [draft, setDraft] = useState(query);
  const [synced, setSynced] = useState<{
    query: string;
    pending: readonly string[];
  }>({ query, pending: [] });
  const timerRef = useRef<number | null>(null);
  if (query !== synced.query) {
    const pendingIndex = synced.pending.indexOf(query);
    setSynced({ query, pending: synced.pending.slice(pendingIndex + 1) });
    if (pendingIndex === -1) setDraft(query);
  }

  const cancelPending = () => {
    if (timerRef.current === null) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  useEffect(() => cancelPending, []);

  const commit = (value: string) => {
    cancelPending();
    setSynced((current) => ({
      ...current,
      pending: [...current.pending, value],
    }));
    changeSearchParamsRef.current((next) => {
      if (value === "") next.delete("query");
      else next.set("query", value);
    });
  };

  const change = (value: string) => {
    setDraft(value);
    cancelPending();
    if (value === "") {
      commit(value);
      return;
    }
    timerRef.current = window.setTimeout(
      () => commit(value),
      SEARCH_COMMIT_DELAY_MS,
    );
  };

  return { value: draft, change };
}

type PluginControlPage = {
  id: string;
  label: string;
  icon?: IconName;
  active: boolean;
  summary: string;
  content: ReactNode;
};

function PluginControlsMenu({
  pages,
}: {
  pages: readonly PluginControlPage[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pageId, setPageId] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const returnPageRef = useRef<string | null>(null);
  const page = pages.find((candidate) => candidate.id === pageId);
  const activeLabels = pages
    .filter((candidate) => candidate.active)
    .map((candidate) => `${candidate.label}: ${candidate.summary}`);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const content = contentRef.current;
      if (pageId) {
        content
          ?.querySelector<HTMLElement>(
            'input, [role="menuitemradio"], [role="menuitemcheckbox"]',
          )
          ?.focus();
      } else if (returnPageRef.current) {
        content
          ?.querySelector<HTMLElement>(
            `[data-control-page="${returnPageRef.current}"]`,
          )
          ?.closest<HTMLElement>('[role="menuitem"]')
          ?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, pageId]);

  const filterAndSortLabel = t(
    "pluginsUi.browseControls.filterAndSort",
    "Filter & sort",
  );

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setPageId(null);
          returnPageRef.current = null;
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <ResourceControlButton
          label={filterAndSortLabel}
          tooltip={
            activeLabels.length ? activeLabels.join("; ") : filterAndSortLabel
          }
          icon="FilterHorizontal"
          active={activeLabels.length > 0}
          open={open}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        ref={contentRef}
        align="end"
        mobileTitle={page?.label ?? filterAndSortLabel}
        className="w-72 md:p-0.5"
      >
        {page ? (
          <>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                returnPageRef.current = page.id;
                setPageId(null);
              }}
            >
              <Icon name="ChevronLeft" className="size-4" />
              {filterAndSortLabel}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {page.content}
          </>
        ) : (
          pages.map((control) => (
            <DropdownMenuItem
              key={control.id}
              onSelect={(event) => {
                event.preventDefault();
                setPageId(control.id);
              }}
            >
              {control.icon ? (
                <Icon name={control.icon} className="size-4" />
              ) : null}
              <span data-control-page={control.id} className="shrink-0">
                {control.label}
              </span>
              <span
                className="min-w-0 flex-1 truncate text-right text-2xs text-muted-foreground"
                title={control.summary}
              >
                {control.summary}
              </span>
              <Icon name="ChevronRight" className="size-4" />
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const SCROLLBAR_IDLE_DELAY_MS = 600;

function CategoryOptionCheckbox({ enabled }: { enabled: boolean }) {
  return (
    <span
      data-category-option-checkbox
      data-state={enabled ? "enabled" : "disabled"}
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-sm border shadow-xs",
        enabled
          ? "border-foreground bg-foreground text-background"
          : "border-input bg-background text-transparent",
      )}
      aria-hidden
    >
      <Icon name="Check" className="size-3.5" />
    </span>
  );
}

type PluginCategoryFilterProps = {
  options: readonly PluginBrowseCategoryOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
};

export function PluginBrowseCategoryFilter(props: PluginCategoryFilterProps) {
  const { t } = useTranslation();
  const { options, value } = props;
  const [open, setOpen] = useState(false);
  const selectedOptions = value.flatMap((selectedId) => {
    const option = options.find((candidate) => candidate.id === selectedId);
    return option === undefined ? [] : [option];
  });
  const accessibleSelectionLabel =
    selectedOptions.length === 0
      ? t("pluginsUi.browseControls.allCategories", "All categories")
      : selectedOptions.map((option) => option.label).join(", ");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ResourceControlButton
          label={t(
            "pluginsUi.browseControls.filterCategoryAriaLabel",
            "Filter plugins by category: {selection}",
            { selection: accessibleSelectionLabel },
          )}
          text={t("pluginsUi.browseControls.category", "Category")}
          tooltip={t(
            "pluginsUi.browseControls.categoryTooltip",
            "Category: {selection}",
            { selection: accessibleSelectionLabel },
          )}
          icon="SlidersHorizontal"
          count={value.length}
          trailingIcon="ChevronDown"
          active={value.length > 0}
          open={open}
        />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        mobileTitle={t(
          "pluginsUi.browseControls.filterCategoryMobileTitle",
          "Filter plugins by category",
        )}
        className="w-72 p-1.5 md:p-0.5"
      >
        {open ? <PluginCategoryOptions {...props} /> : null}
      </PopoverContent>
    </Popover>
  );
}

function PluginCategoryOptions({
  options,
  value,
  onChange,
}: PluginCategoryFilterProps) {
  const { t, tp } = useTranslation();
  const [scrollbarScrolling, setScrollbarScrolling] = useState(false);
  const selected = new Set(value);
  const [listElement, setListElement] = useState<HTMLDivElement | null>(null);
  const {
    scrollRef: listRef,
    topSentinelRef,
    bottomSentinelRef,
    belowOverflow,
  } = useScrollOverflowState<HTMLDivElement>({
    enabled: listElement !== null,
    measureOverflow: true,
  });
  const attachList = useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node;
      setListElement(node);
    },
    [listRef],
  );
  const scrollbarIdleRef = useRef<number | null>(null);

  useEffect(() => {
    const animationFrame = requestAnimationFrame(() =>
      categoryOptionElements(listRef.current)[0]?.focus(),
    );
    return () => cancelAnimationFrame(animationFrame);
  }, [listRef]);

  useEffect(
    () => () => {
      if (scrollbarIdleRef.current !== null) {
        window.clearTimeout(scrollbarIdleRef.current);
      }
    },
    [],
  );

  const revealScrollbarWhileScrolling = (
    _event: React.UIEvent<HTMLDivElement>,
  ) => {
    setScrollbarScrolling(true);
    if (scrollbarIdleRef.current !== null) {
      window.clearTimeout(scrollbarIdleRef.current);
    }
    scrollbarIdleRef.current = window.setTimeout(() => {
      scrollbarIdleRef.current = null;
      setScrollbarScrolling(false);
    }, SCROLLBAR_IDLE_DELAY_MS);
  };

  const clearSelection = () => {
    onChange([]);
  };

  const toggle = (optionId: string) => {
    const next = new Set(value);
    if (next.has(optionId)) next.delete(optionId);
    else next.add(optionId);
    onChange([...next]);
  };

  return (
    <>
      <div className="relative isolate">
        <div
          ref={attachList}
          data-scrollbar-scrolling={scrollbarScrolling ? "true" : undefined}
          role="listbox"
          aria-label={t(
            "pluginsUi.browseControls.pluginCategories",
            "Plugin categories",
          )}
          aria-multiselectable={true}
          className="transient-scrollbar max-h-64 overflow-y-auto"
          onScroll={revealScrollbarWhileScrolling}
        >
          <div ref={topSentinelRef} aria-hidden className="h-px w-full" />
          {options.length === 0 ? (
            <p
              className="px-2 py-6 text-center text-xs text-muted-foreground"
              role="status"
            >
              {t(
                "pluginsUi.browseControls.noCategories",
                "No categories are available.",
              )}
            </p>
          ) : (
            options.map((option) => {
              return (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-label={t(
                    "pluginsUi.browseControls.categoryOptionAriaLabel",
                    "{label}, {count} {pluginWord}",
                    {
                      label: option.label,
                      count: option.count.toLocaleString(),
                      pluginWord: tp(
                        "pluginsUi.browse.pluginWord",
                        option.count,
                        { one: "plugin", other: "plugins" },
                      ),
                    },
                  )}
                  aria-selected={selected.has(option.id)}
                  onClick={() => toggle(option.id)}
                  className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-xs outline-none hover:bg-state-hover focus-visible:bg-state-hover focus-visible:text-foreground md:gap-1.5"
                  onKeyDown={(event) => focusCategoryOption(event, listElement)}
                >
                  <span className="flex w-8 shrink-0 justify-center">
                    <span
                      data-category-option-count
                      className="rounded-full bg-surface-recessed p-1.5 text-center text-2xs font-medium leading-none tabular-nums text-subtle-foreground"
                    >
                      {option.count.toLocaleString()}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {option.label}
                  </span>
                  <CategoryOptionCheckbox enabled={selected.has(option.id)} />
                </button>
              );
            })
          )}
          <div ref={bottomSentinelRef} aria-hidden className="h-px w-full" />
        </div>
        {belowOverflow ? (
          <div
            aria-hidden
            data-category-list-fade="below"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-8 bg-gradient-to-t from-popover/90 via-popover/60 to-transparent"
          />
        ) : null}
      </div>
      <div className="mt-0.5 border-t border-border-seam pt-0.5">
        <button
          type="button"
          disabled={value.length === 0}
          onClick={clearSelection}
          className="flex w-full items-center rounded-sm px-2 py-1 text-left text-xs text-muted-foreground outline-none hover:bg-state-hover hover:text-foreground focus-visible:bg-state-hover focus-visible:text-foreground disabled:pointer-events-none disabled:opacity-50"
        >
          {t("pluginsUi.browseControls.clearFilter", "Clear filter")}
        </button>
      </div>
    </>
  );
}

function focusCategoryOption(
  event: React.KeyboardEvent<HTMLButtonElement>,
  listbox: HTMLDivElement | null,
) {
  const options = categoryOptionElements(listbox);
  const index = options.indexOf(event.currentTarget);
  if (index < 0) return;
  let nextIndex: number | null = null;
  if (event.key === "ArrowDown")
    nextIndex = Math.min(index + 1, options.length - 1);
  else if (event.key === "ArrowUp") nextIndex = Math.max(index - 1, 0);
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = options.length - 1;
  if (nextIndex === null) return;
  event.preventDefault();
  event.stopPropagation();
  options[nextIndex]?.focus();
}

function categoryOptionElements(
  listbox: HTMLDivElement | null,
): HTMLButtonElement[] {
  if (listbox === null) return [];
  return [...listbox.querySelectorAll<HTMLButtonElement>('[role="option"]')];
}
