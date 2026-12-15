import { useState } from "react";
import { t as translate, type TranslationKey } from "@bb/i18n";
import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AiServiceSelection, AiTask, AiTextTask } from "@bb/domain";
import type {
  SetAiServiceSelectionRequest,
  SystemAiService,
  SystemAiServicesResponse,
  TestAiServiceResponse,
} from "@bb/server-contract";
import { Button } from "@bb/shared-ui/button";
import { SettingsSection } from "@bb/shared-ui/settings-section";
import { appToast } from "@/components/ui/app-toast";
import { useSystemAiServices } from "@/hooks/queries/system-settings-queries";
import { writeCachedAiServices } from "@/hooks/cache-owners/system-config-cache-owner";
import { sdk } from "@/lib/sdk";
import {
  ChoiceDropdownSetting,
  type ChoiceDropdownOption,
} from "@bb/shared-ui/settings-choice-dropdown";

type AiTaskTestResult = TestAiServiceResponse | { ok: false; message: string };

const AUTOMATIC_KEY = "automatic";
const OFF_KEY = "off";

interface AiTaskRow {
  task: AiTask;
  label: string;
  labelKey: TranslationKey;
  hint: string;
  hintKey: TranslationKey;
  offDescription: string;
  offDescriptionKey: TranslationKey;
  testTask: AiTextTask | null;
}

const AI_TASK_ROWS: readonly AiTaskRow[] = [
  {
    task: "thread-title",
    label: "Thread titles",
    labelKey: "settings.aiServices.threadTitle.label",
    hint: "Branch names follow the title.",
    hintKey: "settings.aiServices.threadTitle.hint",
    offDescription: "Titles use the start of the prompt.",
    offDescriptionKey: "settings.aiServices.threadTitle.off",
    testTask: "thread-title",
  },
  {
    task: "commit-message",
    label: "Commit messages",
    labelKey: "settings.aiServices.commitMessage.label",
    hint: "Written when you use the Commit action.",
    hintKey: "settings.aiServices.commitMessage.hint",
    offDescription: "Commits say “bb: automated commit”.",
    offDescriptionKey: "settings.aiServices.commitMessage.off",
    testTask: "commit-message",
  },
  {
    task: "voice",
    label: "Voice input",
    labelKey: "settings.aiServices.voice.label",
    hint: "Transcribes the microphone in the composer.",
    hintKey: "settings.aiServices.voice.hint",
    offDescription: "Hides the microphone.",
    offDescriptionKey: "settings.aiServices.voice.off",
    testTask: null,
  },
];

function serviceKey(service: Pick<SystemAiService, "id" | "pluginId">): string {
  return `service:${service.pluginId}:${service.id}`;
}

function selectionKey(selection: AiServiceSelection): string {
  return selection.mode === "service"
    ? serviceKey({ id: selection.serviceId, pluginId: selection.pluginId })
    : selection.mode;
}

export function automaticServiceFor(
  view: SystemAiServicesResponse,
  task: AiTask,
): SystemAiService | null {
  return (
    view.services
      .filter(
        (service) =>
          service.automaticRank !== null &&
          service.tasks.includes(task) &&
          service.status.ready,
      )
      .sort((a, b) => (a.automaticRank ?? 0) - (b.automaticRank ?? 0))[0] ??
    null
  );
}

function serviceDescription(service: SystemAiService): string {
  return service.status.ready
    ? translate("settings.aiServices.fromPlugin", "From the {pluginId} plugin.", {
        pluginId: service.pluginId,
      })
    : service.status.message;
}

export function aiTaskOptions(
  view: SystemAiServicesResponse,
  row: AiTaskRow,
): ChoiceDropdownOption[] {
  const automatic = automaticServiceFor(view, row.task);
  return [
    {
      key: AUTOMATIC_KEY,
      title: translate("settings.aiServices.automatic", "Automatic"),
      description:
        automatic === null
          ? translate(
              "settings.aiServices.automaticNone",
              "Nothing bb ships is ready right now.",
            )
          : translate(
              "settings.aiServices.automaticUsing",
              "Currently using {name}.",
              { name: automatic.displayName },
            ),
    },
    ...view.services
      .filter((service) => service.tasks.includes(row.task))
      .map((service) => ({
        key: serviceKey(service),
        title: service.displayName,
        description: serviceDescription(service),
      })),
    {
      key: OFF_KEY,
      title: translate("settings.aiServices.off", "Off"),
      description: translate(row.offDescriptionKey, row.offDescription),
    },
  ];
}

function selectionFromKey(
  view: SystemAiServicesResponse,
  key: string,
): AiServiceSelection | null {
  if (key === AUTOMATIC_KEY) return { mode: "automatic" };
  if (key === OFF_KEY) return { mode: "off" };
  const service = view.services.find(
    (candidate) => serviceKey(candidate) === key,
  );
  return service === undefined
    ? null
    : { mode: "service", pluginId: service.pluginId, serviceId: service.id };
}

function rowDescription(
  view: SystemAiServicesResponse,
  row: AiTaskRow,
  testResult: AiTaskTestResult | undefined,
  t: TranslatorFn,
): string {
  const selection = view.selections[row.task];
  let current = "";
  if (selection.mode === "automatic") {
    const automatic = automaticServiceFor(view, row.task);
    current =
      automatic === null
        ? t(
            "settings.aiServices.fallbackUsing",
            " Nothing is ready, so bb falls back.",
          )
        : t("settings.aiServices.currentUsing", " Using {name}.", {
            name: automatic.displayName,
          });
  } else if (selection.mode === "service") {
    const service = view.services.find(
      (candidate) =>
        candidate.id === selection.serviceId &&
        candidate.pluginId === selection.pluginId,
    );
    current =
      service === undefined
        ? t(
            "settings.aiServices.pluginNotLoaded",
            " The {pluginId} plugin is not loaded.",
            { pluginId: selection.pluginId },
          )
        : service.status.ready
          ? ""
          : ` ${service.status.message}`;
  }
  const test =
    testResult === undefined
      ? ""
      : testResult.ok
        ? t(
            "settings.aiServices.testSuccess",
            " Test: “{text}” from {name} in {durationMs} ms.",
            {
              text: testResult.text,
              name: testResult.displayName,
              durationMs: testResult.durationMs,
            },
          )
        : t("settings.aiServices.testFailed", " Test failed: {message}", {
            message: testResult.message,
          });
  return `${t(row.hintKey, row.hint)}${current}${test}`;
}

export function AiServicesSettingsSection() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const aiServicesQuery = useSystemAiServices();
  const [testResults, setTestResults] = useState<
    Partial<Record<AiTextTask, AiTaskTestResult>>
  >({});
  const select = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (request: SetAiServiceSelectionRequest) =>
      sdk.system.setAiServiceSelection(request),
    onSuccess: (view) => {
      writeCachedAiServices(queryClient, view);
    },
    onError: (error) => {
      appToast.error(
        t("settings.aiServices.changeError", "Changing the AI service failed"),
        {
          description: error instanceof Error ? error.message : undefined,
        },
      );
    },
  });
  const test = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (task: AiTextTask) => sdk.system.testAiService({ task }),
    onSuccess: (result, task) => {
      setTestResults((current) => ({ ...current, [task]: result }));
    },
    onError: (error, task) => {
      const message =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : t("settings.aiServices.requestFailed", "The request failed");
      setTestResults((current) => ({
        ...current,
        [task]: { ok: false, message },
      }));
    },
  });

  const view = aiServicesQuery.data;
  return (
    <SettingsSection>
      <div className="space-y-5">
        {AI_TASK_ROWS.map((row) => {
          const rowLabel = t(row.labelKey, row.label);
          const rowHint = t(row.hintKey, row.hint);
          if (view === undefined) {
            return (
              <ChoiceDropdownSetting
                key={row.task}
                label={rowLabel}
                description={rowHint}
                triggerAriaLabel={rowLabel}
                options={[]}
                selected={{
                  key: AUTOMATIC_KEY,
                  title: t("settings.aiServices.loading", "Loading"),
                }}
                onSelect={() => undefined}
                disabled
              />
            );
          }
          const options = aiTaskOptions(view, row);
          const key = selectionKey(view.selections[row.task]);
          const selected = options.find((option) => option.key === key) ?? {
            key,
            title: t(
              "settings.aiServices.unavailablePlugin",
              "Unavailable plugin",
            ),
          };
          const testTask = row.testTask;
          return (
            <ChoiceDropdownSetting
              key={row.task}
              label={rowLabel}
              description={rowDescription(
                view,
                row,
                testTask === null ? undefined : testResults[testTask],
                t,
              )}
              triggerAriaLabel={rowLabel}
              options={options}
              selected={selected}
              disabled={select.isPending}
              onSelect={(nextKey) => {
                const selection = selectionFromKey(view, nextKey);
                if (selection === null) return;
                setTestResults((current) => {
                  if (testTask === null) return current;
                  const rest = { ...current };
                  delete rest[testTask];
                  return rest;
                });
                select.mutate({ task: row.task, selection });
              }}
            >
              {testTask === null ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t("settings.aiServices.testAria", "Test {label}", {
                    label: rowLabel.toLowerCase(),
                  })}
                  disabled={test.isPending}
                  onClick={() => test.mutate(testTask)}
                >
                  {test.isPending && test.variables === testTask
                    ? t("settings.aiServices.testing", "Testing…")
                    : t("settings.aiServices.test", "Test")}
                </Button>
              )}
            </ChoiceDropdownSetting>
          );
        })}
      </div>
    </SettingsSection>
  );
}
