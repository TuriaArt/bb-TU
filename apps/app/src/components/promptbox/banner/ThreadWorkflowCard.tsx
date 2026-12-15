import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { useId } from "react";
import { isSettledWorkflowAgentState } from "@bb/domain";
import type { TimelineWorkflowWorkRow } from "@bb/server-contract";
import {
  PROMPT_STACK_CARD_HEADER_BUTTON_CLASS,
  PROMPT_STACK_CARD_ROW_HEIGHT,
  PromptStackCard,
} from "@/components/promptbox/banner/PromptStackCard";
import { LiveDurationText } from "@/components/thread/timeline/LiveDurationText";
import { WorkflowWorkRowBody } from "@/components/thread/timeline/WorkflowWorkRowBody";
import { ActivityRowIcon } from "@bb/shared-ui/activity-row";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  PROMPT_STACK_DISCLOSURE_TRIGGER_CLASS,
  PromptStackChevron,
  useDisclosureFocusHandoff,
  AnimatedDisclosureBody,
} from "@bb/shared-ui/prompt-stack-disclosure";
import { WorkflowPhaseStrip } from "@bb/shared-ui/workflow-progress";

function agentProgressLabel(workflow: TimelineWorkflowWorkRow): string | null {
  const agents = workflow.workflow?.agents ?? [];
  if (agents.length === 0) {
    return null;
  }
  const settled = agents.filter((agent) =>
    isSettledWorkflowAgentState(agent.state),
  ).length;
  return t("promptbox.banner.workflow.agentsProgress", "{settled}/{total} agents", {
    settled,
    total: agents.length,
  });
}

interface ThreadWorkflowCardProps {
  workflow: TimelineWorkflowWorkRow;
  isExpanded: boolean;
  onToggle: () => void;
}

export function ThreadWorkflowSummary({
  workflow,
}: {
  workflow: TimelineWorkflowWorkRow;
}) {
  const name = workflow.workflowName ?? workflow.description;
  const progress = agentProgressLabel(workflow);
  return (
    <>
      <ActivityRowIcon
        state="active"
        name="Workflow"
        className="size-3.5 shrink-0"
      />
      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <span
          className="min-w-0 truncate font-medium text-foreground"
          title={name}
        >
          {name}
        </span>
        {progress ? (
          <span className="shrink-0 text-2xs tabular-nums text-subtle-foreground">
            {progress}
          </span>
        ) : null}
        <span className="shrink-0 text-2xs tabular-nums text-subtle-foreground">
          <LiveDurationText startedAt={workflow.startedAt} />
        </span>
      </span>
      {workflow.workflow ? (
        <WorkflowPhaseStrip
          progress={workflow.workflow}
          settled={false}
          className="w-16 shrink-0"
        />
      ) : null}
    </>
  );
}

export function ThreadWorkflowCard({
  workflow,
  isExpanded,
  onToggle,
}: ThreadWorkflowCardProps) {
  const { t } = useTranslation();
  const bodyId = useId();
  const toggleId = useId();
  const { triggerRef, collapseRef, onTriggerClick, onCollapseClick } =
    useDisclosureFocusHandoff(isExpanded, onToggle);
  if (workflow.status !== "pending") {
    return null;
  }
  const name = workflow.workflowName ?? workflow.description;
  return (
    <PromptStackCard
      ariaLabel={t("promptbox.banner.workflow.title", "Workflow")}
      className="overflow-hidden"
      style={{ minHeight: PROMPT_STACK_CARD_ROW_HEIGHT }}
    >
      <button
        ref={triggerRef}
        type="button"
        id={toggleId}
        aria-expanded={isExpanded}
        aria-controls={bodyId}
        aria-label={t(
          "promptbox.banner.workflow.titleNamed",
          "Workflow: {name}",
          { name },
        )}
        onClick={onTriggerClick}
        className={cn(
          PROMPT_STACK_CARD_HEADER_BUTTON_CLASS,
          PROMPT_STACK_DISCLOSURE_TRIGGER_CLASS,
        )}
      >
        <ThreadWorkflowSummary workflow={workflow} />
        <PromptStackChevron isExpanded={isExpanded} />
      </button>
      <AnimatedDisclosureBody
        id={bodyId}
        labelledBy={toggleId}
        isExpanded={isExpanded}
        collapsedBorder="none"
        collapseLabel={t(
          "promptbox.banner.workflow.collapse",
          "Collapse workflow {name}",
          { name },
        )}
        collapseRef={collapseRef}
        onCollapse={onCollapseClick}
      >
        <WorkflowWorkRowBody row={workflow} size="base" collapsiblePhases />
      </AnimatedDisclosureBody>
    </PromptStackCard>
  );
}
