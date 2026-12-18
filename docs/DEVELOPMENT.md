# Разработка «Хронографа» с нуля

[Быстрый старт](#start) · [Карта кода](#map) · [Как править контент](#content) · [Проверки](#checks) · [Android](#android) · [Доставка](#delivery) · [Доступы](#access)

<a id="start"></a>
## 1. Получить проект и запустить игру

Для игры нужен [Python 3](https://www.python.org/downloads/), для пересборки данных и проверок — [Node.js](https://nodejs.org/) 22 или 24. [Git](https://git-scm.com/downloads) понадобится для работы с историей и отправки изменений. В корне нет проекта npm или Gradle. Для обычной игры устанавливать библиотеки не требуется.

**Windows.** Установите Git, Node.js и Python, откройте новое окно PowerShell. Если вы скачали [ZIP](https://github.com/Lexxx20/Chronograph/archive/refs/heads/main.zip), распакуйте его и откройте терминал в каталоге с README.md. В этом случае начните с `node --version` и пропускайте команды Git.

```powershell
git clone --branch main --single-branch https://github.com/Lexxx20/Chronograph.git
Set-Location Chronograph
git status --short --branch
node --version
py -3 --version
node scripts/check-start.cjs
py -3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

**Linux и macOS.** Команды далее приведены для Bash. На Windows для блоков Bash можно использовать WSL с инструментами, установленными внутри WSL.

```bash
git clone --branch main --single-branch https://github.com/Lexxx20/Chronograph.git
cd Chronograph
git status --short --branch
node --version
python3 --version
node scripts/check-start.cjs
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Откройте [127.0.0.1 на порту 8000](http://127.0.0.1:8000/). Сервер занимает окно терминала до Ctrl+C. Для остальных команд откройте второе окно в том же каталоге. В первый раз лучше взять чистый профиль браузера. Проверьте начало раунда, ответ и справку, возврат на главную, профиль и смену оформления. Локальный адрес доступен только на этом компьютере.

Если игра показывает старый интерфейс, проверьте `web/sw.js` и кэш service worker на локальном адресе. Для повторной проверки проще взять другой порт и новый профиль. Не очищайте данные игрока. Если локально нет сетевой замены календаря, это ожидаемо. Автоматическая синхронизация включена в оболочке Android и на доменах GitHub Pages. Кнопка отправки отзыва в обычном браузере может обратиться к реальному обработчику. Для проверки используйте имитацию из раздела 4.

**При повторном входе** откройте существующий клон и проверьте `git status --short --branch`, `git log -3 --oneline` и `git fetch origin main`. При чистом дереве на main обновитесь командой `git merge --ff-only origin/main`. Для новой задачи заведите рабочую ветку, например `git switch -c work/calendar-review`. Сначала разберитесь с локальными изменениями, если они уже есть.

<a id="map"></a>
## 2. Где лежит нужный код

| Задача | С чего начать |
|---|---|
| Стартовая страница, тема и размер элементов | [web/index.html](../web/index.html) задаёт порядок скриптов, [web/style.css](../web/style.css) содержит стили и обе темы |
| Экран, раунд, подсказки, серия, опыт и навигация | [web/app.js](../web/app.js). Ориентиры для поиска — `render`, `makeBank`, `makeEditions`, `replacements`, `dailySummary`, `roundXP`, `prepareFeed` |
| Неделя, результат и экспорт | [weekly.js](../web/weekly.js), [result-card.js](../web/result-card.js), [profile-transfer.js](../web/profile-transfer.js) |
| Получение данных и оформления | [content-feed.js](../web/content-feed.js), [ui-config.js](../web/ui-config.js) и вызов `synchronize` в app.js |
| Кэш браузерной версии | [sw.js](../web/sw.js). Проверить список ресурсов и смену версии кэша при обновлении статики. Android при сборке удаляет регистрацию service worker |
| Оболочка Android | [Манифест](../android/AndroidManifest.xml) и [Java-код](../android/src/ru/chronograph/quiz/). MainActivity загружает локальную игру в WebView, связывает её с Android через ChronographAndroid и ChronographProfile |
| Файлы и обновления Android | ProfileTransfer и ProfileDocument отвечают за перенос профиля, ResultImageProvider передаёт изображение результата. С 1.2.79 AppUpdate и ReleaseDownload проверяют официальный APK по запросу игрока, VerifiedApkProvider даёт системному установщику временное право на чтение. [Порядок проверки](ANDROID_REVIEW.md) |
| «Чумной дозор» | Форма в index.html, обработчик в app.js и [Cloudflare Worker](../feedback-worker/worker.mjs). Локальная игра работает без развёртывания Worker |

История хранится в localStorage. Основные ключи — `chronograph-rounds-v1`, `chronograph-weekly-v1`, `chronograph-study-v1`, `chronograph-question-history-v1`, `chronograph-theme`, `chronograph-reference-mode`. Принятый календарь и иллюстрации используют IndexedDB `chronograph-content`. Это разные хранилища. При изменении схемы учитывайте перенос, сбой записи, отказ в доступе, повторный запуск и старые профили. Копию реального профиля не добавляйте в Git.

<a id="content"></a>
## 3. Изменить вопросы или календарь

Сначала прочитайте [AGENTS.md](../AGENTS.md). Сохраняйте привязки старых ответов к идентификаторам. Избегайте вопросов, в которых без специальной подготовки остаётся только угадывать редкие имена. Факт после квиза должен давать читателю историю, которую захочется пересказать.

| Источник в content/ | Генератор | Результат в web/ |
|---|---|---|
| ancient-world.tsv, postclassic.tsv, early-modern.tsv, nineteenth-century.tsv | [build-epoch-bank.cjs](../content/build-epoch-bank.cjs) | epoch-bank.js |
| weekly.json, записи с kind в H2-draft.json | [build-weekly.cjs](../content/build-weekly.cjs) | weekly-data.js |
| thematic-*.json, holiday-calendar.cjs, H2-draft.json, h2-schedule.json, иллюстрации и банк | [build-thematic-editions.cjs](../content/build-thematic-editions.cjs) | thematic-editions.js |

**Порядок правки**

1. Найдите дату и ID командой `node scripts/calendar.cjs 2026-12-18`. Для полного списка выполните `node scripts/calendar.cjs`. Скрипт читает итоговые данные без загрузки с сервера. Для поиска исходной записи используйте, например, `git grep -l -F inca-empire -- content`.
2. В банке смотрите заголовок TSV. Правильный вариант в исходной строке записан первым среди ответов. У еженедельных карточек свой формат с полем `correct`. Для тематических вопросов проверяйте переопределения в `thematic-question-edits.json`, резерв и ссылки на банк.
3. Итоговый порядок задаёт генератор с ротацией, праздничными переносами и исключениями. Одна дата в исходном JSON не гарантирует показ в этот день. Например, обмен Испании и инков находится после сезонной сборки в `build-thematic-editions.cjs`. При переносах проверяйте обе даты, соседние темы и сохранённые результаты. Изменение во второй половине 2027 года может затронуть также `h2-schedule.json`, `h2-preview/` и проверки размера сезона.
4. На день нужны 5 простых, 3 средних, 2 сложных вопроса, по одной замене каждого уровня и итоговый факт. У каждого вопроса четыре разных варианта. Ровно одна тематическая иллюстрация на день. От 13.12.2026 чередуются вопрос и итоговый факт. Декоративные обложки учитываются отдельно. Проверяйте права конкретного файла, первоисточник, дату и SHA-256 в `illustrations.json` или карточке второй половины года. Допускаются собственные работы, CC0 и подтверждённое общественное достояние по правилам проекта.
5. Пересоберите данные командами ниже. Загляните в итоговый раунд с заменами и справками. Записи в `editorial-review.jsonl` привязаны к содержимому. Подтверждайте чтение источника только после проверки его текста. Для недели есть отдельный `weekly-review.json`. Статистику редакторской проверки выводит `node content/audit-bank.cjs`.

```sh
node content/build-epoch-bank.cjs
node content/build-weekly.cjs
node content/build-thematic-editions.cjs
node scripts/calendar.cjs 2026-12-18
node scripts/check-start.cjs --full
git diff --stat
git diff --check
```

В коммит включайте исходники и изменившиеся результаты генераторов. Для одного дня сравните список дат до и после. Для свободного режима проверьте семь раундов без повторов при точной комбинации фильтров. Случайный подбор проверяйте отдельно. Отчёт `node content/audit-bank.cjs path/to/report.json` можно записать за пределами репозитория в заранее созданный каталог.

<a id="checks"></a>
## 4. Что проверить перед сдачей

**Node.js.** Обе команды работают без входа в GitHub, установки пакетов и подключения к Android. Достаточно выполнить одну из них. Создаётся временная копия каталогов для генераторов, результаты сравниваются с тремя файлами в web/. На диске нужен запас места для копии и временных наборов данных. Падение проверки оставляет рабочие файлы на месте.

```sh
node scripts/check-start.cjs
node scripts/check-start.cjs --full
```

Первая команда проверяет сборку данных, подпись настроек, второе полугодие, иллюстрации, запасные вопросы, недели и применение изменений. Вторая дополнительно проверяет опыт, достижения, журнал редактора, свободные и случайные раунды, сборку пакетов и обработчик отзывов с имитацией сети. Просматривайте также числа из отчёта. Успешный код выхода не означает, что прочитаны все исторические источники.

**Браузер.** Установите Playwright в отдельную папку, чтобы не добавлять зависимости в проект. Сценарий ниже рассчитан на Linux или WSL с установленными системными библиотеками Chromium. Если браузер уже есть, вместо загрузки укажите полный путь к нему в обеих переменных.

```bash
tools=$(mktemp -d)
npm install --prefix "$tools" --no-save --ignore-scripts playwright@1.56.1
export NODE_PATH="$tools/node_modules"
"$tools/node_modules/.bin/playwright" install chromium
export CHROMIUM_PATH="$(node -p "require('playwright').chromium.executablePath()")"
export CHROMIUM="$CHROMIUM_PATH"
node content/check-ui.cjs
node content/check-calendar-updates.cjs
node content/check-offline-feed.cjs
node content/check-covers.cjs
node content/check-profile-transfer.cjs
node content/check-resilience.cjs
```

Если загрузились файлы браузера, но не хватает системных библиотек, см. [установку зависимостей Playwright](https://playwright.dev/docs/browsers#install-system-dependencies). При заданном `JAVA_HOME` проверка профиля дополнительно вызывает тесты Java. Запускайте команды по очереди и разбирайте первую ошибку. Для работы без сети установите инструменты заранее.

**Что проверять вручную.** На ширине 360 и 412 пикселей проверьте обе темы, шапку, меню, листание выпусков, замены, ограничения подсказок, длинные ответы, итоговый факт, изображение результата и работу над ошибками. Для Android дополнительно проверьте системную кнопку «Назад», выбор файла и отмену, восстановление после закрытия, переход на новый день и воскресенье при выключенной сети. Не путайте браузерную проверку с подтверждением на физическом телефоне.

<a id="android"></a>
## 5. Проверить Android без закрытых ключей

Нужны JDK 17, Python 3, Node.js и [Android SDK](https://developer.android.com/tools/sdkmanager) с пакетами `platforms;android-35` и `build-tools;35.0.0`. Установите их в Android Studio через SDK Manager или через sdkmanager, если уже есть Command-line Tools. Укажите в JAVA_HOME каталог JDK, в ANDROID_HOME каталог SDK. В WSL используйте Linux-версии инструментов. Минимальный API приложения 23, целевой 35.

```bash
sdkmanager "platforms;android-35" "build-tools;35.0.0"
python3 scripts/check-android.py --java-bin "$JAVA_HOME/bin" --tools "$ANDROID_HOME/build-tools/35.0.0" --platform "$ANDROID_HOME/platforms/android-35/android.jar"
```

Для Windows PowerShell после установки SDK и задания переменных окружения выполните одну строку.

```powershell
py -3 scripts/check-android.py --java-bin "$env:JAVA_HOME/bin" --tools "$env:ANDROID_HOME/build-tools/35.0.0" --platform "$env:ANDROID_HOME/platforms/android-35/android.jar"
```

[Проверка](../scripts/check-android.py) компилирует Java, проверяет манифест, обработку профиля, DEX, содержимое и выравнивание временного неподписанного пакета. Она удаляет временные файлы при выходе. Подписанный установщик не создаётся. Для проверки сертификата уже полученного официального файла есть `apksigner verify --print-certs chronograph.apk` из Build Tools. Контрольные значения приведены в [снимке состояния](STATE.md).

<a id="delivery"></a>
## 6. Почему изменения попадают на телефон разными путями

| Изменение | Механизм |
|---|---|
| Вопросы, факты, расписание и иллюстрации, совместимые с текущим клиентом | После проверки и поручения владельца запускается [«Обновить вопросы без APK»](../.github/workflows/publish-content.yml) из main с выключенным `ui_only`. Процесс записывает данные в quiz-content. Обычный коммит в main сам по себе данные на телефонах не меняет |
| Разрешённые подписи, цвета и варианты расположения элементов | [Подписанные настройки](../web/ui-config.js) из `content/ui-v2.json` для 1.2.77 и `content/ui.json` для 1.2.55 и 1.2.76. При отдельном обновлении включается `ui_only`. Клиент проверяет подпись, схему, ревизию и допустимые значения. Проверка не чаще раза в шесть часов |
| Изменения логики, HTML, CSS, JS, обложок в web/, Android и системных функций | APK содержит эти файлы локально. Публикация данных их не заменит. [Сценарий выпуска](../.github/workflows/release-android.yml) запускается отправкой тега версии. Это публичное действие, а не проверка сборки |

Текст хранится в наборе данных, иллюстрации передаются отдельно. [Упаковка для Android](../scripts/pack-calendar.cjs) кладёт в APK тексты всего календаря и запас картинок на 30 дней от даты сборки по Москве. Клиент догружает изображения по SHA-256 по мере надобности. У обычной веб-копии состав ресурсов отличается.

В 1.2.55 проверка APK при входе выполняется один раз в московский день, ручная кнопка в настройках относится к APK. Календарь проверяется при запуске и возвращении на экран, повторная автоматическая проверка в работающем экземпляре ограничена одним разом в час. Приложение использует `v1/calendar.json`. Файл `v1/latest.json` сохраняет совместимость с более ранними клиентами. Подробнее в [описании доставки](../content/FEED.md).

**Локально воспроизвести публикацию контента.** Подходит для Git-клона с подключением к GitHub. Все результаты пишутся во временный каталог. Если нет Git, скачайте [архив quiz-content](https://github.com/Lexxx20/Chronograph/archive/refs/heads/quiz-content.zip), создайте временный каталог командой из блока ниже и укажите переменной `previous` путь к распакованному каталогу `v1`. Пропустите команды git и mkdir.

```bash
git fetch --depth=1 origin refs/heads/quiz-content:refs/remotes/origin/quiz-content
tmp=$(mktemp -d)
previous="$tmp/previous"
mkdir "$previous"
git archive origin/quiz-content:v1 | tar -xf - -C "$previous"
node scripts/ui-config.cjs verify "$previous/ui.json"
node content/build-feed.cjs "$tmp/next" "$(node -p 'Date.now()')" --legacy-dir "$previous" --calendar-bases
cat "$tmp/next/calendar.json"
```

Здесь время служит только локальным номером проверки. При штатной публикации номер задаёт GitHub Actions. Убедитесь, что сохранены прежние идентификаторы, число дней и недель не уменьшилось, а контрольные суммы данных и WebP сходятся. При откате редакции восстановите её в исходниках с сохранением уже выданных ID и дат, проверьте новый пакет. Устаревший номер клиент может проигнорировать. Снятие релиза не удаляет уже установленную версию на устройстве.

<a id="access"></a>
## 7. Что хранится за пределами проекта

- GitHub Actions в исходном репозитории использует секреты `CHRONOGRAPH_SIGNING_P12_B64` и `CHRONOGRAPH_APK_SIGNING`. Они нужны только штатной подписи Android. [Сборщик](../scripts/build-apk.ps1) использует PowerShell и сверяет сертификат с прежним. Клон и форк не копируют секреты. Из готового APK нельзя восстановить закрытый ключ. Для установки поверх старой версии важны прежний идентификатор пакета и подпись, а также больший код версии.
- Закрытый ключ настроек хранится отдельно от репозитория. `CHRONOGRAPH_UI_KEY` указывает на внешний файл. Для чтения и проверки достаточно `node scripts/ui-config.cjs verify content/ui.json`. Исходные параметры находятся в `content/ui-settings.json`, подписанный документ в `content/ui.json`. Ручная правка подписанного документа нарушит проверку.
- Секреты Cloudflare Worker `TELEGRAM_BOT_TOKEN` и `TELEGRAM_FEEDBACK_CHAT_ID` нужны обслуживающей стороне. Для локального теста используйте `node --test feedback-worker/check-feedback.mjs`. Сценарий `feedback-smoke.yml` отправляет реальное сообщение, поэтому в проверку проекта он не входит.
- Перед выдачей новой интеграции прав проверьте, достаточно ли чтения. Для отправки правок используйте отдельную ветку и проверяйте разницу с main. Не помещайте ключи, содержимое писем и пользовательские данные в сообщения модели, адреса Git, логи, архивы или коммиты. Владелец хранит резервные копии ключей отдельно.

[Состояние и следующие задачи](STATE.md) · [Инструкция для нового чата](../START_HERE.md)
