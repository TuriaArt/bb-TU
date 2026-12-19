export const ruAppSettings = {
  "settings.language.title": "Язык интерфейса",
  "settings.language.description": "Выберите язык интерфейса bb",
  "settings.language.system": "Системный",
  "settings.language.en": "English",
  "settings.language.ru": "Русский",
  "settings.language.sectionTitle": "Язык",

  "settings.nav.general": "Общие",
  "settings.nav.providers": "Провайдеры",
  "settings.nav.aiServices": "AI-сервисы",
  "settings.nav.appearance": "Внешний вид",
  "settings.nav.keyboard": "Клавиатура",
  "settings.nav.browser": "Браузер",
  "settings.nav.files": "Файлы",
  "settings.nav.projects": "Проекты",
  "settings.nav.machines": "Машины",
  "settings.nav.mobile": "Мобильное приложение",
  "settings.nav.devices": "Устройства",
  "settings.nav.environmentVariables": "Переменные окружения",
  "settings.nav.updates": "Обновления",
  "settings.nav.plugins": "Установленные плагины",
  "settings.nav.marketplaces": "Каталоги плагинов",
  "settings.nav.experiments": "Эксперименты",
  "settings.nav.community": "Сообщество",
  "settings.nav.archived": "Архив тредов",

  "settings.sidebar.title": "Настройки",
  "settings.sidebar.searchPlaceholder": "Поиск",
  "settings.sidebar.searchAriaLabel": "Поиск по настройкам",
  "settings.sidebar.clearSearchAriaLabel": "Очистить поиск по настройкам",
  "settings.sidebar.noResults": "Ничего не найдено",
  "settings.sidebar.resultsAriaLabel": "Результаты поиска по настройкам",
  "settings.sidebar.pluginsGroup": "Плагины",
  "settings.sidebar.thisPhoneGroup": "Этот телефон",
  "settings.sidebar.thisDevice": "Это устройство",
  "settings.sidebar.archivedGroup": "Архив",
  "settings.sidebar.loadingAriaLabel": "Загрузка навигации настроек",
  "settings.search.pluginContext": "Настройки плагина",

  "settings.appearance.title": "Внешний вид",
  "settings.appearance.theme.label": "Тема",
  "settings.appearance.theme.system": "Системная",
  "settings.appearance.theme.light": "Светлая",
  "settings.appearance.theme.dark": "Тёмная",
  "settings.appearance.palette.label": "Палитра",
  "settings.appearance.palette.description":
    "Палитры меняют цвета bb, включая подсветку синтаксиса в Diff и предпросмотре файлов. Выберите встроенную палитру или создайте свою с помощью промпта.",
  "settings.appearance.palette.create": "Создать",
  "settings.appearance.palette.createPrompt":
    "Создай пользовательскую палитру для bb. Сначала выполни `bb theme dir`, чтобы найти каталог тем. Спроси у меня название палитры и визуальное направление, затем создай `<theme-dir>/<name>/theme.css` со светлыми и тёмными переменными, совместимыми с токенами тем bb.",
  "settings.appearance.favicon.label": "Цвет иконки вкладки",
  "settings.appearance.favicon.description":
    "Оттенок иконки в браузере, чтобы различать экземпляры bb.",
  "settings.appearance.favicon.default": "По умолчанию",
  "settings.appearance.favicon.red": "Красный",
  "settings.appearance.favicon.orange": "Оранжевый",
  "settings.appearance.favicon.yellow": "Жёлтый",
  "settings.appearance.favicon.green": "Зелёный",
  "settings.appearance.favicon.teal": "Бирюзовый",
  "settings.appearance.favicon.blue": "Синий",
  "settings.appearance.favicon.purple": "Фиолетовый",
  "settings.appearance.favicon.pink": "Розовый",
  "settings.appearance.appIcon.label": "Иконка приложения",
  "settings.appearance.appIcon.descriptionWindows":
    "Меняет иконку в панели задач, ярлык на рабочем столе и в меню «Пуск».",
  "settings.appearance.appIcon.descriptionMac":
    "Мгновенно меняет иконку GG в Dock.",
  "settings.appearance.appIcon.classic": "Классика",
  "settings.appearance.appIcon.prism": "Призма",
  "settings.appearance.appIcon.diamond": "Хрусталь",
  "settings.appearance.interface.title": "Интерфейс",
  "settings.appearance.splitDimming.label": "Затемнять неактивные панели",
  "settings.appearance.splitDimming.description":
    "Приглушать панели разделения экрана, которые сейчас не в фокусе.",
  "settings.appearance.sidebarFooter.label": "Нижняя панель бокового меню",
  "settings.appearance.sidebarFooter.description":
    "Перетащите, чтобы изменить порядок.",
  "settings.appearance.sidebarFooter.reorderAria": "Изменить порядок: {label}",
  "settings.appearance.sidebarFooter.showAria":
    "Показывать «{label}» в нижней панели",

  "settings.files.title": "Параметры файлов",
  "settings.files.openers.title": "Открытие файлов",
  "settings.files.openers.description":
    "Автоматически использовать подходящие плагины или выбрать просмотрщик для каждого типа файлов. Нажмите правой кнопкой мыши по ссылке на файл для разового выбора.",
  "settings.files.directoryDefault": "Папка по умолчанию",
  "settings.files.fileDefault": "Файл по умолчанию",
  "settings.files.emptyDirectory":
    "Нет локальных приложений, способных открывать папки.",
  "settings.files.emptyFile":
    "Нет локальных приложений, способных открывать файлы.",
  "settings.files.unavailable": "Недоступно",
  "settings.files.localEditor.label": "Интеграция с локальным редактором",
  "settings.files.localEditor.connectError":
    "Не удалось подключиться к bb на этом устройстве",
  "settings.files.localEditor.denied":
    "Браузер заблокировал доступ к bb на этом устройстве. Разрешите доступ к локальной сети для этого сайта в настройках браузера и перезагрузите bb.",
  "settings.files.localEditor.available":
    "Не удалось подключиться к локальному помощнику редактора bb. Убедитесь, что десктопное приложение bb или CLI запущены на этом устройстве, и повторите попытку. Если они уже запущены, возможно, нужно настроить удалённый origin браузера.",
  "settings.files.localEditor.default":
    "Подключите этот браузер к bb на данном устройстве, чтобы находить установленные редакторы. bb обратится к локальному помощнику только после нажатия «Включить»; браузер может запросить доступ к локальной сети.",
  "settings.files.localEditor.retrying": "Повтор…",
  "settings.files.localEditor.enabling": "Включение…",
  "settings.files.localEditor.blocked": "Заблокировано",
  "settings.files.localEditor.retry": "Повторить",
  "settings.files.localEditor.enable": "Включить",
  "settings.files.localEditor.setupGuide": "Руководство по настройке",

  "settings.general.threadsAndEditing.title": "Треды и ввод",
  "settings.general.navigateToThread.label": "Переходить в тред после создания",
  "settings.general.followup.label": "Поведение Enter при активном треде",
  "settings.general.followup.description":
    "Что делает клавиша Enter в поле ввода, пока тред выполняется.",
  "settings.general.followup.queue.label": "В очередь",
  "settings.general.followup.queue.description":
    "Enter добавляет сообщение в очередь и отправляет его после остановки агента. Command+Enter (Ctrl+Enter на Windows и Linux) корректирует текущий запуск.",
  "settings.general.followup.steer.label": "Направить",
  "settings.general.followup.steer.description":
    "Enter сразу корректирует текущий запуск. Command+Enter (Ctrl+Enter на Windows и Linux) добавляет сообщение в очередь.",
  "settings.general.confirmDesktopQuit.label": "Спрашивать перед выходом",
  "settings.general.confirmDesktopQuit.description":
    "Запрашивать подтверждение, если выход из десктопного приложения остановит агентов на сервере bb этого компьютера. Показывается, только пока окно использует этот сервер.",
  "settings.general.confirmThreadArchive.label": "Подтверждать архивацию треда",
  "settings.general.confirmThreadArchive.description":
    "Спрашивать подтверждение перед архивацией треда с неархивированными дочерними тредами.",
  "settings.general.keepHistoryAfterContextClear.label":
    "Показывать сообщения до очистки контекста",
  "settings.general.keepHistoryAfterContextClear.description":
    "Предыдущие сообщения останутся в треде для чтения. Агент их не видит.",
  "settings.general.resumeThreadsAfterRestart.label":
    "Возобновлять прерванные треды после перезапуска",
  "settings.general.resumeThreadsAfterRestart.description":
    "Возобновлять треды, прерванные обновлением, сбоем или перезапуском, и сообщать агенту, что было прервано. Сообщения из очереди отправятся следом.",
  "settings.general.summarizeShellCommands.label":
    "Сокращать вывод shell-команд",
  "settings.general.summarizeShellCommands.description":
    "Показывать краткие сводки для команд чтения, просмотра и поиска файлов. Отключите, чтобы видеть текст команды и раскрывать её вывод.",
  "settings.general.setupGuide.label": "Мастер настройки",
  "settings.general.setupGuide.description":
    "Пройти заново настройку подключения агента, добавления проектов, плагинов и устройств.",
  "settings.general.setupGuide.button": "Открыть мастер",
  "settings.general.links.title": "Ссылки",
  "settings.general.inAppBrowser.label":
    "Открывать ссылки во встроенном браузере",
  "settings.general.inAppBrowser.description":
    "Открывать веб-ссылки внутри bb.",
  "settings.general.rewriteLocalhost.label": "Переписывать localhost-ссылки",
  "settings.general.terminals.title": "Терминалы",
  "settings.general.terminalCopyOnSelect.label": "Копировать при выделении",
  "settings.general.terminalCopyOnSelect.description":
    "Автоматически копировать выделенный текст в терминале и показывать уведомление. Не влияет на выделение в других местах приложения. Вставка средней кнопкой мыши в Linux использует primary selection независимо.",
  "settings.general.git.title": "Git",
  "settings.general.branchPrefix.label": "Префикс новых веток",
  "settings.general.branchPrefix.description":
    "bb добавляет этот префикс в начало каждой ветки, создаваемой для Worktree, например {example}. Оставьте пустым, чтобы не использовать префикс.",
  "settings.general.branchPrefix.invalid":
    "Этот префикс не может быть началом корректного имени ветки Git.",
  "settings.general.branchPrefix.placeholder": "Без префикса",

  "settings.appLinks.label": "Ссылки приложений",
  "settings.appLinks.description":
    "bb запрашивает разрешение перед открытием ссылок вида linear:// в другом приложении. Разрешения хранятся на этом устройстве и не синхронизируются.",
  "settings.appLinks.loading": "Загрузка…",
  "settings.appLinks.empty": "Нет приложений с постоянным разрешением.",
  "settings.appLinks.alwaysAllowed": "Всегда разрешены",
  "settings.appLinks.removeAria": "Отозвать разрешение для {scheme}",
  "settings.appLinks.revokeError":
    "Не удалось удалить разрешение для ссылки приложения",
  "settings.appLinks.tryAgain": "Попробуйте ещё раз.",

  "settings.privacy.title": "Приватность и диагностика",
  "settings.privacy.streamerMode.label": "Режим стримера",
  "settings.privacy.streamerMode.description":
    "Скрывать пользовательские модели из config.json во всех списках выбора моделей, чтобы они не отображались при демонстрации экрана.",
  "settings.privacy.telemetry.label":
    "Отправлять анонимную статистику использования",
  "settings.privacy.telemetry.description":
    "Отправлять анонимные данные об использовании, такие как запуски приложения, прохождение настройки и использование функций, чтобы улучшать bb. Отключение вступает в силу сразу для этого сервера.",
  "settings.privacy.diagnosticEvents.label":
    "Показывать диагностические события",
  "settings.privacy.diagnosticEvents.description":
    "Показывать определение окружения провайдеров и необработанные события провайдеров для устранения неполадок.",

  "settings.experiments.title": "Эксперименты",
  "settings.experiments.description":
    "Ранние функции, отключённые по умолчанию. Включите, чтобы попробовать их.",
  "settings.experiments.earlyAdopter.badge": "Ранний доступ",
  "settings.experiments.earlyAdopter.title": "Включить ранний доступ",
  "settings.experiments.earlyAdopter.description":
    "Новые эксперименты будут включаться по умолчанию раньше остальных, помогая нам тестировать функции до общего релиза. Можно отключить в любой момент; параметры, переключённые вручную, сохранят ваш выбор.",
  "settings.experiments.compactExpiredCache.label":
    "Сжимать контекст перед возобновлением истёкших сессий",
  "settings.experiments.compactExpiredCache.description":
    "Если неактивный тред содержит не менее 100k токенов и кэш промпта истёк, поле ввода предложит сжать контекст перед следующей отправкой. Работает с поддерживаемыми провайдерами (например, Claude Code, Pi).",
  "settings.experiments.performanceDiagnostics.label":
    "Диагностика производительности сервера",
  "settings.experiments.performanceDiagnostics.description":
    "Собирать профили CPU и подробные логи производительности, если сервер запущен с --perf-diagnostics. Отключение останавливает сбор; сохранённые профили остаются.",
  "settings.experiments.pluginUpdates.label": "Обновления плагинов",
  "settings.experiments.pluginUpdates.description":
    "Показывать плагины с доступными обновлениями на странице «Обновления», обновлять их по одному или все сразу и учитывать в счётчике боковой панели.",
  "settings.experiments.serverRoutes.label":
    "Несколько маршрутов сервера и вход устройств",
  "settings.experiments.serverRoutes.description":
    "Машины запоминают все маршруты из Настройки → Машины (например, bb connect, Tailscale, локальную сеть или ваш собственный адрес) и подключаются по первому доступному в вашем порядке. Добавляет раздел Настройки → Устройства, где можно авторизовать другие браузеры, телефоны и компьютеры и включить требование входа, необходимое для маршрута локальной сети. Отключение также выключает требование входа.",
  "settings.experiments.inlineVisEmbedAssets.label":
    "Показывать изображения во встроенных визуализациях удалённо",
  "settings.experiments.inlineVisEmbedAssets.description":
    "Встроенные визуализации HTML-файлов включают в себя изображения, стили, скрипты и медиафайлы, на которые они ссылаются, чтобы они загружались при работе с bb через bb connect. Страница с большим количеством или размером файлов открывается дольше.",
  "settings.experiments.replyToThreads.label": "Ответ сразу в несколько тредов",
  "settings.experiments.replyToThreads.description":
    "Выделите треды в боковой панели и выберите «Ответить в N тредов», чтобы отправить одно сообщение сразу во все из одного поля ввода. Работающие треды поставят его в очередь или примут сразу согласно вашей настройке отправки.",
  "settings.experiments.bbHarness.label": "bb harness",
  "settings.experiments.bbHarness.description":
    "Агент, который работает внутри сервера bb и обращается к вашим машинам через свои инструменты, поэтому треду не нужны ни проект, ни машина для запуска. Добавляет bb harness в выбор моделей; войдите в провайдер моделей в Настройки → Плагины → bb harness. Когда выключено, треды bb harness можно читать, но нельзя продолжать.",
  "settings.experiments.mcpGateway.label": "Подключения MCP",
  "settings.experiments.mcpGateway.description":
    "Подключите MCP-сервер к bb один раз, и его инструменты станут доступны агентам. Управляйте подключениями через bb mcp-gateway; значения заголовков, например API-ключи, хранятся на этом сервере в зашифрованном виде и больше никогда не отображаются.",
  "settings.experiments.sidebarPagination.label":
    "Постраничная загрузка боковой панели",
  "settings.experiments.sidebarPagination.description":
    "Загружать список тредов «Вручную» страницами на компьютере и телефоне при сортировке и группировке по умолчанию. Закреплённые треды показываются всегда.",
  "settings.experiments.serverMove.label": "Перенос сервера",
  "settings.experiments.serverMove.description":
    "Перенос сервера bb на другую машину через Настройки → Машины, а также экспорт и импорт данных сервера с помощью bb server.",

  "settings.devices.requestFailed": "Запрос не выполнен.",
  "settings.devices.qrAlt": "QR-код для входа на другом устройстве",
  "settings.devices.pairing.expiredPrompt":
    "Получите новый код, затем отсканируйте его или введите на другом устройстве.",
  "settings.devices.pairing.enterCodePrompt":
    "Введите этот код на экране входа на другом устройстве.",
  "settings.devices.pairing.scanOrEnterPrompt":
    "Отсканируйте код на другом устройстве или введите его на экране входа.",
  "settings.devices.pairing.codeAriaLabel": "Код сопряжения",
  "settings.devices.pairing.copyCode": "Копировать код сопряжения",
  "settings.devices.pairing.codeExpired": "Срок действия кода истёк",
  "settings.devices.pairing.makingCode": "Создание кода…",
  "settings.devices.pairing.getNewCode": "Получить новый код",
  "settings.devices.pairing.expiresIn": "Код истекает через {remaining}",
  "settings.devices.pairing.singleUseNote":
    "Код одноразовый. Чтобы выйти на устройстве, отзовите его ниже.",
  "settings.devices.credential.thisDevice": "Это устройство",
  "settings.devices.credential.usedAt": "{origin} · активность: {time}",
  "settings.devices.credential.signOut": "Выйти",
  "settings.devices.credential.revoke": "Отозвать",
  "settings.devices.note.requireSignIn":
    "Включите «Требовать вход», прежде чем открывать доступ к bb другим устройствам через локальную сеть, Tailscale или прокси. Этому компьютеру вход не требуется.",
  "settings.devices.note.compatibility":
    "Пока опция включена, старые мобильные приложения подключаются только через bb connect, а плагины, обращающиеся к API bb напрямую, отклоняются до обновления.",
  "settings.devices.error.changeRequireSignIn":
    "Не удалось изменить требование входа в bb.",
  "settings.devices.error.createPairing": "Не удалось создать код сопряжения.",
  "settings.devices.error.revokeDevice": "Не удалось отозвать устройство.",
  "settings.devices.signIn.title": "Вход",
  "settings.devices.requireSignIn.label": "Требовать вход",
  "settings.devices.requireSignIn.descriptionOn":
    "Другие устройства входят один раз по коду сопряжения.",
  "settings.devices.requireSignIn.descriptionOff":
    "Выключено: любой, у кого есть доступ к bb, получает полные права.",
  "settings.devices.signInAnother.label": "Войти на другом устройстве",
  "settings.devices.signInAnother.description":
    "Одноразовый код, действует 10 минут.",
  "settings.devices.signInAnother.getCode": "Получить код",
  "settings.devices.signInAnother.done": "Готово",
  "settings.devices.signedIn.title": "Авторизованные устройства",
  "settings.devices.signedIn.revokeNote":
    "Отзыв доступа вступит в силу после включения требования входа.",
  "settings.devices.signedIn.loading": "Загрузка…",
  "settings.devices.signedIn.empty": "Нет других авторизованных устройств.",

  "settings.aiServices.title": "AI-сервисы",
  "settings.aiServices.description":
    "Выберите сервисы для заголовков тредов, сообщений коммитов и голосового ввода. Автоматический режим предпочитает bb cloud, затем другие доступные сервисы. Выбранный вручную сервис остаётся закреплённым.",
  "settings.aiServices.automatic": "Автоматически",
  "settings.aiServices.automaticNone": "Нет готовых встроенных сервисов bb.",
  "settings.aiServices.automaticUsing": "Сейчас используется {name}.",
  "settings.aiServices.off": "Отключено",
  "settings.aiServices.fromPlugin": "Из плагина {pluginId}.",
  "settings.aiServices.fallbackUsing":
    " Нет готовых сервисов, используется резервный вариант bb.",
  "settings.aiServices.currentUsing": " Используется {name}.",
  "settings.aiServices.pluginNotLoaded": " Плагин {pluginId} не загружен.",
  "settings.aiServices.testSuccess":
    " Тест: «{text}» от {name} за {durationMs} мс.",
  "settings.aiServices.testFailed": " Ошибка теста: {message}",
  "settings.aiServices.changeError": "Не удалось изменить AI-сервис",
  "settings.aiServices.requestFailed": "Запрос завершился с ошибкой",
  "settings.aiServices.loading": "Загрузка",
  "settings.aiServices.unavailablePlugin": "Недоступный плагин",
  "settings.aiServices.testAria": "Проверить: {label}",
  "settings.aiServices.testing": "Проверка…",
  "settings.aiServices.test": "Проверить",
  "settings.aiServices.threadTitle.label": "Заголовки тредов",
  "settings.aiServices.threadTitle.hint":
    "Имена веток формируются из заголовка.",
  "settings.aiServices.threadTitle.off":
    "Для заголовка используется начало промпта.",
  "settings.aiServices.commitMessage.label": "Сообщения коммитов",
  "settings.aiServices.commitMessage.hint":
    "Создаются при использовании действия Commit.",
  "settings.aiServices.commitMessage.off":
    "Для коммитов используется «bb: automated commit».",
  "settings.aiServices.voice.label": "Голосовой ввод",
  "settings.aiServices.voice.hint":
    "Расшифровывает речь с микрофона в поле ввода.",
  "settings.aiServices.voice.off": "Скрывает кнопку микрофона.",

  "settings.archived.title": "Архив тредов",
  "settings.archived.description":
    "Находите и восстанавливайте архивированные треды из любых ваших проектов.",
  "settings.archived.filter.all": "Все треды",
  "settings.archived.filter.root": "Основные треды",
  "settings.archived.filter.child": "Дочерние треды",
  "settings.archived.searchAria": "Поиск по архивированным тредам",
  "settings.archived.searchPlaceholder": "Поиск по архивированным тредам…",
  "settings.archived.loading": "Загрузка архивированных тредов…",
  "settings.archived.emptySearch":
    "Нет архивированных тредов по вашему запросу.",
  "settings.archived.emptyFilter":
    "Нет архивированных тредов для выбранных фильтров.",
  "settings.archived.unknownProject": "Неизвестный проект",
  "settings.archived.threadsCount.one": "{count} тред",
  "settings.archived.threadsCount.few": "{count} треда",
  "settings.archived.threadsCount.many": "{count} тредов",
  "settings.archived.threadsCount.other": "{count} тредов",
  "settings.archived.childThreadBadge": "дочерний тред",
  "settings.archived.archivedAt": "В архиве {time}",
  "settings.archived.loadingMore": "Загрузка…",
  "settings.archived.loadMore": "Загрузить ещё",

  "settings.browser.title": "Браузеры",
  "settings.browser.description":
    "Перенесите активные сессии из браузера на этой машине во встроенный браузер BB, чтобы предпросмотры и вкладки агентов открывались уже с авторизацией.",
  "settings.browser.refresh": "Обновить",
  "settings.browser.desktopOnly": "Доступно только в десктопном приложении BB.",
  "settings.browser.loading": "Загрузка…",
  "settings.browser.empty":
    "На этой машине не найдено поддерживаемых браузеров.",
  "settings.browser.cliHintPrefix": "Также через CLI:",
  "settings.browser.cliHintAnd": "и",
  "settings.browser.checkError": "Не удалось проверить установленные браузеры.",
  "settings.browser.importedAt": "импортировано {time}",
  "settings.browser.showDetails": "Показать подробности",
  "settings.browser.toastImported": "Импортировано {cookies} из {name}",
  "settings.browser.toastNone":
    "Из {name} не было импортировано ни одного cookie",
  "settings.browser.readError": "Не удалось прочитать cookies из {name}.",
  "settings.browser.cookiesCount.one": "{formattedCount} cookie",
  "settings.browser.cookiesCount.few": "{formattedCount} cookies",
  "settings.browser.cookiesCount.many": "{formattedCount} cookies",
  "settings.browser.cookiesCount.other": "{formattedCount} cookies",
  "settings.browser.profilesCount.one": "{count} профиль",
  "settings.browser.profilesCount.few": "{count} профиля",
  "settings.browser.profilesCount.many": "{count} профилей",
  "settings.browser.profilesCount.other": "{count} профилей",
  "settings.browser.listAnd": "{list} и {last}",
  "settings.browser.andMore.one": "и ещё {count}",
  "settings.browser.andMore.few": "и ещё {count}",
  "settings.browser.andMore.many": "и ещё {count}",
  "settings.browser.andMore.other": "и ещё {count}",
  "settings.browser.status.running": "Запущен · закройте {name} для импорта",
  "settings.browser.status.needsFullDiskAccess":
    "Требуется полный доступ к диску",
  "settings.browser.status.needsKeychainApproval":
    "Требуется доступ к Keychain",
  "settings.browser.status.keychainMissing":
    "Ключ шифрования не найден в Keychain",
  "settings.browser.status.unavailable": "Недоступно",
  "settings.browser.status.noCookies": "Пока нет cookies",
  "settings.browser.status.ready": "Готово",
  "settings.browser.action.recheck": "Проверить снова",
  "settings.browser.action.grant": "Предоставить доступ…",
  "settings.browser.action.import": "Импортировать…",
  "settings.browser.details.imported":
    "{profileName} · импортировано {cookies}",
  "settings.browser.details.skipped.one": "{formattedCount} пропущен",
  "settings.browser.details.skipped.few": "{formattedCount} пропущено",
  "settings.browser.details.skipped.many": "{formattedCount} пропущено",
  "settings.browser.details.skipped.other": "{formattedCount} пропущено",
  "settings.browser.failure.notInstalled": "Не установлен на этой машине.",
  "settings.browser.failure.needsKeychainApproval":
    "Требуется доступ к Keychain для чтения ключа шифрования cookies. Подтвердите запрос и повторите попытку.",
  "settings.browser.failure.keychainItemMissing":
    "В Keychain не найден подходящий ключ шифрования. Откройте исходный браузер, войдите в аккаунт и повторите попытку. Для браузеров с нестандартными именами ключей может потребоваться дополнительная настройка.",
  "settings.browser.failure.needsFullDiskAccess":
    "Предоставьте BB полный доступ к диску в Системных настройках → Конфиденциальность и безопасность, затем повторите попытку.",
  "settings.browser.failure.browserRunning":
    "Сначала закройте браузер, чтобы можно было прочитать его базу cookies.",
  "settings.browser.failure.unsupportedPlatform":
    "Импорт из этого браузера не поддерживается на данной платформе.",
  "settings.browser.failure.keychainUnavailable":
    "Не удалось связаться с системным хранилищем ключей. Убедитесь, что оно запущено и разблокировано, затем повторите попытку.",
  "settings.browser.failure.unknownSource":
    "Этот браузер больше недоступен для импорта.",
  "settings.browser.failure.unknownSourceProfile":
    "Этот профиль браузера больше не существует.",
  "settings.browser.failure.readFailed":
    "Не удалось прочитать базу cookies браузера.",
  "settings.browser.dialog.fdaTitle":
    "Разрешить полный доступ к диску для {name}",
  "settings.browser.dialog.fdaDescription":
    "{name} хранит cookies в защищённой папке. Включите полный доступ к диску для BB в Системных настройках → Конфиденциальность и безопасность, затем вернитесь сюда. После импорта доступ можно снова отключить.",
  "settings.browser.dialog.fdaStillOff":
    "Полный доступ к диску всё ещё отключён. macOS может потребовать перезапустить BB, чтобы разрешение вступило в силу.",
  "settings.browser.dialog.cancel": "Отмена",
  "settings.browser.dialog.openSystemSettings": "Открыть Системные настройки",
  "settings.browser.dialog.turnedOn": "Я включил доступ",
  "settings.browser.dialog.checkingTitle": "Проверка {name}…",
  "settings.browser.dialog.checkingDescription": "Это займёт всего мгновение.",
  "settings.browser.dialog.importingTitle": "Импорт из {name}…",
  "settings.browser.dialog.importingDescription":
    "Чтение и расшифровка cookies. macOS может запросить доступ к Keychain.",
  "settings.browser.dialog.blockedTitle": "Не удаётся импортировать из {name}",
  "settings.browser.dialog.close": "Закрыть",
  "settings.browser.dialog.iveQuit": "Я закрыл браузер",
  "settings.browser.dialog.tryAgain": "Повторить",
  "settings.browser.dialog.importTitle": "Импорт из {name}",
  "settings.browser.dialog.importDescription":
    "Из какого профиля скопировать cookies во встроенный браузер BB?",
  "settings.browser.dialog.sourceProfileAria": "Исходный профиль",
  "settings.browser.dialog.keepClosedNote":
    "{name} должен оставаться закрытым во время импорта. macOS может запросить доступ к ключу шифрования в Keychain — нажмите «Разрешить».",
  "settings.browser.dialog.importButtonCount": "Импортировать {cookies}",
  "settings.browser.dialog.importButton": "Импортировать",

  "settings.cliCommand.sectionTitle": "Командная строка",
  "settings.cliCommand.label": "bb CLI",
  "settings.cliCommand.installedBadge": "Установлен",
  "settings.cliCommand.install": "Установить",
  "settings.cliCommand.remove": "Удалить",
  "settings.cliCommand.installAria": "Установить bb CLI",
  "settings.cliCommand.removeAria": "Удалить bb CLI",
  "settings.cliCommand.installedOnPath":
    "Установлен в {path}. Вы можете управлять bb из любого терминала, как и внешние агенты вроде Claude Code или Codex.",
  "settings.cliCommand.installedOffPath":
    "Установлен в {path}, но эта папка не добавлена в PATH. Добавьте папку в PATH, чтобы использовать bb вне приложения.",
  "settings.cliCommand.notInstalled":
    "Установите bb CLI для использования вне bb. Вы сможете управлять bb из любого терминала, как и внешние агенты вроде Claude Code или Codex. В тредах bb он уже доступен.",
  "settings.cliCommand.shadowedNpm":
    "Уже установлен для внешнего использования в {path} через npm.",
  "settings.cliCommand.shadowedMachine":
    "Машина bb на этом компьютере добавила bb в {path}, который может запускать более старую версию. Установка заменит его текущей версией.",
  "settings.cliCommand.shadowedOther":
    "Другой bb в {path} находится раньше в PATH. Удалите его, чтобы установить этот.",

  "settings.cliSkills.sectionTitle": "Навыки",
  "settings.cliSkills.label": "Навыки bb CLI",
  "settings.cliSkills.install": "Установить",
  "settings.cliSkills.installing": "Установка…",
  "settings.cliSkills.installAria": "Установить навыки bb CLI",
  "settings.cliSkills.descriptionConnected":
    "Установить их в ~/.agents/skills и ~/.claude/skills, чтобы внешние агенты могли использовать bb CLI.",
  "settings.cliSkills.descriptionDisconnected":
    "Подключите машину, чтобы установить их в ~/.agents/skills и ~/.claude/skills.",
  "settings.cliSkills.installedBadge": "Установлено",
  "settings.cliSkills.installedMachines.one": "Установлено на {count} машине",
  "settings.cliSkills.installedMachines.few": "Установлено на {count} машинах",
  "settings.cliSkills.installedMachines.many": "Установлено на {count} машинах",
  "settings.cliSkills.installedMachines.other":
    "Установлено на {count} машинах",
  "settings.cliSkills.installedPartial":
    "Установлено на {installed} из {total}",
  "settings.cliSkills.totalMachines.one": "{count} машины",
  "settings.cliSkills.totalMachines.few": "{count} машин",
  "settings.cliSkills.totalMachines.many": "{count} машин",
  "settings.cliSkills.totalMachines.other": "{count} машин",
  "settings.cliSkills.outdatedBadge": "Устарело",
  "settings.cliSkills.notInstalledBadge": "Не установлено",
  "settings.cliSkills.toastInstalled": "Навыки bb CLI установлены на {hosts}",
  "settings.cliSkills.dialog.title": "Установить навыки bb CLI",
  "settings.cliSkills.dialog.descriptionMultiple":
    "Выберите машины для установки. На каждой из них навыки будут помещены в ~/.agents/skills и ~/.claude/skills с заменой существующей копии.",
  "settings.cliSkills.dialog.descriptionSingle":
    "Навыки будут установлены в ~/.agents/skills и ~/.claude/skills на {name} с заменой существующей копии.",
  "settings.cliSkills.dialog.fallbackMachine": "выбранной машине",
  "settings.cliSkills.dialog.disconnected": "Отключена",
  "settings.cliSkills.dialog.cancel": "Отмена",

  "settings.community.title": "Сообщество",
  "settings.community.description":
    "Общайтесь с другими пользователями bb и следите за разработкой на GitHub.",
  "settings.community.discord.label": "Discord",
  "settings.community.discord.description":
    "Присоединяйтесь к серверу для поддержки, отзывов и анонсов.",
  "settings.community.discord.button": "Перейти в Discord",
  "settings.community.github.label": "GitHub",
  "settings.community.github.description":
    "Исходный код, задачи (issues) и релизы проекта bb.",
  "settings.community.github.button": "Открыть на GitHub",

  "settings.keyboard.title": "Горячие клавиши",
  "settings.keyboard.description":
    "Нажмите на сочетание клавиш и введите новую комбинацию. Изменения синхронизируются со всеми окнами bb.",
  "settings.keyboard.resetAll": "Сбросить все",
  "settings.keyboard.showHints.label":
    "Показывать подсказки клавиш при удержании CMD / Control",
  "settings.keyboard.showHints.description":
    "Показывать значки сочетаний клавиш при удержании Command или Control.",
  "settings.keyboard.searchPlaceholder": "Поиск сочетаний клавиш",
  "settings.keyboard.searchAria": "Поиск горячих клавиш",
  "settings.keyboard.conflictPrompt":
    "Сочетание уже используется командой {conflicts}. Заменить его на {command}?",
  "settings.keyboard.replaceBinding": "Заменить сочетание",
  "settings.keyboard.cancel": "Отмена",
  "settings.keyboard.pluginCommandsGroup": "Команды плагинов",
  "settings.keyboard.pluginCommandDescription": "Плагин: {pluginId}",
  "settings.keyboard.searchResultsGroup": "Результаты поиска",
  "settings.keyboard.noResults": "Нет сочетаний, подходящих под «{search}».",
  "settings.keyboard.unassigned": "Не назначено",
  "settings.keyboard.unassignedLower": "не назначено",
  "settings.keyboard.pressKeys": "Нажмите клавиши",
  "settings.keyboard.errorNonModifier":
    "Нажмите клавишу, отличную от модификатора.",
  "settings.keyboard.errorModifierRequired":
    "Используйте Command, Control или Alt вместе с клавишей.",
  "settings.keyboard.recordingAria":
    "Запись сочетания для «{label}». Нажмите клавиши или Escape для отмены.",
  "settings.keyboard.recordAria":
    "Записать сочетание для «{label}», текущее сочетание: {shortcut}",
  "settings.keyboard.surfaceWeb": "Веб",
  "settings.keyboard.surfaceDesktop": "Десктоп",
  "settings.keyboard.badgeDesktop": "Десктоп",
  "settings.keyboard.badgeCustom": "Изменено",
  "settings.keyboard.defaultSingleAria": "Сочетание по умолчанию для «{label}»",
  "settings.keyboard.defaultMultipleAria":
    "Сочетания по умолчанию для «{label}»",
  "settings.keyboard.defaultSingle": "По умолчанию:",
  "settings.keyboard.defaultMultiple": "По умолчанию:",
  "settings.keyboard.defaultConflict":
    "Сочетание по умолчанию не назначено: также используется в {conflicts}.",
  "settings.keyboard.conflictNote":
    "Также используется в {conflicts}. Активная команда зависит от контекста.",
  "settings.keyboard.clearAria": "Очистить сочетание для «{label}»",
  "settings.keyboard.resetAria": "Сбросить сочетание для «{label}»",

  "settings.machineAccess.title": "Как устройства подключаются к этому серверу",
  "settings.machineAccess.description":
    "Другие машины и ваш телефон подключаются к bb по этим маршрутам.",
  "settings.machineAccess.empty":
    "Сейчас к bb может подключаться только этот компьютер. Добавьте маршрут, чтобы подключить другие машины и телефон.",
  "settings.machineAccess.newManualAria": "Новый ручной адрес",
  "settings.machineAccess.manual": "Вручную",
  "settings.machineAccess.cancel": "Отмена",
  "settings.machineAccess.addRoute": "Добавить маршрут",
  "settings.machineAccess.localNetworkWarning":
    "Любой в этой сети сможет использовать bb; добавляйте только в доверенной сети.",
  "settings.machineAccess.routesToAddAria": "Доступные маршруты",
  "settings.machineAccess.routesAria": "Маршруты",
  "settings.machineAccess.loading": "Загрузка параметров подключения…",
  "settings.machineAccess.reorderHint":
    "Устройства пробуют маршруты сверху вниз. Перетащите для изменения порядка.",
  "settings.machineAccess.fix": "Исправить",
  "settings.machineAccess.pluginSettingsAria": "Настройки {name}",
  "settings.machineAccess.editAddress": "Изменить адрес",
  "settings.machineAccess.removeRouteAria": "Удалить {name}",
  "settings.machineAccess.copyUrlAria": "Копировать {url}",
  "settings.machineAccess.addressCopied": "Адрес скопирован",
  "settings.machineAccess.addRouteAria": "Добавить {name}",
  "settings.machineAccess.add": "Добавить",
  "settings.machineAccess.addAddress": "Добавить адрес",
  "settings.machineAccess.setUp": "Настроить",
  "settings.machineAccess.alreadyListening":
    "Этот сервер уже принимает подключения во всех сетях, поэтому устройства здесь уже могут к нему подключиться.",
  "settings.machineAccess.invalidUrl":
    "Введите корректный HTTP или HTTPS URL без учётных данных",
  "settings.machineAccess.localhostError":
    "Другие машины не смогут подключиться к localhost. Используйте домен или адрес общей сети.",
  "settings.machineAccess.saveError": "Не удалось сохранить адрес.",
  "settings.machineAccess.serverAddressAria": "Адрес сервера",
  "settings.machineAccess.saving": "Сохранение…",
  "settings.machineAccess.save": "Сохранить",
  "settings.machineAccess.addressHint":
    "Этот адрес должен быть доступен с ваших устройств; localhost не подойдёт.",
  "settings.mobile.connectTitle": "Подключение телефона",
  "settings.mobile.connectDescriptionPrefix":
    "Ваш телефон подключается к bb по тем же маршрутам, что и машины.",
  "settings.mobile.changeRoutes": "Изменить маршруты",
  "settings.mobile.noReadyRoutePrefix":
    "Пока нет готового маршрута. Настройте его в разделе",
  "settings.mobile.settingsMachinesLink": "Настройки → Машины",
  "settings.mobile.readyRoutesAria": "Готовые маршруты",

  "settings.mobile.downloadsAria": "Загрузки мобильного приложения",
  "settings.mobile.title": "Мобильные приложения",
  "settings.mobile.subtitle": "Используйте bb с телефона",
  "settings.mobile.ios.description": "Доступно через TestFlight",
  "settings.mobile.ios.instructionsBefore": "Установите",
  "settings.mobile.ios.instructionsAfter":
    ", затем присоединитесь к бета-тесту bb, чтобы установить приложение на iPhone.",
  "settings.mobile.ios.button": "Присоединиться к iOS TestFlight",
  "settings.mobile.android.description":
    "Прямая загрузка для Android-устройств",
  "settings.mobile.android.instructions":
    "Скачайте APK и откройте его на телефоне для установки. Разрешите установку из браузера, если система запросит.",
  "settings.mobile.android.googlePlayNote":
    "Публикация в Google Play находится на проверке. Пока обновления доступны здесь.",
  "settings.mobile.android.installed": "Установлено: {version}",
  "settings.mobile.android.build": "(сборка {code})",
  "settings.mobile.android.noBuildNumber":
    "Это приложение не сообщает номер сборки. Скачайте последний APK, чтобы проверить обновления.",
  "settings.mobile.android.checkingUpdates": "Проверка обновлений…",
  "settings.mobile.android.unableToCheck":
    "Не удалось проверить обновления. Вы всё равно можете скачать последний APK.",
  "settings.mobile.android.updateAvailable": "Доступно обновление",
  "settings.mobile.android.upToDate": "У вас актуальная версия",
  "settings.mobile.android.newerBuild":
    "У вас установлена более новая сборка, чем последний опубликованный релиз",
  "settings.mobile.android.versionLabel": "Версия",
  "settings.mobile.android.versionValue": "{version} (сборка {code})",
  "settings.mobile.android.updatedLabel": "Обновлено",
  "settings.mobile.android.sizeLabel": "Размер загрузки",
  "settings.mobile.android.sizeValue": "{size} МБ",
  "settings.mobile.android.checkingRelease": "Проверка последнего релиза…",
  "settings.mobile.android.releaseUnavailable":
    "Сведения о релизе недоступны. Вы всё равно можете скачать APK.",
  "settings.mobile.android.downloadButton": "Скачать Android APK",

  "settings.env.title": "Переменные окружения",
  "settings.env.description":
    "Глобальные переменные доступны процессам под управлением BB на каждой подключённой машине. Переменные проекта переопределяют их при работе в этом проекте.",
  "settings.env.showingFor": "Показаны переменные для",
  "settings.env.scopeAria": "Область действия",
  "settings.env.allProjects": "Все проекты",
  "settings.env.loading": "Загрузка…",
  "settings.env.duplicateError": "Переменная с таким именем уже существует.",
  "settings.env.emptyNameError": "Введите имя переменной.",
  "settings.env.invalidNameError":
    "Используйте заглавные латинские буквы, цифры и подчёркивания; начинайте с буквы или подчёркивания.",
  "settings.env.saveError":
    "Не удалось сохранить некоторые изменения. Ваши правки сохранены; попробуйте сохранить ещё раз.",
  "settings.env.overrideBadge": "Переопределение",
  "settings.env.overrideCaption":
    "Заменяет глобальное значение; удалите, чтобы снова наследовать.",
  "settings.env.loadFailed":
    "Не удалось загрузить переменные машины. Попробуйте обновить страницу.",
  "settings.env.addVariable": "Добавить переменную",
  "settings.env.importEnv": "Импорт из .env",
  "settings.env.discard": "Отменить изменения",
  "settings.env.saving": "Сохранение…",
  "settings.env.save": "Сохранить переменные",
  "settings.env.globalSettingsLink": "глобальных настройках",
  "settings.env.auto.nameAria": "Автоматическое имя переменной",
  "settings.env.auto.valueAria": "Автоматическое значение GH_TOKEN",
  "settings.env.auto.disabledPlaceholder": "Отключено",
  "settings.env.auto.notAvailablePlaceholder": "Недоступно",
  "settings.env.auto.checkingPlaceholder": "Проверка…",
  "settings.env.auto.overrideAria": "Переопределить GH_TOKEN",
  "settings.env.auto.switchAria": "Автоматический GH_TOKEN",
  "settings.env.auto.scope": "Автоматически",
  "settings.env.auto.overridden": "Переопределено переменной GH_TOKEN ниже.",
  "settings.env.auto.notLoggedIn":
    "Вход в GitHub не выполнен. Запустите gh auth login на сервере или добавьте собственный GH_TOKEN.",
  "settings.env.auto.loggedInBefore": "Передаётся на другие машины с помощью",
  "settings.env.auto.loggedInAfter":
    ". Основная машина использует локальную аутентификацию Git.",
  "settings.env.auto.disabled":
    "Отключено — автоматические учётные данные GitHub не отправляются на другие машины.",
  "settings.env.auto.willUseAfterSave":
    "После сохранения будет использоваться вход GitHub с сервера.",
  "settings.env.auto.checking": "Проверка входа GitHub на сервере…",
  "settings.env.auto.managedIn": "Настраивается в",
  "settings.env.inherited.nameAria": "Глобальная переменная {name}",
  "settings.env.inherited.valueAria": "Глобальное значение для {name}",
  "settings.env.inherited.overrideAria": "Переопределить {name}",
  "settings.env.inherited.scope": "Глобальная",
  "settings.env.inherited.from": "Наследуется из",
  "settings.env.row.nameAria": "Имя переменной {index}",
  "settings.env.row.valueAria": "Значение для {name}",
  "settings.env.row.fallbackVariable": "переменной {index}",
  "settings.env.row.savedSecretPlaceholder":
    "Секрет сохранён · введите для замены",
  "settings.env.row.hideAria": "Скрыть {target}",
  "settings.env.row.showAria": "Показать {target}",
  "settings.env.row.valueTarget": "значение",
  "settings.env.row.removeAria": "Удалить {target}",
  "settings.env.row.variableTarget": "переменную",
  "settings.env.import.title": "Импорт из .env",
  "settings.env.import.description":
    "Вставьте содержимое файла .env. Существующие переменные с тем же именем будут заменены; изменения применятся только после сохранения раздела.",
  "settings.env.import.textareaAria": "Содержимое файла окружения",
  "settings.env.import.hint": "Комментарии и пустые строки игнорируются.",
  "settings.env.import.foundCount.one": "Найдена {count} переменная.",
  "settings.env.import.foundCount.few": "Найдено {count} переменные.",
  "settings.env.import.foundCount.many": "Найдено {count} переменных.",
  "settings.env.import.foundCount.other": "Найдено {count} переменных.",
  "settings.env.import.cancel": "Отмена",
  "settings.env.import.submit": "Импортировать",

  "settings.marketplaces.title": "Каталоги плагинов",
  "settings.marketplaces.description":
    "bb загружает каталоги плагинов из этих источников. Добавление каталога проверяет и кэширует его список; код плагинов при этом не устанавливается, не обновляется и не запускается.",
  "settings.marketplaces.subdirectoryPlaceholder": "Подкаталог (необязательно)",
  "settings.marketplaces.sourceAria": "Источник каталога",
  "settings.marketplaces.subdirectoryAria": "Подкаталог каталога",
  "settings.marketplaces.adding": "Добавление…",
  "settings.marketplaces.add": "Добавить",
  "settings.marketplaces.hintPrefix": "HTTPS URL манифеста,",
  "settings.marketplaces.hintOr": "или",
  "settings.marketplaces.hintOnServer": "на машине сервера bb.",
  "settings.marketplaces.hintGitSubdir":
    " Укажите подкаталог, если файл marketplace.json расположен не в корне репозитория.",
  "settings.marketplaces.officialBadge": "Официальный",
  "settings.marketplaces.subdirectoryMeta": "подкаталог {dir}",
  "settings.marketplaces.pluginsCount.one": "{count} плагин",
  "settings.marketplaces.pluginsCount.few": "{count} плагина",
  "settings.marketplaces.pluginsCount.many": "{count} плагинов",
  "settings.marketplaces.pluginsCount.other": "{count} плагинов",
  "settings.marketplaces.enableAria": "Включить {name}",
  "settings.marketplaces.refreshAria": "Обновить {name}",
  "settings.marketplaces.refresh": "Обновить",
  "settings.marketplaces.removeAria": "Удалить {name}",
  "settings.marketplaces.remove": "Удалить",
  "settings.marketplaces.removing": "Удаление…",
  "settings.marketplaces.disabledStatus":
    "Отключён. Не обновляется, его плагины скрыты",
  "settings.marketplaces.lastRefreshFailed":
    "Ошибка последнего обновления: {error}",
  "settings.marketplaces.neverRefreshed": "Ещё не обновлялся",
  "settings.marketplaces.refreshedAt": "Обновлён {date}",
  "settings.marketplaces.addedToast": "Добавлен {name}",
  "settings.marketplaces.addedDescription":
    "В списке {plugins}. Добавление каталога ничего не устанавливает.",
  "settings.marketplaces.addError": "Не удалось добавить каталог",
  "settings.marketplaces.refreshedToast": "Каталог обновлён",
  "settings.marketplaces.refreshError": "Не удалось обновить каталог",
  "settings.marketplaces.refreshErrorDescription":
    "{error}. Продолжает использоваться последний проверенный bb каталог.",
  "settings.marketplaces.unknownError": "Неизвестная ошибка",
  "settings.marketplaces.enableError": "Не удалось включить каталог",
  "settings.marketplaces.disableError": "Не удалось отключить каталог",
  "settings.marketplaces.removedToast": "Каталог удалён",
  "settings.marketplaces.removedKept":
    "Сохранены как прямые установки: {plugins}",
  "settings.marketplaces.removeError": "Не удалось удалить каталог",
  "settings.marketplaces.removeDialogTitle": "Удалить {name}?",
  "settings.marketplaces.removeDialogFallback": "каталог",
  "settings.marketplaces.removeDialogDescription":
    "Его каталог и кэшированные иконки будут удалены. Установленные из него плагины продолжат работать как прямые установки и проверять обновления из сохранённого источника.",

  "settings.pluginChoices.builtInName": "bb (встроенный)",
  "settings.pluginChoices.navigation.label": "Навигация",
  "settings.pluginChoices.navigation.description":
    "Отвечает за отображение разделов «Новый тред», «Плагины», «Навыки» и страниц плагинов в боковой панели.",
  "settings.pluginChoices.threadList.label": "Список тредов в боковой панели",
  "settings.pluginChoices.threadList.description":
    "Какой плагин отображает треды в боковой панели.",
  "settings.pluginChoices.sourceCode.label": "Исходный код",
  "settings.pluginChoices.sourceCode.description":
    "Отображение исходников при просмотре файлов и в представлениях плагинов.",
  "settings.pluginChoices.sourceCode.builtInDescription":
    "Подсветка синтаксиса и нумерация строк из темы кода bb.",
  "settings.pluginChoices.diffs.label": "Diff",
  "settings.pluginChoices.diffs.description":
    "Отображение Diff файлов в тредах, на панели Diff и в представлениях плагинов.",
  "settings.pluginChoices.diffs.builtInDescription":
    "Объединённый и раздельный Diff из темы кода bb.",
  "settings.pluginChoices.composer.label": "Редактор промпта",
  "settings.pluginChoices.composer.description":
    "Поле ввода в тредах, на экране нового треда и в редакторах сообщений.",
  "settings.pluginChoices.threadHeaderTitle.label": "Заголовок шапки треда",
  "settings.pluginChoices.threadHeaderTitle.description":
    "Название треда в верхней части экрана.",
  "settings.pluginChoices.threadHeaderTitle.builtInDescription":
    "Название треда с переименованием на месте.",
  "settings.pluginChoices.threadOutline.label": "Структура треда",
  "settings.pluginChoices.threadOutline.description":
    "Оглавление ваших сообщений рядом с тредом.",
  "settings.pluginChoices.threadOutline.builtInDescription":
    "Боковая шкала ваших сообщений для быстрого перехода к любому из них.",
  "settings.pluginChoices.fileOpeners.noun": "файлы {extensions}",
  "settings.pluginChoices.fileOpeners.builtInTitle": "Встроенный предпросмотр",
  "settings.pluginChoices.fileOpeners.builtInDescription":
    "Встроенный предпросмотр файлов bb.",
  "settings.pluginChoices.codeFences.noun": "блоки кода {languages}",
  "settings.pluginChoices.codeFences.builtInDescription": "Блок кода bb.",
  "settings.pluginChoices.directives.noun": "директивы {directives}",
  "settings.pluginChoices.directives.builtInTitle": "Показывать как текст",
  "settings.pluginChoices.directives.builtInDescription":
    "Показывает исходный текст директивы.",
  "settings.pluginChoices.markdown.title": "Markdown",
  "settings.pluginChoices.markdown.description":
    "Выберите, как в Markdown отображаются блоки кода и директивы.",
  "settings.pluginChoices.triggerAria": "Плагин для «{label}»",
  "settings.pluginChoices.replacement.notChosenTitle": "Не выбран",
  "settings.pluginChoices.replacement.notChosenDescription":
    "Показывать выбор плагина прямо в сообщении с текстом директивы, пока вы не выберете плагин.",
  "settings.pluginChoices.replacement.automaticTitle": "Автоматически",
  "settings.pluginChoices.replacement.chooses": "Выбирает {target}.",
  "settings.pluginChoices.replacement.choosesWithSource":
    "Выбирает {title} ({source}).",
  "settings.pluginChoices.replacement.fromBb": "от bb",
  "settings.pluginChoices.replacement.titleFromBb": "{title} (от bb)",
  "settings.pluginChoices.replacement.fromPlugin": "Из плагина {pluginId}.",
  "settings.pluginChoices.replacement.pluginWithDescription":
    "Плагин {pluginId}. {description}",

  "settings.projects.title": "Проекты",
  "settings.projects.description":
    "Репозитории, в которых может работать bb. Перетащите, чтобы изменить порядок проектов в боковой панели.",
  "settings.projects.addButton": "Добавить проект",
  "settings.projects.loadError": "Не удалось загрузить проекты.",
  "settings.projects.loading": "Загрузка…",
  "settings.projects.empty":
    "Проектов пока нет. Добавьте проект, чтобы запускать треды в репозитории.",
  "settings.projects.openAria": "Открыть настройки {name}",
  "settings.projects.needsSetupBadge": "требует настройки",
  "settings.projects.offlineBadge": "не в сети",
  "settings.projects.noGitRemote": "Нет Git remote",
  "settings.projects.actionsAria": "Действия: {name}",
  "settings.projects.rename": "Переименовать",
  "settings.projects.delete": "Удалить проект",
  "settings.projects.notSetUpOnAny": "Не настроен ни на одной машине",
  "settings.projects.machinesCount.one": "{count} машина",
  "settings.projects.machinesCount.few": "{count} машины",
  "settings.projects.machinesCount.many": "{count} машин",
  "settings.projects.machinesCount.other": "{count} машин",
  "settings.projects.machinesOfTotalCount.one": "{count} машины",
  "settings.projects.machinesOfTotalCount.few": "{count} машин",
  "settings.projects.machinesOfTotalCount.many": "{count} машин",
  "settings.projects.machinesOfTotalCount.other": "{count} машин",
  "settings.projects.machinesConfiguredOfTotal": "{configured} из {total}",
  "settings.projects.threadsCount.one": "{count} тред",
  "settings.projects.threadsCount.few": "{count} треда",
  "settings.projects.threadsCount.many": "{count} тредов",
  "settings.projects.threadsCount.other": "{count} тредов",

  "settings.projectDetail.backLink": "Проекты",
  "settings.projectDetail.foldersTitle": "Папки",
  "settings.projectDetail.foldersDescription":
    "Где расположен этот проект на каждой машине, а также дополнительные папки, которые его треды могут читать и изменять. Машине нужна основная папка, чтобы запускать треды для этого проекта. Изменения папок применяются со следующего шага каждого треда.",
  "settings.projectDetail.folderMissing": "Не найдено на этой машине.",
  "settings.projectDetail.folderActionsAria": "Действия: {path}",
  "settings.projectDetail.changeFolder": "Изменить папку",
  "settings.projectDetail.bringOnlineToChange":
    "Переведите машину в сеть, чтобы изменить её папку.",
  "settings.projectDetail.removeFolder": "Удалить папку",
  "settings.projectDetail.mainBadge": "основная",
  "settings.projectDetail.checkoutActionsAria":
    "Действия с рабочей копией: {name}",
  "settings.projectDetail.removeCheckout": "Удалить рабочую копию",
  "settings.projectDetail.needOneCheckout":
    "У проекта должна быть хотя бы одна рабочая копия.",
  "settings.projectDetail.loadFoldersError": "Не удалось загрузить папки.",
  "settings.projectDetail.primaryBadge": "основная",
  "settings.projectDetail.offlineMeta": "Не в сети",
  "settings.projectDetail.notSetUpOnMachine": "Не настроено на этой машине",
  "settings.projectDetail.setUpOnAria": "Настроить на {name}",
  "settings.projectDetail.setUp": "Настроить",
  "settings.projectDetail.addFolder": "Добавить папку",
  "settings.projectDetail.addFolderOffline":
    "Добавить папку (машина не в сети)",
  "settings.projectDetail.loadProjectError": "Не удалось загрузить проект.",
  "settings.projectDetail.notFound": "Этот проект больше не существует.",
  "settings.projectDetail.noMachines": "Пока нет подключённых машин.",
  "settings.projectDetail.machinesListAria": "Машины",
  "settings.projectDetail.showFewerMachines": "Скрыть лишние машины",
  "settings.projectDetail.showAllMachines": "Показать все машины",
  "settings.projectDetail.defaultsTitle": "Настройки тредов по умолчанию",
  "settings.projectDetail.defaultsDescription":
    "С какими параметрами запускаются новые треды в этом проекте. bb запоминает последние использованные здесь параметры.",
  "settings.projectDetail.loadDefaultsError":
    "Не удалось загрузить настройки тредов по умолчанию.",
  "settings.projectDetail.noDefaultsYet":
    "Здесь ещё не запускались треды. Параметры первого треда станут настройками по умолчанию.",
  "settings.projectDetail.providerLabel": "Провайдер",
  "settings.projectDetail.modelLabel": "Модель",
  "settings.projectDetail.permissionModeLabel": "Режим прав",
  "settings.projectDetail.reasoningLabel": "Рассуждение",
  "settings.projectDetail.infoTitle": "Информация о проекте",
  "settings.projectDetail.gitRemoteLabel": "Git remote",
  "settings.projectDetail.noneDetected": "Не обнаружен",
  "settings.projectDetail.projectIdLabel": "ID проекта",
  "settings.projectDetail.createdLabel": "Создан",
  "settings.projectDetail.dangerTitle": "Опасная зона",
  "settings.projectDetail.dangerDescription":
    "Удаление «{name}» удалит проект и все его треды, включая архивные. Рабочие копии останутся на диске.",
  "settings.projectDetail.deleteButton": "Удалить проект",

  "settings.providers.title": "Провайдеры",
  "settings.providers.description":
    "Выберите агентов, которых используете в BB. Перетащите, чтобы изменить их порядок в списках выбора.",
  "settings.providers.loading": "Загрузка провайдеров…",
  "settings.providers.empty":
    "Нет доступных провайдеров. Установите плагин провайдера в Настройки → Плагины.",
  "settings.providers.actionsAria": "Действия для {name}",
  "settings.providers.defaultAction": "По умолчанию",
  "settings.providers.disableAction": "Отключить",
  "settings.providers.enableAction": "Включить",
  "settings.providers.unavailableBadge": "Недоступен",
  "settings.providers.defaultBadge": "По умолчанию",
  "settings.providers.disabledBadge": "Отключён",
  "settings.providers.collapseAria": "Сворачивать завершённые шаги для {name}",
  "settings.providers.configTitle": "Конфигурация",
  "settings.providers.fastTier.label": "Разрешить более быстрые тарифы сервиса",
  "settings.providers.fastTier.description":
    "Отключите, чтобы использовать стандартный тариф для всех новых запусков, включая сообщения из очереди и автоматизации.",
  "settings.providers.idleTimeout.label":
    "Освобождать неактивные сессии агентов",
  "settings.providers.idleTimeout.description":
    "Останавливать агентов, простаивающих дольше указанного времени, для освобождения памяти. Треды сохраняют историю и продолжаются при следующем сообщении. Проверка каждые 5 минут.",
  "settings.providers.idleTimeout.asap": "Сразу",
  "settings.providers.idleTimeout.minutes.one": "{count} минута",
  "settings.providers.idleTimeout.minutes.few": "{count} минуты",
  "settings.providers.idleTimeout.minutes.many": "{count} минут",
  "settings.providers.idleTimeout.minutes.other": "{count} минут",
  "settings.providers.idleTimeout.defaultSuffix": " (по умолчанию)",
  "settings.providers.collapseTitle": "Сворачивать завершённые шаги",
  "settings.providers.collapseDescription":
    "Когда ответ завершается, сворачивать промежуточную работу в одну строку и оставлять видимым только итоговый ответ. Отключите, чтобы видеть каждый шаг завершённого ответа.",
  "settings.providers.proxyTitle": "Прокси для провайдеров",
  "settings.providers.proxyDescription":
    "Направлять CLI- и API-запросы провайдеров через прокси (http://, https:// или socks5://), не затрагивая остальную систему и обычные терминалы. Localhost всегда идёт напрямую.",
  "settings.providers.proxyBulkInputAria": "URL прокси для всех провайдеров",
  "settings.providers.proxyApplyAll": "Применить ко всем",
  "settings.providers.proxyClearAll": "Очистить все",
  "settings.providers.proxyInputAria": "URL прокси для {name}",
  "settings.providers.proxyClearAria": "Очистить прокси для {name}",
  "settings.providers.proxyInvalid":
    "Укажите http://, https:// или socks5:// и корректный хост",

  "settings.updates.serverRowName": "Сервер",
  "settings.updates.desktopRowName": "Десктоп",
  "settings.updates.changelogButton": "История изменений",
  "settings.updates.changelogAria": "История изменений bb {version}",
  "settings.updates.retry": "Повторить",
  "settings.updates.retryCheckAria": "Повторить проверку релизов",
  "settings.updates.relaunch": "Перезапустить",
  "settings.updates.relaunchAria": "Перезапустить bb для завершения обновления",
  "settings.updates.retryDownloadAria": "Повторить загрузку",
  "settings.updates.downloadFailed": "Ошибка загрузки",
  "settings.updates.checkButton": "Проверить",
  "settings.updates.checkDesktopAria": "Проверить релизы десктопа",
  "settings.updates.retryDesktopAria": "Повторить проверку релизов десктопа",
  "settings.updates.checkingDesktop": "Проверка наличия новой версии десктопа…",
  "settings.updates.desktopUnchecked":
    "Обновления десктопа ещё не проверялись.",
  "settings.updates.desktopCheckFailed":
    "Не удалось определить последнюю версию десктопа.",
  "settings.updates.sourceCheckout": "Из исходников",
  "settings.updates.buildVersion": "Сборка {version}",
  "settings.updates.copyCommandAria": "Копировать команду обновления",
  "settings.updates.copyCommandTooltip": "Копировать команду",
  "settings.updates.commandCopied": "Команда обновления скопирована",
  "settings.updates.commandCopyError":
    "Не удалось скопировать команду обновления",
  "settings.updates.checkingNpm": "Проверка новой версии в npm…",
  "settings.updates.npmCheckFailed": "Не удалось проверить новую версию в npm.",
  "settings.updates.updateNow": "Обновить сейчас",
  "settings.updates.updateNowTooltip":
    "Перезапустить и обновиться, не дожидаясь завершения тредов",
  "settings.updates.moreOptionsAria": "Дополнительные параметры обновления",
  "settings.updates.mobileTitle": "Обновить bb",
  "settings.updates.skipVersion": "Пропустить эту версию",
  "settings.updates.restarting": "Перезапуск",
  "settings.updates.update": "Обновить",
  "settings.updates.updateAria": "Скачать обновление и перезапустить bb",
  "settings.updates.lastUpdateFailed": "Последнее обновление не удалось",
  "settings.updates.viewFailedAria": "Открыть детали ошибки обновления bb",
  "settings.updates.viewDetailsTooltip": "Подробнее",
  "settings.updates.skippedUntilNewer":
    "Пропущено до выхода более новой версии",
  "settings.updates.builtInUpdater": "Встроенное обновление",
  "settings.updates.viewLogAria": "Открыть лог обновления {name}",
  "settings.updates.viewLogTooltip": "Открыть лог",
  "settings.updates.retryCliAria": "Повторить {name} на {hostName}",
  "settings.updates.updatingBb": "Обновление bb",
  "settings.updates.updateStalled": "Обновление не завершилось",
  "settings.updates.retryNowAria": "Повторить на {hostName} сейчас",
  "settings.updates.updateAppToReconnect":
    "Обновите приложение для переподключения",
  "settings.updates.offline": "Не в сети",
  "settings.updates.checkClisFailed": "Не удалось проверить обновления",
  "settings.updates.recheckClisAria": "Проверить CLI на {hostName} ещё раз",
  "settings.updates.oneFailed": "{name} — ошибка",
  "settings.updates.manyFailed": "Ошибок: {count}",
  "settings.updates.retryFailedAria":
    "Повторить неудавшиеся обновления на {hostName}",
  "settings.updates.manualCount.one": "{count} вручную",
  "settings.updates.manualCount.few": "{count} вручную",
  "settings.updates.manualCount.many": "{count} вручную",
  "settings.updates.manualCount.other": "{count} вручную",
  "settings.updates.updateHost": "Обновить {name}",
  "settings.updates.preferencesTitle": "Параметры обновлений",
  "settings.updates.autoUpdateDescription":
    "Проверяет обновления каждый час и перезапускает bb в новую версию, если ни один тред не запускался 15 минут.",
  "settings.updates.autoUpdateServer":
    "Автоматически перезапускать и обновлять сервер",
  "settings.updates.autoUpdateApp":
    "Автоматически перезапускать и обновлять bb",
  "settings.updates.showCliUpdatesLabel":
    "Показывать обновления CLI провайдеров в боковой панели",
  "settings.updates.showCliUpdatesDescription":
    "Отключите, если CLI ваших агентов обновляются вне bb. На этой странице обновления всё равно будут отображаться.",
  "settings.updates.bbSectionAria": "bb",
  "settings.updates.checking": "Проверка обновлений…",
  "settings.updates.singleOffline": "{name} не в сети.",
  "settings.updates.allOffline.one": "Все {count} машина не в сети.",
  "settings.updates.allOffline.few": "Все {count} машины не в сети.",
  "settings.updates.allOffline.many": "Все {count} машин не в сети.",
  "settings.updates.allOffline.other": "Все {count} машин не в сети.",
  "settings.updates.nothingSingle": "На {name} обновлений нет.",
  "settings.updates.nothingAll.one": "На всех {count} машине обновлений нет.",
  "settings.updates.nothingAll.few": "На всех {count} машинах обновлений нет.",
  "settings.updates.nothingAll.many": "На всех {count} машинах обновлений нет.",
  "settings.updates.nothingAll.other":
    "На всех {count} машинах обновлений нет.",
  "settings.updates.nothingConnected.one": "На {count} машине обновлений нет.",
  "settings.updates.nothingConnected.few": "На {count} машинах обновлений нет.",
  "settings.updates.nothingConnected.many":
    "На {count} машинах обновлений нет.",
  "settings.updates.nothingConnected.other":
    "На {count} машинах обновлений нет.",
  "settings.updates.offlineSuffix": " Не в сети: {count}.",
  "settings.updates.updatingProgress": "Обновление {current} из {total}",
  "settings.updates.updatingShort": "Обновление",
  "settings.updates.providerClisTitle": "CLI провайдеров",
  "settings.updates.noMachines": "Нет доступных машин.",
  "settings.updates.updateAll": "Обновить все",
  "settings.updates.updateAllTooltip": "Обновить все",
  "settings.updates.updateAllCliAria.one": "Обновить {count} CLI-инструмент",
  "settings.updates.updateAllCliAria.few":
    "Обновить все {count} CLI-инструмента",
  "settings.updates.updateAllCliAria.many":
    "Обновить все {count} CLI-инструментов",
  "settings.updates.updateAllCliAria.other":
    "Обновить все {count} CLI-инструментов",
  "settings.updates.retryAll": "Повторить все",
  "settings.updates.retryAllAria.one": "Обновить {count} машину сейчас",
  "settings.updates.retryAllAria.few": "Обновить все {count} машины сейчас",
  "settings.updates.retryAllAria.many": "Обновить все {count} машин сейчас",
  "settings.updates.retryAllAria.other": "Обновить все {count} машин сейчас",
  "settings.updates.bulkActionsAria": "Массовые действия обновления",
  "settings.updates.tagServer": "Сервер",
  "settings.updates.tagThisMachine": "Эта машина",
  "settings.updates.otherMachinesQuiet.one":
    "На ещё {count} машине обновлений нет",
  "settings.updates.otherMachinesQuiet.few":
    "На ещё {count} машинах обновлений нет",
  "settings.updates.otherMachinesQuiet.many":
    "На ещё {count} машинах обновлений нет",
  "settings.updates.otherMachinesQuiet.other":
    "На ещё {count} машинах обновлений нет",
  "settings.updates.hideMachines": "Скрыть машины",
  "settings.updates.hide": "Скрыть",
  "settings.updates.showMachines": "Показать машины",
  "settings.updates.showAll": "Показать все",
  "settings.updates.pluginsTitle": "Плагины",
  "settings.updates.bulkPluginActionsAria":
    "Массовые действия обновления плагинов",
  "settings.updates.updateAllPluginsAria.one": "Обновить {count} плагин",
  "settings.updates.updateAllPluginsAria.few": "Обновить все {count} плагина",
  "settings.updates.updateAllPluginsAria.many": "Обновить все {count} плагинов",
  "settings.updates.updateAllPluginsAria.other":
    "Обновить все {count} плагинов",
  "settings.updates.noTrackedPlugins":
    "Ни один установленный плагин не отслеживает обновления.",
  "settings.updates.nothingToUpdatePlugins.one":
    "Для {count} плагина обновлений нет.",
  "settings.updates.nothingToUpdatePlugins.few":
    "Для {count} плагинов обновлений нет.",
  "settings.updates.nothingToUpdatePlugins.many":
    "Для {count} плагинов обновлений нет.",
  "settings.updates.nothingToUpdatePlugins.other":
    "Для {count} плагинов обновлений нет.",
  "settings.updates.pluginIncompatible":
    "{version} несовместима с этой версией bb",
  "settings.updates.pluginBlocked": "Заблокировано",
  "settings.updates.pluginActivateFallback":
    "bb не удалось активировать {label}, восстановлена версия {version}.",
  "settings.updates.updatePluginAria": "Обновить {name} до {version}",
  "settings.updates.relaunchFailed": "Не удалось перезапустить",
  "settings.updates.retryFailed": "Не удалось повторить обновление",
  "settings.updates.retryingOnHost": "Повтор обновления на {name}",
  "settings.updates.requestedFallbackHost": "выбранной машине",
  "settings.updates.retryingOnHosts.one": "Повтор обновления на {count} машине",
  "settings.updates.retryingOnHosts.few":
    "Повтор обновления на {count} машинах",
  "settings.updates.retryingOnHosts.many":
    "Повтор обновления на {count} машинах",
  "settings.updates.retryingOnHosts.other":
    "Повтор обновления на {count} машинах",
  "settings.updates.checkFailed": "Не удалось проверить обновления",
  "settings.updates.checkIncomplete": "Проверка обновлений не завершилась.",
  "settings.updates.state.upToDate": "Актуальная версия",
  "settings.updates.state.inProgress": "Выполняется",
  "settings.updates.state.updateAvailable": "Доступно обновление",
  "settings.updates.state.restartRequired": "Загружено",
  "settings.updates.state.notInstalled": "Не установлен",
  "settings.updates.state.updateManually": "Обновите в терминале",
  "settings.updates.state.latestUnknown": "Последняя версия неизвестна",
  "settings.updates.state.failed": "Ошибка",
  "settings.updates.state.offline": "Не в сети",

  "settings.updates.releaseNotes.newCommits.one": "{count} новый коммит в main",
  "settings.updates.releaseNotes.newCommits.few":
    "{count} новых коммита в main",
  "settings.updates.releaseNotes.newCommits.many":
    "{count} новых коммитов в main",
  "settings.updates.releaseNotes.newCommits.other":
    "{count} новых коммитов в main",
  "settings.updates.releaseNotes.andMore.one": "и ещё {count}",
  "settings.updates.releaseNotes.andMore.few": "и ещё {count}",
  "settings.updates.releaseNotes.andMore.many": "и ещё {count}",
  "settings.updates.releaseNotes.andMore.other": "и ещё {count}",
  "settings.updates.releaseNotes.aria": "История изменений bb {version}",
  "settings.updates.releaseNotes.whatsNew": "Что нового в bb {version}",
  "settings.updates.releaseNotes.loading": "Загрузка истории изменений…",
  "settings.updates.releaseNotes.loadError":
    "Не удалось загрузить историю изменений.",
  "settings.updates.releaseNotes.noneInApp":
    "Для bb {version} нет истории изменений в приложении.",
  "settings.updates.releaseNotes.changesSince":
    "Эта сборка включает изменения после {version}",
  "settings.updates.releaseNotes.fullChangelog": "Полная история изменений",
  "settings.updates.releaseNotes.compareOnGithub": "Сравнить на GitHub",

  "settings.voice.title": "Голосовой ввод",
  "settings.voice.microphoneLabel": "Микрофон",
  "settings.voice.systemDefault": "Системный по умолчанию",
  "settings.voice.unsupported": "Не поддерживается",
  "settings.voice.unsupportedDescription":
    "Этот браузер не предоставляет доступ к микрофонам.",
  "settings.voice.loadingDescription": "Загрузка микрофонов.",
  "settings.voice.checkAccessLink": "Проверьте доступ к микрофону",
  "settings.voice.checkAccessSuffix": ", чтобы увидеть доступные устройства.",
  "settings.voice.disconnectedDescription":
    "Предпочитаемый микрофон отключён. Используется другой вход до повторного подключения.",
  "settings.voice.defaultDescription":
    "Используется для голосового ввода промпта.",
  "settings.voice.loadingAria": "Загрузка микрофонов",
  "settings.voice.loadAria": "Обновить список микрофонов",

  "machines.settings.title": "Машины",
  "machines.settings.addButton": "Добавить машину",
  "machines.settings.loading": "Загрузка…",
  "machines.settings.empty": "Машин пока нет.",
  "machines.settings.showFewer": "Скрыть лишние машины",
  "machines.settings.showAll": "Показать все машины",
  "machines.settings.openAria": "Открыть {name}",
  "machines.settings.thisMachineBadge": "эта машина",
  "machines.settings.serverBadge": "сервер",
  "machines.settings.viaRoute": "через {route}",
  "machines.settings.actionsAria": "Действия: {name}",
  "machines.settings.projectsCount.one": "{count} проект",
  "machines.settings.projectsCount.few": "{count} проекта",
  "machines.settings.projectsCount.many": "{count} проектов",
  "machines.settings.projectsCount.other": "{count} проектов",
  "machines.settings.attention.offlineCount.one": "{count} машина не в сети",
  "machines.settings.attention.offlineCount.few": "{count} машины не в сети",
  "machines.settings.attention.offlineCount.many": "{count} машин не в сети",
  "machines.settings.attention.offlineCount.other": "{count} машин не в сети",
  "machines.settings.attention.attentionCount.one":
    "{count} машина требует внимания",
  "machines.settings.attention.attentionCount.few":
    "{count} машины требуют внимания",
  "machines.settings.attention.attentionCount.many":
    "{count} машин требуют внимания",
  "machines.settings.attention.attentionCount.other":
    "{count} машин требуют внимания",
  "machines.settings.attention.offlineItem": "Не в сети",
  "machines.settings.attention.cleanupFailed": "Ошибка очистки",
  "machines.settings.attention.cleanupFailedReason":
    "Ошибка очистки: {message}",
  "machines.settings.aboutServerAria": "О сервере bb",
  "machines.settings.howConnectTitle": "Как подключаются машины",
  "machines.settings.howConnectBody":
    "Все ваши машины подключаются к одному центральному серверу bb, где хранятся треды и настройки. Выберите машину, которая может оставаться включённой и в сети, для работы сервера.",
  "machines.settings.moveServerHintBefore":
    "Чтобы перенести сервер на другую машину, откройте меню ⋯ у нужной машины ниже и выберите",
  "machines.settings.moveServerHintAction": "Перенести сервер сюда",
  "machines.settings.toastRetryUpdate": "Запрошен повтор обновления для {name}",
  "machines.settings.toastSuspended": "Машина {name} приостановлена",
  "machines.settings.toastResumed": "Машина {name} возобновлена",
  "machines.settings.toastRetryCleanup":
    "Повторная очистка запущена для {name}",
  "machines.settings.renameError": "Не удалось переименовать машину.",

  "machines.rename.title": "Переименовать машину",
  "machines.rename.description": "Выберите новое имя для {name}.",
  "machines.rename.inputAria": "Имя машины",
  "machines.rename.submit": "Переименовать машину",

  "machines.detail.backLink": "Машины",
  "machines.detail.thisMachineBadge": "Эта машина",
  "machines.detail.serverBadge": "Сервер",
  "machines.detail.pairedAt": "подключена {time}",
  "machines.detail.permissionLimit": "Ограничение прав",
  "machines.detail.permissionLimitDescription":
    "Максимальный уровень прав, с которым может запускаться любой тред на выбранной машине. Треды, запрашивающие больше прав, понижаются до этого уровня, а провайдер, не поддерживающий столь низкий уровень, не сможет здесь запуститься.",
  "machines.detail.permissionLimitError":
    "Не удалось изменить ограничение прав для {name}.",
  "machines.detail.notPaired": "Машина больше не подключена.",
  "machines.detail.providerClisTitle": "CLI провайдеров",
  "machines.detail.installedLabel": "Установлены",
  "machines.detail.offlineUnavailable": "Недоступно в автономном режиме",
  "machines.detail.checking": "Проверка…",
  "machines.detail.statusUnavailable": "Статус недоступен",
  "machines.detail.noneInstalled": "Не установлены",
  "machines.detail.updatesToFix.one": "{count} к исправлению",
  "machines.detail.updatesToFix.few": "{count} к исправлению",
  "machines.detail.updatesToFix.many": "{count} к исправлению",
  "machines.detail.updatesToFix.other": "{count} к исправлению",
  "machines.detail.infoTitle": "Информация о машине",
  "machines.detail.projectsLabel": "Проекты",
  "machines.detail.noneProjects": "Нет",
  "machines.detail.updatesLabel": "Обновления",
  "machines.detail.upToDate": "Актуальная версия",
  "machines.detail.retrying": "Повтор…",
  "machines.detail.retryUpdate": "Повторить обновление",
  "machines.detail.dangerTitle": "Опасная зона",
  "machines.detail.dangerDescription":
    "Отзывает доступ {name} к этому серверу. {consequences}",
  "machines.detail.removeButton": "Удалить машину",

  "machines.actions.rename": "Переименовать",
  "machines.actions.reconnect": "Переподключить",
  "machines.actions.retryingUpdate": "Повтор обновления…",
  "machines.actions.retryUpdate": "Повторить обновление",
  "machines.actions.moveServerHere": "Перенести сервер сюда",
  "machines.actions.remove": "Удалить машину",

  "machines.lifecycle.suspend": "Приостановить",
  "machines.lifecycle.resume": "Возобновить",
  "machines.lifecycle.retryCleanup": "Повторить очистку",
  "machines.lifecycle.maintenanceAria": "Обслуживание машины",

  "machines.status.paused": "На паузе",
  "machines.status.pausing": "Приостановка",
  "machines.status.resuming": "Возобновление",
  "machines.status.removing": "Удаление",
  "machines.status.cleanupFailed": "Ошибка очистки",
  "machines.status.online": "В сети",
  "machines.status.offline": "Не в сети",
  "machines.status.lastSeen": "в сети {time}",

  "machines.reconnect.title": "Переподключить машину",
  "machines.reconnect.fallbackError":
    "Не удалось подготовить команду переподключения.",
  "machines.reconnect.description":
    "Выполните эту команду на {name}, чтобы вернуть машину в сеть. Она сохранит проекты, окружения и историю машины.",
  "machines.reconnect.fallbackMachine": "машине",
  "machines.reconnect.tryAgain": "Повторить",
  "machines.reconnect.reconnected": "{name} переподключена",
  "machines.reconnect.done": "Готово",
  "machines.reconnect.preparing": "Подготовка команды переподключения…",
  "machines.reconnect.waiting": "Ожидание переподключения машины…",

  "machines.remove.serverDisabledWithMove":
    "Машину сервера нельзя удалить. Сначала перенесите сервер на другую машину.",
  "machines.remove.serverDisabled": "Машину сервера нельзя удалить.",
  "machines.remove.consequences.ephemeral":
    "Вычислительный ресурс и его сохранённые снимки будут удалены. Его окружения останутся в истории только для чтения.",
  "machines.remove.consequences.provider":
    "Провайдер очистит принадлежащие ему ресурсы. Его окружения останутся в истории только для чтения.",
  "machines.remove.consequences.persistent":
    "Рабочие копии проектов останутся на диске, но окружения станут историей только для чтения, и машина не сможет выполнять новые задачи до повторного подключения.",
  "machines.remove.unarchivedThreads.one":
    "{count} неархивированный тред на этой машине:",
  "machines.remove.unarchivedThreads.few":
    "{count} неархивированных треда на этой машине:",
  "machines.remove.unarchivedThreads.many":
    "{count} неархивированных тредов на этой машине:",
  "machines.remove.unarchivedThreads.other":
    "{count} неархивированных тредов на этой машине:",
  "machines.remove.moreThreads.one": "и ещё {count}",
  "machines.remove.moreThreads.few": "и ещё {count}",
  "machines.remove.moreThreads.many": "и ещё {count}",
  "machines.remove.moreThreads.other": "и ещё {count}",
  "machines.remove.title": "Удалить {name}?",
  "machines.remove.forceDescription":
    "Очистка завершилась ошибкой, и {name} не в сети. Принудительное удаление пропустит очистку окружений на машине: файлы и Worktree на её диске не будут удалены, а окружения останутся в истории только для чтения. Удаление со стороны провайдера машины всё равно выполнится. Используйте этот вариант, только если машина утрачена или больше не вернётся в сеть.",
  "machines.remove.normalDescription":
    "Это отзовёт доступ {name} к серверу. {consequences}",
  "machines.remove.fallbackError": "Не удалось удалить {name}.",
  "machines.remove.removeAnyway": "Удалить всё равно",
  "machines.remove.removeMachine": "Удалить машину",

  "machines.serverAccess.title": "Машины пока не могут подключиться к этому bb",
  "machines.serverAccess.unsetReason":
    "Настройте способ подключения машин к этому серверу bb.",
  "machines.serverAccess.action": "Настроить доступ машин",

  "machines.serverMove.severity.blocker": "Исправьте перед переносом",
  "machines.serverMove.severity.warning": "Перед переносом",
  "machines.serverMove.severity.info": "Полезно знать",
  "machines.serverMove.checkError": "Не удалось проверить {name}.",
  "machines.serverMove.startError": "Не удалось начать перенос.",
  "machines.serverMove.dialogTitle": "Перенести сервер на {name}",
  "machines.serverMove.dialogDescription":
    "Ваши треды, настройки и данные плагинов перенесутся на {name}. После завершения все машины и приложения переключатся на него, а текущий сервер продолжит работать как обычная машина.",
  "machines.serverMove.checking": "Проверка {name}…",
  "machines.serverMove.warningStop":
    "Перенос останавливает все текущие шаги и ставит запланированные автоматизации на паузу.",
  "machines.serverMove.cancel": "Отмена",
  "machines.serverMove.checkAgain": "Проверить снова",
  "machines.serverMove.starting": "Запуск…",
  "machines.serverMove.stopAndMove": "Остановить всё и перенести",
  "machines.serverMove.addressLabel": "Новый адрес сервера",
  "machines.serverMove.addressHint":
    "Машины и приложения будут использовать этот адрес для подключения к серверу на {name} после переноса.",
  "machines.serverMove.checkingAddress": "Проверка…",
  "machines.serverMove.checkAddress": "Проверить адрес",
  "machines.serverMove.noItems": "Перед переносом ничего не требует внимания.",
  "machines.serverMove.archiveLabel":
    "Архивировать существующие данные bb по пути {path}",
  "machines.serverMove.archiveDescription":
    "{size}. bb переименует их в резервную папку рядом и никогда не объединяет данные.",
  "machines.serverMove.step.stopWork": "Остановка запущенных задач",
  "machines.serverMove.step.updateTarget": "Обновление bb на {name}",
  "machines.serverMove.step.export": "Экспорт данных сервера",
  "machines.serverMove.step.transfer": "Отправка данных на {name}",
  "machines.serverMove.step.startTarget": "Запуск нового сервера",
  "machines.serverMove.step.verifyAddress": "Проверка нового адреса",
  "machines.serverMove.step.switch": "Переключение машин",

  "machines.oldServerCopy.title": "Старая копия сервера",
  "machines.oldServerCopy.description":
    "Сервер перенесён с {fromName} на {toName}. Старые данные сервера всё ещё находятся на {fromName} и заблокированы, чтобы bb не запускал сервер из них. Сохраните их как резервную копию или удалите, когда убедитесь, что новый сервер работает.",
  "machines.oldServerCopy.onlineRequired":
    " Чтобы удалить их, {name} должна быть в сети.",
  "machines.oldServerCopy.dialogTitle": "Удалить старую копию сервера?",
  "machines.oldServerCopy.dialogDescription":
    "Это навсегда удалит базу данных, настройки и данные плагинов, оставшиеся на {fromName} после переноса сервера на {toName}. Сервер на {toName} затронут не будет.",
  "machines.oldServerCopy.fallbackError":
    "Не удалось удалить старую копию сервера на {name}.",
  "machines.oldServerCopy.deletedToast":
    "Старая копия сервера на {name} удалена",
  "machines.oldServerCopy.noneLeftToast":
    "На {name} не осталось старой копии сервера",
  "machines.oldServerCopy.deleting": "Удаление…",
  "machines.oldServerCopy.deleteButton": "Удалить старую копию",

  "machines.serverMoveOverlay.arrivedToast": "Сервер перенесён на {name}",
  "machines.serverMoveOverlay.cancelError": "Не удалось отменить перенос.",
  "machines.serverMoveOverlay.stepStatus.pending": "Ожидание",
  "machines.serverMoveOverlay.stepStatus.running": "Выполняется",
  "machines.serverMoveOverlay.stepStatus.done": "Готово",
  "machines.serverMoveOverlay.stepStatus.failed": "Ошибка",
  "machines.serverMoveOverlay.stepStatus.skipped": "Пропущено",
  "machines.serverMoveOverlay.cancelling": "Отмена…",
  "machines.serverMoveOverlay.cancelMove": "Отменить перенос",
  "machines.serverMoveOverlay.openNewAddress": "Открыть новый адрес",
  "machines.serverMoveOverlay.close": "Закрыть",
  "machines.serverMoveOverlay.abandonButtonEllipsis": "Прервать перенос…",
  "machines.serverMoveOverlay.abandonConfirmWarning":
    "Прерывайте, только если {name} не запустил сервер. Если он уже перехватил управление, два сервера будут работать с одними и теми же данными.",
  "machines.serverMoveOverlay.keepWaiting": "Продолжить ожидание",
  "machines.serverMoveOverlay.abandoning": "Прерывание…",
  "machines.serverMoveOverlay.abandonButton": "Прервать перенос",
  "machines.serverMoveOverlay.title.progress": "Перенос сервера на {name}",
  "machines.serverMoveOverlay.title.recovery":
    "Не удалось подтвердить переключение на {name}",
  "machines.serverMoveOverlay.title.waiting": "Запуск сервера на {name}…",
  "machines.serverMoveOverlay.title.redirecting": "Сервер перенесён на {name}",
  "machines.serverMoveOverlay.title.reconnecting": "Переподключение к {name}…",
  "machines.serverMoveOverlay.title.abandonedSwitch": "Перенос сервера прерван",
  "machines.serverMoveOverlay.title.cancelled": "Перенос сервера отменён",
  "machines.serverMoveOverlay.title.failed":
    "Не удалось перенести сервер на {name}",
  "machines.serverMoveOverlay.title.stopped": "Перенос сервера остановлен",
  "machines.serverMoveOverlay.desc.switching":
    "Все машины и приложения переключаются на {name}. Сейчас перенос уже нельзя отменить.",
  "machines.serverMoveOverlay.desc.copying": "bb копирует сервер на {name}.",
  "machines.serverMoveOverlay.desc.recovery":
    "{name} не подтвердил перехват управления, поэтому этот сервер остаётся запущенным в режиме только для чтения. bb продолжает проверку и завершит перенос, как только {name} ответит.",
  "machines.serverMoveOverlay.desc.waitingActivating":
    "{name} переключается на новый сервер. Эта страница откроет его, как только он будет готов.",
  "machines.serverMoveOverlay.desc.waitingStarting":
    "Сервер на {name} запускается. Эта страница откроет {url}, как только он ответит.",
  "machines.serverMoveOverlay.desc.redirecting":
    "Открытие сервера по адресу {url}…",
  "machines.serverMoveOverlay.desc.reconnecting":
    "Сервер на {name} запускается. Эта страница переподключится, как только он ответит.",
  "machines.serverMoveOverlay.desc.abandonedSwitch":
    "Сервер продолжает работать здесь. Если {name} всё-таки перехватил управление, остановите сервер там.",
  "machines.serverMoveOverlay.desc.cancelled":
    "Сервер продолжает работать на прежнем месте.",
  "machines.serverMoveOverlay.desc.failedFallback":
    "Перенос остановился до завершения.",
  "machines.serverMoveOverlay.desc.abandoned":
    "Сервер перезапустился до завершения переноса на {name}, поэтому переключение не произошло.",
  "machines.serverMoveOverlay.note.recovery":
    "Если {name} не запустил сервер, прервите перенос, чтобы оставить сервер здесь. Если этот сервер остановится, выполните bb server unlock на этом компьютере.",
  "machines.serverMoveOverlay.note.failed":
    "Сервер продолжает работать на прежнем месте.",
  "machines.serverMoveOverlay.stepsAria": "Этапы переноса",

  "settings.sortable.reorderAria": "Изменить порядок: {label}",
} as const satisfies Record<string, string>;
