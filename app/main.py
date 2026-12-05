from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from app import crud
from app.schemas import ProfileWrite
from app.routers.auth import PrivateDb

from app.database import Base, engine
from app.models import User
from app.routers import auth, measurements, profiles

WEB = Path(__file__).resolve().parents[1] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


app = FastAPI(lifespan=lifespan, title="Рядом — API журнала здоровья", version="2.0.0")
app.include_router(auth.router)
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
def journal_profile(db: PrivateDb):
    # Сериализуем первое открытие журнала в нескольких вкладках.
    db.scalar(select(User.id).where(User.id == db.info["user_id"]).with_for_update())
    profiles = crud.list_profiles(db, 0, 1)
    profile = profiles[0] if profiles else crud.create_profile(db, ProfileWrite(name="Личный профиль"))
    return {"id": profile.id}


if WEB.is_dir():
    app.mount("/assets", StaticFiles(directory=WEB / "assets"), name="assets")

    @app.get("/favicon.svg", include_in_schema=False)
    def favicon():
        return FileResponse(WEB / "favicon.svg")

    @app.get("/profile", include_in_schema=False)
    @app.get("/login", include_in_schema=False)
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
