import { t } from "@bb/i18n";
import {
  QUESTION_SELECT_APP_COMMAND_IDS,
  PANE_FOCUS_APP_COMMAND_IDS,
  THREAD_JUMP_APP_COMMAND_IDS,
  type AppCommandId,
} from "@bb/domain";

interface AppCommandMetadata {
  command: AppCommandId;
  description: string;
  label: string;
  paletteVisible: boolean;
}

interface AppCommandGroup {
  commands: readonly AppCommandMetadata[];
  label: string;
}

function command(
  id: AppCommandId,
  label: string,
  description: string,
): AppCommandMetadata {
  return { command: id, description, label, paletteVisible: true };
}

function paletteHiddenCommand(
  id: AppCommandId,
  label: string,
  description: string,
): AppCommandMetadata {
  return { command: id, description, label, paletteVisible: false };
}

export const APP_COMMAND_GROUPS: readonly AppCommandGroup[] = [
  {
    label: "Threads",
    commands: [
      command(
        "thread.new",
        "New thread",
        "Start a thread in the active project.",
      ),
      command(
        "thread.search",
        "Search threads",
        "Search threads in the quick palette.",
      ),
      command("thread.rename", "Rename thread", "Rename the focused thread."),
      command(
        "thread.archive",
        "Archive thread",
        "Archive the focused thread.",
      ),
      command(
        "thread.markRead",
        "Mark thread read or unread",
        "Mark the focused thread read or unread.",
      ),
      command(
        "thread.pin",
        "Pin or unpin thread",
        "Pin or unpin the focused thread.",
      ),
      command(
        "thread.previous",
        "Previous thread",
        "Open the previous visible sidebar thread.",
      ),
      command(
        "thread.next",
        "Next thread",
        "Open the next visible sidebar thread.",
      ),
      ...THREAD_JUMP_APP_COMMAND_IDS.map((id, index) =>
        paletteHiddenCommand(
          id,
          `Open thread ${index + 1}`,
          `Open visible sidebar thread ${index + 1}.`,
        ),
      ),
    ],
  },
  {
    label: "Window and layout",
    commands: [
      paletteHiddenCommand(
        "palette.open",
        "Open quick palette",
        "Search and run bb commands from the keyboard.",
      ),
      command("window.new", "New window", "Open another bb desktop window."),
      command(
        "window.find",
        "Find in window",
        "Search the text shown in the current bb desktop window.",
      ),
      command(
        "window.reload",
        "Reload window",
        "Reload the current bb desktop window.",
      ),
      paletteHiddenCommand(
        "window.forceReload",
        "Force reload window",
        "Reload the current bb desktop window, bypassing the cache.",
      ),
      command("history.back", "Go back", "Go back in this window's history."),
      command(
        "history.forward",
        "Go forward",
        "Go forward in this window's history.",
      ),
      command(
        "app.back",
        "Back to app",
        "Return from Settings, Plugins, Skills, or a plugin page with its own sidebar to the app.",
      ),
      command("settings.open", "Open settings", "Open bb settings."),
      command(
        "settings.openServers",
        "Open server settings",
        "Open settings to add or manage bb servers.",
      ),
      paletteHiddenCommand(
        "settings.search",
        "Search settings",
        "Focus the search field on the Settings page.",
      ),
      command(
        "sidebar.toggle",
        "Toggle sidebar",
        "Show or hide the app sidebar.",
      ),
      command(
        "panel.previousTab",
        "Previous panel tab",
        "Select the previous visible right-panel tab, wrapping across panel splits.",
      ),
      command(
        "panel.nextTab",
        "Next panel tab",
        "Select the next visible right-panel tab, wrapping across panel splits.",
      ),
      command(
        "panel.previousNewTabItem",
        "Previous New tab item",
        "Focus the previous search, action, or recent item on the selected New tab page.",
      ),
      command(
        "panel.nextNewTabItem",
        "Next New tab item",
        "Focus the next search, action, or recent item on the selected New tab page.",
      ),
      command(
        "panel.newTab",
        "New panel tab",
        "Open a tab in the secondary panel.",
      ),
      command(
        "panel.reopenClosedTab",
        "Reopen closed panel tab",
        "Reopen the most recently closed secondary panel tab.",
      ),
      command(
        "panel.close",
        "Close panel tab",
        "Close the active panel tab or terminal.",
      ),
      command(
        "panel.toggle",
        "Toggle panel",
        "Show or hide the secondary panel.",
      ),
      command(
        "panel.fullScreen.toggle",
        "Toggle panel full screen",
        "Expand the right panel over the conversation, or restore the conversation.",
      ),
      command(
        "pane.focus.left",
        "Focus chat pane left",
        "Focus the chat pane to the left of the current pane.",
      ),
      command(
        "pane.focus.right",
        "Focus chat pane right",
        "Focus the chat pane to the right of the current pane.",
      ),
      command(
        "pane.focus.up",
        "Focus chat pane up",
        "Focus the chat pane above the current pane.",
      ),
      command(
        "pane.focus.down",
        "Focus chat pane down",
        "Focus the chat pane below the current pane.",
      ),
      command(
        "pane.focus.previous",
        "Focus previous chat pane",
        "Focus the previous chat pane in reading order.",
      ),
      command(
        "pane.focus.next",
        "Focus next chat pane",
        "Focus the next chat pane in reading order.",
      ),
      ...PANE_FOCUS_APP_COMMAND_IDS.map((id, index) =>
        paletteHiddenCommand(
          id,
          `Focus chat pane ${index + 1}`,
          `Focus chat pane ${index + 1} in reading order.`,
        ),
      ),
      command(
        "pane.maximize.toggle",
        "Toggle focused chat pane size",
        "Maximize the focused chat pane or restore its split layout.",
      ),
      command(
        "pane.close",
        "Close focused chat pane",
        "Close the focused chat pane when more than one is open.",
      ),
      command(
        "logs.openServerDaemon",
        "Open local logs",
        "Open local desktop, server, and host daemon logs.",
      ),
      command(
        "dataDirectory.open",
        "Open data directory",
        "Reveal the bb data directory in the system file manager.",
      ),
      command(
        "notifications.open",
        "Show all notifications",
        "Open the notification center to read and clear past notifications.",
      ),
      command(
        "plugins.enterSafeMode",
        "Turn on plugin safe mode",
        "Stop every plugin you installed, keeping each plugin's enabled setting. Plugins included with bb keep running.",
      ),
      command(
        "plugins.exitSafeMode",
        "Turn off plugin safe mode",
        "Restart the plugins that were enabled before safe mode.",
      ),
      command(
        "plugins.pruneCache",
        "Clean up plugin cache",
        "Delete cached plugin versions that no installed plugin uses, such as versions left by earlier bb releases.",
      ),
    ],
  },
  {
    label: "Files and terminal",
    commands: [
      command(
        "file.quickOpen",
        "Quick open file",
        "Search the thread's files in a new panel tab.",
      ),
      command(
        "terminal.open",
        "Open terminal",
        "Open a terminal in the secondary panel.",
      ),
      command(
        "terminal.find",
        "Find in terminal",
        "Search the focused terminal scrollback.",
      ),
      command(
        "workspace.openPreferred",
        "Open in preferred app",
        "Open the thread's folder in the preferred editor or terminal.",
      ),
    ],
  },
  {
    label: "Composer and models",
    commands: [
      command(
        "composer.focus",
        "Focus composer",
        "Focus the active composer's input and move the caret to the end.",
      ),
      command(
        "modelPicker.toggle",
        "Toggle model picker",
        "Open or close the focused composer's model picker.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleModel",
        "Cycle model forward",
        "Select the next model of the composer's provider, wrapping at the end.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleModelBackward",
        "Cycle model backward",
        "Select the previous model of the composer's provider, wrapping at the beginning.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleProvider",
        "Cycle provider forward",
        "Select the next provider for the composer, wrapping at the end.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleProviderBackward",
        "Cycle provider backward",
        "Select the previous provider for the composer, wrapping at the beginning.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleReasoning",
        "Cycle reasoning effort forward",
        "Select the next higher supported reasoning effort, wrapping after the highest.",
      ),
      paletteHiddenCommand(
        "modelPicker.cycleReasoningBackward",
        "Cycle reasoning effort backward",
        "Select the next lower supported reasoning effort, wrapping before the lowest.",
      ),
    ],
  },
  {
    label: "Browser",
    commands: [
      command(
        "browser.focusLocation",
        "Focus location",
        "Focus the embedded browser address bar.",
      ),
      command(
        "browser.reload",
        "Reload page",
        "Reload the active embedded browser page.",
      ),
      command(
        "browser.find",
        "Find in page",
        "Open the find bar for the active embedded browser page.",
      ),
    ],
  },
  {
    label: "Questions",
    commands: [
      ...QUESTION_SELECT_APP_COMMAND_IDS.map((id, index) =>
        paletteHiddenCommand(
          id,
          `Choose answer ${index + 1}`,
          `Choose visible answer ${index + 1} when bb asks a question.`,
        ),
      ),
      paletteHiddenCommand(
        "question.submit",
        "Submit answers or go to the next question",
        "Press the question card's Next or Submit button.",
      ),
      paletteHiddenCommand(
        "question.previous",
        "Previous question",
        "Show the previous question on a card with several questions.",
      ),
      paletteHiddenCommand(
        "question.next",
        "Next question",
        "Show the next question without submitting.",
      ),
      paletteHiddenCommand(
        "question.cancel",
        "Cancel question",
        "Press the question card's Cancel button.",
      ),
    ],
  },
];

export function translateAppCommandGroupLabel(label: string): string {
  switch (label) {
    case "Threads":
      return t("appLib.commands.group.Threads", "Threads");
    case "Window and layout":
      return t("appLib.commands.group.Window and layout", "Window and layout");
    case "Workspace":
      return t("appLib.commands.group.Workspace", "Workspace");
    case "Composer and models":
      return t(
        "appLib.commands.group.Composer and models",
        "Composer and models",
      );
    case "Browser":
      return t("appLib.commands.group.Browser", "Browser");
    case "Questions":
      return t("appLib.commands.group.Questions", "Questions");
    default:
      return label;
  }
}

export function translateAppCommandMetadata(
  metadata: AppCommandMetadata,
): AppCommandMetadata {
  const threadJumpIndex = THREAD_JUMP_APP_COMMAND_IDS.indexOf(
    metadata.command as (typeof THREAD_JUMP_APP_COMMAND_IDS)[number],
  );
  if (threadJumpIndex !== -1) {
    return {
      ...metadata,
      label: t("appLib.commands.thread.jump.label", "Open thread {index}", {
        index: threadJumpIndex + 1,
      }),
      description: t(
        "appLib.commands.thread.jump.description",
        "Open visible sidebar thread {index}.",
        { index: threadJumpIndex + 1 },
      ),
    };
  }
  const paneFocusIndex = PANE_FOCUS_APP_COMMAND_IDS.indexOf(
    metadata.command as (typeof PANE_FOCUS_APP_COMMAND_IDS)[number],
  );
  if (paneFocusIndex !== -1) {
    return {
      ...metadata,
      label: t("appLib.commands.pane.focus.jump.label", "Focus chat pane {index}", {
        index: paneFocusIndex + 1,
      }),
      description: t(
        "appLib.commands.pane.focus.jump.description",
        "Focus chat pane {index} in reading order.",
        { index: paneFocusIndex + 1 },
      ),
    };
  }
  const questionIndex = QUESTION_SELECT_APP_COMMAND_IDS.indexOf(
    metadata.command as (typeof QUESTION_SELECT_APP_COMMAND_IDS)[number],
  );
  if (questionIndex !== -1) {
    return {
      ...metadata,
      label: t(
        "appLib.commands.question.select.label",
        "Choose answer {index}",
        { index: questionIndex + 1 },
      ),
      description: t(
        "appLib.commands.question.select.description",
        "Choose visible answer {index} when bb asks a question.",
        { index: questionIndex + 1 },
      ),
    };
  }
  switch (metadata.command) {
    case "thread.new":
      return {
        ...metadata,
        label: t("appLib.commands.thread.new.label", metadata.label),
        description: t(
          "appLib.commands.thread.new.description",
          metadata.description,
        ),
      };
    case "thread.search":
      return {
        ...metadata,
        label: t("appLib.commands.thread.search.label", metadata.label),
        description: t(
          "appLib.commands.thread.search.description",
          metadata.description,
        ),
      };
    case "thread.rename":
      return {
        ...metadata,
        label: t("appLib.commands.thread.rename.label", metadata.label),
        description: t(
          "appLib.commands.thread.rename.description",
          metadata.description,
        ),
      };
    case "thread.archive":
      return {
        ...metadata,
        label: t("appLib.commands.thread.archive.label", metadata.label),
        description: t(
          "appLib.commands.thread.archive.description",
          metadata.description,
        ),
      };
    case "thread.markRead":
      return {
        ...metadata,
        label: t("appLib.commands.thread.markRead.label", metadata.label),
        description: t(
          "appLib.commands.thread.markRead.description",
          metadata.description,
        ),
      };
    case "thread.pin":
      return {
        ...metadata,
        label: t("appLib.commands.thread.pin.label", metadata.label),
        description: t(
          "appLib.commands.thread.pin.description",
          metadata.description,
        ),
      };
    case "thread.previous":
      return {
        ...metadata,
        label: t("appLib.commands.thread.previous.label", metadata.label),
        description: t(
          "appLib.commands.thread.previous.description",
          metadata.description,
        ),
      };
    case "thread.next":
      return {
        ...metadata,
        label: t("appLib.commands.thread.next.label", metadata.label),
        description: t(
          "appLib.commands.thread.next.description",
          metadata.description,
        ),
      };
    case "palette.open":
      return {
        ...metadata,
        label: t("appLib.commands.palette.open.label", metadata.label),
        description: t(
          "appLib.commands.palette.open.description",
          metadata.description,
        ),
      };
    case "window.new":
      return {
        ...metadata,
        label: t("appLib.commands.window.new.label", metadata.label),
        description: t(
          "appLib.commands.window.new.description",
          metadata.description,
        ),
      };
    case "window.find":
      return {
        ...metadata,
        label: t("appLib.commands.window.find.label", metadata.label),
        description: t(
          "appLib.commands.window.find.description",
          metadata.description,
        ),
      };
    case "window.reload":
      return {
        ...metadata,
        label: t("appLib.commands.window.reload.label", metadata.label),
        description: t(
          "appLib.commands.window.reload.description",
          metadata.description,
        ),
      };
    case "window.forceReload":
      return {
        ...metadata,
        label: t("appLib.commands.window.forceReload.label", metadata.label),
        description: t(
          "appLib.commands.window.forceReload.description",
          metadata.description,
        ),
      };
    case "history.back":
      return {
        ...metadata,
        label: t("appLib.commands.history.back.label", metadata.label),
        description: t(
          "appLib.commands.history.back.description",
          metadata.description,
        ),
      };
    case "history.forward":
      return {
        ...metadata,
        label: t("appLib.commands.history.forward.label", metadata.label),
        description: t(
          "appLib.commands.history.forward.description",
          metadata.description,
        ),
      };
    case "app.back":
      return {
        ...metadata,
        label: t("appLib.commands.app.back.label", metadata.label),
        description: t(
          "appLib.commands.app.back.description",
          metadata.description,
        ),
      };
    case "settings.open":
      return {
        ...metadata,
        label: t("appLib.commands.settings.open.label", metadata.label),
        description: t(
          "appLib.commands.settings.open.description",
          metadata.description,
        ),
      };
    case "settings.openServers":
      return {
        ...metadata,
        label: t("appLib.commands.settings.openServers.label", metadata.label),
        description: t(
          "appLib.commands.settings.openServers.description",
          metadata.description,
        ),
      };
    case "settings.search":
      return {
        ...metadata,
        label: t("appLib.commands.settings.search.label", metadata.label),
        description: t(
          "appLib.commands.settings.search.description",
          metadata.description,
        ),
      };
    case "sidebar.toggle":
      return {
        ...metadata,
        label: t("appLib.commands.sidebar.toggle.label", metadata.label),
        description: t(
          "appLib.commands.sidebar.toggle.description",
          metadata.description,
        ),
      };
    case "panel.previousTab":
      return {
        ...metadata,
        label: t("appLib.commands.panel.previousTab.label", metadata.label),
        description: t(
          "appLib.commands.panel.previousTab.description",
          metadata.description,
        ),
      };
    case "panel.nextTab":
      return {
        ...metadata,
        label: t("appLib.commands.panel.nextTab.label", metadata.label),
        description: t(
          "appLib.commands.panel.nextTab.description",
          metadata.description,
        ),
      };
    case "panel.previousNewTabItem":
      return {
        ...metadata,
        label: t(
          "appLib.commands.panel.previousNewTabItem.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.panel.previousNewTabItem.description",
          metadata.description,
        ),
      };
    case "panel.nextNewTabItem":
      return {
        ...metadata,
        label: t("appLib.commands.panel.nextNewTabItem.label", metadata.label),
        description: t(
          "appLib.commands.panel.nextNewTabItem.description",
          metadata.description,
        ),
      };
    case "panel.newTab":
      return {
        ...metadata,
        label: t("appLib.commands.panel.newTab.label", metadata.label),
        description: t(
          "appLib.commands.panel.newTab.description",
          metadata.description,
        ),
      };
    case "panel.reopenClosedTab":
      return {
        ...metadata,
        label: t("appLib.commands.panel.reopenClosedTab.label", metadata.label),
        description: t(
          "appLib.commands.panel.reopenClosedTab.description",
          metadata.description,
        ),
      };
    case "panel.close":
      return {
        ...metadata,
        label: t("appLib.commands.panel.close.label", metadata.label),
        description: t(
          "appLib.commands.panel.close.description",
          metadata.description,
        ),
      };
    case "panel.toggle":
      return {
        ...metadata,
        label: t("appLib.commands.panel.toggle.label", metadata.label),
        description: t(
          "appLib.commands.panel.toggle.description",
          metadata.description,
        ),
      };
    case "panel.fullScreen.toggle":
      return {
        ...metadata,
        label: t("appLib.commands.panel.fullScreen.toggle.label", metadata.label),
        description: t(
          "appLib.commands.panel.fullScreen.toggle.description",
          metadata.description,
        ),
      };
    case "pane.focus.left":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.left.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.left.description",
          metadata.description,
        ),
      };
    case "pane.focus.right":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.right.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.right.description",
          metadata.description,
        ),
      };
    case "pane.focus.up":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.up.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.up.description",
          metadata.description,
        ),
      };
    case "pane.focus.down":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.down.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.down.description",
          metadata.description,
        ),
      };
    case "pane.focus.previous":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.previous.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.previous.description",
          metadata.description,
        ),
      };
    case "pane.focus.next":
      return {
        ...metadata,
        label: t("appLib.commands.pane.focus.next.label", metadata.label),
        description: t(
          "appLib.commands.pane.focus.next.description",
          metadata.description,
        ),
      };
    case "pane.maximize.toggle":
      return {
        ...metadata,
        label: t("appLib.commands.pane.maximize.toggle.label", metadata.label),
        description: t(
          "appLib.commands.pane.maximize.toggle.description",
          metadata.description,
        ),
      };
    case "pane.close":
      return {
        ...metadata,
        label: t("appLib.commands.pane.close.label", metadata.label),
        description: t(
          "appLib.commands.pane.close.description",
          metadata.description,
        ),
      };
    case "logs.openServerDaemon":
      return {
        ...metadata,
        label: t("appLib.commands.logs.openServerDaemon.label", metadata.label),
        description: t(
          "appLib.commands.logs.openServerDaemon.description",
          metadata.description,
        ),
      };
    case "dataDirectory.open":
      return {
        ...metadata,
        label: t("appLib.commands.dataDirectory.open.label", metadata.label),
        description: t(
          "appLib.commands.dataDirectory.open.description",
          metadata.description,
        ),
      };
    case "notifications.open":
      return {
        ...metadata,
        label: t("appLib.commands.notifications.open.label", metadata.label),
        description: t(
          "appLib.commands.notifications.open.description",
          metadata.description,
        ),
      };
    case "plugins.enterSafeMode":
      return {
        ...metadata,
        label: t("appLib.commands.plugins.enterSafeMode.label", metadata.label),
        description: t(
          "appLib.commands.plugins.enterSafeMode.description",
          metadata.description,
        ),
      };
    case "plugins.exitSafeMode":
      return {
        ...metadata,
        label: t("appLib.commands.plugins.exitSafeMode.label", metadata.label),
        description: t(
          "appLib.commands.plugins.exitSafeMode.description",
          metadata.description,
        ),
      };
    case "plugins.pruneCache":
      return {
        ...metadata,
        label: t("appLib.commands.plugins.pruneCache.label", metadata.label),
        description: t(
          "appLib.commands.plugins.pruneCache.description",
          metadata.description,
        ),
      };
    case "file.quickOpen":
      return {
        ...metadata,
        label: t("appLib.commands.file.quickOpen.label", metadata.label),
        description: t(
          "appLib.commands.file.quickOpen.description",
          metadata.description,
        ),
      };
    case "terminal.open":
      return {
        ...metadata,
        label: t("appLib.commands.terminal.open.label", metadata.label),
        description: t(
          "appLib.commands.terminal.open.description",
          metadata.description,
        ),
      };
    case "terminal.find":
      return {
        ...metadata,
        label: t("appLib.commands.terminal.find.label", metadata.label),
        description: t(
          "appLib.commands.terminal.find.description",
          metadata.description,
        ),
      };
    case "workspace.openPreferred":
      return {
        ...metadata,
        label: t(
          "appLib.commands.workspace.openPreferred.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.workspace.openPreferred.description",
          metadata.description,
        ),
      };
    case "composer.focus":
      return {
        ...metadata,
        label: t("appLib.commands.composer.focus.label", metadata.label),
        description: t(
          "appLib.commands.composer.focus.description",
          metadata.description,
        ),
      };
    case "modelPicker.toggle":
      return {
        ...metadata,
        label: t("appLib.commands.modelPicker.toggle.label", metadata.label),
        description: t(
          "appLib.commands.modelPicker.toggle.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleModel":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleModel.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleModel.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleModelBackward":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleModelBackward.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleModelBackward.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleProvider":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleProvider.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleProvider.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleProviderBackward":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleProviderBackward.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleProviderBackward.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleReasoning":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleReasoning.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleReasoning.description",
          metadata.description,
        ),
      };
    case "modelPicker.cycleReasoningBackward":
      return {
        ...metadata,
        label: t(
          "appLib.commands.modelPicker.cycleReasoningBackward.label",
          metadata.label,
        ),
        description: t(
          "appLib.commands.modelPicker.cycleReasoningBackward.description",
          metadata.description,
        ),
      };
    case "browser.focusLocation":
      return {
        ...metadata,
        label: t("appLib.commands.browser.focusLocation.label", metadata.label),
        description: t(
          "appLib.commands.browser.focusLocation.description",
          metadata.description,
        ),
      };
    case "browser.reload":
      return {
        ...metadata,
        label: t("appLib.commands.browser.reload.label", metadata.label),
        description: t(
          "appLib.commands.browser.reload.description",
          metadata.description,
        ),
      };
    case "browser.find":
      return {
        ...metadata,
        label: t("appLib.commands.browser.find.label", metadata.label),
        description: t(
          "appLib.commands.browser.find.description",
          metadata.description,
        ),
      };
    case "question.submit":
      return {
        ...metadata,
        label: t("appLib.commands.question.submit.label", metadata.label),
        description: t(
          "appLib.commands.question.submit.description",
          metadata.description,
        ),
      };
    case "question.previous":
      return {
        ...metadata,
        label: t("appLib.commands.question.previous.label", metadata.label),
        description: t(
          "appLib.commands.question.previous.description",
          metadata.description,
        ),
      };
    case "question.next":
      return {
        ...metadata,
        label: t("appLib.commands.question.next.label", metadata.label),
        description: t(
          "appLib.commands.question.next.description",
          metadata.description,
        ),
      };
    case "question.cancel":
      return {
        ...metadata,
        label: t("appLib.commands.question.cancel.label", metadata.label),
        description: t(
          "appLib.commands.question.cancel.description",
          metadata.description,
        ),
      };
    default:
      return metadata;
  }
}
