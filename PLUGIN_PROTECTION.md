# Правила защиты плагинов и личных фич при обновлениях GG Desktop

Этот документ фиксирует, как поддерживать личные расширения GG Desktop (TuriaArt) так, чтобы обновления из `deriio/bb` ничего не ломали и не удаляли.

## 1. Архитектура: личные фичи = отдельные плагины

- Все личные панели, виджеты и интеграции живут **не в ядре GG**, а в отдельных плагинах в Git:
  - `TuriaArt/bb-plugin-user-bento-widgets` (private) — Bento-виджеты, edge-resize и боковые панели **QuickDock** («Сессии / Меню», «Виджеты»).
  - `TuriaArt/bb-plugin-github-radar` — поиск свежих репозиториев и отправка постов в `@opensourceTU` через Blind Vault.
  - `TuriaArt/bb-plugin-trilium-lens` — поиск и работа с Trilium Notes через Blind Vault + ETAPI.
- Форк `TuriaArt/bb-TU` синхронизируется с `deriio/bb` и используется для документации правил и как резервный стенд, если когда-либо потребуется своя сборка `GG.exe`.

## 2. Запрет на жёсткие пути `Programs\bb\`

При переходе с `bb` на `GG` папка установки сменилась на `%LOCALAPPDATA%\Programs\GG\`.
Все вызовы `bb` CLI внутри плагинов обязаны использовать безопасный `resolveBbCmd()`:
1. `process.env.BB_CLI`
2. `%LOCALAPPDATA%\Programs\GG\resources\app.asar.unpacked\node_modules\bb-app\host-daemon\dist\bb.cmd`
3. `%LOCALAPPDATA%\Programs\bb\resources\app.asar.unpacked\node_modules\bb-app\host-daemon\dist\bb.cmd`
4. поиск `bb.cmd` / `bb.exe` в `PATH`
5. fallback: `cmd.exe /c bb` (на Windows) или `bb`

## 3. Экспериментальные слоты

`QuickDockHeaderRow` использует `app.slots.experimental_threadHeaderRow`.
Если после крупного обновления GG боковые панели пропадут, в первую очередь проверять этот слот в `user-bento-widgets/app.tsx`.

## 4. Автозапуск локальных MCP-прокси

- **Trilium MCP**: `http://localhost:37840/mcp` (поднимается самим приложением TriliumNext).
- **DeskDive MCP**: `http://127.0.0.1:37841/mcp` (поднимается скрыто через `~/.bb/mcp-stdio-proxy/start-deskdive-proxy.vbs` из папки автозагрузки Windows `DeskDive-MCP-Proxy.lnk`).

## 5. Проверка здоровья после каждого обновления GG

Запускать локальный скрипт:

``powershell
powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\turiaart\.bb\scripts\check-gg-health.ps1
``

Он проверяет:
1. версию `bb` CLI;
2. отсутствие жёстких путей `Programs\bb\` в исходниках плагинов;
3. доступность MCP `trilium` и `deskdive`;
4. живые RPC `user-bento-widgets` и `trilium-lens`;
5. работоспособность Telegram-бота `@svoyturi_bot` через Blind Vault.

## 6. Правило работы с Git

Никаких «зависших» локальных фиксов: любое исправление в плагине сразу коммитить, пушить и (при значимом изменении) отмечать релизом, чтобы `bb plugin update` всегда подтягивал рабочую версию.