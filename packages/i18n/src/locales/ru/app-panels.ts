export const ruAppPanels = {
  "code.sourceCode.truncationNotice":
    "Показаны первые {rendered} из {total} строк.",
  "code.sourceCode.loadFullFile": "Загрузить файл полностью",

  "workspaceOpenTarget.defaultApp": "Приложение по умолчанию",
  "workspaceOpenTarget.fileManager": "Файловый менеджер",
  "workspaceOpenTarget.terminal": "Терминал",

  "project.actions.projectSettings": "Настройки проекта",
  "project.actions.rename": "Переименовать",
  "project.actions.addLocalPath": "Добавить локальный путь",
  "project.actions.remove": "Удалить",
  "project.actions.menuAriaLabel": "Действия для {name}",

  "providerCli.log.truncatedMarker":
    "\n\n… вывод обновления провайдера усечён …\n\n",
  "providerCli.error.connectionLost": "Соединение потеряно во время обновления",
  "providerCli.error.exitedWithCode": "Команда завершилась с кодом {exitCode}",
  "providerCli.error.exitedAfterSignal":
    "Команда завершилась по сигналу {signal}",
  "providerCli.error.noSuccessReported":
    "Команда завершилась без подтверждения успеха.",
  "providerCli.error.didNotFinish": "Установка CLI провайдера не завершилась",
  "providerCli.title.installFailed": "Не удалось установить {displayName}",
  "providerCli.title.updateFailed": "Не удалось обновить {displayName}",
  "providerCli.title.installLog": "Журнал установки {displayName}",
  "providerCli.title.updateLog": "Журнал обновления {displayName}",
  "providerCli.toast.viewLog": "Открыть журнал",
  "providerCli.issue.notInstalledTitle": "CLI {displayName} не установлен",
  "providerCli.issue.notInstalledDescription":
    "Установите {displayName}, чтобы bb мог запускать сессии {displayName}.",
  "providerCli.issue.installedVersionUnknown":
    "Установленная версия неизвестна",
  "providerCli.issue.requiredVersion": "требуется {version}+",
  "providerCli.issue.requiresNewerVersion": "требуется более новая версия",
  "providerCli.issue.updateNeededTitle": "Требуется обновление {displayName}",
  "providerCli.issue.newerReleaseAvailable":
    "{currentVersion}; доступна более новая версия",
  "providerCli.issue.updateAvailableTitle": "Доступно обновление {displayName}",

  "dialogs.addMachine.title": "Добавить машину",
  "dialogs.addMachine.description":
    "Выполните эту команду на машине, которую хотите добавить. Она установит bb и подключит машину к этому серверу.",
  "dialogs.addMachine.serverNoticeGeneric":
    "Новая машина подключится к вашему серверу bb. Не выключайте серверную машину, чтобы новая машина могла продолжать работу.",
  "dialogs.addMachine.serverNoticeNamed":
    "Новая машина подключится к серверу bb на {serverMachineName}. Не выключайте этот компьютер, чтобы новая машина могла продолжать работу.",
  "dialogs.addMachine.checkingAccess": "Проверка доступа машин…",
  "dialogs.addMachine.checkAccessFailed":
    "Не удалось проверить, могут ли машины подключиться к этому серверу.",
  "dialogs.addMachine.tryAgain": "Повторить",
  "dialogs.addMachine.setupAccessTitle": "Настройка доступа машин",
  "dialogs.addMachine.setupAccessDescription":
    "Новой машине нужен сетевой доступ к этому серверу. Настройте хотя бы один маршрут для подключения.",
  "dialogs.addMachine.setupClosed": "Настройка машины закрыта",
  "dialogs.addMachine.setupCancelled": "Настройка машины отменена",
  "dialogs.addMachine.prepareCommandError":
    "Не удалось подготовить команду подключения.",
  "dialogs.addMachine.runOnOtherMachine": "Выполните на другой машине:",
  "dialogs.addMachine.platformAriaLabel": "Операционная система машины",
  "dialogs.addMachine.platformPosix": "macOS или Linux",
  "dialogs.addMachine.platformPosixShort": "Mac/Linux",
  "dialogs.addMachine.platformWindows": "Windows",
  "dialogs.addMachine.platformWindowsShort": "Windows",
  "dialogs.addMachine.preparingCommandShort": "Подготовка команды…",
  "dialogs.addMachine.waitingShort": "Ожидание подключения…",
  "dialogs.addMachine.preparingCommand": "Подготовка команды подключения…",
  "dialogs.addMachine.waitingForMachine": "Ожидание подключения машины…",
  "dialogs.addMachine.connectedStatus": "{name} подключена",
  "dialogs.addMachine.openMachine": "Открыть машину",
  "dialogs.addMachine.copyCommand": "Копировать команду",
  "dialogs.addMachine.copied": "Скопировано",
  "dialogs.addMachine.copy": "Копировать",
  "dialogs.addMachine.commandUsed": "Команда использована",
  "dialogs.addMachine.commandExpired": "Срок действия команды истёк",
  "dialogs.addMachine.getNewCommand": "Получить новую команду",
  "dialogs.addMachine.generateNewCommand": "Создать новую команду",
  "dialogs.addMachine.expiresInShort": "Истекает через {countdown}",
  "dialogs.addMachine.commandExpiresIn":
    "Срок действия команды истекает через {countdown}",
  "dialogs.addMachine.runInPowerShell": "Выполнить в PowerShell",

  "dialogs.projectDelete.title": "Удалить проект?",
  "dialogs.projectDelete.description":
    "Удалить «{name}» и все его треды? Это действие необратимо.",
  "dialogs.projectDelete.confirm": "Удалить проект",

  "dialogs.projectMachineSetup.title": "Настроить {projectName} на {hostName}",
  "dialogs.projectMachineSetup.descriptionRemote":
    "На {hostName} ещё нет этого проекта. Выберите способ добавить его — это нужно сделать один раз.",
  "dialogs.projectMachineSetup.descriptionFolder":
    "На {hostName} ещё нет этого проекта. Укажите папку проекта на {hostName} — это нужно сделать один раз.",
  "dialogs.projectMachineSetup.chooseFolder": "Выберите папку.",
  "dialogs.projectMachineSetup.folderMissing":
    "Эта папка больше не существует на {hostName}.",
  "dialogs.projectMachineSetup.setupError":
    "Не удалось настроить {projectName} на {hostName}.",
  "dialogs.projectMachineSetup.cloneDestinationAriaLabel":
    "Путь для клонирования",
  "dialogs.projectMachineSetup.useDestination": "Использовать этот путь",
  "dialogs.projectMachineSetup.intoPrefix": "в",
  "dialogs.projectMachineSetup.changePath": "изменить",
  "dialogs.projectMachineSetup.setupMethodAriaLabel": "Способ настройки",
  "dialogs.projectMachineSetup.cloneOptionTitle":
    "Клонировать из удалённого репозитория",
  "dialogs.projectMachineSetup.folderOptionTitle":
    "Использовать существующую папку на {hostName}",
  "dialogs.projectMachineSetup.folderOptionDescription":
    "Выберите существующую папку с проектом в файловой системе {hostName}.",
  "dialogs.projectMachineSetup.cloningStatus":
    "Клонирование на {hostName}… Это может занять некоторое время.",
  "dialogs.projectMachineSetup.targetNotEmptyHint":
    "Выберите другой путь или используйте вариант с существующей папкой, чтобы указать на уже имеющиеся файлы.",
  "dialogs.projectMachineSetup.cloneAndContinue": "Клонировать и продолжить",
  "dialogs.projectMachineSetup.useFolderAndContinue":
    "Выбрать папку и продолжить",
  "dialogs.projectMachineSetup.cancel": "Отмена",

  "dialogs.projectPath.titleCreate": "Добавить проект",
  "dialogs.projectPath.titleUpdate": "Изменить путь к проекту",
  "dialogs.projectPath.titleAddSource": "Добавить источник проекта",
  "dialogs.projectPath.titleAddFolder": "Добавить папку",
  "dialogs.projectPath.titleChangeFolder": "Изменить папку",
  "dialogs.projectPath.submitCreate": "Добавить проект",
  "dialogs.projectPath.submitUpdate": "Сохранить путь",
  "dialogs.projectPath.submitAddSource": "Добавить источник",
  "dialogs.projectPath.submitAddFolder": "Добавить папку",
  "dialogs.projectPath.submitChangeFolder": "Сохранить папку",
  "dialogs.projectPath.wslWithHost":
    "Введите абсолютный путь WSL на {hostName} к папке проекта, например /home/me/repo или /mnt/c/...",
  "dialogs.projectPath.wsl":
    "Введите абсолютный путь WSL к папке проекта, например /home/me/repo или /mnt/c/...",
  "dialogs.projectPath.winWithHost":
    "Введите абсолютный путь Windows на {hostName} к папке проекта, например C:\\Users\\me\\repo.",
  "dialogs.projectPath.win":
    "Введите абсолютный путь Windows к папке проекта, например C:\\Users\\me\\repo.",
  "dialogs.projectPath.defaultWithHost":
    "Введите абсолютный путь к папке проекта на {hostName}.",
  "dialogs.projectPath.default": "Введите абсолютный путь к папке проекта.",
  "dialogs.projectPath.chooseFolder": "Выберите папку.",
  "dialogs.projectPath.chooseProjectFolder": "Выберите папку проекта.",
  "dialogs.projectPath.cannotDeriveName":
    "Не удалось определить название проекта по этому пути.",
  "dialogs.projectPath.folderDescription":
    "Каждый тред в {projectName} на {hostName} сможет читать и изменять эту папку. Выберите папку вне рабочей копии проекта.",
  "dialogs.projectPath.browseDescriptionWithHost":
    "Выберите папку проекта на {hostName} или введите путь вручную.",
  "dialogs.projectPath.browseDescription":
    "Выберите папку проекта или введите путь вручную.",
  "dialogs.projectPath.noMachineOnline":
    "Нет ни одной машины в сети. Запустите машину, чтобы выбрать папку проекта.",
  "dialogs.projectPath.machineAriaLabel": "Машина",
  "dialogs.projectPath.selectMachine": "Выберите машину",
  "dialogs.projectPath.allMachinesOffline":
    "Все машины не в сети. Включите одну из них, чтобы просматривать папки.",
  "dialogs.projectPath.pathInputAriaLabel": "Путь к проекту",
  "dialogs.projectPath.projectNameLabel": "Название проекта:",
  "dialogs.projectPath.offline": "Не в сети",

  "dialogs.projectSourceDelete.title": "Удалить источник?",
  "dialogs.projectSourceDelete.description":
    "Удалить «{label}» из этого проекта? Это действие необратимо.",
  "dialogs.projectSourceDelete.confirm": "Удалить источник",

  "dialogs.providerCliInstallLog.copyLabel": "Копировать журнал установки",
  "dialogs.providerCliInstallLog.copiedToast":
    "Журнал установки {displayName} скопирован",

  "dialogs.remotePathBrowser.loadingFolders": "Загрузка папок…",
  "dialogs.remotePathBrowser.loading": "Загрузка…",
  "dialogs.remotePathBrowser.enterFolderName": "Введите название папки.",
  "dialogs.remotePathBrowser.noSlashes":
    "Название папки не может содержать слэши.",
  "dialogs.remotePathBrowser.invalidParentDir":
    "Недопустимый родительский каталог.",
  "dialogs.remotePathBrowser.createFolderError":
    "Не удалось создать эту папку.",
  "dialogs.remotePathBrowser.readFolderError":
    "Не удалось прочитать эту папку.",
  "dialogs.remotePathBrowser.emptyFolder": "Эта папка пуста.",
  "dialogs.remotePathBrowser.projectPathAriaLabel": "Путь к проекту",
  "dialogs.remotePathBrowser.goToPathAriaLabel": "Перейти по пути",
  "dialogs.remotePathBrowser.goToParentAriaLabel":
    "Перейти в родительскую папку",
  "dialogs.remotePathBrowser.driveMenuTitle": "Диск",
  "dialogs.remotePathBrowser.newFolderAriaLabel": "Новая папка",
  "dialogs.remotePathBrowser.editPathAriaLabel": "Изменить путь",
  "dialogs.remotePathBrowser.createNewFolderGroupAriaLabel":
    "Создать новую папку",
  "dialogs.remotePathBrowser.newFolderNameAriaLabel": "Название новой папки",
  "dialogs.remotePathBrowser.folderNamePlaceholder": "Название папки",
  "dialogs.remotePathBrowser.createFolderButtonAriaLabel": "Создать папку",
  "dialogs.remotePathBrowser.cancelNewFolderAriaLabel":
    "Отменить создание папки",

  "dialogs.renameProject.emptyMessage":
    "Название проекта не может быть пустым.",
  "dialogs.renameProject.title": "Переименовать проект",
  "dialogs.renameProject.description":
    "Выберите новое название для этого проекта.",
  "dialogs.renameProject.inputAriaLabel": "Название проекта",
  "dialogs.renameProject.submitLabel": "Переименовать проект",
  "dialogs.renameThread.emptyMessage": "Название треда не может быть пустым.",
  "dialogs.renameThread.title": "Переименовать тред",
  "dialogs.renameThread.description":
    "Выберите новое название для этого треда.",
  "dialogs.renameThread.inputAriaLabel": "Название треда",
  "dialogs.renameThread.submitLabel": "Переименовать тред",
  "dialogs.rename.emptyMessage": "Название ({label}) не может быть пустым.",
  "dialogs.rename.title": "Переименовать: {entityLabel}",
  "dialogs.rename.description": "Выберите новое название ({entityLabel}).",
  "dialogs.rename.inputAriaLabel": "Название: {label}",
  "dialogs.rename.submitLabel": "Переименовать: {entityLabel}",

  "dialogs.threadArchive.titleSingle": "Архивировать тред?",
  "dialogs.threadArchive.titleMultiple.one": "Архивировать {count} тред?",
  "dialogs.threadArchive.titleMultiple.few": "Архивировать {count} треда?",
  "dialogs.threadArchive.titleMultiple.many": "Архивировать {count} тредов?",
  "dialogs.threadArchive.titleMultiple.other": "Архивировать {count} тредов?",
  "dialogs.threadArchive.stopsWork": "Это остановит текущую работу. ",
  "dialogs.threadArchive.childCount.one": "{count} дочерний тред",
  "dialogs.threadArchive.childCount.few": "{count} дочерних треда",
  "dialogs.threadArchive.childCount.many": "{count} дочерних тредов",
  "dialogs.threadArchive.childCount.other": "{count} дочерних тредов",
  "dialogs.threadArchive.cascadeSingle":
    "Дочерние треды ({childCount}) тоже будут архивированы. Архивированные треды остаются доступными, и их можно вернуть из архива.",
  "dialogs.threadArchive.cascadeMultiple":
    "Дочерние треды ({childCount}) тоже будут архивированы. Архивированные треды остаются доступными, и их можно вернуть из архива.",
  "dialogs.threadArchive.confirm": "Архивировать",
  "dialogs.threadArchive.cancel": "Отмена",

  "dialogs.threadDelete.titleSingle": "Удалить тред?",
  "dialogs.threadDelete.titleMultiple.one": "Удалить {count} тред?",
  "dialogs.threadDelete.titleMultiple.few": "Удалить {count} треда?",
  "dialogs.threadDelete.titleMultiple.many": "Удалить {count} тредов?",
  "dialogs.threadDelete.titleMultiple.other": "Удалить {count} тредов?",
  "dialogs.threadDelete.confirmSingle": "Удалить тред",
  "dialogs.threadDelete.confirmMultiple.one": "Удалить {count} тред",
  "dialogs.threadDelete.confirmMultiple.few": "Удалить {count} треда",
  "dialogs.threadDelete.confirmMultiple.many": "Удалить {count} тредов",
  "dialogs.threadDelete.confirmMultiple.other": "Удалить {count} тредов",
  "dialogs.threadDelete.childCount.one": "{count} дочерний тред",
  "dialogs.threadDelete.childCount.few": "{count} дочерних треда",
  "dialogs.threadDelete.childCount.many": "{count} дочерних тредов",
  "dialogs.threadDelete.childCount.other": "{count} дочерних тредов",
  "dialogs.threadDelete.cascadeSingle":
    "Дочерние треды ({childCount}) тоже будут удалены. ",
  "dialogs.threadDelete.cascadeMultiple":
    "Дочерние треды ({childCount}) тоже будут удалены. ",
  "dialogs.threadDelete.irreversible": "Это действие необратимо.",

  "panels.browser.enterUrlPlaceholder": "Введите URL",
  "panels.browser.findInPage": "Найти на странице",
  "panels.browser.findInPageShortcut": "Найти на странице ({shortcut})",
  "panels.browser.previousMatch": "Предыдущее совпадение",
  "panels.browser.nextMatch": "Следующее совпадение",
  "panels.browser.closeFindBar": "Закрыть панель поиска",
  "panels.browser.recentlyVisited": "Недавно посещённые",
  "panels.browser.clearRecentlyVisited": "Очистить недавно посещённые",
  "panels.browser.clear": "Очистить",
  "panels.browser.navigationAriaLabel": "Навигация браузера",
  "panels.browser.goBack": "Назад",
  "panels.browser.goForward": "Вперёд",
  "panels.browser.stopLoading": "Остановить загрузку",
  "panels.browser.reload": "Обновить",
  "panels.browser.secureConnection": "Защищённое соединение",
  "panels.browser.insecureConnection": "Незащищённое соединение",
  "panels.browser.addressBar": "Адресная строка и поиск",
  "panels.browser.addressBarShortcut": "Адресная строка и поиск ({shortcut})",
  "panels.browser.openExternal": "Открыть во внешнем браузере",
  "panels.browser.desktopRequiredTitle":
    "Вкладки браузера работают только в десктопном приложении",
  "panels.browser.desktopRequiredBody":
    "Встроенный браузер работает в десктопном приложении bb. Откройте этот тред там, чтобы просматривать веб-страницы.",
  "panels.browser.error.serverNotReachable": "Сервер недоступен",
  "panels.browser.error.pageBlocked": "Страница заблокирована",
  "panels.browser.error.pageUnavailable": "Страница недоступна",
  "panels.browser.error.localServerFallback": "этому локальному серверу",
  "panels.browser.error.localUnreachable":
    "Браузер не смог подключиться к {host}. Запустите сервер и обновите страницу.",
  "panels.browser.error.genericLoad":
    "Браузер не смог загрузить эту страницу. Попробуйте обновить её или открыть во внешнем браузере.",
  "panels.browser.openExternally": "Открыть во внешнем браузере",
  "panels.browser.controllingTab": "{controller} управляет этой вкладкой",
  "panels.browser.stopControl": "Остановить",
  "panels.browser.takeOver": "Перехватить управление",
  "panels.browser.elsewhere.desktopRequiredTitle":
    "Вкладки браузера работают только в десктопном приложении",
  "panels.browser.elsewhere.desktopRequiredBody":
    "Эта вкладка открыта в десктопном приложении bb.",
  "panels.browser.elsewhere.otherWindowTitle":
    "Эта вкладка открыта в другом окне bb",
  "panels.browser.elsewhere.otherWindowBody":
    "Переключитесь на то окно, чтобы продолжить работу.",
  "panels.browser.elsewhere.otherComputerTitle":
    "Эта вкладка открыта на другом компьютере",
  "panels.browser.elsewhere.otherComputerBody":
    "Она была открыта в bb на другом компьютере.",
  "panels.browser.elsewhere.reconnectingTitle":
    "Переподключение к этой вкладке",
  "panels.browser.elsewhere.reconnectingBody":
    "Вкладка откроется снова, как только bb восстановит соединение.",
  "panels.browser.elsewhere.unreachableTitle":
    "Не удаётся подключиться к этой вкладке",
  "panels.browser.elsewhere.unreachableBody":
    "bb не удалось переподключиться. Повторите попытку чуть позже.",
  "panels.browser.elsewhere.tryAgain": "Повторить",
  "panels.browser.elsewhere.openInBrowser": "Открыть в браузере",
  "panels.browser.elsewhere.linkCopied": "Ссылка скопирована",
  "panels.browser.elsewhere.copyLink": "Копировать ссылку",

  "panels.filePreview.copyFilePath": "Копировать путь к файлу",
  "panels.filePreview.filePathCopied": "Путь к файлу скопирован",
  "panels.filePreview.copyFilePathFailed":
    "Не удалось скопировать путь к файлу",
  "panels.filePreview.loadingAriaLabel": "Загрузка предпросмотра файла",
  "panels.filePreview.toggleCsvAriaLabel": "Режим просмотра CSV",
  "panels.filePreview.toggleHtmlAriaLabel": "Режим просмотра HTML",
  "panels.filePreview.toggleMarkdownAriaLabel": "Режим просмотра Markdown",
  "panels.filePreview.copyCsv": "Копировать CSV",
  "panels.filePreview.copyMarkdown": "Копировать Markdown",
  "panels.filePreview.copyHtmlSource": "Копировать исходный код HTML",
  "panels.filePreview.copyFileContents": "Копировать содержимое файла",
  "panels.filePreview.csvRows.one": "{count} строка",
  "panels.filePreview.csvRows.few": "{count} строки",
  "panels.filePreview.csvRows.many": "{count} строк",
  "panels.filePreview.csvRows.other": "{count} строк",
  "panels.filePreview.csvColumns.one": "{count} столбец",
  "panels.filePreview.csvColumns.few": "{count} столбца",
  "panels.filePreview.csvColumns.many": "{count} столбцов",
  "panels.filePreview.csvColumns.other": "{count} столбцов",
  "panels.filePreview.csvTruncatedBoth": "Показаны первые {rows} и {columns}.",
  "panels.filePreview.csvTruncatedRows": "Показаны первые {rows}.",
  "panels.filePreview.csvTruncatedColumns": "Показаны первые {columns}.",
  "panels.filePreview.emptyFile": "Файл пуст.",
  "panels.filePreview.fileNotFound": "Файл не найден.",
  "panels.filePreview.failedToLoadFile": "Не удалось загрузить файл",
  "panels.filePreview.refreshingFile": "Обновление файла",
  "panels.filePreview.refreshFile": "Обновить файл",
  "panels.filePreview.download": "Скачать",
  "panels.filePreview.openInEditorShortcut": "Открыть в редакторе ({shortcut})",
  "panels.filePreview.openInEditor": "Открыть в редакторе",
  "panels.filePreview.revealInFileManager": "Показать в {name}",
  "panels.filePreview.revealInExplorer": "Показать в Проводнике",
  "panels.filePreview.revealInFolder": "Показать в папке",
  "panels.filePreview.revealShortExplorer": "Проводник",
  "panels.filePreview.revealShortFolder": "Папка",
  "panels.filePreview.previewTab": "Просмотр",
  "panels.filePreview.rawTab": "Исходный код",
  "panels.filePreview.fileActions": "Действия с файлом",
  "panels.filePreview.copiedToClipboard": "Скопировано в буфер обмена",
  "panels.filePreview.copyContentsFailed":
    "Не удалось скопировать содержимое файла",
  "panels.filePreview.wrapLines": "Перенос строк",
  "panels.filePreview.csvAriaLabel": "Предпросмотр CSV: {name}",
  "panels.filePreview.csvColumnFallback": "Столбец {index}",
  "panels.filePreview.openImageFullscreen":
    "Открыть {name} в полноэкранном режиме",
  "panels.filePreview.loadingPreviewStatus": "Загрузка предпросмотра…",
  "panels.filePreview.htmlPreviewError":
    "Не удалось загрузить предпросмотр HTML.",
  "panels.filePreview.tooLargeToPreview":
    "Файл слишком большой для предпросмотра.",
  "panels.filePreview.cannotPreviewType":
    "Предпросмотр для этого типа файлов недоступен.",

  "panels.imageLightbox.fallbackTitle": "Предпросмотр изображения",

  "panels.tabs.previousTab": "Предыдущая вкладка",
  "panels.tabs.nextTab": "Следующая вкладка",
  "panels.tabs.closeTabNamed": "Закрыть {label}",
  "panels.tabs.tabActionsAriaLabel": "Действия со вкладкой «{label}»",
  "panels.tabs.closeTab": "Закрыть вкладку",
  "panels.tabs.closeOtherTabs": "Закрыть другие вкладки",
  "panels.tabs.closeTabsToRight": "Закрыть вкладки справа",
  "panels.tabs.scrollLeft": "Прокрутить вкладки влево",
  "panels.tabs.scrollRight": "Прокрутить вкладки вправо",
  "panels.tabs.browserDefault": "Браузер",
  "panels.tabs.terminalDefault": "Терминал",
  "panels.tabs.newTabDefault": "Новая вкладка",

  "panels.newTab.actionsLabel": "Действия",
  "panels.newTab.filesLabel": "Файлы",
  "panels.newTab.recentLabel": "Недавние",
  "panels.newTab.actions.openBrowser": "Открыть браузер",
  "panels.newTab.actions.startTerminal": "Открыть терминал",
  "panels.newTab.reorderAction": "Переместить «{label}»",
  "panels.newTab.sourceWorkspace": "Рабочая область",
  "panels.newTab.sourceThreadStorage": "Файлы треда",
  "panels.newTab.resultTitle": "{source}: {path}",
  "panels.newTab.showLess": "Свернуть",
  "panels.newTab.showMore.one": "Показать ещё {count}",
  "panels.newTab.showMore.few": "Показать ещё {count}",
  "panels.newTab.showMore.many": "Показать ещё {count}",
  "panels.newTab.showMore.other": "Показать ещё {count}",
  "panels.newTab.searchFilesAndActions": "Поиск файлов и действий",
  "panels.newTab.searchFiles": "Поиск файлов",
  "panels.newTab.searchShortcut": "{label} ({shortcut})",
  "panels.newTab.noSearchableSourcePlaceholder":
    "Нет доступного источника для поиска",
  "panels.newTab.noSearchableSourceMessage":
    "Нет доступного источника для поиска.",
  "panels.newTab.noMatchingResults": "Ничего не найдено.",
  "panels.newTab.typeToSearch": "Начните вводить текст для поиска файлов.",
  "panels.newTab.searchFailed": "Ошибка поиска.",
  "panels.newTab.searchingFiles": "Поиск файлов…",
  "panels.newTab.noMatchingFiles": "Подходящие файлы не найдены.",
  "panels.newTab.searchResultsAriaLabel": "Результаты поиска",
  "panels.newTab.recentEmptyHint":
    "Здесь будут отображаться открытые планы, макеты и файлы.",

  "panels.launcher.openHint": "открыть",

  "panels.split.defaultTabLabel": "Вкладка панели",
  "panels.split.groupTabHere": "Сгруппировать вкладку здесь",
  "panels.split.splitLeft": "Разделить слева",
  "panels.split.splitRight": "Разделить справа",
  "panels.split.splitTop": "Разделить сверху",
  "panels.split.splitBottom": "Разделить снизу",
  "panels.split.resizePanes": "Изменить размер областей правой панели",
  "panels.split.resizeStackedPanes":
    "Изменить размер вертикальных областей правой панели",

  "panels.terminal.machineLabel": "Машина",
  "panels.terminal.noMachines": "Нет машин",
  "panels.terminal.offline": "Не в сети",
  "panels.terminal.loading": "Загрузка…",
  "panels.terminal.status.starting": "запуск",
  "panels.terminal.status.disconnected": "отключён",
  "panels.terminal.status.exited": "завершён",

  "panels.chrome.fullScreen": "На весь экран",
  "panels.chrome.exitFullScreen": "Выйти из полноэкранного режима",
  "panels.chrome.hideRightPanel": "Скрыть правую панель",
  "panels.chrome.removeSplit": "Убрать разделение",
  "panels.chrome.rightPanelViews": "Представления правой панели",
  "panels.chrome.openNewTab": "Открыть новую вкладку",
  "panels.chrome.openNewTabInPane": "Открыть новую вкладку в этой области",
  "panels.chrome.noFilePreviewContent":
    "Содержимое для предпросмотра файла не предоставлено.",
  "panels.chrome.panelViewUnavailable": "Это представление панели недоступно.",
  "panels.chrome.resizeThreadAndRightPanel":
    "Изменить ширину треда и правой панели",

  "panels.lazy.loadingTerminal": "Загрузка терминала",
  "panels.lazy.loadingNewTab": "Загрузка новой вкладки",

  "panels.info.loadingAriaLabel": "Загрузка сведений о треде",
  "panels.info.noDetails": "Сведения о треде недоступны.",
  "panels.info.showLess": "Свернуть",
  "panels.info.showMoreCount.one": "Ещё {count}",
  "panels.info.showMoreCount.few": "Ещё {count}",
  "panels.info.showMoreCount.many": "Ещё {count}",
  "panels.info.showMoreCount.other": "Ещё {count}",

  "machines.lifecycle.suspend": "Приостановить",
  "machines.lifecycle.resume": "Возобновить",
  "machines.lifecycle.retryCleanup": "Повторить очистку",
  "machines.lifecycle.maintenanceAriaLabel": "Обслуживание машины",
  "machines.actions.rename": "Переименовать",
  "machines.actions.reconnect": "Переподключить",
  "machines.actions.retryingUpdate": "Повтор обновления…",
  "machines.actions.retryUpdate": "Повторить обновление",
  "machines.actions.moveServerHere": "Перенести сервер сюда",
  "machines.actions.removeMachine": "Удалить машину",
  "machines.status.paused": "Приостановлена",
  "machines.status.pausing": "Приостановка",
  "machines.status.resuming": "Возобновление",
  "machines.status.removing": "Удаление",
  "machines.status.cleanupFailed": "Ошибка очистки",
  "machines.status.online": "В сети",
  "machines.status.offline": "Не в сети",
  "machines.status.lastSeen": "была в сети {time}",
  "machines.serverAccess.title": "Машины пока не могут подключиться к этому bb",
  "machines.serverAccess.unsetReason":
    "Настройте способ подключения машин к этому серверу bb.",
  "machines.serverAccess.setupButton": "Настроить доступ машин",
  "machines.reconnect.title": "Переподключить машину",
  "machines.reconnect.prepareError":
    "Не удалось подготовить команду переподключения.",
  "machines.reconnect.description":
    "Выполните эту команду на {name}, чтобы вернуть машину в сеть. Её проекты, окружения и история сохранятся.",
  "machines.reconnect.machineFallback": "машине",
  "machines.reconnect.tryAgain": "Повторить",
  "machines.reconnect.reconnectedStatus": "{name} переподключена",
  "machines.reconnect.done": "Готово",
  "machines.reconnect.preparingCommand": "Подготовка команды переподключения…",
  "machines.reconnect.waitingForMachine": "Ожидание переподключения машины…",
  "machines.remove.serverDisabledWithMove":
    "Серверную машину нельзя удалить. Сначала перенесите сервер на другую машину.",
  "machines.remove.serverDisabled": "Серверную машину нельзя удалить.",
  "machines.remove.consequenceEphemeral":
    "Вычислительный ресурс и его сохранённые снимки будут удалены. Окружения останутся в истории только для чтения.",
  "machines.remove.consequenceProvider":
    "Провайдер очистит принадлежащие ему ресурсы. Окружения останутся в истории только для чтения.",
  "machines.remove.consequenceManual":
    "Копии проектов останутся на диске, но окружения станут историей только для чтения, и машина не сможет выполнять новые задачи до повторного сопряжения.",
  "machines.remove.unarchivedThreads.one":
    "{count} неархивированный тред на этой машине:",
  "machines.remove.unarchivedThreads.few":
    "{count} неархивированных треда на этой машине:",
  "machines.remove.unarchivedThreads.many":
    "{count} неархивированных тредов на этой машине:",
  "machines.remove.unarchivedThreads.other":
    "{count} неархивированных тредов на этой машине:",
  "machines.remove.andMore": "и ещё {count}",
  "machines.remove.title": "Удалить {name}?",
  "machines.remove.forceDescription":
    "Очистка не удалась, и {name} не подключена. Удаление сейчас пропустит очистку окружений на машине: файлы и ворктри на её диске не будут удалены, а окружения станут историей только для чтения. Удаление у провайдера машин всё равно выполнится. Используйте это, только если машина утрачена или больше не вернётся.",
  "machines.remove.normalDescription":
    "Это отзовёт доступ {name} к этому серверу. {consequences}",
  "machines.remove.error": "Не удалось удалить {name}.",
  "machines.remove.confirmForce": "Всё равно удалить",
  "machines.remove.confirm": "Удалить машину",
  "machines.oldServerCopy.description":
    "Сервер перенесён с {fromName} на {toName}. Старые данные сервера всё ещё находятся на {fromName} и заблокированы, чтобы bb не запустил с них сервер. Оставьте их как резервную копию или удалите, когда убедитесь, что новый сервер работает.",
  "machines.oldServerCopy.descriptionOfflineSuffix":
    "{base} {name} должна быть в сети, чтобы удалить копию.",
  "machines.oldServerCopy.confirmTitle": "Удалить старую копию сервера?",
  "machines.oldServerCopy.confirmDescription":
    "Это навсегда удалит базу данных, настройки и данные плагинов, которые {fromName} хранила при переносе сервера на {toName}. Сервер на {toName} не будет затронут.",
  "machines.oldServerCopy.deleteError":
    "Не удалось удалить старую копию сервера на {name}.",
  "machines.oldServerCopy.deletedToast":
    "Старая копия сервера на {name} удалена",
  "machines.oldServerCopy.noneLeftToast":
    "На {name} не осталось старой копии сервера",
  "machines.oldServerCopy.deleting": "Удаление…",
  "machines.oldServerCopy.deleteButton": "Удалить старую копию",
  "machines.oldServerCopy.sectionTitle": "Старая копия сервера",
  "machines.moveServer.severity.blocker": "Исправьте перед переносом",
  "machines.moveServer.severity.warning": "Перед переносом",
  "machines.moveServer.severity.info": "Полезно знать",
  "machines.moveServer.checkError": "Не удалось проверить {name}.",
  "machines.moveServer.startError": "Не удалось начать перенос.",
  "machines.moveServer.title": "Перенести сервер на {name}",
  "machines.moveServer.description":
    "Ваши треды, настройки и данные плагинов перенесутся на {name}. После завершения все машины и приложения переключатся на него, а текущая серверная машина продолжит работать как обычная машина.",
  "machines.moveServer.checkingHost": "Проверка {name}…",
  "machines.moveServer.stopsWorkNotice":
    "Перенос остановит все выполняющиеся ходы и приостановит запланированные автоматизации.",
  "machines.moveServer.cancel": "Отмена",
  "machines.moveServer.checkAgain": "Проверить снова",
  "machines.moveServer.starting": "Запуск…",
  "machines.moveServer.startButton": "Остановить всё и перенести",
  "machines.moveServer.addressLabel": "Новый адрес сервера",
  "machines.moveServer.addressHint":
    "Машины и приложения будут использовать этот адрес для подключения к серверу на {name} после переноса.",
  "machines.moveServer.checkingAddress": "Проверка…",
  "machines.moveServer.checkAddress": "Проверить адрес",
  "machines.moveServer.nothingNeedsAttention":
    "Перед переносом ничего не требует внимания.",
  "machines.moveServer.archiveExistingTitle":
    "Архивировать существующие данные bb по пути {path}",
  "machines.moveServer.archiveExistingDescription":
    "{size}. bb переименует их в резервную папку рядом и никогда не объединяет данные.",
  "machines.moveOverlay.arrivedToast": "Сервер перенесён на {name}",
  "machines.moveOverlay.cancelError": "Не удалось отменить перенос.",
  "machines.moveOverlay.stepStatus.pending": "Ожидание",
  "machines.moveOverlay.stepStatus.running": "Выполняется",
  "machines.moveOverlay.stepStatus.done": "Готово",
  "machines.moveOverlay.stepStatus.failed": "Ошибка",
  "machines.moveOverlay.stepStatus.skipped": "Пропущено",
  "machines.moveOverlay.cancelling": "Отмена…",
  "machines.moveOverlay.cancelMove": "Отменить перенос",
  "machines.moveOverlay.openNewAddress": "Открыть новый адрес",
  "machines.moveOverlay.close": "Закрыть",
  "machines.moveOverlay.abandonMoveEllipsis": "Прервать перенос…",
  "machines.moveOverlay.abandonWarning":
    "Прерывайте перенос, только если {name} не запустила сервер. Если она уже приняла управление, будут работать два сервера с одинаковыми данными.",
  "machines.moveOverlay.keepWaiting": "Продолжать ждать",
  "machines.moveOverlay.abandoning": "Прерывание…",
  "machines.moveOverlay.abandonMove": "Прервать перенос",
  "machines.moveOverlay.title.progress": "Перенос сервера на {name}",
  "machines.moveOverlay.title.recovery":
    "Не удалось подтвердить переключение на {name}",
  "machines.moveOverlay.title.waiting": "Запуск сервера на {name}…",
  "machines.moveOverlay.title.redirecting": "Сервер перенесён на {name}",
  "machines.moveOverlay.title.reconnecting": "Переподключение к {name}…",
  "machines.moveOverlay.title.abandonedSwitch": "Перенос сервера прерван",
  "machines.moveOverlay.title.cancelled": "Перенос сервера отменён",
  "machines.moveOverlay.title.failed": "Не удалось перенести сервер на {name}",
  "machines.moveOverlay.title.abandoned": "Перенос сервера остановлен",
  "machines.moveOverlay.desc.switching":
    "Все машины и приложения переключаются на {name}. Сейчас перенос уже нельзя отменить.",
  "machines.moveOverlay.desc.copying": "bb копирует сервер на {name}.",
  "machines.moveOverlay.desc.recovery":
    "{name} не подтвердила принятие управления, поэтому этот сервер остаётся запущенным, но только для чтения. bb продолжает проверку и завершит перенос, как только {name} ответит.",
  "machines.moveOverlay.desc.waitingActivating":
    "{name} переключается на новый сервер. Эта страница откроет его, как только он будет готов.",
  "machines.moveOverlay.desc.waitingStarting":
    "Сервер на {name} запускается. Эта страница откроет {serverUrl}, как только он ответит.",
  "machines.moveOverlay.desc.redirecting":
    "Открытие сервера по адресу {serverUrl}…",
  "machines.moveOverlay.desc.reconnecting":
    "Сервер на {name} запускается. Эта страница переподключится, как только он ответит.",
  "machines.moveOverlay.desc.abandonedSwitch":
    "Сервер продолжает работать здесь. Если {name} всё же приняла управление, остановите сервер там.",
  "machines.moveOverlay.desc.cancelled":
    "Сервер продолжает работать там же, где и раньше.",
  "machines.moveOverlay.desc.failedDefault":
    "Перенос остановился до завершения.",
  "machines.moveOverlay.desc.abandoned":
    "Сервер перезапустился до завершения переноса на {name}, поэтому переключение не произошло.",
  "machines.moveOverlay.note.recovery":
    "Если {name} не запустила сервер, прервите перенос, чтобы оставить сервер здесь. Если этот сервер остановится, выполните bb server unlock на этом компьютере.",
  "machines.moveOverlay.note.failed":
    "Сервер продолжает работать там же, где и раньше.",
  "machines.moveOverlay.stepsAriaLabel": "Этапы переноса",
  "machines.moveStep.stopWork": "Остановка текущей работы",
  "machines.moveStep.updateTarget": "Обновление bb на {name}",
  "machines.moveStep.export": "Экспорт данных сервера",
  "machines.moveStep.transfer": "Передача данных на {name}",
  "machines.moveStep.startTarget": "Запуск нового сервера",
  "machines.moveStep.verifyAddress": "Проверка нового адреса",
  "machines.moveStep.switch": "Переключение машин",

  "commands.palette.title": "Быстрая палитра",
  "commands.palette.inputLabel": "Поиск команд",
  "commands.palette.inputDescription":
    "Нажмите Escape, чтобы закрыть палитру команд.",
  "commands.palette.inputPlaceholder": "Поиск команд…",
  "commands.palette.loadingCommands": "Загрузка команд",
  "commands.palette.listLabel": "Команды",
  "commands.palette.noMatchingCommands": "Подходящие команды не найдены",
  "commands.palette.switchToServer": "Переключиться на {name}",
  "commands.palette.opensSearchView": "Открывает поиск",
  "commands.modeChip.searchAriaLabel": "Поиск: {label}",
  "commands.modeChip.tooltipWithEsc": "{clearLabel} (Esc)",
  "commands.threadSearch.inputLabel": "Поиск тредов",
  "commands.threadSearch.inputPlaceholder":
    "Поиск по названию, проекту или сообщению…",
  "commands.threadSearch.chipLabel": "Треды",
  "commands.threadSearch.returnToCommands": "Вернуться к командам",
  "commands.threadSearch.listLabel": "Треды",
  "commands.threadSearch.loadingThreads": "Загрузка тредов",
  "commands.threadSearch.searchingThreads": "Поиск тредов",
  "commands.threadSearch.loadError": "Не удалось загрузить треды",
  "commands.threadSearch.typeMoreChars": "Введите хотя бы 2 символа",
  "commands.threadSearch.noThreads": "Нет тредов",
  "commands.threadSearch.noMatchingThreads": "Подходящие треды не найдены",
  "commands.threadSearch.inputDescWithSplit":
    "Используйте {modifier}+Enter, чтобы открыть в разделении. Нажмите Escape, чтобы вернуться к командам.",
  "commands.threadSearch.inputDesc":
    "Нажмите Escape, чтобы вернуться к командам.",
  "commands.threadSearch.showMoreArchived": "Показать больше архивных тредов",
  "commands.threadSearch.showMoreThreads": "Показать больше тредов",
  "commands.threadSearch.showMore": "Показать ещё",
  "commands.threadSearch.openInSplit": "Открыть в разделении",
  "commands.threadViewMenu.triggerAriaLabel":
    "Фильтр и сортировка: {filter}, {sort}",
  "commands.threadViewMenu.triggerAriaLabelWithDir":
    "Фильтр и сортировка: {filter}, {sort}, {direction}",
  "commands.threadViewMenu.title": "Фильтр и сортировка",
  "commands.threadViewMenu.filter": "Фильтр",
  "commands.threadViewMenu.sortBy": "Сортировка",
  "commands.threadViewMenu.sortOptionAriaLabel":
    "{label}, {direction}. Сортировать {nextDirection}",
  "commands.threadViewMenu.direction.ascending": "по возрастанию",
  "commands.threadViewMenu.direction.descending": "по убыванию",

  "tools.nav.plugins": "Плагины",
  "tools.nav.skills": "Навыки",
  "tools.nav.mySkills": "Мои навыки",
  "tools.nav.installed": "Установленные",
  "tools.nav.browse": "Обзор",
  "tools.nav.createPlugin": "Создать плагин",
  "tools.nav.skillFallback": "Навык",
  "tools.nav.pluginFallback": "Плагин",
  "tools.nav.browsePlugins": "Обзор плагинов",
  "tools.nav.installedPlugins": "Установленные плагины",
  "tools.nav.browseSkills": "Обзор навыков",
  "tools.skillTaxonomy.builtin": "Встроенный",
  "tools.skillTaxonomy.bbUser": "bb · пользовательский",
  "tools.skillTaxonomy.bbProject": "bb · проект",
  "tools.skillTaxonomy.sharedUser": "Общий · пользовательский",
  "tools.skillTaxonomy.sharedProject": "Общий · проект",
  "tools.skillTaxonomy.plugin": "Плагин",
  "tools.skillTaxonomy.scopeUser": "пользовательский",
  "tools.skillTaxonomy.scopeProject": "проект",
  "tools.skillTaxonomy.shared": "Общий",
  "tools.pluginDetailTable.showLess": "Свернуть",
  "tools.pluginDetailTable.showFullDescription": "Показать полное описание",
  "tools.pluginCapabilities.activity.scheduled": "Запланировано",
  "tools.pluginCapabilities.activity.running": "Выполняется",
  "tools.pluginCapabilities.activity.succeeded": "Успешно",
  "tools.pluginCapabilities.activity.failed": "Ошибка",
  "tools.pluginCapabilities.service.running": "Работает",
  "tools.pluginCapabilities.service.restarting": "Перезапуск",
  "tools.pluginCapabilities.service.stopped": "Остановлен",
  "tools.pluginCapabilities.surface.settingsTitle": "Настройки",
  "tools.pluginCapabilities.surface.settingsDesc":
    "Открывает конфигурацию этого плагина.",
  "tools.pluginCapabilities.surface.navVisible":
    "Добавляет страницу на боковую панель приложения.",
  "tools.pluginCapabilities.surface.navHidden":
    "Добавляет страницу, которую плагин открывает сам, вне навигации.",
  "tools.pluginCapabilities.surface.homepage":
    "Добавляет содержимое на главную страницу.",
  "tools.pluginCapabilities.surface.appOverlay":
    "Отображает плавающий интерфейс поверх всего приложения.",
  "tools.pluginCapabilities.surface.threadList":
    "Может заменять список тредов на боковой панели; настраивается в разделе «Внешний вид».",
  "tools.pluginCapabilities.surface.sidebarNav":
    "Может отрисовывать навигацию боковой панели; настраивается в разделе «Внешний вид».",
  "tools.pluginCapabilities.surface.sourceCode":
    "Заменяет отображение исходного кода во всём приложении.",
  "tools.pluginCapabilities.surface.diff":
    "Заменяет отображение diff во всём приложении.",
  "tools.pluginCapabilities.surface.composer":
    "Может заменять поле ввода треда; настраивается в разделе «Внешний вид».",
  "tools.pluginCapabilities.surface.threadPanel":
    "Добавляет действие, открывающее панель рядом с тредом.",
  "tools.pluginCapabilities.surface.newThreadPanel":
    "Добавляет действие, открывающее панель рядом с экраном нового треда.",
  "tools.pluginCapabilities.surface.pendingInteraction":
    "Отображает пользовательское взаимодействие внутри треда.",
  "tools.pluginCapabilities.surface.sidebarFooterAction":
    "Добавляет действие в нижнюю часть боковой панели приложения.",
  "tools.pluginCapabilities.surface.sidebarFooterContent":
    "Добавляет содержимое, раскрываемое из нижней части боковой панели приложения.",
  "tools.pluginCapabilities.surface.messageAction":
    "Добавляет действие к сообщениям в тредах.",
  "tools.pluginCapabilities.surface.threadHeaderAction":
    "Добавляет действие в заголовки тредов.",
  "tools.pluginCapabilities.surface.threadContext":
    "Добавляет контекст рядом с полем ввода треда.",
  "tools.pluginCapabilities.surface.threadRowItem":
    "Добавляет элемент в каждую строку треда на боковой панели.",
  "tools.pluginCapabilities.surface.threadInfoRow":
    "Добавляет строку на вкладку «Сведения» треда.",
  "tools.pluginCapabilities.surface.threadInfoSection":
    "Добавляет раздел на вкладку «Сведения» треда.",
  "tools.pluginCapabilities.surface.threadHeaderRow":
    "Добавляет строку под заголовком треда.",
  "tools.pluginCapabilities.surface.threadHeaderTitle":
    "Заменяет название треда в заголовке треда.",
  "tools.pluginCapabilities.surface.threadRail":
    "Добавляет элемент на панель рядом с перепиской.",
  "tools.pluginCapabilities.surface.threadRailOutline":
    "Заменяет контур треда рядом с перепиской.",
  "tools.pluginCapabilities.surface.threadContextCardRow":
    "Добавляет строку в карточку контекста треда.",
  "tools.pluginCapabilities.surface.threadContextCardSection":
    "Добавляет раздел в карточку контекста треда.",
  "tools.pluginCapabilities.surface.threadAction":
    "Добавляет действие в меню тредов.",
  "tools.pluginCapabilities.surface.browserToolbar":
    "Добавляет действие на панель инструментов вкладки браузера.",
  "tools.pluginCapabilities.surface.composerAction":
    "Добавляет действие рядом с полем ввода треда.",
  "tools.pluginCapabilities.surface.composerPopup":
    "Открывает содержимое плагина рядом с полем ввода в области меню упоминаний.",
  "tools.pluginCapabilities.surface.composerBanner":
    "Показывает информацию над полем ввода треда.",
  "tools.pluginCapabilities.surface.composerPlusMenu":
    "Добавляет пункт в меню добавления поля ввода.",
  "tools.pluginCapabilities.surface.composerRichText":
    "Добавляет поведение форматированного текста при вводе сообщения.",
  "tools.pluginCapabilities.surface.fileOpenerFallback":
    "Открывает поддерживаемые файлы во встроенном просмотрщике плагина.",
  "tools.pluginCapabilities.surface.fileOpenerGeneric":
    "Открывает файлы, поддерживаемые плагином, в его просмотрщике.",
  "tools.pluginCapabilities.surface.fileOpenerExtensions":
    "Открывает эти файлы в просмотрщике плагина:",
  "tools.pluginCapabilities.surface.directive":
    "Отображает содержимое плагина внутри сообщений треда.",
  "tools.pluginCapabilities.surface.codeFence":
    "Отображает эти блоки кода внутри сообщений ассистента.",
  "tools.pluginCapabilities.kind.appSurface": "Интерфейс приложения",
  "tools.pluginCapabilities.kind.command": "Команда",
  "tools.pluginCapabilities.kind.skill": "Навык",
  "tools.pluginCapabilities.kind.agentTool": "Инструмент агента",
  "tools.pluginCapabilities.kind.threadIntegration": "Интеграция с тредом",
  "tools.pluginCapabilities.kind.theme": "Тема",
  "tools.pluginCapabilities.capabilitiesLabel": "Возможности",
  "tools.pluginCapabilities.notRunningNote":
    "Этот плагин не запущен, поэтому его команды, настройки, инструменты агента, поверхности приложения и интеграции с тредами не могут быть перечислены.",
  "tools.pluginCapabilities.openSettings": "Открыть настройки",
  "tools.pluginCapabilities.reloading": "Перезагрузка…",
  "tools.pluginCapabilities.reload": "Перезагрузить",
  "tools.pluginCapabilities.reloadFailedToast":
    "Не удалось перезагрузить плагин",
  "tools.pluginCapabilities.servicesAriaLabel": "Фоновые службы",
  "tools.pluginCapabilities.statusColumn": "Статус",
  "tools.pluginCapabilities.serviceColumn": "Служба",
  "tools.pluginCapabilities.nextRun": "Следующий запуск {date}",
  "tools.pluginDetail.copyMarketplaceLink": "Копировать ссылку на маркетплейс",
  "tools.pluginDetail.marketplaceLinkCopied":
    "Ссылка на маркетплейс скопирована",
  "tools.pluginDetail.copyMarketplaceLinkFailed":
    "Не удалось скопировать ссылку на маркетплейс.",
  "tools.pluginDetail.removeFromBb": "Удалить из bb",
  "tools.pluginDetail.uninstall": "Удалить",
  "tools.pluginDetail.removeLocalConfirm":
    "Удалить «{id}» из bb и удалить его настройки, секреты, сохранённые файлы и расписания? Исходные файлы останутся на диске. Чтобы перенести его в другую папку, установите новый путь — это сохранит настройки.",
  "tools.pluginDetail.uninstallConfirm":
    "Удалить «{id}» и удалить его управляемые файлы, настройки, секреты, сохранённые файлы и расписания?",
  "tools.pluginDetail.copyPathFailed": "Не удалось скопировать путь.",
  "tools.pluginDetail.sourceLabel": "Источник",
  "tools.pluginDetail.openSource": "Открыть исходники",
  "tools.pluginDetail.noEditorConfigured": "Редактор не настроен",
  "tools.pluginDetail.copyPluginPath": "Копировать путь к плагину: {path}",
  "tools.pluginDetail.copied": "Скопировано",
  "tools.pluginDetail.copyPath": "Копировать путь",
  "tools.pluginDetail.installFrom": "Установить из",
  "tools.pluginDetail.marketplaceToInstallFrom":
    "Маркетплейс для установки {name}",
  "tools.pluginDetail.officialPublisher": "BB Official",
  "tools.pluginDetail.actionsAriaLabel": "Действия: {name}",
  "tools.pluginDetail.updateBbBannerTitle":
    "Обновите bb, чтобы установить этот плагин",
  "tools.pluginDetail.conflictingIdTitle": "Этот ID использует другой плагин",
  "tools.pluginDetail.conflictingIdDetail":
    "удалите установленный «{id}», чтобы установить этот.",
  "tools.pluginDetail.viewInstalledPlugin": "Открыть установленный плагин",
  "tools.pluginDetail.alsoListedIn": "Также доступен в: {marketplaces}",
  "tools.pluginDetail.alsoPublishedIn": "Также опубликован в {marketplace}",
  "tools.pluginDetail.viewListing": "Открыть страницу",
  "tools.pluginDetail.loadingPlugins": "Загрузка плагинов",
  "tools.pluginDetail.pluginNotFound": "Плагин не найден.",
  "tools.pluginDetail.updatesWithBb": "Обновляется вместе с bb",
  "tools.pluginDetail.loading": "Загрузка…",
  "tools.pluginDetail.installDateUnavailable": "Дата установки недоступна",
  "tools.pluginDetail.edit": "Изменить",
  "tools.pluginDetail.builtinDisabledReason":
    "Входит в состав BB; вместо этого отключите плагин.",
  "tools.pluginDetail.settingsTooltip": "Настройки",
  "tools.pluginDetail.settingsAriaLabel": "Настройки {name}",
  "tools.pluginDetail.disablePlugin": "Отключить {name}",
  "tools.pluginDetail.enablePlugin": "Включить {name}",
  "tools.pluginDetail.noDescription": "У этого плагина нет описания.",
  "tools.pluginDetail.detailsLabel": "Подробности",
  "tools.pluginDetail.deliveryLabel": "Доставка",
  "tools.pluginDetail.installedLabel": "Установлен",
  "tools.pluginDetail.versionLabel": "Версия",
  "tools.pluginDetail.updateLabel": "Обновление",
  "tools.pluginDetail.backgroundServicesLabel": "Фоновые службы",
  "tools.pluginDetail.scheduledJobsLabel": "Запланированные задачи",
  "tools.skillDetail.openInNewTab": "Открыть {path} в новой вкладке",
  "tools.skillDetail.copySkillPath": "Копировать путь к навыку: {path}",
  "tools.skillDetail.openOnSkillsSh": "Открыть на skills.sh",
  "tools.skillDetail.filesLabel": "Файлы",
  "tools.skillDetail.loadingFile": "Загрузка {path}…",
  "tools.skillDetail.retry": "Повторить",
  "tools.skillsBrowse.forkAriaLabel": "Форкнуть {name} в новый навык bb",
  "tools.skillsBrowse.forkLabel": "Форкнуть",
  "tools.skillsBrowse.forkTooltip": "Форкнуть {name}",
  "tools.skillsBrowse.installsCount": "Установок: {count}",
  "tools.skillsBrowse.starsCount": "Звёзд: {count}",
  "tools.skillsBrowse.byAuthor": "от {source}",
  "tools.skillsBrowse.viewDetails": "Открыть подробности для {name}",
  "tools.skillsBrowse.loadingSkill": "Загрузка {name}",
  "tools.skillsBrowse.searchPlaceholder": "Поиск навыков",
  "tools.skillsBrowse.loadError": "Не удалось загрузить skills.sh.",
  "tools.skillsBrowse.loadingList": "Загрузка навыков skills.sh",
  "tools.skillsBrowse.emptyList": "Ресурсы skills.sh недоступны.",
  "tools.skillsBrowse.emptySearch":
    "По запросу «{query}» ничего не найдено на skills.sh",
  "tools.skillsBrowse.loadMoreError": "Не удалось загрузить ещё из skills.sh.",
  "tools.skillsBrowse.missingSkillMd": "Источник не содержит файл SKILL.md.",
  "tools.skillsCollection.shared": "Общий",
  "tools.skillsCollection.source.bbOfficial": "BB Official",
  "tools.skillsCollection.source.included": "В плагине",
  "tools.skillsCollection.source.user": "Пользовательский",
  "tools.skillsCollection.includedWith": "Входит в",
  "tools.skillsCollection.pluginSuffix": "плагин {name}.",
  "tools.skillsCollection.sharedPluginDesc":
    "плагин {plugin}, используется в {providers}",
  "tools.skillsCollection.singlePluginDesc": "{plugin} (плагин {provider})",
  "tools.skillsCollection.disabled.builtin": "Встроенный навык",
  "tools.skillsCollection.disabled.plugin": "Входит в плагин",
  "tools.skillsCollection.disabled.shared": "Общий навык только для чтения",
  "tools.skillsCollection.disabled.provider": "Входит в {provider}",
  "tools.skillsCollection.browseDescriptionPrefix":
    "Популярные навыки агентов с ",
  "tools.skillsCollection.browseDescriptionSuffix":
    ". Установите любой, и каждый агент в bb сможет его использовать.",
  "tools.skillsCollection.libraryDescription":
    "Навыки на этом хосте bb — ваши, от провайдеров и из плагинов. Они работают с каждым агентом в bb.",
  "tools.skillsCollection.includedBadge": "В комплекте",
  "tools.skillsCollection.includedAriaLabel": "{name} входит в {desc}",
  "tools.skillsCollection.loadError": "Не удалось загрузить навыки.",
  "tools.skillsCollection.loading": "Загрузка навыков",
  "tools.skillsCollection.emptyLibrary": "В вашей библиотеке пока нет навыков.",
  "tools.skillsCollection.emptyFiltered":
    "Нет навыков, соответствующих фильтрам.",
  "tools.skillsCollection.emptyQueryFiltered":
    "По запросу «{query}» с выбранными фильтрами ничего не найдено.",
  "tools.skillsCollection.emptyQuery": "По запросу «{query}» ничего не найдено",
  "tools.skillsCollection.newSkillButton": "Новый навык bb",
  "tools.skillsCollection.filterType": "Тип",
  "tools.skillsCollection.filterProvider": "Провайдер",
  "tools.skillsCollection.sortProvider": "Провайдер",
  "tools.skillsCollection.sortName": "Название навыка",
  "tools.skillsCollection.onlySkillMdEditable":
    "Редактировать можно только SKILL.md",
  "tools.skillsCollection.delete": "Удалить",
  "tools.skillsCollection.officialTooltip": "Поставляется с bb",
  "tools.skillsCollection.officialAriaLabel": "{name} — официальный навык BB",
  "tools.skillsCollection.sharedTooltip": "Используется в {providers}",
  "tools.skillsCollection.sharedAriaLabel": "{name} используется в {providers}",
  "tools.skillsCollection.importedBadge": "Импортирован",
  "tools.skillsCollection.discoveredFrom": "Обнаружен в",
  "tools.skillsCollection.importedAriaLabel":
    "{name} импортирован из {provider}",
  "tools.skillsCollection.fileLoadError": "Не удалось загрузить {path}.",
  "tools.skillsCollection.deleteTitle": "Удалить навык?",
  "tools.skillsCollection.deleteDescription":
    "Удалить «{name}» из текущего расположения? Это действие необратимо.",
  "tools.skillsCollection.deleteConfirm": "Удалить навык",
  "tools.skillsLibrary.loadSkillError": "Не удалось загрузить навык.",
  "tools.skillsLibrary.loadingSkill": "Загрузка навыка",
  "tools.skillsLibrary.skillNotFound": "Навык не найден.",
  "tools.skillsLibrary.registryLoadError":
    "Не удалось загрузить этот навык из реестра.",
  "tools.skillsLibrary.loadingRegistrySkill": "Загрузка навыка из реестра",
  "tools.skillsLibrary.checkingSource": "Проверка источника навыка",
  "tools.skillsLibrary.registryUnavailable":
    "Этот навык из реестра больше недоступен в источнике.",
  "tools.skillsNav.title": "Навыки",
  "tools.skillsNav.browse": "Обзор навыков",
  "tools.skillsNav.mySkills": "Мои навыки",
  "tools.skillsCreate.newSkill": "Новый навык bb",
  "tools.skillsCreate.prReview.label": "Ревью PR",
  "tools.skillsCreate.prReview.description":
    "проверяет GitHub PR, изменённые файлы, запускает точечные тесты и сначала выводит блокирующие замечания",
  "tools.skillsCreate.releaseNotes.label": "Заметки к релизу",
  "tools.skillsCreate.releaseNotes.description":
    "превращает влитые PR в лаконичные заметки к релизу со ссылками и описанием рисков",
  "tools.skillsCreate.incidentDebug.label": "Разбор инцидента",
  "tools.skillsCreate.incidentDebug.description":
    "собирает логи, недавние деплои и упавшие проверки, прежде чем предложить минимальное исправление",

  "pickers.environment.needsPluginControl":
    "Требуется элемент управления плагина",
  "pickers.environment.noHostConnected": "Нет подключённых машин",
  "pickers.environment.hostOffline": "Машина не в сети",
  "pickers.environment.offlineShort": "Не в сети",
  "pickers.environment.noHostShort": "Нет машины",
  "pickers.environment.reuse": "Переиспользовать",
  "pickers.environment.chooseEnvironment": "Выбрать окружение",
  "pickers.environment.ariaLabel": "Окружение",
  "pickers.environment.loading": "Загрузка окружений",
  "pickers.environment.searchMachines": "Поиск машин",
  "pickers.environment.reuseExisting": "Переиспользовать существующее",
  "pickers.environment.machinesHeading": "Машины",
  "pickers.environment.noMachinesFound": "Машины не найдены",
  "pickers.environment.thisMachineBadge": "эта машина",
  "pickers.environment.onHost": "На {name}",
  "pickers.environment.lastSeen": "была в сети {time}",
  "pickers.environment.setUpOnHost": "Настроить на {name}…",
  "pickers.environment.notSetUpForProject": "Не настроено для этого проекта",
  "pickers.machine.ariaLabel": "Машина",
  "pickers.machine.searchMachines": "Поиск машин",
  "pickers.machine.thisMachineBadge": "эта машина",
  "pickers.machine.lastSeen": "была в сети {time}",
  "pickers.machine.noMachinesFound": "Машины не найдены",
  "pickers.machineProviderInputs.crashed":
    "Элемент управления {name} завершился с ошибкой.",
  "pickers.machineProviderInputs.needsControl":
    "Для {name} требуется элемент управления плагина.",
  "pickers.machineProviderInputs.configure": "Настройте {name}.",
  "pickers.modelLoadError.summary":
    "Не удалось загрузить модели для {providerLabel}.",
  "pickers.modelLoadError.providerUnavailable":
    "Не удалось загрузить плагин провайдера",
  "pickers.modelLoadError.missingExecutable": "CLI не найден",
  "pickers.modelLoadError.authRequired": "Не выполнен вход",
  "pickers.modelLoadError.timeout": "Время ожидания истекло",
  "pickers.modelLoadError.showDetails": "Подробнее",
  "pickers.model.loadingPicker": "Загрузка выбора модели",
  "pickers.model.failedToLoadModels": "Не удалось загрузить модели",
  "pickers.model.couldNotLoadModels": "Не удалось загрузить модели.",
  "pickers.model.loadingModelsEllipsis": "Загрузка моделей...",
  "pickers.model.loadingModels": "Загрузка моделей",
  "pickers.model.selectModel": "Выберите модель",
  "pickers.model.noModelsAvailable": "Нет доступных моделей",
  "pickers.model.triggerReasoningSuffix": " · уровень рассуждений: {level}",
  "pickers.model.serviceTierModeSuffix": " (режим {label})",
  "pickers.model.serviceTierMode": "Режим {label}",
  "pickers.model.ariaLabelWithShortcut":
    "Провайдер, модель и уровень рассуждений ({shortcut})",
  "pickers.model.ariaLabel": "Провайдер, модель и уровень рассуждений",
  "pickers.model.mobileTitleHandoff": "Передать в новый тред",
  "pickers.model.mobileTitleModel": "Модель",
  "pickers.model.currentThreadProvider": "{label} (текущий тред)",
  "pickers.model.exitHandoffAriaLabel": "Выйти из передачи",
  "pickers.model.handoffHeader": "Передать в новый тред",
  "pickers.model.searchPlaceholder": "Поиск моделей",
  "pickers.model.modelsAriaLabel": "Модели",
  "pickers.model.modelSection": "Модель",
  "pickers.model.noModelsMatchSearch": "Нет моделей по вашему запросу",
  "pickers.model.reasoningSection": "Рассуждения",
  "pickers.model.loadingReasoning": "Загрузка уровней рассуждений",
  "pickers.model.reasoningMediumShort": "Сред.",
  "pickers.model.reasoningExtraHighShort": "Макс.",
  "pickers.model.speedSection": "Скорость",
  "pickers.model.defaultSpeed": "По умолчанию",
  "pickers.model.fromNextTurn": "со следующего хода",
  "pickers.model.handOffToNewThread": "Передать в новый тред",
  "pickers.model.fewerModels": "Меньше моделей",
  "pickers.model.moreModels": "Больше моделей",
  "pickers.permissionMode.ariaLabel": "Режим разрешений",
  "pickers.permissionMode.compactFull": "Полный",
  "pickers.permissionMode.compactEdits": "Правки",
  "pickers.permissionMode.compactAuto": "Авто",
  "pickers.project.loadingProjects": "Загрузка проектов…",
  "pickers.project.loadingShort": "Загрузка…",
  "pickers.project.allProjects": "Все проекты",
  "pickers.project.noProject": "Без проекта",
  "pickers.project.workInProject": "Работать в проекте",
  "pickers.project.creating": "Создание...",
  "pickers.project.newProject": "Новый проект",
  "pickers.project.triggerAriaLabel": "Проект: {label}",
  "pickers.project.projectLabel": "Проект",
  "pickers.project.searchProjects": "Поиск проектов",
  "pickers.project.noProjectsFound": "Проекты не найдены",
  "pickers.project.dontWorkInProject": "Не работать в проекте",
  "pickers.reuseEnvironment.pickEnvironment": "Выберите окружение",
  "pickers.reuseEnvironment.ariaLabel": "Окружение",
  "pickers.reuseEnvironment.reuseTitle":
    "Переиспользовать существующее окружение",
  "pickers.reuseEnvironment.searchEnvironments": "Поиск окружений",
  "pickers.reuseEnvironment.nothingToReuse": "Пока нечего переиспользовать.",
  "pickers.reuseEnvironment.noMatch": "Подходящих окружений не найдено.",
  "pickers.reuseEnvironment.moreCount": "+{count} ещё",
  "pickers.sessionOptions.menuLabel": "Параметры агента",
  "pickers.sessionOptions.on": "Вкл",
  "pickers.sessionOptions.off": "Выкл",
  "pickers.sessionOptions.optionsLabel": "Параметры",
  "pickers.sessionOptions.fromNextTurn": "со следующего хода",
} as const satisfies Record<string, string>;
