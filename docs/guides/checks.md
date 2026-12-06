# Проверки приложения

Из корня настроенной копии проверьте типизацию, ESLint и соберите интерфейс для браузерного сценария:

```sh
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

В PowerShell используйте `npm.cmd` во всех трёх командах.

Откройте `psql` от имени администратора и один раз создайте отдельную базу с суффиксом `_test`. Команды для вашей системы приведены в разделе «2. Создайте локальную базу» [инструкции по первому запуску](start-project.md).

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

Если окружение установлено в домашнем каталоге WSL, замените `.venv/bin/python` на `"$HOME/.venvs/ryadom-wsl/bin/python"` во всех четырёх командах. Для установленного Chromium можно указать путь в `CHROMIUM_PATH`. Успешный прогон заканчивается сводкой pytest и сообщением «Проверки интерфейса в Chromium прошли».
