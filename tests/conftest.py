import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlalchemy.engine import make_url

from tempfile import TemporaryDirectory

temporary_db = TemporaryDirectory()
os.environ["RYADOM_DB"] = temporary_db.name + "/tests.sqlite3"

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Measurement, Profile  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def tables():
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        with SessionLocal() as db:
            db.execute(delete(Measurement))
            db.execute(delete(Profile))
            db.commit()
        yield test_client


@pytest.fixture
def profile_id(client):
    response = client.post("/api/profiles", json={"name": "Демо-профиль"})
    assert response.status_code == 201
    return response.json()["id"]
