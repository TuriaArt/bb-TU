import type { ComponentProps } from "react";
import { EmptyState } from "@bb/shared-ui/empty-state";
import { useTranslation } from "@bb/i18n/react";
import { defineSplit } from "@/lib/define-split";
import type { RemotePathBrowser } from "./RemotePathBrowser";

function LazyRemotePathBrowserLoading() {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon="Spinner"
      iconMotion="spin"
      message={t("dialogs.remotePathBrowser.loadingFolders", "Loading folders…")}
      className="px-2 py-3"
    />
  );
}

export const LazyRemotePathBrowser = defineSplit<
  ComponentProps<typeof RemotePathBrowser>
>({
  id: "remote-path-browser",
  load: () =>
    import("./RemotePathBrowser").then((module) => module.RemotePathBrowser),
  loading: LazyRemotePathBrowserLoading,
  tier: "preload",
});
