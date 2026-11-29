# Повторный запуск «Рядом»

Эта инструкция для проекта, который уже настроен. Для первого запуска установите зависимости, создайте локальную базу PostgreSQL и заполните `.env` по [README](../../README.md#локальный-запуск).

Откройте терминал в корне проекта, где находятся `README.md`, `requirements.txt`, `.env` и каталог `frontend`.

При первом запуске после перехода на ЛР4 обновите Python-зависимости и соберите frontend по [шагу 3 в README](../../README.md#3-установите-зависимости-проекта-и-запустите-приложение). Для входа зарегистрируйте личный аккаунт. Порядок привязки журнала из ЛР3 описан в [разделе о прежних данных](../../README.md#ранее-созданные-журналы).

## 1. Проверьте, что PostgreSQL работает

**Ubuntu / WSL**

Если служба остановлена, запустите её.

```bash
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

## 2. Запустите приложение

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

## Остановка и запуск после обновления

Чтобы остановить приложение, нажмите **Ctrl+C** в терминале Uvicorn. Измерения останутся в локальной базе PostgreSQL.

Если менялся код интерфейса, перед запуском заново соберите frontend командой `npm --prefix frontend run build` в Ubuntu / WSL или `npm.cmd --prefix frontend run build` в PowerShell. Если обновились зависимости, повторите шаг [установки и запуска из README](../../README.md#3-установите-зависимости-проекта-и-запустите-приложение).

## Если приложение не открывается

| Что происходит | Что проверить |
| --- | --- |
| Python из `.venv` не найден или Uvicorn не может импортировать `app` | Откройте терминал в корне проекта. Если окружение ещё не создано, выполните установку из README. |
| `No module named uvicorn` | Запустите приложение тем же Python, которым выполняли `-m pip install -r requirements.txt`. |
| `password authentication failed` | Если в корневом `.env` указан верный пароль, проверьте переменную окружения `DATABASE_URL`. Она имеет приоритет над файлом. Для запуска с `.env` используйте `env -u DATABASE_URL` перед командой Python в Ubuntu / WSL либо выполните `Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue` в PowerShell. |
| Ошибка подключения к PostgreSQL | Проверьте состояние службы и `DATABASE_URL` в корневом `.env`: имя базы, адрес, порт, пользователя и пароль. |
| По адресу `/` ответ 404, а `/docs` открывается | Соберите интерфейс, затем перезапустите Uvicorn. Сборка должна появиться в `frontend/dist`. |
| Порт 8008 занят | Проверьте, открыт ли журнал в уже запущенном экземпляре Uvicorn. |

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

Если сборка `frontend/dist` уже актуальна, строки с `npm` можно пропустить. Для следующих запусков используйте [команду запуска из отдельного окружения](#2-запустите-приложение).
