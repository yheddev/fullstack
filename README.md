# Рядом — журнал здоровья

Приложение для записи пульса, давления, температуры, сахара крови и веса. React-интерфейс читает и меняет записи через JSON API FastAPI. SQLAlchemy хранит их в PostgreSQL.

| Экран | Адрес | Что можно сделать |
| --- | --- | --- |
| Обзор | `/` | Посмотреть последний показатель каждого типа и пять последних записей |
| История | `/measurements` | Искать по заметке, одновременно фильтровать по типу, менять порядок, сбрасывать фильтры, подтверждать или отменять удаление |
| Добавление | `/measurements/new` | Ввести показатель, дату, время и заметку. Для давления указать два целых числа |
| Редактирование | `/measurements/:id/edit` | Открыть запись по ссылке, изменить её в той же форме и сохранить |

## Запуск из корня проекта

Понадобятся Python 3.10+, Node.js 22.12+ с npm и PostgreSQL 17. Для запуска PostgreSQL через Compose нужен работающий Docker с Docker Compose. Сервер отдаёт собранный интерфейс и API на одном порту.

**Linux / WSL**

```bash
cp -n .env.example .env
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

**Windows PowerShell**

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

В файле `.env` укажите локальные имя пользователя, пароль и имя базы. Те же значения должны стоять в `DATABASE_URL`. Для существующего тома используйте учётные данные, с которыми он создавался. Файл `.env` исключён из Git.

**Для обеих ОС**

```sh
docker compose up -d --wait db
npm --prefix frontend ci
npm --prefix frontend run build
```

При использовании локально установленного PostgreSQL создайте базу, принадлежащую пользователю из `DATABASE_URL`, и выполните обе команды npm. Сервер подключается к PostgreSQL по адресу из окружения или корневого `.env`.

**Запустить сервер в Linux / WSL**

```bash
.venv/bin/python -m uvicorn app.main:app --port 8008
```

**Запустить сервер в PowerShell**

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8008
```

Откройте http://127.0.0.1:8008. Документация API доступна по http://127.0.0.1:8008/docs. При каждом старте сервер создаёт отсутствующие таблицы и учебный профиль. Измерения сохраняются при повторном запуске. Существующая SQLite-база прежней версии остаётся отдельным файлом, автоматического переноса из неё нет.

Для разработки запустите API и в другом терминале выполните `npm --prefix frontend run dev`. Откройте локальный адрес, напечатанный Vite. Запросы к `/api` он пересылает на порт 8008.

## Как устроен проект

- `frontend/src/app` — точка входа, маршруты React Router, общий каркас и CSS.
- `frontend/src/pages` — обзор и история. Фильтры и диалог удаления находятся рядом со списком истории.
- `frontend/src/features/MeasurementForm.tsx` — общая форма добавления и редактирования с полями Material UI.
- `frontend/src/measurements` — типы данных, проверка чисел и запросы к API. `shared/Records.tsx` выводит строки и на главной, и в истории.
- `app/config.py` и `app/database.py` — настройки и сессии БД. `models.py` описывает таблицы, `schemas.py` проверяет входной и выходной JSON.
- `app/routers` — HTTP-маршруты профилей и измерений. `app/crud.py` — чтение и запись через SQLAlchemy. `app/main.py` готовит таблицы, подключает маршруты и раздаёт сборку.
- `tests` — проверки API и браузерный сценарий с отдельной тестовой базой.

**Сохранение давления.** Обработчик формы проверяет два положительных целых числа и передаёт их в `saveMeasurement`. Функция отправляет POST или PUT. Маршрут FastAPI проверяет JSON по схеме, затем CRUD проверяет профиль и фиксирует запись в PostgreSQL. После ответа React Router загружает обновлённую историю. При ошибке форма сохраняет введённые значения.

Таблица `profiles` хранит id, имя и дату создания. В `measurements` хранятся тип, время, заметка и значение (для давления — верхнее и нижнее). Внешний ключ `measurements.profile_id` связывает каждое измерение с одним профилем. Удаление профиля с записями возвращает 409. До ЛР4 интерфейс работает с учебным профилем, заданным в `app/config.py`. Его ID клиент получает через `GET /api/journal-profile`. CRUD для нескольких профилей доступен через API. Фильтрация по профилю в журнале не является механизмом авторизации.

## Проверка

Сначала соберите frontend. Проверьте типизацию и ESLint из корня:

```sh
npm --prefix frontend run typecheck
npm --prefix frontend run lint
```

Создайте отдельную базу с суффиксом `_test` один раз. Для Compose со значениями пользователя и базы из примера:

```sh
docker compose exec db createdb -U ryadom ryadom_test
```

Для обычной установки PostgreSQL создайте такую же базу у своего пользователя. Подставьте свои пароль, имя и порт в команды ниже. Каждый прогон создаёт временную схему внутри тестовой базы. Браузерная проверка сама запускает сервер, перезапускает его с той же схемой и очищает схему при завершении.

**Linux / WSL**

```bash
export TEST_DATABASE_URL='postgresql+psycopg://ryadom:change_me_local@localhost:5432/ryadom_test'
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m playwright install --with-deps chromium
.venv/bin/python tests/frontend_scenarios.py
```

**Windows PowerShell**

```powershell
$env:TEST_DATABASE_URL = 'postgresql+psycopg://ryadom:change_me_local@localhost:5432/ryadom_test'
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe tests/frontend_scenarios.py
```

## Экраны и лабораторные

Для ЛР1 страницы связаны React Router, поля и кнопки используют Material UI. Для ЛР2 обе сущности имеют CRUD, валидацию и ограничения PostgreSQL. Для ЛР3 данные и свойства компонентов типизированы, формы показывают ошибки ввода, история поддерживает поиск и фильтрацию, предусмотрены загрузка, пустые состояния и повтор запроса. При открытии форма плавно появляется. При включённом уменьшении движения эффект отключён.

Сохранены боковая навигация, светлые карточки показателей и мобильное расположение элементов. Поля переведены на Material UI, подтверждение удаления открывается в диалоге с управлением фокусом. [Текущие снимки основных экранов](docs/screenshots/rebuild). Остальные снимки, руководства и отчёты в `docs` относятся к предыдущим версиям.

В разработке этой версии использовалась генерация кода с помощью ИИ. Это расходится с пунктом 6 общих требований курса об авторстве.
