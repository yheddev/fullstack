from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import insert

from app.config import JOURNAL_PROFILE_ID
from app.database import Base, engine
from app.models import Profile
from app.routers import measurements, profiles

WEB = Path(__file__).resolve().parents[1] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        profile = insert(Profile).values(id=JOURNAL_PROFILE_ID, name="Личный профиль")
        connection.execute(profile.on_conflict_do_nothing())
        # В существующей БД последовательность id уже может быть далеко впереди.
        connection.execute(text("SELECT nextval('profiles_id_seq') FROM profiles_id_seq "
                                "WHERE last_value = :profile_id AND NOT is_called"),
                           {"profile_id": JOURNAL_PROFILE_ID})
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


@app.get("/api/journal-profile")
def journal_profile():
    return {"id": JOURNAL_PROFILE_ID}


if WEB.is_dir():
    app.mount("/assets", StaticFiles(directory=WEB / "assets"), name="assets")

    @app.get("/favicon.svg", include_in_schema=False)
    def favicon():
        return FileResponse(WEB / "favicon.svg")

    @app.get("/", include_in_schema=False)
    @app.get("/measurements", include_in_schema=False)
    @app.get("/measurements/new", include_in_schema=False)
    @app.get("/measurements/{measurement_id}/edit", include_in_schema=False)
    def journal_page():
        return FileResponse(WEB / "index.html")

    @app.get("/{path:path}", include_in_schema=False)
    def unknown_page(path: str):
        if path == "api" or path.startswith("api/"):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        return FileResponse(WEB / "index.html", status_code=404)
