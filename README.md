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

Откройте http://127.0.0.1:8008. Документация API доступна по http://127.0.0.1:8008/docs. FastAPI отдаёт собранный интерфейс и API. При запуске сервер создаёт отсутствующие таблицы. Откройте «Зарегистрироваться», введите логин и пароль. При первом открытии журнала приложение создаст личный профиль. Измерения остаются в PostgreSQL после перезапуска. У старой версии была отдельная база SQLite. Автоматического переноса записей из неё нет.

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

Таблица `profiles` хранит id, имя и дату создания. В `measurements` хранятся тип, время, заметка и значение (для давления — верхнее и нижнее). Внешний ключ `measurements.profile_id` связывает каждое измерение с одним профилем. Удаление профиля с записями возвращает 409. Владелец профиля указан в таблице `profile_owners`. Все операции с профилями и измерениями на сервере ограничены текущим пользователем. Журнал показывает его профиль с наименьшим ID.

## ЛР4. Вход и проверка API

[Экран входа](docs/screenshots/lab4/login.png) · [Регистрация на телефоне](docs/screenshots/lab4/register-mobile.png)

1. Откройте журнал и зарегистрируйте аккаунт. После регистрации интерфейс выполняет вход. Добавьте измерение, обновите страницу и убедитесь, что запись сохранилась.
2. Нажмите «Выйти» и откройте историю по прямой ссылке. Приложение предложит войти. Второй аккаунт получит отдельный журнал.
3. Для проверки через [Swagger UI](http://127.0.0.1:8008/docs) раскройте `POST /api/auth/login`, выберите **Try it out**, введите JSON с полями `login` и `password` и нажмите **Execute**. Для нового аккаунта сначала отправьте те же поля в `POST /api/auth/register`.
4. Скопируйте значение `access_token`, нажмите **Authorize**, вставьте токен и выполните `GET /api/auth/me`. Затем вызовите `GET /api/journal-profile` и используйте возвращённый ID в запросах измерений.
5. Вызовите `POST /api/auth/refresh`. Браузер сам отправит cookie текущей сессии. Полученный JWT можно вставить в **Authorize**. После `POST /api/auth/logout` повторное обновление вернёт 401. Другие устройства останутся в своих сессиях.

Пароли хранятся как хеши Argon2id. Access JWT действует 15 минут и передаётся в заголовке Bearer. React хранит его в памяти. Случайный refresh-токен действует семь дней, передаётся в HttpOnly cookie с SameSite=Strict, а в PostgreSQL хранится его SHA-256. Для HTTPS устанавливается Secure. Выход удаляет запись текущей сессии. Сервер проверяет эту запись и подпись JWT при каждом защищённом запросе. Истёкшая или отозванная сессия получает 401, обращение к чужой записи — 404.

### Ранее созданные журналы

При обновлении с ЛР3 таблицы профилей и измерений сохраняются. В прежней базе отсутствовали сведения о владельцах, поэтому новые аккаунты начинают с пустого журнала. Владелец локальной БД может явно привязать прежний профиль после регистрации. В `psql` выберите нужный ID и проверьте логин:

```sql
SELECT id, name FROM profiles WHERE id NOT IN (SELECT profile_id FROM profile_owners);
SELECT id, login FROM users;
```

Подставьте проверенные значения вместо `1` и `my-login`. Запрос связывает существующие записи и оставляет уже назначенного владельца на месте.

```sql
INSERT INTO profile_owners (profile_id, user_id)
SELECT p.id, u.id FROM profiles p CROSS JOIN users u
WHERE p.id = 1 AND u.login = 'my-login'
ON CONFLICT (profile_id) DO NOTHING
RETURNING profile_id, user_id;
```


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
