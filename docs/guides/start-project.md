# Локальный запуск «Рядом»

<a id="first"></a>

## Первый запуск

Если копии ещё нет, в терминале выполните `git clone https://github.com/yheddev/fullstack.git`, затем `cd fullstack`. Чтобы проверить исправления в рабочей ветке, выполните `git switch fix/lab3-structure-lab4-profile`.

Из корня проекта доступны `requirements.txt`, `.env.example` и каталог `frontend`. Для копии в папке владельца выполните одну из команд ниже. Для своей копии подставьте её путь.

Ubuntu / WSL, Bash:

```bash
cd "/mnt/c/Users/MagicBook 14/PycharmProjects/fullstack"
```

Windows PowerShell:

```powershell
Set-Location 'C:\Users\MagicBook 14\PycharmProjects\fullstack'
```

Нужны Python 3.10+, Node.js 22.12+ с npm и PostgreSQL 17. Версии можно проверить командами `python3 --version` (Windows — `py -3 --version`), `node --version`, `npm --version` (Windows — `npm.cmd --version`). Если программы уже установлены, переходите к настройке базы.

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

<a id="database"></a>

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

В консоли `psql` создайте пользователя и базу. Команда `\password` предложит задать пароль для `ryadom`. Проверить роли и базы можно командами `\du` и `\l`. Если роль `ryadom` уже есть, пропустите и `CREATE ROLE`, и `\password`, используйте её текущий пароль. Выполняйте `CREATE DATABASE` только для новой базы.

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

<a id="install"></a>

### 3. Установите зависимости проекта и запустите приложение

Выполните команды из корня проекта. Если виртуальное окружение уже создано в другой папке, используйте путь к его Python во всех командах установки, запуска и проверки.

**Ubuntu / WSL**

Каждая команда запускается после успешного выполнения предыдущей. Если `pip` падает при запуске из `.venv`, см. раздел «Восстановление окружения WSL» в [инструкции по ошибкам запуска](troubleshooting.md).

```bash
python3 -m venv .venv &&
.venv/bin/python -m pip install -r requirements.txt &&
npm --prefix frontend ci &&
npm --prefix frontend run build &&
.venv/bin/python -m uvicorn app.main:app --port 8008
```

**Windows PowerShell**

Выполняйте команды по одной. Если команда завершилась ошибкой, исправьте её перед следующим шагом.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8008
```

Дождитесь `Application startup complete.` и откройте http://127.0.0.1:8008. Документация API доступна по http://127.0.0.1:8008/docs. [Как войти и проверить API в Swagger](lab4.md). FastAPI отдаёт собранный интерфейс и API. При запуске сервер создаёт отсутствующие таблицы. Откройте «Зарегистрироваться», введите логин и пароль. При первом открытии журнала приложение создаст личный профиль. Измерения остаются в PostgreSQL после перезапуска. У старой версии была отдельная база SQLite. Автоматического переноса записей из неё нет.

<a id="restart"></a>

## Повторный запуск

[Запустить уже настроенный проект](restart-project.md)

<a id="vite"></a>

## Разработка интерфейса через Vite

См. раздел «Разработка интерфейса через Vite» в [инструкции по повторному запуску](restart-project.md).

<a id="errors"></a>

## Если приложение не запускается

<a id="wsl-recovery"></a>

[Ошибки запуска и восстановление окружения WSL](troubleshooting.md)
