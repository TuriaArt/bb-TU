import { definePluginApp, experimental_lazy } from "@get-bb/plugin-sdk/app";
import { tr } from "./i18n.js";

const ModelSignIns = experimental_lazy(() =>
  import("./settings-section.js").then((module) => ({
    default: module.ModelSignIns,
  })),
);

export default definePluginApp((app) => {
  app.slots.settingsSection({
    id: "sign-ins",
    title: tr("Model sign-ins", "Подключения моделей"),
    description: tr(
      "The models this agent can use. One set for the whole bb server: every thread of bb harness uses them, whoever starts it.",
      "Модели, которые может использовать этот агент. Общий набор для всего сервера bb: их используют все треды bb harness, кто бы их ни запустил.",
    ),
    component: ModelSignIns,
  });
});
