import { t, tp } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type { ExperimentalThreadContextSegmentInput } from "@get-bb/plugin-sdk";
import {
  ThreadContextSegmentMount,
  threadContextSegmentKey,
  threadContextSegmentMountKey,
  useThreadContextSegmentDisclosure,
  useThreadContextSegments,
  useVisibleThreadContextSegments,
  type ThreadContextBannerSlot,
  type ThreadContextSegmentPart,
} from "@/components/plugin/PluginThreadContextSegments";
import { CORE_THREAD_CONTEXT_ITEMS } from "@/lib/core-thread-context";
import {
  machineRemovalDescriptions,
  machineRemovalLabels,
  type MachineRemovalStatus,
} from "@/lib/machine-removal-display";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { NavLink } from "react-router-dom";
import {
  CORE_PLUGIN_ID,
  type EnvironmentStatus,
  type PendingInteraction,
  type ThreadRuntimeDisplayStatus,
} from "@bb/domain";
import {
  PromptStackCard,
  PROMPT_STACK_CARD_HEADER_BUTTON_CLASS,
  PROMPT_STACK_CARD_ROW_HEIGHT,
  PROMPT_CONTEXT_BANNER_COLLAPSED_HEIGHT,
  PROMPT_STACK_INLAY_INSET_CLASS,
  PROMPT_STACK_INLAY_SEGMENT_CLASS,
} from "@/components/promptbox/banner/PromptStackCard";
import { ActivityRowIcon, ActivityRowText } from "@bb/shared-ui/activity-row";
import { activityRowClass } from "@bb/shared-ui/activity-row-styles";
import { formatPendingInteractionSummary } from "@bb/core-ui";
import { InlinePendingInteractionContext } from "@/components/thread/pending-interactions/PendingInteractionShell";
import { ThreadPendingInteractionBanners } from "@/components/thread/pending-interactions/ThreadPendingInteractionBanner";
import { cn } from "@bb/shared-ui/lib/utils";
import { COARSE_POINTER_INLINE_ICON_ACTION_CLASS } from "@bb/shared-ui/coarse-pointer-sizing";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { Icon, type IconName } from "@bb/shared-ui/icon";
import {
  AnimatedBody,
  AnimatedDisclosureBody,
  PROMPT_STACK_DISCLOSURE_TRIGGER_CLASS,
  PromptStackCollapseRow,
  PromptStackCountSlot,
  SectionToggleButton,
  useDisclosureFocusHandoff,
} from "@bb/shared-ui/prompt-stack-disclosure";
import {
  BannerActionSlot,
  PromptBannerActionButton,
} from "@bb/shared-ui/prompt-banner-actions";
import {
  ThreadTitle,
  useThreadTitleDisplayText,
} from "@/components/thread/ThreadTitleMentions";
import { SIDEBAR_WORKING_STATUS_COLOR_CLASS } from "@bb/shared-ui/sidebar-row-classes";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";

interface ThreadPromptChildThreadItem {
  id: string;
  title: string;
  href: string;
  hasPendingInteraction: boolean;
}

export interface ChildThreadQuestion {
  childThreadId: string;
  childTitle: string;
  href: string;
  interaction: PendingInteraction;
}

export interface ThreadPromptChildThreadsSection {
  items: readonly ThreadPromptChildThreadItem[];
  pendingInteractions: readonly ChildThreadQuestion[];
}

export interface ThreadPromptArchivedSection {
  archivedAt: number;
  onUnarchive?: () => void;
  unarchivePending?: boolean;
}

export interface ThreadPromptEnvironmentGoneSection {
  status: Extract<EnvironmentStatus, "destroyed"> | MachineRemovalStatus;
  onRestore?: () => void;
  restorePending?: boolean;
}

const THREAD_BANNER_ACTIVE_CHILD_RUNTIME_STATUSES: ReadonlySet<ThreadRuntimeDisplayStatus> =
  new Set(["active", "provisioning", "starting", "waiting-for-host"]);

export function isThreadDisplayStatusBannerActive(
  status: ThreadRuntimeDisplayStatus,
): boolean {
  return THREAD_BANNER_ACTIVE_CHILD_RUNTIME_STATUSES.has(status);
}

interface ThreadPromptContextBannerProps {
  input: ExperimentalThreadContextSegmentInput;
  archivedSection: ThreadPromptArchivedSection | null;
  environmentGoneSection: ThreadPromptEnvironmentGoneSection | null;
  expandedSegment: string | null;
  onToggleSegment: (key: string) => void;
}

function getEnvironmentGoneStatusCopy(
  status: ThreadPromptEnvironmentGoneSection["status"],
): { description: string; label: string } {
  switch (status) {
    case "destroyed":
      return {
        description: t(
          "promptbox.banner.context.envUnavailableDesc",
          "Environment unavailable. You can still view this thread’s history.",
        ),
        label: t(
          "promptbox.banner.context.envUnavailable",
          "Environment unavailable",
        ),
      };
    case "removed":
      return {
        label: machineRemovalLabels.removed,
        description: machineRemovalDescriptions.removed,
      };
    case "removing":
      return {
        label: machineRemovalLabels.removing,
        description: machineRemovalDescriptions.removing,
      };
    case "cleanup-failed":
      return {
        label: machineRemovalLabels["cleanup-failed"],
        description: machineRemovalDescriptions["cleanup-failed"],
      };
  }
}

const SECTION_IDS = {
  childThreads: {
    toggle: "thread-prompt-banner-child-threads-toggle",
    body: "thread-prompt-banner-child-threads-body",
  },
  status: {
    toggle: "thread-prompt-banner-status-toggle",
    body: "thread-prompt-banner-status-body",
  },
} as const;

const CHILD_THREAD_ROW_CLASS =
  "flex w-full min-w-0 items-center gap-2 py-0.5 text-left text-foreground/90 underline-offset-2 hover:underline";

const CHILD_QUESTION_STEP_BUTTON_CLASS = cn(
  "flex size-6 shrink-0 items-center justify-center rounded-md text-subtle-foreground hover:bg-state-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
  COARSE_POINTER_INLINE_ICON_ACTION_CLASS,
);

function ChildThreadsBody({
  items,
  pendingInteractions,
  onOpenQuestion,
}: {
  items: readonly ThreadPromptChildThreadItem[];
  pendingInteractions: readonly ChildThreadQuestion[];
  onOpenQuestion: (interactionId: string) => void;
}) {
  return (
    <ul className="max-h-40 space-y-0.5 overflow-y-auto px-3 pt-1.5">
      {items.map((item) => {
        const pending = item.hasPendingInteraction
          ? pendingInteractions.find(
              (candidate) => candidate.childThreadId === item.id,
            )
          : undefined;
        const content = (
          <>
            {item.hasPendingInteraction ? (
              <Icon
                name="CircleQuestion"
                className="size-3.5 shrink-0 text-muted-foreground/75 no-underline"
                aria-label={t(
                  "promptbox.banner.context.needsInput",
                  "Needs input",
                )}
              />
            ) : (
              <ActivityMotion
                motion="spin"
                icon="Loading"
                className="no-underline"
                iconClassName={cn(
                  "size-3.5 shrink-0 no-underline",
                  SIDEBAR_WORKING_STATUS_COLOR_CLASS,
                )}
                aria-label={t("promptbox.banner.context.working", "Working")}
              />
            )}
            {pending ? (
              <ChildQuestionSummary
                childTitle={<ThreadTitle title={item.title} tooltip />}
                question={formatPendingInteractionSummary({
                  interaction: pending.interaction,
                })}
              />
            ) : (
              <ThreadTitle title={item.title} tooltip className="flex-1" />
            )}
          </>
        );
        return (
          <li key={item.id} className="text-xs">
            {pending ? (
              <button
                type="button"
                data-child-question-row={item.id}
                onClick={() => onOpenQuestion(pending.interaction.id)}
                className={CHILD_THREAD_ROW_CLASS}
              >
                {content}
              </button>
            ) : (
              <NavLink to={item.href} className={CHILD_THREAD_ROW_CLASS}>
                {content}
              </NavLink>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ChildQuestionSummary({
  childTitle,
  question,
}: {
  childTitle: ReactNode;
  question: string;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-baseline">
      <span className="min-w-0 max-w-[70%] shrink-0 truncate text-foreground">
        {childTitle}
      </span>
      <span className="shrink-0 whitespace-pre text-foreground">: </span>
      <span
        title={question}
        className="min-w-0 flex-1 truncate text-muted-foreground"
      >
        {question}
      </span>
    </span>
  );
}

function ChildThreadsHeaderIcon({ needsInput }: { needsInput: boolean }) {
  return needsInput ? (
    <span className="relative mr-1 inline-flex shrink-0">
      <Icon
        name="ChildThread"
        className="size-3.5 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="absolute -bottom-1.5 -right-1.5 inline-flex rounded-full bg-background">
        <Icon
          name="CircleQuestion"
          className="size-3 text-foreground/80"
          aria-label={t("promptbox.banner.context.needsInput", "Needs input")}
        />
      </span>
    </span>
  ) : (
    <ActivityRowIcon
      state="active"
      name="ChildThread"
      className="size-3.5 shrink-0"
    />
  );
}

function ChildQuestionBackHeader({
  backButtonRef,
  needsInput,
  onBack,
}: {
  backButtonRef: RefObject<HTMLButtonElement | null>;
  needsInput: boolean;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      ref={backButtonRef}
      type="button"
      id={SECTION_IDS.childThreads.toggle}
      aria-label={t(
        "promptbox.banner.context.backToChildThreads",
        "Back to active child threads",
      )}
      onClick={onBack}
      className={activityRowClass(
        "active",
        cn(
          PROMPT_STACK_CARD_HEADER_BUTTON_CLASS,
          PROMPT_STACK_DISCLOSURE_TRIGGER_CLASS,
        ),
      )}
    >
      <Icon
        name="ChevronLeft"
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <ChildThreadsHeaderIcon needsInput={needsInput} />
      <ActivityRowText
        state="active"
        className="min-w-0 flex-1 truncate text-left font-normal"
      >
        {t(
          "promptbox.banner.context.activeChildThreads",
          "Active child threads",
        )}
      </ActivityRowText>
    </button>
  );
}

function ChildQuestionBody({
  titleLinkRef,
  current,
  index,
  total,
  onStep,
}: {
  titleLinkRef: RefObject<HTMLAnchorElement | null>;
  current: ChildThreadQuestion;
  index: number;
  total: number;
  onStep: (offset: 1 | -1) => void;
}) {
  const { t } = useTranslation();
  const position = t(
    "promptbox.banner.context.positionOf",
    "{index} of {total}",
    { index: index + 1, total },
  );
  const childTitle = useThreadTitleDisplayText(current.childTitle);
  const question = formatPendingInteractionSummary({
    interaction: current.interaction,
  });
  const form = useMemo(
    () => (
      <InlinePendingInteractionContext.Provider
        value={{ promptShownAbove: question }}
      >
        <ThreadPendingInteractionBanners
          interactions={[current.interaction]}
          threadId={current.childThreadId}
        />
      </InlinePendingInteractionContext.Provider>
    ),
    [current.interaction, current.childThreadId, question],
  );
  return (
    <div className="px-3 pb-2 pt-2">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <p className="max-h-[calc(5lh+0.125rem)] min-w-0 flex-1 overflow-y-auto overscroll-contain break-words px-2.5 pt-0.5 text-xs text-foreground">
          <NavLink
            ref={titleLinkRef}
            to={current.href}
            className="underline underline-offset-2"
          >
            {childTitle}
          </NavLink>
          : <span className="text-muted-foreground">{question}</span>
        </p>
        {total > 1 ? (
          <div className="-mr-1.5 flex shrink-0 items-center text-xs">
            <button
              type="button"
              aria-label={t(
                "promptbox.banner.context.previousQuestion",
                "Previous question",
              )}
              onClick={() => onStep(-1)}
              className={CHILD_QUESTION_STEP_BUTTON_CLASS}
            >
              <Icon
                name="ChevronLeft"
                className="size-3.5"
                aria-hidden="true"
              />
            </button>
            <span className="whitespace-nowrap tabular-nums text-subtle-foreground">
              {position}
            </span>
            <button
              type="button"
              aria-label={t(
                "promptbox.banner.context.nextQuestion",
                "Next question",
              )}
              onClick={() => onStep(1)}
              className={CHILD_QUESTION_STEP_BUTTON_CLASS}
            >
              <Icon
                name="ChevronRight"
                className="size-3.5"
                aria-hidden="true"
              />
            </button>
          </div>
        ) : null}
      </div>
      <span aria-live="polite" className="sr-only">
        {total > 1
          ? t(
              "promptbox.banner.context.questionPosition",
              "Question {position}",
              { position },
            )
          : ""}
      </span>
      <div className="mt-1.5">{form}</div>
    </div>
  );
}

function PendingBannerActionButton({
  pending,
  label,
  pendingLabel,
  onClick,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  onClick: () => void;
}) {
  return (
    <PromptBannerActionButton onClick={onClick} disabled={pending}>
      {pending ? pendingLabel : label}
    </PromptBannerActionButton>
  );
}

const NO_CHILD_THREAD_ITEMS: readonly ThreadPromptChildThreadItem[] = [];

function useExpandForNewNeedsInput(
  items: readonly ThreadPromptChildThreadItem[],
  isExpanded: boolean,
  onExpand: () => void,
) {
  const needsInputKey = items
    .filter((item) => item.hasPendingInteraction)
    .map((item) => item.id)
    .join(" ");
  const seenNeedsInputKey = useRef("");
  useEffect(() => {
    const seen = new Set(seenNeedsInputKey.current.split(" "));
    seenNeedsInputKey.current = needsInputKey;
    const hasNewNeedsInput =
      needsInputKey !== "" &&
      needsInputKey.split(" ").some((id) => !seen.has(id));
    if (hasNewNeedsInput && !isExpanded) {
      onExpand();
    }
  }, [needsInputKey, isExpanded, onExpand]);
}

function ActiveChildThreadsCard({
  childThreadsSection,
  isExpanded,
  onToggle,
}: {
  childThreadsSection: ThreadPromptChildThreadsSection;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const { triggerRef, collapseRef, onTriggerClick, onCollapseClick } =
    useDisclosureFocusHandoff(isExpanded, onToggle);
  const cardRef = useRef<HTMLElement>(null);
  const [openQuestion, setOpenQuestion] = useState<{
    interactionId: string;
    index: number;
  } | null>(null);
  const returnFocusChildId = useRef<string | null>(null);
  useEffect(() => {
    const childId = returnFocusChildId.current;
    if (openQuestion !== null || childId === null) {
      return;
    }
    returnFocusChildId.current = null;
    cardRef.current
      ?.querySelector<HTMLElement>(`[data-child-question-row="${childId}"]`)
      ?.focus();
  }, [openQuestion]);
  const closeQuestion = useCallback((childThreadId: string) => {
    returnFocusChildId.current = childThreadId;
    setOpenQuestion(null);
  }, []);
  const items = childThreadsSection.items;
  const pendingInteractions = childThreadsSection.pendingInteractions;
  const matchedIndex = openQuestion
    ? pendingInteractions.findIndex(
        (item) => item.interaction.id === openQuestion.interactionId,
      )
    : -1;
  const questionIndex =
    matchedIndex >= 0
      ? matchedIndex
      : Math.min(openQuestion?.index ?? 0, pendingInteractions.length - 1);
  const currentQuestion =
    openQuestion && isExpanded ? pendingInteractions[questionIndex] : undefined;
  if (openQuestion && !currentQuestion) {
    setOpenQuestion(null);
  } else if (
    currentQuestion &&
    (openQuestion?.interactionId !== currentQuestion.interaction.id ||
      openQuestion.index !== questionIndex)
  ) {
    setOpenQuestion({
      interactionId: currentQuestion.interaction.id,
      index: questionIndex,
    });
  }
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const titleLinkRef = useRef<HTMLAnchorElement>(null);
  const focusBackOnOpen = useRef(false);
  const openChildThreadId = currentQuestion?.childThreadId ?? null;
  useEffect(() => {
    if (openChildThreadId !== null && focusBackOnOpen.current) {
      focusBackOnOpen.current = false;
      (backButtonRef.current ?? titleLinkRef.current)?.focus();
    }
  }, [openChildThreadId]);
  const focusWasInCard = useRef(false);
  const hasItems = items.length > 0;
  useEffect(() => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    const handleFocusIn = () => {
      focusWasInCard.current = true;
    };
    const handleFocusOut = (event: FocusEvent) => {
      if (
        event.relatedTarget instanceof Node &&
        !card.contains(event.relatedTarget)
      ) {
        focusWasInCard.current = false;
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !card.contains(event.target)) {
        focusWasInCard.current = false;
      }
    };
    card.addEventListener("focusin", handleFocusIn);
    card.addEventListener("focusout", handleFocusOut);
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      card.removeEventListener("focusin", handleFocusIn);
      card.removeEventListener("focusout", handleFocusOut);
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [hasItems]);
  const currentInteractionId = currentQuestion?.interaction.id ?? null;
  const shownInteractionId = useRef<string | null>(null);
  useEffect(() => {
    const previous = shownInteractionId.current;
    shownInteractionId.current = currentInteractionId;
    if (
      !focusWasInCard.current ||
      previous === null ||
      previous === currentInteractionId ||
      pendingInteractions.some((item) => item.interaction.id === previous)
    ) {
      return;
    }
    const active = document.activeElement;
    if (active !== null && active !== document.body) {
      return;
    }
    (
      backButtonRef.current ??
      titleLinkRef.current ??
      triggerRef.current
    )?.focus();
  }, [currentInteractionId, pendingInteractions, triggerRef]);
  const newestQuestionTitle = useThreadTitleDisplayText(
    pendingInteractions[0]?.childTitle ?? "",
  );
  if (items.length === 0) {
    return null;
  }
  const closeQuestionOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (
      !isNonImeKey(event, "Escape") ||
      event.defaultPrevented ||
      !currentQuestion
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    closeQuestion(currentQuestion.childThreadId);
  };
  const openQuestionAt = (index: number) => {
    const next = pendingInteractions[index];
    if (next) {
      setOpenQuestion({ interactionId: next.interaction.id, index });
    }
  };
  const newestQuestion = isExpanded ? undefined : pendingInteractions[0];
  const collapsedQuestion = newestQuestion
    ? {
        childTitle: newestQuestion.childTitle,
        text: formatPendingInteractionSummary({
          interaction: newestQuestion.interaction,
        }),
      }
    : null;
  const backToChildThreads = () => {
    if (currentQuestion) {
      closeQuestion(currentQuestion.childThreadId);
    }
  };
  const showBackHeader = currentQuestion !== undefined;
  const needsInput = items.some((item) => item.hasPendingInteraction);
  return (
    <PromptStackCard
      rootRef={cardRef}
      ariaLabel={t("promptbox.banner.context.childThreads", "Child threads")}
      onKeyDown={closeQuestionOnEscape}
      className="overflow-hidden"
      style={{ minHeight: PROMPT_STACK_CARD_ROW_HEIGHT }}
    >
      {showBackHeader ? (
        <ChildQuestionBackHeader
          backButtonRef={backButtonRef}
          needsInput={needsInput}
          onBack={backToChildThreads}
        />
      ) : (
        <button
          ref={triggerRef}
          type="button"
          id={SECTION_IDS.childThreads.toggle}
          aria-expanded={isExpanded}
          aria-controls={SECTION_IDS.childThreads.body}
          aria-label={(() => {
            const base = tp(
              "promptbox.banner.context.activeChildCount",
              items.length,
              {
                one: "{count} active child thread",
                other: "{count} active child threads",
              },
            );
            return collapsedQuestion
              ? t(
                  "promptbox.banner.context.activeChildNeedsInput",
                  "{base}, needs input: {title}: {text}",
                  {
                    base,
                    title: newestQuestionTitle,
                    text: collapsedQuestion.text,
                  },
                )
              : base;
          })()}
          onClick={onTriggerClick}
          className={activityRowClass(
            "active",
            cn(
              PROMPT_STACK_CARD_HEADER_BUTTON_CLASS,
              PROMPT_STACK_DISCLOSURE_TRIGGER_CLASS,
            ),
          )}
        >
          <ChildThreadsHeaderIcon needsInput={needsInput} />
          {collapsedQuestion ? (
            <span className="flex min-w-0 flex-1 text-left">
              <ChildQuestionSummary
                childTitle={
                  <ThreadTitle title={collapsedQuestion.childTitle} tooltip />
                }
                question={collapsedQuestion.text}
              />
            </span>
          ) : (
            <ActivityRowText
              state="active"
              className="min-w-0 flex-1 truncate text-left font-normal"
            >
              {t(
                "promptbox.banner.context.activeChildThreads",
                "Active child threads",
              )}
            </ActivityRowText>
          )}
          <PromptStackCountSlot count={items.length} />
        </button>
      )}
      <AnimatedBody
        collapsedBorder="reserve"
        id={SECTION_IDS.childThreads.body}
        labelledBy={SECTION_IDS.childThreads.toggle}
        isExpanded={isExpanded}
      >
        {currentQuestion ? (
          <ChildQuestionBody
            titleLinkRef={titleLinkRef}
            current={currentQuestion}
            index={questionIndex}
            total={pendingInteractions.length}
            onStep={(offset) =>
              openQuestionAt(
                (questionIndex + offset + pendingInteractions.length) %
                  pendingInteractions.length,
              )
            }
          />
        ) : (
          <ChildThreadsBody
            items={items}
            pendingInteractions={pendingInteractions}
            onOpenQuestion={(interactionId) => {
              focusBackOnOpen.current = true;
              openQuestionAt(
                pendingInteractions.findIndex(
                  (item) => item.interaction.id === interactionId,
                ),
              );
            }}
          />
        )}
        {currentQuestion ? null : (
          <PromptStackCollapseRow
            buttonRef={collapseRef}
            className="rounded-none"
            controlsId={SECTION_IDS.childThreads.body}
            label={tp(
              "promptbox.banner.context.collapseChildThreads",
              items.length,
              {
                one: "Collapse {count} child thread",
                other: "Collapse {count} child threads",
              },
            )}
            onCollapse={onCollapseClick}
          />
        )}
      </AnimatedBody>
    </PromptStackCard>
  );
}

export function ThreadChildThreadsBanner({
  childThreads,
  isExpanded,
  onExpandedChange,
}: {
  childThreads: ThreadPromptChildThreadsSection | null;
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
}) {
  const items = childThreads?.items ?? NO_CHILD_THREAD_ITEMS;
  useExpandForNewNeedsInput(items, isExpanded, () => onExpandedChange(true));
  if (childThreads === null || items.length === 0) return null;
  return (
    <ActiveChildThreadsCard
      childThreadsSection={childThreads}
      isExpanded={isExpanded}
      onToggle={() => onExpandedChange(!isExpanded)}
    />
  );
}

const PARENT_THREAD_SLOT = CORE_THREAD_CONTEXT_ITEMS.find(
  (slot) => slot.id === "parent-thread",
);
if (PARENT_THREAD_SLOT === undefined) {
  throw new Error("Missing core segment parent-thread");
}
const READ_ONLY_CANDIDATES = [PARENT_THREAD_SLOT];
const PARENT_THREAD_KEY = threadContextSegmentKey(PARENT_THREAD_SLOT);
const STATUS_KEY = `${CORE_PLUGIN_ID}/status`;
const READ_ONLY_SEGMENTS = [
  { key: PARENT_THREAD_KEY, pluginId: CORE_PLUGIN_ID },
  { key: STATUS_KEY, pluginId: CORE_PLUGIN_ID },
];

interface ReadOnlyContextBannerProps {
  input: ExperimentalThreadContextSegmentInput;
  iconName: IconName;
  statusLabel: string;
  description: string | null;
  statusAction: ReactNode;
  expandedSegment: string | null;
  onToggleSegment: (key: string) => void;
}

function ReadOnlyContextBanner({
  input,
  iconName,
  statusLabel,
  description,
  statusAction,
  expandedSegment,
  onToggleSegment,
}: ReadOnlyContextBannerProps) {
  const { slots: visibleSlots, observers } = useVisibleThreadContextSegments(
    input,
    READ_ONLY_CANDIDATES,
  );
  const parentSlot = visibleSlots[0] ?? null;
  const disclosure = useThreadContextSegmentDisclosure(
    expandedSegment,
    onToggleSegment,
  );
  const isStatusExpanded =
    expandedSegment === STATUS_KEY && description !== null;
  const statusFocus = useDisclosureFocusHandoff(isStatusExpanded, () =>
    onToggleSegment(STATUS_KEY),
  );
  const statusIcon = (
    <Icon name={iconName} className="size-3.5 shrink-0" aria-hidden="true" />
  );
  const showStatusAction = statusAction !== null && parentSlot === null;
  const parentSegment = (part: ThreadContextSegmentPart) =>
    parentSlot !== null ? (
      <ThreadContextSegmentMount
        slot={parentSlot}
        {...input}
        part={part}
        segments={READ_ONLY_SEGMENTS}
        {...disclosure(PARENT_THREAD_KEY)}
      />
    ) : null;
  return (
    <>
      {observers}
      <PromptStackCard
        ariaLabel={t("promptbox.banner.context.threadHistory", "Thread history")}
        className="overflow-hidden"
        style={{ minHeight: PROMPT_STACK_CARD_ROW_HEIGHT }}
      >
        <div
          className={cn(
            "flex items-center gap-0.5 text-xs text-muted-foreground",
            PROMPT_STACK_INLAY_INSET_CLASS,
          )}
        >
          {parentSegment("summary")}
          {description === null ? (
            <div
              className={cn(
                "flex min-w-0 items-center gap-1.5 text-xs",
                PROMPT_STACK_INLAY_SEGMENT_CLASS,
              )}
              role="status"
              aria-label={statusLabel}
            >
              {statusIcon}
              <span className="min-w-0 truncate" aria-hidden="true">
                {statusLabel}
              </span>
            </div>
          ) : (
            <SectionToggleButton
              buttonRef={statusFocus.triggerRef}
              fillRow
              id={SECTION_IDS.status.toggle}
              controlsId={SECTION_IDS.status.body}
              icon={statusIcon}
              label={statusLabel}
              hideLabelInCompact={false}
              isExpanded={isStatusExpanded}
              onToggle={statusFocus.onTriggerClick}
            />
          )}
          {showStatusAction ? (
            <BannerActionSlot>{statusAction}</BannerActionSlot>
          ) : null}
        </div>
        {description === null ? null : (
          <AnimatedDisclosureBody
            collapsedBorder="reserve"
            id={SECTION_IDS.status.body}
            labelledBy={SECTION_IDS.status.toggle}
            isExpanded={isStatusExpanded}
            collapseLabel={`Collapse ${statusLabel.toLowerCase()}`}
            collapseRef={statusFocus.collapseRef}
            onCollapse={statusFocus.onCollapseClick}
          >
            <p className="px-3 pb-2 pt-1.5 text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          </AnimatedDisclosureBody>
        )}
        {parentSegment("details")}
      </PromptStackCard>
    </>
  );
}

function WritableContextBanner({
  input,
  expandedSegment,
  onToggleSegment,
}: {
  input: ExperimentalThreadContextSegmentInput;
  expandedSegment: string | null;
  onToggleSegment: (key: string) => void;
}) {
  const { slots, observers } = useThreadContextSegments(
    input,
    CORE_THREAD_CONTEXT_ITEMS,
  );
  const disclosure = useThreadContextSegmentDisclosure(
    expandedSegment,
    onToggleSegment,
  );
  const segments = slots.map((slot) => ({
    key: threadContextSegmentKey(slot),
    pluginId: slot.pluginId,
  }));
  const mount = (
    slot: ThreadContextBannerSlot,
    part: ThreadContextSegmentPart,
  ) => {
    const key = threadContextSegmentKey(slot);
    return (
      <ThreadContextSegmentMount
        key={threadContextSegmentMountKey(slot, input.threadId, part)}
        slot={slot}
        part={part}
        {...input}
        segments={segments}
        {...disclosure(key)}
      />
    );
  };
  return (
    <>
      {observers}
      {slots.length > 0 ? (
        <PromptStackCard
          ariaLabel={t(
            "promptbox.banner.context.beforeSending",
            "Thread context before sending",
          )}
          className="overflow-hidden"
          style={{ minHeight: PROMPT_CONTEXT_BANNER_COLLAPSED_HEIGHT }}
        >
          <div
            className={cn(
              "flex items-center gap-0.5 text-xs text-muted-foreground",
              PROMPT_STACK_INLAY_INSET_CLASS,
            )}
          >
            {slots.map((slot) => mount(slot, "summary"))}
            {slots.map((slot) => mount(slot, "action"))}
          </div>
          {slots.map((slot) => mount(slot, "details"))}
        </PromptStackCard>
      ) : null}
    </>
  );
}

export function ThreadPromptContextBanner({
  input,
  archivedSection,
  environmentGoneSection,
  expandedSegment,
  onToggleSegment,
}: ThreadPromptContextBannerProps) {
  const { t } = useTranslation();
  const isReadOnly =
    archivedSection !== null || environmentGoneSection !== null;
  if (isReadOnly) {
    const environmentGoneCopy = environmentGoneSection
      ? getEnvironmentGoneStatusCopy(environmentGoneSection.status)
      : null;
    return (
      <ReadOnlyContextBanner
        input={input}
        iconName={environmentGoneSection ? "CircleX" : "Archive"}
        statusLabel={
          environmentGoneCopy?.label ??
          t("promptbox.banner.context.archived", "Thread is archived")
        }
        description={environmentGoneCopy?.description ?? null}
        statusAction={
          archivedSection?.onUnarchive ? (
            <PendingBannerActionButton
              pending={Boolean(archivedSection.unarchivePending)}
              label={t("promptbox.banner.context.unarchive", "Unarchive")}
              pendingLabel={t(
                "promptbox.banner.context.unarchiving",
                "Unarchiving...",
              )}
              onClick={archivedSection.onUnarchive}
            />
          ) : environmentGoneSection?.onRestore ? (
            <PendingBannerActionButton
              pending={Boolean(environmentGoneSection.restorePending)}
              label={t(
                "promptbox.banner.context.restoreWorkspace",
                "Restore environment",
              )}
              pendingLabel={t(
                "promptbox.banner.context.restoring",
                "Restoring...",
              )}
              onClick={environmentGoneSection.onRestore}
            />
          ) : null
        }
        expandedSegment={expandedSegment}
        onToggleSegment={onToggleSegment}
      />
    );
  }
  return (
    <WritableContextBanner
      input={input}
      expandedSegment={expandedSegment}
      onToggleSegment={onToggleSegment}
    />
  );
}
