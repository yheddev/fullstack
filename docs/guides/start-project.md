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

Каждая команда запускается после успешного выполнения предыдущей. Если `pip` падает при запуске из `.venv`, см. [восстановление окружения WSL](#wsl-recovery).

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

Дождитесь `Application startup complete.` и откройте http://127.0.0.1:8008. Документация API доступна по http://127.0.0.1:8008/docs. [Как войти и проверить API в Swagger](lab4.md#swagger). FastAPI отдаёт собранный интерфейс и API. При запуске сервер создаёт отсутствующие таблицы. Откройте «Зарегистрироваться», введите логин и пароль. При первом открытии журнала приложение создаст личный профиль. Измерения остаются в PostgreSQL после перезапуска. У старой версии была отдельная база SQLite. Автоматического переноса записей из неё нет.

<a id="restart"></a>

## Повторный запуск

Откройте терминал в корне уже настроенной копии. В WSL для папки владельца выполните `cd "/mnt/c/Users/MagicBook 14/PycharmProjects/fullstack"`, в PowerShell — `Set-Location 'C:\Users\MagicBook 14\PycharmProjects\fullstack'`. Используйте ту систему и виртуальное окружение, в которых устанавливали зависимости.

### 1. Проверьте, что PostgreSQL работает

**Ubuntu / WSL**

Если служба остановлена, запустите её.

```bash
sudo service postgresql status
# Если служба остановлена
sudo service postgresql start
```

**Windows PowerShell**

Проверьте состояние службы.

```powershell
Get-Service -Name 'postgresql*'
```

Если у нужной службы состояние `Stopped`, запустите её из PowerShell с правами администратора. Подставьте имя из столбца `Name`, если оно отличается от примера.

```powershell
Start-Service -Name 'postgresql-x64-17'
```

### 2. Запустите приложение

**Ubuntu / WSL**

```bash
.venv/bin/python -m uvicorn app.main:app --port 8008
```

Если зависимости установлены в отдельное окружение WSL, укажите его путь. Например, эта команда использует `~/.venvs/ryadom-wsl` и берёт настройки подключения из `.env`.

```bash
env -u DATABASE_URL "$HOME/.venvs/ryadom-wsl/bin/python" -m uvicorn app.main:app --port 8008
```

**Windows PowerShell**

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8008
```

Дождитесь строки `Application startup complete.` и оставьте терминал открытым. Журнал доступен на [http://127.0.0.1:8008](http://127.0.0.1:8008), документация API — на [http://127.0.0.1:8008/docs](http://127.0.0.1:8008/docs). Откройте историю и обновите страницу, чтобы проверить, что ранее сохранённые записи доступны.

### Остановка и запуск после обновления

Чтобы остановить приложение, нажмите **Ctrl+C** в терминале Uvicorn. Измерения останутся в локальной базе PostgreSQL.

Если менялся код интерфейса, перед запуском заново соберите frontend командой `npm --prefix frontend run build` в Ubuntu / WSL или `npm.cmd --prefix frontend run build` в PowerShell. После изменения `frontend/package-lock.json` сначала выполните `npm --prefix frontend ci` (в PowerShell — `npm.cmd`), затем сборку. При изменении `requirements.txt` обновите пакеты тем же Python через `-m pip install -r requirements.txt`. См. [команды для каждой платформы](#install).

<a id="vite"></a>

## Разработка интерфейса через Vite

Оставьте Uvicorn работающим в первом терминале на порту 8008. В другом терминале из корня проекта выполните `npm --prefix frontend run dev` в Ubuntu / WSL или `npm.cmd --prefix frontend run dev` в PowerShell. Откройте адрес, который выведет Vite (обычно http://localhost:5173). Vite показывает изменения в интерфейсе сразу и пересылает запросы к `/api` на порт 8008. При запуске собранного приложения достаточно Uvicorn на порту 8008.

<a id="errors"></a>

## Если приложение не запускается

| Симптом | Что проверить | Что сделать | Признак успеха |
| --- | --- | --- | --- |
| Python не найден или `Could not import module "app"` | Папка терминала и путь к Python | Перейдите в корень копии. Используйте окружение, в которое установлены пакеты | Из корня этот Python выполняет `-m uvicorn --version` и запускает приложение |
| `ImportError: cannot import name 'Combine'` при установке, затем `No module named uvicorn` | Завершилась ли установка Python-пакетов, даже если Vite собрал frontend | В WSL выполните [восстановление ниже](#wsl-recovery). В другом окружении повторите [установку](#install) исправным Python | Установка прошла, Uvicorn дошёл до `Application startup complete.` |
| `password authentication failed` | Войдите в `psql` с адресом, портом, ролью и базой из `DATABASE_URL` ([команды](#database)). При другом порте добавьте `-p НОМЕР` | При удачном входе откройте существующий `.env` (например, `micro .env` в WSL). Укажите тот же пароль, закодируйте спецсимволы: `@` → `%40`, `%` → `%25`. Уберите старую переменную командой `unset DATABASE_URL` в Bash или `Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue` в PowerShell | Сначала появляется `ryadom=>`, затем Uvicorn завершает startup |
| `connection refused`, роль или база не найдена | Служба, порт, имя базы и роль | [Запустите службу](#restart), проверьте `\du` и `\l` в административной консоли psql. Согласуйте строку подключения с существующей базой или создайте недостающее по [инструкции](#database) | Работает подключение из psql под ролью приложения |
| На `/` ответ 404, а Swagger открывается | Наличие `frontend/dist/index.html` | Соберите frontend из корня проекта и перезапустите Uvicorn | Браузер открывает журнал на порту 8008 |
| Порт 8008 занят | Откройте http://127.0.0.1:8008/docs и проверьте название API | Используйте уже запущенный журнал или остановите прежний процесс через Ctrl+C в его терминале и запустите снова | Открываются сайт и Swagger |

<a id="wsl-recovery"></a>

### Восстановление окружения WSL

Если проект находится в `/mnt/c` и `pip` падает внутри `.venv`, например с `ImportError: cannot import name 'Combine'`, создайте окружение в домашней папке WSL. Выполните блок из корня проекта.

```bash
ryadom_venv="$HOME/.venvs/ryadom-wsl"

mkdir -p "$HOME/.venvs" &&
python3 -m venv "$ryadom_venv" &&
"$ryadom_venv/bin/python" -m pip install -r requirements.txt &&
npm --prefix frontend ci &&
npm --prefix frontend run build &&
env -u DATABASE_URL "$ryadom_venv/bin/python" -m uvicorn app.main:app --port 8008
```

Если сборка `frontend/dist` уже актуальна, строки с `npm` можно пропустить. Для следующих запусков используйте [команду запуска из отдельного окружения](#restart).

Успех подтверждают установка зависимостей без ошибки и `Application startup complete.`. Во всех командах тестирования также используйте Python из этого окружения.
