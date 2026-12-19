// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClientTestHarness } from "@/test/queryClientTestHarness";
import { bentoAttentionModeAtom } from "@/lib/bento/attention-modes";
import { bentoOrchestratorThreadsAtom } from "@/lib/bento/stage-atoms";
import {
  bentoOrchestratorModelsAtom,
  BentoOrchestratorWidget,
} from "./BentoOrchestratorWidget";

const navigateMock = vi.hoisted(() => vi.fn());
const createThreadMutateAsyncMock = vi.hoisted(() => vi.fn());
const sendMessageMutateAsyncMock = vi.hoisted(() => vi.fn());
const uploadAttachmentMutateAsyncMock = vi.hoisted(() => vi.fn());
const useThreadMock = vi.hoisted(() => vi.fn());
const useThreadDefaultExecutionOptionsMock = vi.hoisted(() => vi.fn());
const useThreadTimelineMock = vi.hoisted(() => vi.fn());
const useThreadCreationOptionsSpy = vi.hoisted(() => vi.fn());
const useThreadCreationOptionsReturnMock = vi.hoisted(() => vi.fn());
const useHostsMock = vi.hoisted(() => vi.fn());
const useSystemConfigMock = vi.hoisted(() => vi.fn());
const setSelectedProviderIdMock = vi.hoisted(() => vi.fn());
const setSelectedModelMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock("@/hooks/mutations/project-mutations", () => ({
  useUploadPromptAttachment: () => ({
    isPending: false,
    mutateAsync: uploadAttachmentMutateAsyncMock,
  }),
}));

vi.mock("@/hooks/mutations/thread-runtime-mutations", () => ({
  useCreateThread: () => ({
    isPending: false,
    mutateAsync: createThreadMutateAsyncMock,
  }),
  useSendThreadMessage: () => ({
    isPending: false,
    mutateAsync: sendMessageMutateAsyncMock,
  }),
}));

vi.mock("@/hooks/queries/thread-queries", () => ({
  useThread: (...args: unknown[]) => useThreadMock(...args),
}));

vi.mock("@/hooks/queries/thread-default-execution-options-query", () => ({
  useThreadDefaultExecutionOptions: (...args: unknown[]) =>
    useThreadDefaultExecutionOptionsMock(...args),
}));

vi.mock("@/hooks/queries/thread-detail-queries", () => ({
  useThreadTimeline: (...args: unknown[]) => useThreadTimelineMock(...args),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => ({
    data: {
      sections: [],
      personalProject: {
        id: "proj_personal",
        kind: "personal",
        name: "Personal",
        sources: [],
        threads: [],
        defaultExecutionOptions: null,
        createdAt: 1,
        updatedAt: 1,
      },
      projects: [
        {
          id: "proj_alpha",
          kind: "project",
          name: "Alpha Studio",
          sources: [
            { type: "local_path", hostId: "host_1", path: "/tmp/alpha" },
          ],
          threads: [
            {
              id: "thr_pending",
              projectId: "proj_alpha",
              title: "Pending task",
              updatedAt: 100,
              createdAt: 10,
              archivedAt: null,
              deletedAt: null,
              status: "active",
              hasPendingInteraction: true,
              lastReadAt: 50,
              latestAttentionAt: 100,
            },
          ],
          defaultExecutionOptions: null,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
  }),
}));

vi.mock("@/hooks/queries/host-queries", () => ({
  useHosts: () => useHostsMock(),
  selectHosts: (hosts: unknown[] | undefined) => hosts ?? [],
  selectPrimaryHost: (hosts: Array<{ id: string }>) => hosts[0] ?? null,
}));

vi.mock("@/hooks/queries/system-queries", () => ({
  useSystemConfig: () => useSystemConfigMock(),
}));

vi.mock("@/hooks/queries/environment-provider-queries", () => ({
  useSystemEnvironmentProviders: () => ({
    providers: [
      {
        id: "project-checkout",
        displayName: "Local Checkout",
        machineProviderId: null,
        inputs: null,
        requires: {
          projectCheckout: true,
          gitCheckout: false,
          gitRemote: false,
          projectless: false,
        },
        availability: { status: "available" },
      },
      {
        id: "personal-workspace",
        displayName: "Personal Workspace",
        machineProviderId: null,
        inputs: null,
        requires: {
          projectCheckout: false,
          gitCheckout: false,
          gitRemote: false,
          projectless: true,
        },
        availability: { status: "available" },
      },
    ],
  }),
}));

vi.mock("@/hooks/queries/project-default-execution-options-query", () => ({
  useProjectDefaultExecutionOptions: () => ({ data: null }),
}));

vi.mock("@/hooks/useThreadCreationOptions", () => ({
  useThreadCreationOptions: (options: unknown) => {
    useThreadCreationOptionsSpy(options);
    return useThreadCreationOptionsReturnMock();
  },
}));

beforeEach(() => {
  useThreadMock.mockReturnValue({ data: undefined, isError: false });
  useThreadDefaultExecutionOptionsMock.mockReturnValue({ data: undefined });
  useThreadTimelineMock.mockReturnValue({ data: undefined, isLoading: false });
  useHostsMock.mockReturnValue({
    data: [
      {
        id: "host_1",
        name: "Local Mac",
        status: "connected",
        kind: "persistent",
      },
    ],
  });
  useSystemConfigMock.mockReturnValue({ data: { primaryHostId: "host_1" } });
  setSelectedProviderIdMock.mockReset();
  setSelectedModelMock.mockReset();
  useThreadCreationOptionsReturnMock.mockReturnValue({
    selectedProviderId: "codex",
    selectedModel: "gpt-5.4",
    activeModel: { model: "gpt-5.4" },
    reasoningLevel: "medium",
    permissionMode: "full",
    serviceTier: undefined,
    supportsServiceTier: false,
    executionInputSources: {},
    environmentSelectionValue: "provider:project-checkout",
    providers: [],
    providerOptions: [],
    modelOptions: [{ value: "gpt-5.4", label: "GPT-5.4" }],
    moreModelOptions: [],
    isLoadingModels: false,
    modelLoadFailed: false,
    setSelectedProviderId: setSelectedProviderIdMock,
    setSelectedModel: setSelectedModelMock,
  });
  useThreadCreationOptionsSpy.mockClear();
});

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
  createThreadMutateAsyncMock.mockReset();
  sendMessageMutateAsyncMock.mockReset();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe("BentoOrchestratorWidget", () => {
  it("renders empty hint, rotates summary strip, and creates a bound project orchestrator thread on submit", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const store = createStore();
    createThreadMutateAsyncMock.mockResolvedValue({
      id: "thr_orch_proj",
      projectId: "proj_alpha",
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="project" projectId="proj_alpha" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.getByTestId("bento-orchestrator-empty-hint").textContent,
    ).toContain("Оркестратор проекта");
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Ждут ответа: 1");

    act(() => {
      vi.advanceTimersByTime(4_600);
    });
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Сессий проекта: 1");

    fireEvent.click(screen.getByTestId("bento-orchestrator-dot-0"));
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Ждут ответа: 1");

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Проверь статус проекта" },
    });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    await waitFor(() => {
      expect(createThreadMutateAsyncMock).toHaveBeenCalledTimes(1);
    });

    const request = createThreadMutateAsyncMock.mock.calls[0]?.[0];
    expect(request.projectId).toBe("proj_alpha");
    expect(request.providerId).toBe("codex");
    expect(request.model).toBe("gpt-5.4");
    expect(request.executionInputSources).toEqual({
      providerId: "explicit",
      model: "explicit",
    });
    expect(request.input[0].visibility).toBe("agent-only");
    expect(request.input[0].text).toContain("Оркестратор проекта");
    expect(request.input[0].text).toContain("bb thread spawn --parent-self");
    expect(request.input[0].text).toContain("bb bento layout show/add/remove");
    expect(request.input[0].text).toContain(
      "bb bento init-extensions --install",
    );
    expect(request.input[0].text).toContain("bb-workspace-architect");
    expect(request.input[1].text).toBe("Проверь статус проекта");

    await waitFor(() => {
      expect(store.get(bentoOrchestratorThreadsAtom).projects.proj_alpha).toBe(
        "thr_orch_proj",
      );
    });
  });

  it("sends follow-up messages to an already bound office orchestrator thread and opens it on preview click", async () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_orch_office",
      projects: {},
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_orch_office",
        projectId: "proj_personal",
        title: "Глава офиса",
        status: "idle",
        deletedAt: null,
      },
      isError: false,
    });
    useThreadTimelineMock.mockReturnValue({
      data: {
        rows: [
          {
            id: "row_1",
            kind: "conversation",
            role: "assistant",
            text: "Готов координировать все проекты.",
          },
        ],
      },
      isLoading: false,
    });
    sendMessageMutateAsyncMock.mockResolvedValue({ delivery: "sent" });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" rows={2} />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const preview = screen.getByTestId("bento-orchestrator-preview");
    expect(preview.textContent).toContain("Готов координировать все проекты.");

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Собери сводку за сегодня" },
    });
    fireEvent.keyDown(screen.getByTestId("bento-orchestrator-input"), {
      key: "Enter",
    });

    await waitFor(() => {
      expect(sendMessageMutateAsyncMock).toHaveBeenCalledWith({
        id: "thr_orch_office",
        input: [
          { type: "text", text: "Собери сводку за сегодня", mentions: [] },
        ],
        mode: "auto",
        model: "gpt-5.4",
        executionInputSources: { model: "explicit" },
      });
    });
  });

  it("unbinds the current thread on New Dialog click without deleting it (office and project)", () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_orch_office",
      projects: { proj_alpha: "thr_orch_alpha" },
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_orch_alpha",
        projectId: "proj_alpha",
        title: "Оркестратор · Alpha Studio",
        status: "idle",
        deletedAt: null,
        updatedAt: Date.now(),
      },
      isError: false,
    });
    useThreadTimelineMock.mockReturnValue({
      data: { rows: [] },
      isLoading: false,
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget
              scope="project"
              projectId="proj_alpha"
              rows={2}
            />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.queryByTestId("bento-orchestrator-new-day-banner"),
    ).toBeNull();

    fireEvent.click(screen.getByTestId("bento-orchestrator-new-dialog"));

    expect(store.get(bentoOrchestratorThreadsAtom)).toEqual({
      office: "thr_orch_office",
      projects: {},
    });
    expect(screen.getByTestId("bento-orchestrator-empty-hint")).toBeDefined();
  });

  it("shows soft new-day banner for yesterday's thread and resets on click", () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_orch_yesterday",
      projects: {},
    });
    const yesterdayMs = Date.now() - 36 * 60 * 60 * 1000;
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_orch_yesterday",
        projectId: "proj_personal",
        title: "Глава офиса",
        status: "idle",
        deletedAt: null,
        updatedAt: yesterdayMs,
      },
      isError: false,
    });
    useThreadTimelineMock.mockReturnValue({
      data: { rows: [] },
      isLoading: false,
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" rows={2} />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.getByTestId("bento-orchestrator-new-day-banner"),
    ).toBeDefined();

    fireEvent.click(screen.getByTestId("bento-orchestrator-new-day-button"));

    expect(store.get(bentoOrchestratorThreadsAtom).office).toBeNull();
    expect(
      screen.queryByTestId("bento-orchestrator-new-day-banner"),
    ).toBeNull();
  });

  it("uploads pasted and dropped images, shows previews, and sends localImage attachments", async () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_orch_office",
      projects: {},
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_orch_office",
        projectId: "proj_personal",
        title: "Глава офиса",
        status: "idle",
        deletedAt: null,
        updatedAt: Date.now(),
      },
      isError: false,
    });
    useThreadTimelineMock.mockReturnValue({
      data: { rows: [] },
      isLoading: false,
    });
    uploadAttachmentMutateAsyncMock.mockReset();
    uploadAttachmentMutateAsyncMock
      .mockResolvedValueOnce({
        type: "localImage",
        path: "attachments/pasted.png",
        name: "pasted.png",
        mimeType: "image/png",
      })
      .mockResolvedValueOnce({
        type: "localImage",
        path: "attachments/dropped.png",
        name: "dropped.png",
        mimeType: "image/png",
      });
    sendMessageMutateAsyncMock.mockReset();
    sendMessageMutateAsyncMock.mockResolvedValue({ delivery: "sent" });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" rows={2} />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const pastedFile = new File(["img"], "pasted.png", { type: "image/png" });
    fireEvent.paste(screen.getByTestId("bento-orchestrator-input"), {
      clipboardData: {
        items: [{ kind: "file", getAsFile: () => pastedFile }],
        files: [pastedFile],
        getData: () => "",
      },
    });

    await waitFor(() => {
      expect(
        screen.getAllByTestId("bento-orchestrator-attachment-item"),
      ).toHaveLength(1);
    });

    const droppedFile = new File(["img2"], "dropped.png", {
      type: "image/png",
    });
    fireEvent.drop(screen.getByTestId("bento-orchestrator-form"), {
      dataTransfer: {
        types: ["Files"],
        files: [droppedFile],
      },
    });

    await waitFor(() => {
      expect(
        screen.getAllByTestId("bento-orchestrator-attachment-item"),
      ).toHaveLength(2);
    });

    const removeButtons = screen.getAllByTestId(
      "bento-orchestrator-attachment-remove",
    );
    fireEvent.click(removeButtons[1]!);
    expect(
      screen.getAllByTestId("bento-orchestrator-attachment-item"),
    ).toHaveLength(1);

    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    await waitFor(() => {
      expect(sendMessageMutateAsyncMock).toHaveBeenCalledWith({
        id: "thr_orch_office",
        input: [
          {
            type: "localImage",
            path: "attachments/pasted.png",
          },
        ],
        mode: "auto",
        model: "gpt-5.4",
        executionInputSources: { model: "explicit" },
      });
    });

    expect(screen.queryByTestId("bento-orchestrator-attachments")).toBeNull();
  });

  it("syncs model picker options to the bound thread's real provider and model instead of stale saved preference", () => {
    const store = createStore();
    store.set(bentoOrchestratorModelsAtom, {
      "project:proj_alpha": { providerId: "codex", model: "gpt-6.2-sol" },
    });
    store.set(bentoOrchestratorThreadsAtom, {
      office: null,
      projects: { proj_alpha: "thr_bound_antigravity" },
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_bound_antigravity",
        projectId: "proj_alpha",
        providerId: "acp-antigravity",
        title: "Оркестратор · Alpha Studio",
        status: "idle",
        deletedAt: null,
      },
      isError: false,
    });
    useThreadDefaultExecutionOptionsMock.mockReturnValue({
      data: {
        model: "gemini-4-neon",
        reasoningLevel: "medium",
        permissionMode: "full",
        serviceTier: "default",
      },
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="project" projectId="proj_alpha" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const lastCallOptions = useThreadCreationOptionsSpy.mock.calls.at(-1)?.[0];
    expect(lastCallOptions).toMatchObject({
      resetKey: "orchestrator:project:proj_alpha:thr_bound_antigravity",
      initialProviderId: "acp-antigravity",
      initialModel: "gemini-4-neon",
      preferReadyProviderWhenUnset: false,
    });
  });

  it("creates a bb-harness thread with project-default environment even when no host/environment is ready", async () => {
    const store = createStore();
    useHostsMock.mockReturnValue({ data: [] });
    useSystemConfigMock.mockReturnValue({ data: { primaryHostId: null } });
    useThreadCreationOptionsReturnMock.mockReturnValue({
      selectedProviderId: "bb-harness",
      selectedModel: "claude-sonnet-4-6",
      activeModel: {
        model: "claude-sonnet-4-6",
        displayName: "Claude Sonnet 4.6",
      },
      reasoningLevel: "medium",
      permissionMode: "full",
      serviceTier: "fast",
      supportsServiceTier: false,
      executionInputSources: {},
      environmentSelectionValue: "",
      providers: [
        {
          id: "bb-harness",
          displayName: "bb harness",
          placement: "server",
          pluginId: "bb-harness",
          strings: {
            signInHint:
              "Sign in to a provider in Settings -> Plugins -> bb harness",
          },
        },
      ],
      providerOptions: [{ value: "bb-harness", label: "bb harness" }],
      modelOptions: [
        { value: "claude-sonnet-4-6", label: "Claude Sonnet 4.6" },
      ],
      moreModelOptions: [],
      isLoadingModels: false,
      modelLoadFailed: false,
      setSelectedProviderId: setSelectedProviderIdMock,
      setSelectedModel: setSelectedModelMock,
    });
    createThreadMutateAsyncMock.mockResolvedValue({
      id: "thr_bb_harness_office",
      projectId: "proj_personal",
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(screen.getByTestId("bento-orchestrator-server-badge")).toBeDefined();

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Собери статус по всем тредам" },
    });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    await waitFor(() => {
      expect(createThreadMutateAsyncMock).toHaveBeenCalledTimes(1);
    });

    const request = createThreadMutateAsyncMock.mock.calls[0]?.[0];
    expect(request.providerId).toBe("bb-harness");
    expect(request.model).toBe("claude-sonnet-4-6");
    expect(request.environment).toEqual({ type: "project-default" });
    expect(request.serviceTier).toBeUndefined();
    expect(request.input[0].text).toContain("bb-harness");
  });

  it("selects office-dispatcher role without changing provider engine", () => {
    const store = createStore();
    useThreadCreationOptionsReturnMock.mockReturnValue({
      selectedProviderId: "codex",
      selectedModel: "gpt-5.4",
      activeModel: { model: "gpt-5.4", displayName: "GPT-5.4" },
      reasoningLevel: "medium",
      permissionMode: "full",
      serviceTier: undefined,
      supportsServiceTier: false,
      executionInputSources: {},
      environmentSelectionValue: "provider:project-checkout",
      providers: [
        {
          id: "codex",
          displayName: "Codex",
          placement: "local",
          pluginId: "codex",
        },
        {
          id: "bb-harness",
          displayName: "bb harness",
          placement: "server",
          pluginId: "bb-harness",
        },
      ],
      providerOptions: [
        { value: "codex", label: "Codex" },
        { value: "bb-harness", label: "bb harness" },
      ],
      modelOptions: [{ value: "gpt-5.4", label: "GPT-5.4" }],
      moreModelOptions: [],
      isLoadingModels: false,
      modelLoadFailed: false,
      setSelectedProviderId: setSelectedProviderIdMock,
      setSelectedModel: setSelectedModelMock,
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    fireEvent.click(screen.getByTestId("bento-orchestrator-model-trigger"));
    const presetButton = screen.getByTestId(
      "bento-orchestrator-dispatcher-preset",
    );
    fireEvent.click(presetButton);

    expect(setSelectedProviderIdMock).not.toHaveBeenCalled();
    expect(
      screen
        .getByTestId("bento-orchestrator-role-trigger")
        .getAttribute("title"),
    ).toContain("Офисный диспетчер");
  });

  it("shows explicit warning when bound thread fails after creation instead of silently switching provider", () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_errored_1",
      projects: {},
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_errored_1",
        projectId: "__personal__",
        providerId: "acp-antigravity",
        title: "Глава офиса",
        status: "error",
        deletedAt: null,
      },
      isError: false,
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.getByTestId("bento-orchestrator-post-create-error").textContent,
    ).toContain("Автопереход на резерв отключён");
  });

  it("shows Russian sign-in hint and blocks submit when bb-harness has 0 models", () => {
    const store = createStore();
    useThreadCreationOptionsReturnMock.mockReturnValue({
      selectedProviderId: "bb-harness",
      selectedModel: "",
      activeModel: null,
      reasoningLevel: "medium",
      permissionMode: "full",
      serviceTier: undefined,
      supportsServiceTier: false,
      executionInputSources: {},
      environmentSelectionValue: "",
      providers: [
        {
          id: "bb-harness",
          displayName: "bb harness",
          placement: "server",
          pluginId: "bb-harness",
          strings: {
            signInHint:
              "Sign in to a provider in Settings -> Plugins -> bb harness",
          },
        },
      ],
      providerOptions: [{ value: "bb-harness", label: "bb harness" }],
      modelOptions: [],
      moreModelOptions: [],
      isLoadingModels: false,
      modelLoadFailed: false,
      setSelectedProviderId: setSelectedProviderIdMock,
      setSelectedModel: setSelectedModelMock,
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    fireEvent.click(screen.getByTestId("bento-orchestrator-model-trigger"));
    expect(
      screen.getByTestId("bento-orchestrator-server-signin-hint").textContent,
    ).toContain("Настройки → Плагины → bb harness");

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Запусти задачу" },
    });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    expect(createThreadMutateAsyncMock).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "В bb harness ещё не подключена модель — откройте Настройки → Плагины → bb harness",
      ),
    ).toBeDefined();
  });

  it("renders voice input button safely in jsdom and opens Swarm Conductor popover", () => {
    const store = createStore();
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="project" projectId="proj_alpha" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const voiceButton = screen.getByTestId("bento-orchestrator-voice");
    expect(voiceButton).toBeDefined();
    fireEvent.click(voiceButton);
    expect(
      screen.getByTestId("bento-orchestrator-error").textContent,
    ).toContain("Голосовой ввод");

    const swarmTrigger = screen.getByTestId("bento-orchestrator-swarm-trigger");
    expect(
      screen.getByTestId("bento-orchestrator-swarm-badge").textContent,
    ).toBe("1");
    fireEvent.click(swarmTrigger);

    expect(screen.getByTestId("bento-swarm-thread-thr_pending")).toBeDefined();
    expect(screen.getByTestId("bento-swarm-mode-steer")).toBeDefined();
    expect(screen.getByTestId("bento-swarm-mode-queue")).toBeDefined();
  });

  it("intercepts explicit attention mode commands without calling LLM", () => {
    const store = createStore();
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="project" projectId="proj_alpha" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const input = screen.getByTestId(
      "bento-orchestrator-input",
    ) as HTMLTextAreaElement;

    fireEvent.change(input, { target: { value: "/mode focus" } });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    expect(store.get(bentoAttentionModeAtom)).toBe("focus");
    expect(input.value).toBe("");
    expect(createThreadMutateAsyncMock).not.toHaveBeenCalled();
    expect(sendMessageMutateAsyncMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "включи триаж" } });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    expect(store.get(bentoAttentionModeAtom)).toBe("triage");
    expect(input.value).toBe("");
    expect(createThreadMutateAsyncMock).not.toHaveBeenCalled();
  });
});
