import { t } from "@bb/i18n";
import { experimental_threadDisplayTitle } from "@get-bb/plugin-sdk";
import type { Thread } from "@bb/domain";

export function getThreadDisplayTitle(
  thread: Pick<Thread, "id" | "title" | "titleFallback">,
): string {
  if (
    (!thread.title || thread.title.trim().length === 0) &&
    (!thread.titleFallback || thread.titleFallback.trim().length === 0)
  ) {
    return t("appLib.thread.fallbackTitle", "Thread {id}", {
      id: thread.id.slice(0, 8),
    });
  }
  return experimental_threadDisplayTitle(thread);
}
