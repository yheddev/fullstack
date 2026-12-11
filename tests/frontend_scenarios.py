"""Проверки в Chromium. Сервер и база временные, журнал пользователя не затрагивается."""
import os
import shutil
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from database_fixture import isolated_database
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def server(db, port):
    url = f"http://127.0.0.1:{port}"
    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(port)],
        cwd=ROOT, env={**os.environ, "DATABASE_URL": db}, stdout=subprocess.DEVNULL,
    )
    try:
        for _ in range(100):
            try:
                with urlopen(url + "/openapi.json", timeout=1):
                    break
            except URLError:
                if process.poll() is not None:
                    raise
                time.sleep(.1)
        else:
            raise RuntimeError("Сервер не запустился")
        yield url
    finally:
        process.terminate()
        process.wait(timeout=10)


def create(page, url, kind, value, note):
    page.goto(url + "/measurements/new")
    page.get_by_label("Тип показателя").select_option(kind)
    if kind == "pressure":
        page.get_by_label("Верхнее давление").fill(value[0])
        page.get_by_label("Нижнее давление").fill(value[1])
    else:
        page.get_by_label("Значение").fill(value)
    page.get_by_label("Заметка").fill(note)
    page.get_by_role("button", name="Сохранить").click()
    expect(page.locator(".record").filter(has_text=note)).to_be_visible()


def check_cabinet(page, url):
    # Ранее присвоенное имя отличается и от логина, и от имени по умолчанию.
    token = page.request.post(url + "/api/auth/refresh").json()["access_token"]
    headers = {"Authorization": "Bearer " + token}
    profile_id = page.request.get(url + "/api/journal-profile", headers=headers).json()["id"]
    path = f"/api/profiles/{profile_id}"
    name = "Мой домашний журнал"
    assert page.request.put(url + path, headers=headers, data={"name": name}).status == 200
    second_id = page.request.post(url + "/api/profiles", headers=headers, data={"name": "Другой профиль"}).json()["id"]
    assert page.request.post(url + "/api/measurements", headers=headers, data={
        "profile_id": second_id, "type": "pulse", "value": 70,
        "measured_at": "2026-12-01T12:00:00Z", "note": "Запись второго профиля",
    }).status == 201
    menu = page.get_by_role("navigation").get_by_role("link", name="Личный кабинет")
    page.route("**" + path, lambda route: route.fulfill(status=503, json={"detail": "Ошибка чтения"}), times=1)
    menu.click()
    expect(page.get_by_role("alert")).to_contain_text("Ошибка чтения")
    page.get_by_role("button", name="Повторить загрузку").click()
    expect(page.locator("dd")).to_have_text(["journal-test", name])
    response = page.reload()
    assert response.status == 200 and "text/html" in response.headers["content-type"]
    expect(page.get_by_role("heading", name="Личный кабинет")).to_be_visible()
    expect(page.locator("dd")).to_have_text(["journal-test", name])
    page.get_by_role("link", name="История", exact=True).click()
    expect(page.get_by_role("heading", name="История измерений")).to_be_visible()
    expect(page.locator(".record")).to_have_count(5)
    expect(page.get_by_text("Запись второго профиля")).to_have_count(0)
    menu.click()
    expect(page.locator("dd")).to_have_text(["journal-test", name])


def check_login_errors(page, url):
    page.get_by_label("Логин").fill("journal-test")
    page.get_by_label("Пароль").fill("example-password")
    submit = page.get_by_role("button", name="Войти")
    alert = page.get_by_role("alert")
    for body in ("<html>Bad gateway</html>", "", "{broken"):
        page.route("**/api/auth/login", lambda route: route.fulfill(status=502, body=body), times=1)
        submit.click()
        expect(alert).to_have_text("Сервер временно недоступен. Попробуйте позже.")
        expect(submit).to_be_enabled()
    page.route("**/api/auth/login", lambda route: route.abort(), times=1)
    submit.click()
    expect(alert).to_contain_text("Проверьте подключение")

    # Реальный 422: меняем запрос, чтобы обойти клиентскую проверку длины.
    def short_password(route):
        route.continue_(post_data='{"login":"journal-test","password":"x"}')

    page.route("**/api/auth/login", short_password, times=1)
    submit.click()
    expect(page.get_by_label("Пароль")).to_have_attribute("aria-invalid", "true")
    expect(page.get_by_text("От 8 до 128 символов")).to_be_visible()
    page.get_by_label("Пароль").fill("incorrect-password")
    submit.click()
    expect(alert).to_have_text("Неверный логин или пароль")
    page.get_by_text("Зарегистрироваться").click()
    page.get_by_role("button", name="Создать аккаунт").click()
    expect(alert).to_have_text("Этот логин уже занят")
    page.get_by_text("У меня есть аккаунт").click()


def check_second_account(page, url, owner_edit_path):
    # Форма создания сама не загружает профиль. Удерживаем ответ для аккаунта A,
    # пока пользователь переходит между экранами и входит в аккаунт B.
    page.goto(url + "/measurements/new")
    expect(page.get_by_role("heading", name="Добавить измерение")).to_be_visible()
    menu = page.get_by_role("navigation")
    profile_url = "**/api/journal-profile"
    page.route(profile_url, lambda route: route.fulfill(status=502, body=""), times=1)
    menu.get_by_text("Личный кабинет").click()
    expect(page.get_by_role("alert")).to_contain_text("Сервер временно недоступен")
    held = []
    calls = []
    page.on("request", lambda r: calls.append(r.url) if r.url.endswith("/api/journal-profile") else None)

    def hold_profile(route):
        held.append((route, route.fetch()))

    page.route(profile_url, hold_profile, times=1)
    with page.expect_request(profile_url):
        page.get_by_role("button", name="Повторить загрузку").click()
    menu.get_by_text("История").click()
    expect(page.get_by_role("status")).to_be_visible()
    page.evaluate("window.sameDocument = true")
    page.get_by_role("button", name="Выйти").click()
    expect(page.get_by_role("heading", name="Вход в журнал")).to_be_visible()
    assert page.request.post(url + "/api/auth/refresh").status == 401
    page.get_by_text("Зарегистрироваться").click()
    page.get_by_label("Логин").fill("second-journal")
    page.get_by_label("Пароль").fill("another-example-password")
    page.get_by_role("button", name="Создать аккаунт").click()
    expect(page.get_by_text("Пока нет записей")).to_have_count(5)
    route, old_response = held.pop()
    route.fulfill(response=old_response)
    menu.get_by_text("История").click()
    expect(page.get_by_text("Пока нет измерений")).to_be_visible()
    menu.get_by_text("Личный кабинет").click()
    expect(page.locator("dd")).to_have_text(["second-journal", "Личный профиль"])
    assert len(calls) == 2  # Один повтор для A и один запрос для B.
    assert page.evaluate("window.sameDocument === true")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    with page.expect_response(lambda r: "/api/measurements/" in r.url and r.status == 404):
        page.goto(url + owner_edit_path)
    expect(page.get_by_role("alert")).to_have_text("Измерение не найдено")
    expect(page.locator("form")).to_have_count(0)
    expect(page.locator("main")).not_to_contain_text("До завтрака")
    page.get_by_role("link", name="Вернуться в историю").click()
    expect(page.get_by_text("Пока нет измерений")).to_be_visible()
    menu.get_by_text("Личный кабинет").click()
    expect(page.locator("dd")).to_have_text(["second-journal", "Личный профиль"])

    # Смена cookie в другой вкладке обнаруживается при обновлении access-токена.
    other_tab = page.context.new_page()
    other_tab.goto(url + "/login")
    other_tab.get_by_label("Логин").fill("journal-test")
    other_tab.get_by_label("Пароль").fill("example-password")
    other_tab.get_by_role("button", name="Войти").click()
    expect(other_tab.locator(".metric.pulse")).to_be_visible()
    other_tab.close()
    menu.get_by_text("История").click()
    expect(page.locator("header")).to_contain_text("journal-test")
    menu.get_by_text("Личный кабинет").click()
    expect(page.locator("dd")).to_have_text(["journal-test", "Мой домашний журнал"])



def check_form_bounds(page, url):
    for kind, field, low, high, below, above in [
        ("pulse", "Значение", "10", "350", "9", "351"),
        ("temperature", "Значение", "20", "50", "19,9", "50.1"),
        ("sugar", "Значение", "0,1", "100", "0.09", "100,01"),
        ("weight", "Значение", "0.2", "700", "0,1", "700.1"),
        ("pressure", "Верхнее давление", "20", "350", "19", "351"),
        ("pressure", "Нижнее давление", "10", "250", "9", "251"),
    ]:
        for valid, invalid in ((low, below), (high, above)):
            page.goto(url + "/measurements/new")
            page.get_by_label("Тип показателя").select_option(kind)
            if kind == "pressure":
                page.get_by_label("Верхнее давление").fill("350")
                page.get_by_label("Нижнее давление").fill("10")
            value = page.get_by_label(field)
            value.fill(invalid)
            note = f"{kind} {field} {valid}"
            page.get_by_label("Заметка").fill(note)
            save = page.get_by_role("button", name="Сохранить")
            save.click()
            expect(value).to_be_focused()
            expect(value).to_have_attribute("aria-invalid", "true")
            expect(page.get_by_label("Заметка")).to_have_value(note)
            value.fill(valid)
            save.click()
            expect(page.locator(".record").filter(has_text=note)).to_be_visible()


def run():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    with isolated_database() as db, sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
        context = browser.new_context(timezone_id="Europe/Moscow")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        with server(db, port) as url:
            response = page.goto(url + "/profile")
            assert response.status == 200 and "text/html" in response.headers["content-type"]
            expect(page).to_have_url(url + "/login")
            page.get_by_text("Зарегистрироваться").click()
            page.get_by_label("Логин").fill("journal-test")
            page.get_by_label("Пароль").fill("example-password")
            page.get_by_role("button", name="Создать аккаунт").click()
            expect(page.get_by_text("Пока нет записей")).to_have_count(5)
            page.keyboard.press("Tab")
            expect(page.get_by_text("К содержимому")).to_be_focused()
            waiting = []
            page.route("**/api/measurements?*", lambda route: waiting.append(route), times=1)
            with page.expect_request(lambda r: "/api/measurements?" in r.url):
                page.get_by_role("link", name="История", exact=True).click()
            expect(page.get_by_role("status")).to_be_visible()
            # Удерживаем ответ только до появления состояния загрузки.
            waiting.pop().continue_()
            expect(page.get_by_text("Пока нет измерений")).to_be_visible()
            for kind, value, note in [
                ("pulse", "73", "После отдыха"), ("temperature", "39,5", "Утром"),
                ("sugar", "5.2", "До завтрака"), ("weight", "69,1", "Вес утром"),
                ("pressure", ("120", "80"), "После отдыха, давление"),
            ]:
                create(page, url, kind, value, note)
            page.get_by_label("Тип показателя").select_option("pressure")
            page.get_by_label("Поиск").fill("  ОТДЫХА ")
            rows = page.locator(".record")
            expect(rows).to_have_count(1)
            expect(rows).to_contain_text("120/80")
            page.get_by_label("Поиск").fill("нет такой заметки")
            expect(page.get_by_text("По вашему запросу ничего не найдено")).to_be_visible()
            page.get_by_text("Сбросить").click()
            expect(rows).to_have_count(5)
            # Имитируем истечение access JWT в открытой вкладке и наблюдаем обновление.
            def expire_once(route):
                route.fulfill(status=401, json={"detail": "Требуется вход"})

            page.route("**/api/measurements?*", expire_once, times=1)
            with page.expect_response(lambda r: r.url.endswith("/api/auth/refresh") and r.status == 200):
                page.get_by_role("link", name="Главная", exact=True).click()
            expect(page.locator(".pressure.metric")).to_contain_text("120/80")
            page.get_by_role("link", name="История", exact=True).click()
            expect(rows).to_have_count(5)
            expect(page.get_by_role("heading", name="История измерений")).to_be_visible()
            recent_note = rows.first.locator("span").first.inner_text()
            page.get_by_label("Порядок записей").select_option("asc")
            expect(rows.last).to_contain_text(recent_note)

            rows.filter(has_text="120/80").get_by_text("Изменить").click()
            expect(page.get_by_label("Верхнее давление")).to_have_value("120")
            page.goto(page.url)
            page.reload()
            expect(page.get_by_label("Нижнее давление")).to_have_value("80")
            page.get_by_label("Верхнее давление").fill("70")
            page.get_by_text("Сохранить изменения").click()
            expect(page.get_by_text("Верхнее давление должно быть больше нижнего.")).to_be_visible()
            expect(page.get_by_label("Нижнее давление")).to_have_value("80")
            page.get_by_label("Верхнее давление").fill("125")
            page.get_by_label("Нижнее давление").fill("85")
            save_edit = page.get_by_role("button", name="Сохранить изменения")
            page.route("**/api/measurements/*", lambda route: route.fulfill(status=502, body="<html>Bad gateway</html>"), times=1)
            save_edit.click()
            expect(page.get_by_role("alert")).to_contain_text("Сервер временно недоступен. Попробуйте позже.")
            expect(page.get_by_label("Верхнее давление")).to_have_value("125")
            # U+0000 запрещён схемой заметки, браузер отправляет его как JSON.
            note = page.get_by_label("Заметка")
            original = note.input_value()
            note.fill("Тест\x00заметки")
            save_edit.click()
            expect(note).to_have_attribute("aria-invalid", "true")
            expect(page.get_by_text("Введите заметку до 500 символов без служебных символов.")).to_be_visible()
            expect(page.get_by_label("Нижнее давление")).to_have_value("85")
            note.fill(original)
            page.route("**/api/measurements/*", lambda route: route.fulfill(status=422, json={
                "detail": "Проверьте поля запроса",
                "errors": [{"field": "body", "message": "Value error, Проверьте сочетание полей"}],
            }), times=1)
            save_edit.click()
            expect(page.get_by_role("alert")).to_contain_text("Проверьте сочетание полей")
            page.get_by_text("Сохранить изменения").click()
            expect(rows.filter(has_text="125/85")).to_be_visible()
            page.reload()
            expect(rows.filter(has_text="125/85")).to_be_visible()
            page.goto(url)
            expect(page.locator(".pressure.metric")).to_contain_text("125/85")
            expect(page.locator(".temperature.metric")).to_contain_text("39,5")

        with server(db, port) as url:
            page.reload()
            expect(page.locator(".pressure.metric")).to_contain_text("125/85")
            page.get_by_role("link", name="История", exact=True).click()
            row = page.locator(".record").filter(has_text="125/85")
            row.get_by_text("Удалить").click()
            page.get_by_role("dialog").get_by_text("Отмена").click()
            expect(row).to_be_visible()
            row.get_by_text("Удалить").click()
            page.keyboard.press("Escape")
            expect(row).to_be_visible()
            row.get_by_text("Удалить").click()
            confirm = page.get_by_role("dialog").get_by_role("button", name="Удалить")
            page.route("**/api/measurements/*", lambda route: route.fulfill(status=503, json={"detail": "Попробуйте ещё раз"}), times=1)
            confirm.click()
            expect(page.get_by_role("alert")).to_contain_text("Не удалось удалить")
            delayed = []
            page.route("**/api/measurements?*", lambda route: delayed.append(route), times=1)
            with page.expect_request("**/api/measurements?*"):
                confirm.click()
            expect(page.get_by_role("status")).to_have_text("Обновляем историю…")
            expect(row).to_have_count(0)
            delayed.pop().continue_()
            expect(page.locator(".record")).to_have_count(4)
            expect(row).to_have_count(0)
            page.reload()
            expect(page.locator(".record")).to_have_count(4)
            page.goto(url)
            expect(page.locator(".pressure.metric")).to_contain_text("Пока нет записей")
            page.set_viewport_size({"width": 320, "height": 800})
            page.goto(url + "/measurements/new")
            animation = page.locator("#measurement")
            expect(animation).to_have_css("animation-name", "open-form")
            page.emulate_media(reduced_motion="reduce")
            expect(animation).to_have_css("animation-name", "none")
            page.get_by_label("Значение").fill("72.5")
            page.get_by_role("button", name="Сохранить").click()
            expect(page.get_by_label("Значение")).to_have_attribute("aria-invalid", "true")
            expect(page.get_by_text("Введите пульс от 10 до 350 уд/мин целым числом.")).to_be_visible()
            create(page, url, "pressure", ("119", "79"), "Мобильная запись")
            page.get_by_text("Изменить", exact=True).first.click()
            expect(page.get_by_role("heading", name="Редактировать измерение")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_label("Тип показателя").select_option("weight")
            page.get_by_label("Значение").fill("70,5")
            page.get_by_text("Сохранить изменения").click()
            expect(page.locator(".record").filter(has_text="Мобильная запись")).to_contain_text("70,5")
            page.goto(url + "/measurements/999999/edit")
            expect(page.get_by_role("alert").filter(has_text="Измерение не найдено")).to_be_visible()
            page.goto(url + "/unknown")
            expect(page.get_by_role("heading", name="Страница не найдена")).to_be_visible()
            page.route("**/api/measurements?*", lambda route: route.abort())
            page.goto(url + "/measurements")
            expect(page.get_by_text("Повторить загрузку")).to_be_visible()
            page.unroute("**/api/measurements?*")
            page.get_by_text("Повторить загрузку").click()
            expect(page.locator(".record")).to_have_count(5)
            page.get_by_role("button", name="Выйти").click()
            expect(page.get_by_role("heading", name="Вход в журнал")).to_be_visible()
            page.goto(url + "/measurements/new")
            expect(page.get_by_role("heading", name="Вход в журнал")).to_be_visible()
            check_login_errors(page, url)
            page.get_by_label("Пароль").fill("example-password")
            page.get_by_role("button", name="Войти").click()
            expect(page.locator(".metric.pressure")).to_be_visible()
            check_cabinet(page, url)
            check_form_bounds(page, url)
            owner_edit_path = page.locator(".record").filter(has_text="До завтрака").locator("a").get_attribute("href")
            page.get_by_role("link", name="Личный кабинет").click()
            expect(page.locator("dd")).to_have_text(["journal-test", "Мой домашний журнал"])
            check_second_account(page, url, owner_edit_path)
            assert not errors, errors
        context.close()
        browser.close()
    print("Проверки интерфейса в Chromium прошли.")


if __name__ == "__main__":
    run()
