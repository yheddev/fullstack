# Рядом — журнал здоровья

Личный журнал пульса, давления, температуры, сахара крови и веса. Один процесс FastAPI отдаёт HTML, CSS, JavaScript и JSON API. SQLAlchemy сохраняет записи в SQLite.

## Запуск

Нужен Python 3.10 или новее. Распакуйте проект и откройте терминал в каталоге с этим README.

**Windows PowerShell**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8008
```

**Linux / WSL**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --port 8008
```

Откройте http://127.0.0.1:8008. Остановка — Ctrl+C. Для повторного запуска достаточно последней команды.

## Данные и страницы

При первом запуске сервер создаёт файл `journal.sqlite3` в корне проекта, таблицы и личный профиль с ID 1. Журнал изначально пуст. Первые измерения вводятся через форму или API. Автоматической загрузки примеров нет. Переменная окружения `RYADOM_DB` позволяет задать другой путь к файлу. PostgreSQL и Docker-том предыдущей версии хранятся отдельно. Перенос старых данных в SQLite не выполняется.

- На главной `/` видны последнее измерение каждого типа и пять последних записей.
- В истории `/measurements` можно искать текст заметки, выбрать тип и изменить порядок. «Сбросить» возвращает исходный список. Рядом с каждой записью доступны изменение и удаление с подтверждением.
- Для создания используется адрес `/measurements/new`, для изменения — `/measurements/{id}/edit`. В форме время локальное, в API время содержит часовой пояс, в базе оно приведено к UTC.
- Браузер читает и меняет измерения профиля 1. Фильтр по профилю также проверяется сервером при обращении к отдельной записи. Через API можно вести несколько профилей. Удалить профиль можно после удаления его измерений. При запуске сервер восстанавливает личный профиль, если он был удалён через API.

## Как происходит сохранение

1. В `web/form.html` пользователь выбирает тип и заполняет поля. Обработчик в `web/static/form.js` принимает точку и запятую, проверяет числа и отправляет JSON с помощью fetch.
2. Маршрут в `app/routers/measurements.py` принимает POST или PUT. Схема из `app/schemas.py` проверяет дату с часовым поясом, тип измерения и соответствующий ему набор значений.
3. Функция из `app/crud.py` проверяет профиль и сохраняет запись через SQLAlchemy. Модели и ограничения таблиц находятся в `app/models.py`, подключение к базе — в `app/database.py`.
4. После успешного ответа браузер открывает историю. Главная и история получают данные через `GET /api/measurements?profile_id=1`. Код в `web/static/journal.js` читает все страницы ответа и выводит нужные записи.

Интерактивная документация с параметрами и схемами доступна по адресу http://127.0.0.1:8008/docs. Ресурсы `/api/profiles` и `/api/measurements` поддерживают список, создание, чтение по ID, полное обновление и удаление. Списки принимают offset и limit (до 100). Измерения сортируются по убыванию времени, затем ID. Список измерений принимает фильтры profile_id и type.

## Проверки

В новом терминале из корня проекта выполните команды своей ОС. API-тесты и браузерный сценарий создают временные базы. Браузерная проверка сама запускает и перезапускает сервер.

**Linux / WSL**

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m playwright install --with-deps chromium
.venv/bin/python tests/frontend_scenarios.py
```

Флаг `--with-deps` устанавливает Chromium и системные библиотеки. В Ubuntu и Debian, в том числе в WSL, Playwright может запросить пароль для `sudo`. Если Chromium уже скачан, достаточно установить библиотеки командой `.venv/bin/python -m playwright install-deps chromium` и повторить запуск `tests/frontend_scenarios.py`.

**Windows PowerShell**

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe tests/frontend_scenarios.py
```

Чтобы использовать другой установленный Chromium, укажите путь к нему в переменной `CHROMIUM_PATH`.

Прежние руководства, отчёты и снимки экрана в `docs/` описывают лабораторные до перехода на SQLite и обычный JavaScript.
