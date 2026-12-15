import { Button } from "@bb/shared-ui/button";
import {
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import { useQuery, useMutation } from "@tanstack/react-query";
import { sdk } from "@/lib/sdk";

export function SpeechSettingsSection() {
  const status = useQuery({
    queryKey: ["speech-setup"],
    queryFn: () => sdk.system.speechSetup(false),
    refetchInterval: (query) => (query.state.data?.busy ? 1500 : false),
  });
  const setup = useMutation({
    mutationFn: () => sdk.system.speechSetup(true),
    onSuccess: () => status.refetch(),
  });
  const state = status.data;
  return (
    <SettingsSection title="Озвучивание ответов">
      <SettingsWithControl
        label="Русский голос Silero"
        description={
          status.isError || setup.isError
            ? "Не удалось проверить озвучку"
            : (state?.stage ?? "Проверяем состояние…")
        }
      >
        <Button
          disabled={setup.isPending || state?.busy || state?.ready}
          onClick={() => setup.mutate()}
        >
          {state?.busy
            ? "Подготовка…"
            : state?.ready
              ? "Готово"
              : state?.failed
                ? "Повторить"
                : "Подготовить"}
        </Button>
      </SettingsWithControl>
    </SettingsSection>
  );
}
