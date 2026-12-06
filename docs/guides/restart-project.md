# Повторный запуск

Откройте терминал в корне уже настроенной копии. В WSL для папки владельца выполните `cd "/mnt/c/Users/MagicBook 14/PycharmProjects/fullstack"`, в PowerShell — `Set-Location 'C:\Users\MagicBook 14\PycharmProjects\fullstack'`. Используйте ту систему и виртуальное окружение, в которых устанавливали зависимости.

## 1. Проверьте, что PostgreSQL работает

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

Если менялся код интерфейса, перед запуском заново соберите frontend командой `npm --prefix frontend run build` в Ubuntu / WSL или `npm.cmd --prefix frontend run build` в PowerShell. После изменения `frontend/package-lock.json` сначала выполните `npm --prefix frontend ci` (в PowerShell — `npm.cmd`), затем сборку. При изменении `requirements.txt` обновите пакеты тем же Python через `-m pip install -r requirements.txt`. Команды для каждой платформы есть в разделе «3. Установите зависимости проекта и запустите приложение» [инструкции по первому запуску](start-project.md).

## Разработка интерфейса через Vite

Оставьте Uvicorn работающим в первом терминале на порту 8008. В другом терминале из корня проекта выполните `npm --prefix frontend run dev` в Ubuntu / WSL или `npm.cmd --prefix frontend run dev` в PowerShell. Откройте адрес, который выведет Vite (обычно http://localhost:5173). Vite показывает изменения в интерфейсе сразу и пересылает запросы к `/api` на порт 8008. При запуске собранного приложения достаточно Uvicorn на порту 8008.
