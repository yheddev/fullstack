# Рядом — журнал здоровья

Приложение для записи пульса, давления, температуры, сахара крови и веса. React-интерфейс читает и меняет записи через JSON API FastAPI. SQLAlchemy хранит их в PostgreSQL.

| Экран | Адрес | Что можно сделать |
| --- | --- | --- |
| Обзор | `/` | Посмотреть последний показатель каждого типа и пять последних записей |
| История | `/measurements` | Искать по заметке, одновременно фильтровать по типу, менять порядок, сбрасывать фильтры, подтверждать или отменять удаление |
| Добавление | `/measurements/new` | Ввести показатель, дату, время и заметку. Для давления указать два целых числа |
| Редактирование | `/measurements/:id/edit` | Открыть запись по ссылке, изменить её в той же форме и сохранить |

## Локальный запуск

Приложению нужны Python 3.10+, Node.js 22.12+ с npm и PostgreSQL 17. Если они уже установлены, переходите к настройке базы. Если проект уже настроен, откройте [руководство по повторному запуску](docs/guides/start-project.md).

### 1. Установите Python, Node.js и PostgreSQL

**Ubuntu / WSL с Ubuntu**

```bash
sudo apt update
sudo apt install -y python3 python3-venv curl ca-certificates postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
sudo apt install -y postgresql-17
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
. "$HOME/.nvm/nvm.sh"
nvm install 22
```

**Windows PowerShell с WinGet**

```powershell
winget install --id Python.Python.3.12 --exact
winget install --id OpenJS.NodeJS.LTS --exact
winget install --id PostgreSQL.PostgreSQL.17 --exact --interactive
```

При установке PostgreSQL задайте пароль администратора `postgres` и оставьте порт `5432`. Откройте новое окно PowerShell, чтобы терминал увидел установленные программы.

### 2. Создайте локальную базу

В Ubuntu / WSL запустите PostgreSQL и откройте `psql` под администратором базы.

```bash
sudo service postgresql start
sudo -u postgres psql
```

В Windows откройте `psql` из PowerShell и введите пароль администратора. Если PostgreSQL установлен в другую папку, укажите её в команде.

```powershell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -U postgres -d postgres
```

В консоли `psql` создайте пользователя и базу. Команда `\password` предложит задать пароль для `ryadom`. Если роль `ryadom` уже есть, используйте её текущий пароль. Выполняйте `CREATE DATABASE` только для новой базы.

```sql
CREATE ROLE ryadom LOGIN;
\password ryadom
CREATE DATABASE ryadom OWNER ryadom;
\q
```

Проверьте подключение под пользователем приложения. Введите пароль роли `ryadom`. Если появится приглашение `ryadom=>`, подключение работает. Выйдите из `psql` командой `\q`.

```bash
# Ubuntu / WSL
psql -h localhost -U ryadom -d ryadom
```

```powershell
# Windows PowerShell
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -h localhost -U ryadom -d ryadom
```

Из корня проекта скопируйте настройки. Если `.env` уже есть, откройте существующий файл.

```bash
# Ubuntu / WSL
if [ ! -e .env ]; then cp .env.example .env; fi
```

```powershell
# Windows PowerShell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Замените `change_me_local` в `DATABASE_URL` на пароль пользователя `ryadom`. При другом имени пользователя, базы или порте обновите `DATABASE_URL` соответственно. Внутри URL используйте процентное кодирование спецсимволов пароля, например `%40` для `@`. Файл `.env` исключён из Git.

Переменная окружения `DATABASE_URL` имеет приоритет над `.env`. Если запускаете приложение с настройками из файла, выполните `unset DATABASE_URL` в Ubuntu / WSL или `Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue` в PowerShell перед запуском Uvicorn.

### 3. Установите зависимости проекта и запустите приложение

Выполните команды из корня проекта. Если виртуальное окружение уже создано в другой папке, используйте путь к его Python во всех командах установки, запуска и проверки.

**Ubuntu / WSL**

Каждая команда запускается после успешного выполнения предыдущей. Если `pip` падает при запуске из `.venv`, см. [восстановление окружения WSL](docs/guides/start-project.md#восстановление-окружения-wsl).

```bash
python3 -m venv .venv &&
.venv/bin/python -m pip install -r requirements.txt &&
npm --prefix frontend ci &&
npm --prefix frontend run build &&
.venv/bin/python -m uvicorn app.main:app --port 8008
```

**Windows PowerShell**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8008
```

Откройте http://127.0.0.1:8008. Документация API доступна по http://127.0.0.1:8008/docs. FastAPI отдаёт собранный интерфейс и API. При запуске сервер создаёт отсутствующие таблицы и учебный профиль. Измерения остаются в PostgreSQL после перезапуска. У старой версии была отдельная база SQLite. Автоматического переноса записей из неё нет.

### Разработка интерфейса

Запустите API на порту 8008. В другом терминале из корня проекта выполните `npm --prefix frontend run dev` в Ubuntu / WSL или `npm.cmd --prefix frontend run dev` в PowerShell. Откройте адрес, который выведет Vite. Он пересылает запросы к `/api` на порт 8008.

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

В PowerShell используйте `npm.cmd` в обеих командах.

Откройте `psql` от имени администратора, как в шаге 2, и один раз создайте отдельную базу с суффиксом `_test`.

```sql
CREATE DATABASE ryadom_test OWNER ryadom;
```

Подставьте свой пароль, имя пользователя и порт в `TEST_DATABASE_URL`. Каждый прогон создаёт временную схему внутри тестовой базы. Браузерная проверка сама запускает сервер, перезапускает его с той же схемой и очищает схему при завершении.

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
