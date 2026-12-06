# Если приложение не запускается

| Симптом | Что проверить | Что сделать | Признак успеха |
| --- | --- | --- | --- |
| Python не найден или `Could not import module "app"` | Папка терминала и путь к Python | Перейдите в корень копии. Используйте окружение, в которое установлены пакеты | Из корня этот Python выполняет `-m uvicorn --version` и запускает приложение |
| `ImportError: cannot import name 'Combine'` при установке, затем `No module named uvicorn` | Завершилась ли установка Python-пакетов, даже если Vite собрал frontend | В WSL выполните [восстановление ниже](#восстановление-окружения-wsl). В другом окружении повторите установку исправным Python по [инструкции по первому запуску](start-project.md) | Установка прошла, Uvicorn дошёл до `Application startup complete.` |
| `password authentication failed` | Войдите в `psql` с адресом, портом, ролью и базой из `DATABASE_URL` (см. раздел «2. Создайте локальную базу» в [инструкции по первому запуску](start-project.md)). При другом порте добавьте `-p НОМЕР` | При удачном входе откройте существующий `.env` (например, `micro .env` в WSL). Укажите тот же пароль, закодируйте спецсимволы: `@` → `%40`, `%` → `%25`. Уберите старую переменную командой `unset DATABASE_URL` в Bash или `Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue` в PowerShell | Сначала появляется `ryadom=>`, затем Uvicorn завершает startup |
| `connection refused`, роль или база не найдена | Служба, порт, имя базы и роль | [Запустите службу](restart-project.md), проверьте `\du` и `\l` в административной консоли psql. Согласуйте строку подключения с существующей базой или создайте недостающее по [инструкции по первому запуску](start-project.md), раздел «2. Создайте локальную базу» | Работает подключение из psql под ролью приложения |
| На `/` ответ 404, а Swagger открывается | Наличие `frontend/dist/index.html` | Соберите frontend из корня проекта и перезапустите Uvicorn | Браузер открывает журнал на порту 8008 |
| Порт 8008 занят | Откройте http://127.0.0.1:8008/docs и проверьте название API | Используйте уже запущенный журнал или остановите прежний процесс через Ctrl+C в его терминале и запустите снова | Открываются сайт и Swagger |

## Восстановление окружения WSL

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

Если сборка `frontend/dist` уже актуальна, строки с `npm` можно пропустить. Для следующих запусков используйте [команду запуска из отдельного окружения](restart-project.md).

Успех подтверждают установка зависимостей без ошибки и `Application startup complete.`. Во всех командах тестирования также используйте Python из этого окружения.
