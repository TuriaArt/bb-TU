import {
  app,
  Menu,
  shell,
  type BaseWindow,
  type MenuItemConstructorOptions,
} from "electron";
import { getLocale, t } from "@bb/i18n";
import {
  bbDesktopConnectSignInLabel,
  type BbDesktopZoomCommand,
} from "@bb/desktop-contract";
import type { ApplicationMenuAccelerators } from "./desktop-menu-shortcuts.js";
import { builtinServerName } from "./server-target.js";
import type { ConnectServerSyncSkipReason } from "./connect-server-sync.js";

const LICENSE_URL = "https://github.com/get-bb/bb/blob/main/LICENSE";
const UNINSTALL_URL = "https://getbb.app/uninstall";
const TOGGLE_DEVELOPER_TOOLS_ACCELERATOR = "Command+Option+I";
const DESKTOP_SETTINGS_SERVER_MENU_ITEM_ID = "bb-desktop-settings-server-menu";
const WINDOW_SERVER_MENU_ITEM_ID = "bb-server-menu";
const SERVER_MENU_ITEM_IDS = [
  DESKTOP_SETTINGS_SERVER_MENU_ITEM_ID,
  WINDOW_SERVER_MENU_ITEM_ID,
];
export const SET_SERVER_URL_MENU_LABEL = "Edit Server…";

interface ApplicationMenuServerItem {
  checked: boolean;
  id: string;
  name: string;
}

export interface InstallApplicationMenuArgs {
  accelerators: ApplicationMenuAccelerators;
  isMac: boolean;
  showBuiltinServer: boolean;
  toggleBuiltinServer(): void;
  openAbout(): void;
  openNewTab(): void;
  openNewThread(): void;
  openSettings(): void;
  reopenClosedTab(): void;
  reloadWindow(
    browserWindow: BaseWindow | undefined,
    ignoreCache: boolean,
  ): void;
  zoomFocusedPage(command: BbDesktopZoomCommand): void;
  closeWindowOrSideTab(browserWindow: BaseWindow | undefined): void;
  createNewWindow(): void;
  openLocalLogs(): void;
  selectServer(serverId: string): void;
  setServerUrl(): void;
  signInToConnect(): void;
  addServer(): void;
  onServerMenuWillShow?: () => void;
  servers: ApplicationMenuServerItem[];
  connectServersSkipReason: ConnectServerSyncSkipReason | null;
}

function roleMenuItem(
  role: NonNullable<MenuItemConstructorOptions["role"]>,
  label: string,
): MenuItemConstructorOptions {
  return getLocale() === "en" ? { role } : { label, role };
}

function resolveConnectSignInLabel(
  reason: ConnectServerSyncSkipReason | null,
): string | null {
  if (reason === "no-credential") {
    return t("desktop.menu.signInToConnect", "Sign in to bb Connect…");
  }
  if (reason === "unauthorized") {
    return t("desktop.menu.reconnectConnect", "Sign in to bb Connect again…");
  }
  return bbDesktopConnectSignInLabel(reason);
}

function createLocalLogsMenuItems(
  args: InstallApplicationMenuArgs,
): MenuItemConstructorOptions[] {
  return [
    { type: "separator" },
    {
      label: t("desktop.menu.localLogs", "Local Logs"),
      click() {
        args.openLocalLogs();
      },
    },
  ];
}

export type ServerMenuArgs = Pick<
  InstallApplicationMenuArgs,
  | "isMac"
  | "showBuiltinServer"
  | "toggleBuiltinServer"
  | "addServer"
  | "connectServersSkipReason"
  | "selectServer"
  | "servers"
  | "setServerUrl"
  | "signInToConnect"
>;

export function createServerMenuItems(
  args: ServerMenuArgs,
): MenuItemConstructorOptions[] {
  const serverItems: MenuItemConstructorOptions[] = args.servers.map(
    (server) => ({
      checked: server.checked,
      click() {
        args.selectServer(server.id);
      },
      label: server.name,
      type: "radio" as const,
    }),
  );
  const signInLabel = resolveConnectSignInLabel(
    args.connectServersSkipReason,
  );
  return [
    ...serverItems,
    { type: "separator" },
    ...(signInLabel === null
      ? []
      : [
          {
            label: signInLabel,
            click() {
              args.signInToConnect();
            },
          },
        ]),
    {
      label: t("desktop.menu.addServer", "Add Server…"),
      click() {
        args.addServer();
      },
    },
    {
      enabled: args.servers.some(
        (server) =>
          server.checked &&
          (server.id.startsWith("custom:") || server.id.startsWith("connect:")),
      ),
      label: t("desktop.menu.editServer", SET_SERVER_URL_MENU_LABEL),
      click() {
        args.setServerUrl();
      },
    },
    { type: "separator" },
    {
      checked: args.showBuiltinServer,
      enabled: !args.servers.some(
        (server) => server.id === "builtin" && server.checked,
      ),
      label: t("desktop.menu.showServer", "Show {serverName}", {
        serverName: builtinServerName(args.isMac ? "darwin" : "linux"),
      }),
      type: "checkbox",
      click() {
        args.toggleBuiltinServer();
      },
    },
  ];
}

export function buildApplicationMenuTemplate(
  args: InstallApplicationMenuArgs,
): MenuItemConstructorOptions[] {
  const serverMenuLabel = t("desktop.menu.server", "Server");
  return [
    {
      label: app.name,
      submenu: [
        {
          label: t("desktop.menu.aboutApp", "About {appName}", {
            appName: app.name,
          }),
          click() {
            args.openAbout();
          },
        },
        { type: "separator" },
        {
          accelerator: args.accelerators.openSettings,
          click() {
            args.openSettings();
          },
          label: t("desktop.menu.settings", "Settings…"),
        },
        {
          label: t("desktop.menu.desktopSettings", "Desktop Settings"),
          submenu: [
            {
              id: DESKTOP_SETTINGS_SERVER_MENU_ITEM_ID,
              label: serverMenuLabel,
              submenu: createServerMenuItems(args),
            },
          ],
        },
        { type: "separator" },
        ...(args.isMac
          ? [
              roleMenuItem("services", t("desktop.menu.services", "Services")),
              { type: "separator" as const },
              roleMenuItem(
                "hide",
                t("desktop.menu.hideApp", "Hide {appName}", {
                  appName: app.name,
                }),
              ),
              roleMenuItem(
                "hideOthers",
                t("desktop.menu.hideOthers", "Hide Others"),
              ),
              roleMenuItem("unhide", t("desktop.menu.showAll", "Show All")),
              { type: "separator" as const },
            ]
          : []),
        roleMenuItem(
          "quit",
          t("desktop.menu.quitApp", "Quit {appName}", { appName: app.name }),
        ),
      ],
    },
    {
      label: t("desktop.menu.file", "File"),
      submenu: [
        {
          accelerator: args.accelerators.openNewTab,
          click() {
            args.openNewTab();
          },
          label: t("desktop.menu.newTab", "New Tab"),
        },
        {
          accelerator: args.accelerators.reopenClosedTab,
          click() {
            args.reopenClosedTab();
          },
          label: t("desktop.menu.reopenClosedTab", "Reopen Closed Tab"),
        },
        {
          accelerator: args.accelerators.openNewThread,
          click() {
            args.openNewThread();
          },
          label: t("desktop.menu.newThread", "New Thread"),
        },
        {
          accelerator: args.accelerators.createNewWindow,
          click() {
            args.createNewWindow();
          },
          label: t("desktop.menu.newWindow", "New Window"),
        },
        { type: "separator" },
        {
          accelerator: args.accelerators.closeWindowOrSideTab,
          click(_menuItem, browserWindow) {
            if (browserWindow === null) {
              if (args.isMac) {
                Menu.sendActionToFirstResponder("performClose:");
              }
              return;
            }
            args.closeWindowOrSideTab(browserWindow);
          },
          label: t("desktop.menu.closeWindow", "Close Window"),
        },
      ],
    },
    {
      label: t("desktop.menu.edit", "Edit"),
      submenu: [
        roleMenuItem("undo", t("desktop.menu.undo", "Undo")),
        roleMenuItem("redo", t("desktop.menu.redo", "Redo")),
        { type: "separator" },
        roleMenuItem("cut", t("desktop.menu.cut", "Cut")),
        roleMenuItem("copy", t("desktop.menu.copy", "Copy")),
        roleMenuItem("paste", t("desktop.menu.paste", "Paste")),
        roleMenuItem("selectAll", t("desktop.menu.selectAll", "Select All")),
      ],
    },
    {
      label: t("desktop.menu.view", "View"),
      submenu: [
        {
          accelerator: args.accelerators.reloadWindow,
          label: t("desktop.menu.reload", "Reload"),
          registerAccelerator: false,
          click(_menuItem, browserWindow) {
            args.reloadWindow(browserWindow, false);
          },
        },
        {
          accelerator: args.accelerators.forceReloadWindow,
          label: t("desktop.menu.forceReload", "Force Reload"),
          registerAccelerator: false,
          click(_menuItem, browserWindow) {
            args.reloadWindow(browserWindow, true);
          },
        },
        {
          accelerator: args.isMac
            ? TOGGLE_DEVELOPER_TOOLS_ACCELERATOR
            : "Control+Shift+I",
          label: t("desktop.menu.toggleDevTools", "Toggle Developer Tools"),
          role: "toggleDevTools",
        },
        { type: "separator" },
        {
          accelerator: "CommandOrControl+0",
          label: t("desktop.menu.actualSize", "Actual Size"),
          click() {
            args.zoomFocusedPage("reset");
          },
        },
        {
          accelerator: "CommandOrControl+Plus",
          label: t("desktop.menu.zoomIn", "Zoom In"),
          click() {
            args.zoomFocusedPage("in");
          },
        },
        ...(args.isMac
          ? []
          : [
              {
                accelerator: "CommandOrControl+=",
                label: "Zoom In",
                visible: false,
                click() {
                  args.zoomFocusedPage("in");
                },
              },
            ]),
        {
          accelerator: "CommandOrControl+-",
          label: t("desktop.menu.zoomOut", "Zoom Out"),
          click() {
            args.zoomFocusedPage("out");
          },
        },
        { type: "separator" },
        roleMenuItem(
          "togglefullscreen",
          t("desktop.menu.toggleFullScreen", "Toggle Full Screen"),
        ),
        ...createLocalLogsMenuItems(args),
      ],
    },
    {
      label: t("desktop.menu.window", "Window"),
      submenu: [
        roleMenuItem("minimize", t("desktop.menu.minimize", "Minimize")),
        ...(args.isMac
          ? [roleMenuItem("zoom", t("desktop.menu.zoom", "Zoom"))]
          : []),
        { type: "separator" },
        {
          id: WINDOW_SERVER_MENU_ITEM_ID,
          label: serverMenuLabel,
          submenu: createServerMenuItems(args),
        },
        ...(args.isMac
          ? [
              { type: "separator" as const },
              roleMenuItem(
                "front",
                t("desktop.menu.bringAllToFront", "Bring All to Front"),
              ),
            ]
          : []),
      ],
    },
    {
      ...roleMenuItem("help", t("desktop.menu.help", "Help")),
      submenu: [
        {
          label: t("desktop.menu.viewLicense", "View License"),
          click: () => {
            void shell.openExternal(LICENSE_URL);
          },
        },
        {
          label: t("desktop.menu.uninstall", "How to Uninstall bb"),
          click: () => {
            void shell.openExternal(UNINSTALL_URL);
          },
        },
      ],
    },
  ];
}

export function installApplicationMenu(args: InstallApplicationMenuArgs): void {
  const menu = Menu.buildFromTemplate(buildApplicationMenuTemplate(args));
  const onServerMenuWillShow = args.onServerMenuWillShow;
  if (onServerMenuWillShow !== undefined) {
    for (const id of SERVER_MENU_ITEM_IDS) {
      menu.getMenuItemById(id)?.submenu?.on("menu-will-show", () => {
        onServerMenuWillShow();
      });
    }
  }
  Menu.setApplicationMenu(menu);
}
