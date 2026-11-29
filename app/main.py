from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.dialects.sqlite import insert

from app.database import Base, engine
from app.models import Profile
from app.routers import measurements, profiles

WEB = Path(__file__).resolve().parents[1] / "web"


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(insert(Profile).values(id=1, name="Личный профиль").on_conflict_do_nothing())
    yield
    engine.dispose()


app = FastAPI(lifespan=lifespan, title="Рядом — API журнала здоровья", version="2.0.0")
app.include_router(profiles.router)
app.include_router(measurements.router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    # Не возвращаем исходный ввод: он может содержать личные заметки или NaN.
    errors = [
        {"field": ".".join(str(part) for part in item["loc"]), "message": item["msg"]}
        for item in error.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"detail": "Проверьте поля запроса", "errors": errors},
    )


app.mount("/static", StaticFiles(directory=WEB / "static"), name="static")


def page(name, title, status=200):
    layout = (WEB / "layout.html").read_text(encoding="utf-8")
    body = (WEB / f"{name}.html").read_text(encoding="utf-8")
    return HTMLResponse(layout.replace("{{title}}", title).replace("{{body}}", body), status)


@app.get("/", include_in_schema=False)
def home():
    return page("home", "Обзор показателей")


@app.get("/measurements", include_in_schema=False)
def history():
    return page("history", "История измерений")


@app.get("/measurements/new", include_in_schema=False)
def new_measurement():
    return page("form", "Добавить измерение")


@app.get("/measurements/{measurement_id}/edit", include_in_schema=False)
def edit_measurement(measurement_id: str):
    return page("form", "Редактировать измерение")


@app.exception_handler(404)
async def not_found(request, error):
    if "text/html" in request.headers.get("accept", "") and not request.url.path.startswith("/api/"):
        return page("missing", "Страница не найдена", 404)
    return JSONResponse({"detail": error.detail}, status_code=404)
