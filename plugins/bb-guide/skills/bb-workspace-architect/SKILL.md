---
name: bb-workspace-architect
description: "Self-extend and reconfigure BB IDE without rebuilding GG.app: inspect/enable plugins (asking before third-party installs), author live Bento widgets/tabs/tools in ~/.bb/bento-widgets, orchestrate 3-device Bento layouts (desktop/tablet/mobile with priority), and manage themes, roles, project memory, notes, skills, automations, and workflows."
---

# BB Workspace Architect (Self-Extension Playbook)

Вы можете расширять, перестраивать и автоматизировать интерфейс и поведение BB IDE **вживую и без пересборки `GG.app`**: изменения плагинов, 3-device Bento-раскладок, тем, ролей, памяти проектов, заметок, скиллов, автоматизаций и воркфлоу применяются сразу в работающем окне (максимум через `bb plugin reload <id>`).

---

## 1. Инспекция плагинов, RPC и правило безопасности

Перед написанием нового виджета или тула сначала проверьте, что уже установлено или доступно в экосистеме:

```sh
bb plugin list --json
bb plugin search "<query>"
bb plugin enable <plugin-id>
bb plugin rpc list --json
bb plugin rpc inspect <plugin-id>
bb plugin rpc call <plugin-id> <method> [--json '<payload>']
```

> **Правило безопасности (обязательно):**
> - **Автономно без подтверждения:** включайте уже установленные и встроенные плагины (`bb plugin enable <id>`), настраивайте их параметры, вызывайте RPC, перестраивайте Bento, темы, роли, память и личный контейнер `~/.bb/bento-widgets`.
> - **ТОЛЬКО с явного согласия пользователя:** установка новых непроверенных сторонних плагинов из маркетплейса `bb-community`, внешних npm-пакетов или git-репозиториев (`bb plugin install ...`). Всегда кратко опишите источник, права/назначение плагина и попросите подтверждение перед установкой.

---

## 2. Личный контейнер саморасширения (`~/.bb/bento-widgets`)

Вся пользовательская и агентская достройка интерфейса (кастомные Bento-виджеты, вкладки сессий, строки заголовков, действия композера, горячие команды, агентские тулы, CLI-команды, кроны) живёт в изолированном path-плагине `~/.bb/bento-widgets` (`pluginId: "user-bento-widgets"`). Он **не требует `npm install`**, получает локальные типы `@get-bb/plugin-sdk` и `zod` из хост-рантайма и горячо перегружается без перезапуска приложения.

### Инициализация / обновление типов

```sh
bb bento init-extensions --install --json
```

Структура `~/.bb/bento-widgets`:
- `package.json` — манифест (`name: "bb-plugin-user-bento-widgets"`, `server: "./server.ts"`, `app: "./app.tsx"`).
- `types/gg-plugin-sdk/` — актуальные `.d.ts` контракты вашего локального GG/BB SDK (обновляются через `bb bento init-extensions --sync-types`).
- `server.ts` — поднимает `userBentoExtensionsRpcContract` (`ping` и свой RPC для расширений) и вызывает `registerCustomBackend(bb)`, а фронтенд-виджеты читают открытые RPC плагинов напрямую через `experimental_useRpcQuery({ pluginId, contract, method, input })`.
- `extensions/backend.ts` — место для серверного расширения: `bb.rpc.register`, `bb.agents.configure` (тулы и скиллы), `bb.cli.register`, `bb.background.schedule`, `bb.events.on`.
- `widgets/*.tsx` и `widgets/index.ts` — массив `CUSTOM_BENTO_WIDGETS: readonly PluginBentoWidgetRegistration[]`.
- `extensions/frontend.ts` — дополнительные UI-слоты (`experimental_tab`, `experimental_threadHeaderRow`, `composer.customize`, `commands.register`).
- `app.tsx` — регистрирует `CUSTOM_BENTO_WIDGETS` и вызывает `registerCustomFrontend(app)`.

### Горячая сборка и применение (Zero-Rebuild Loop)

```sh
bb plugin build ~/.bb/bento-widgets
bb plugin reload user-bento-widgets
```

После `reload`:
1. UI-слоты переподключаются на живую без перезагрузки сервера.
2. `dist/app.meta.json` автоматически публикует метаданные `bentoWidgets` и `navPanels` в `GET /api/v1/plugins`, поэтому `bb bento widgets` и `bb bento layout add` сразу видят новые виджеты.

---

## 3. Проектирование нативных Bento-виджетов и CSS-дисциплина

Используйте поля `PluginBentoWidgetRegistration`:

| Поле | Тип | Назначение |
| --- | --- | --- |
| `id` | `string` | Уникальный ID внутри плагина (`[a-zA-Z0-9_-]`) |
| `title` | `string` | Заголовок плитки |
| `description` | `string` | Краткое описание для каталога и оркестратора |
| `icon` | `BbIconName` | Монохромная иконка (default `"Plug02"`) |
| `scopes` | `("office" \| "project" \| "session")[]` | Где доступен виджет |
| `projectIds` | `string[]` | Опционально: показывать в `"project"` только для указанных `projectId` |
| `sizes` | `[number, number][]` | Разрешённые размеры `[w, h]` |
| `minCols` / `minRows` | `number` | Минимальный размер; ставьте `minRows: 2` для карточек/списков |
| `mobilePriority` | `1 \| 2 \| 3 \| 4 \| "hidden"` | Порядок в телефоне (`1` — первый экран, `"hidden"` — скрыть при авто-раскладке) |
| `mobileSize` | `[1 \| 2, number]` | Предпочтительный размер на телефоне `[w, h]` |
| `openTarget` | `string` | Маршрут `↗` (абсолютный `/...` или относительный `panelPath`) |
| `render` | `(props) => ReactNode` | React-компонент тела плитки |

### Визуальный стандарт (A1 Graphite + `emil-design-eng`)
- **Токены BB:** используйте `var(--surface-raised)`, `var(--border)`, `var(--canvas)`, `var(--foreground)`, `var(--muted-foreground)`, `var(--primary)`, `var(--radius)`, `var(--bb-ease-out)` — так любая тема пользователя наследуется автоматически.
- **Контейнерные запросы вместо viewport `@media`:** внутри виджета опирайтесь на `props.width`/`props.height` или `@container bento-tile (...)`.
- **`height === 1` (~75px) vs `height >= 2`:**
  - Для `height === 1` рендерьте строго **одну компактную строку** (иконка + метрика/статус + 1 действие). Никаких многоэтажных описаний и футеров.
  - Для `height >= 2` используйте `flex min-h-0 flex-1 flex-col` с внутренним скроллом, `tabular-nums` для чисел и без вложенных «карточек-внутри-карточек».
- **Кнопки и тач-цели:** фиксируйте высоту кнопок `36–40px` (`h-[38px]` / `min-h-[40px]` на мобиле), не растягивайте их через `flex-1` по вертикали; используйте `:active { transform: scale(0.97); }`, `140–180ms`, `prefers-reduced-motion`.

---

## 4. 3-Device Bento хореография и приоритеты внимания

Bento хранит независимые раскладки для трёх ширин:
- **`desktop`** (`8` колонок, >= 1180px)
- **`tablet`** (`6` колонок, 640–1179px)
- **`mobile`** (`2` колонки, < 640px)

На телефоне экран ограничен: виды с `mobilePriority: 1` (Оркестратор, Пульс, критичные алерты, горячие проекты) идут первыми, `2` — ежедневная операционка (Якорь, Задачи, Недавние), `3` — заметки и вкладки, `4` — редкие действия/список плагинов, `"hidden"` — медиа-обложки, диагностика и десктопный декор.

### CLI команды `bb bento`

```sh
bb bento widgets --scope office --json
bb bento widgets --project <projectId> --json

bb bento layout show --scope office --device all --json
bb bento layout add --widget plugin:user-bento-widgets:<id> --project <id> --device all --json
bb bento layout remove --widget <widgetId> --device mobile --json
bb bento layout set --project <id> --device tablet --tiles '[{"widgetId":"project-orchestrator","x":1,"y":1,"w":6,"h":2}]' --json
bb bento layout auto-layout --project <id> --device mobile --json
bb bento layout preset <code|ops|studio|hybrid> --project <id> --json

bb bento notes show --scope office --json
bb bento notes add "Проверить релиз" --project <id> --json
bb bento notes toggle 1 --project <id> --json

bb bento mode list --json
bb bento mode get --json
bb bento mode set <default|triage|focus|review|mobile-remote> --json
```

### Workspace Blueprints (`bb bento blueprint`)

Единый декларативный пресет проекта (3-device Bento + роли + память + scoped MCP + кастомный виджет):

```sh
bb bento blueprint list --json
bb bento blueprint show fullstack-engineering --json
bb bento blueprint apply fullstack-engineering --project <id> --with-widget --dry-run --json
bb bento blueprint apply fullstack-engineering --project <id> --with-widget --json
bb bento blueprint scaffold-widget sprint-pulse --title "Пульс" --template kpi-pulse --project <id> --build --json
bb bento blueprint export --project <id> --out .bb/blueprint.json --json
```

---

## 5. Другие каналы саморасширения (Zero-Rebuild)

| Задача пользователя | Поверхность / команда |
| --- | --- |
| Новая тема / фон / цвета кода | `bb theme list` / `~/.bb` custom CSS theme + `bb theme set <id>` |
| Вкладка в сессии или строка хедера | `app.slots.experimental_tab`, `app.slots.experimental_threadHeaderRow` в `extensions/frontend.ts` |
| Действие в композере или Command Palette | `app.composer.customize`, `app.commands.register` в `extensions/frontend.ts` |
| Кастомный tool/инструкция/крон/CLI | `bb.agents.configure`, `bb.background.schedule`, `bb.cli.register` в `extensions/backend.ts` |
| Роли проекта и системные инструкции | `bb instructions roles list\|save\|delete`, `bb instructions set ...` |
| Память проекта (`.bb/anchor,plan,decisions`) | `bb instructions memory get\|init\|anchor\|set --project <id>` |
| Персональный / проектный скилл | `bb skill ...` (создать SKILL.md без пересборки) |
| Автоматизации по расписанию и агенты | `bb automation ...` |
| Длинные пайплайны / субагенты | `.bb/workflows/<name>.mjs` + `bb workflows ...` |
| Таски и промпты | `bb tasks ...`, `bb prompts ...` |
