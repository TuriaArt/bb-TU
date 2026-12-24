import type {
  PromptDraftState,
  ProviderCommandSuggestion,
} from "@bb/client-core";

export const GG_SEND_TO_REVIEW_EVENT = "gg:send-to-review";

export interface GgSendToReviewEventDetail {
  threadId: string;
  messageSeq?: number | null;
}

const THREAD_REVIEW_COMMAND_NAME = "review";

export const THREAD_REVIEW_COMMAND_SUGGESTION: ProviderCommandSuggestion = {
  kind: "command",
  name: THREAD_REVIEW_COMMAND_NAME,
  source: "command",
  origin: "builtin",
  description: "Send current work to a fresh review thread",
  argumentHint: "[focus]",
  submitOnSelect: true,
};

export function stripLeadingThreadReviewCommand(
  draft: PromptDraftState,
): PromptDraftState | null {
  const command = draft.mentions.find(
    (mention) =>
      mention.resource.kind === "command" &&
      mention.resource.trigger === "/" &&
      mention.resource.name === THREAD_REVIEW_COMMAND_NAME &&
      mention.resource.source === "command" &&
      mention.resource.origin === "builtin",
  );
  if (
    command === undefined ||
    draft.text.slice(0, command.start).trim() !== ""
  ) {
    return null;
  }
  const rest = draft.text.slice(command.end);
  const cut = command.end + (rest.length - rest.trimStart().length);
  return {
    text: draft.text.slice(cut),
    mentions: draft.mentions
      .filter((mention) => mention.start >= cut)
      .map((mention) => ({
        ...mention,
        start: mention.start - cut,
        end: mention.end - cut,
      })),
    attachments: draft.attachments,
  };
}

export function buildReviewFollowUpPrompt(options?: {
  sourceThreadId?: string;
  messageSeq?: number | null;
  userFocus?: string;
}): string {
  const waveTarget =
    typeof options?.messageSeq === "number"
      ? options.sourceThreadId
        ? `@thread:${options.sourceThreadId}#msg=${options.messageSeq}`
        : `#msg=${options.messageSeq}`
      : null;
  const scopeLine =
    waveTarget !== null
      ? `Задача — НЕ продолжать разработку, а провести жёсткое независимое ревью конкретной волны/блока из ${waveTarget} и всех связанных с ней изменений (git status, git diff, затронутые файлы и коммиты).`
      : "Задача — НЕ продолжать разработку, а провести жёсткое независимое ревью последних изменений и итогов прошлой сессии (git status, git diff, последние коммиты и затронутые файлы).";
  const focus = options?.userFocus?.trim();
  const focusBlock = focus ? `\n\nДополнительный фокус от меня: ${focus}` : "";

  return [
    scopeLine,
    "",
    "Правила глубины (золотая середина — без халтуры и без чтения лишнего):",
    "- Не беги поверхностно по одному только diff. Обязательно проверяй blast radius вокруг правок: соседние ветки кода, вызывающие места (rg), узкие/мобильные режимы, состояние при первом/повторном открытии, связанные конфиги и тесты.",
    "- Не читай нерелевантные модули репозитория, но в пределах затронутых сценариев копай до корня: лучше потратить чуть больше контекста на нужный файл или проверку, чем пропустить реальный баг.",
    "- Не верь выводам прошлой сессии на слово: реально запусти проверки по затронутым файлам (oxlint, релевантные тесты, при смене контрактов — typecheck/build).",
    "- Проверь реализацию на «ленивого исполнителя»: где код формально проходит happy-path, но ломается на крайних входах, гонках, отмене, другой ОС или нарушает архитектурные границы.",
    "",
    "Срезы проверки (по сути, не для галочки):",
    "1. Баги и контракты — реальные ошибки, крайние кейсы, гонки, утечки, рассинхрон состояния, ошибки линта/типов/тестов.",
    "2. Архитектура и интеграция — границы модулей, точка инициализации, побочные эффекты, дублирование.",
    "3. Критическая проверка — какие допущения не доказаны и где решение сломается у реального пользователя.",
    "4. Платформы, UX и безопасность — macOS / Windows / mobile, узкие панели, обработка ошибок, права/секреты.",
    "",
    "Формат ответа: код сам не правь — только диагностика и ревью. Выдай плотный отчёт по приоритетам: Блокеры → Высокий → Средний → Мелочи. Для каждой находки укажи файл:строки, конкретный сценарий поломки и как исправить. Не выдумывай придирки ради объёма; в конце кратко перечисли, какие команды и сценарии ты реально проверил.",
  ].join("\n") + focusBlock;
}

export function buildReviewFollowUpDraft(
  baseDraft?: PromptDraftState,
  options?: {
    sourceThreadId?: string;
    messageSeq?: number | null;
  },
): PromptDraftState {
  const rawText = baseDraft?.text ?? "";
  const leadingTrim = rawText.length - rawText.trimStart().length;
  const userFocus = rawText.trim();
  const basePrompt = buildReviewFollowUpPrompt({
    sourceThreadId: options?.sourceThreadId,
    messageSeq: options?.messageSeq,
  });

  if (!userFocus) {
    return {
      text: basePrompt,
      mentions: [],
      attachments: baseDraft?.attachments ?? [],
    };
  }

  const focusPrefix = "\n\nДополнительный фокус от меня: ";
  const focusOffset = basePrompt.length + focusPrefix.length;
  const shiftedMentions = (baseDraft?.mentions ?? [])
    .map((mention) => {
      const startInFocus = mention.start - leadingTrim;
      const endInFocus = mention.end - leadingTrim;
      if (startInFocus < 0 || endInFocus > userFocus.length) {
        return null;
      }
      return {
        ...mention,
        start: focusOffset + startInFocus,
        end: focusOffset + endInFocus,
      };
    })
    .filter((mention): mention is NonNullable<typeof mention> => mention !== null);

  return {
    text: `${basePrompt}${focusPrefix}${userFocus}`,
    mentions: shiftedMentions,
    attachments: baseDraft?.attachments ?? [],
  };
}
