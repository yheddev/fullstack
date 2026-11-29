import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from database_fixture import isolated_database


@pytest.fixture(scope="session", autouse=True)
def tables():
    from app.database import engine
    yield
    engine.dispose()


def pytest_configure(config):
    # Импорт приложения при сборе тестов уже должен видеть тестовую схему.
    from contextlib import ExitStack
    stack = ExitStack()
    config.add_cleanup(stack.close)
    os.environ["DATABASE_URL"] = stack.enter_context(isolated_database())


@pytest.fixture
def client():
    from app.database import SessionLocal
    from app.main import app
    from app.models import Measurement, Profile

    with TestClient(app) as test_client:
        with SessionLocal() as db:
            db.execute(delete(Measurement))
            db.execute(delete(Profile))
            db.commit()
        from uuid import uuid4
        credentials = {"login": uuid4().hex, "password": "test-password"}
        assert test_client.post("/api/auth/register", json=credentials).status_code == 201
        token = test_client.post("/api/auth/login", json=credentials).json()["access_token"]
        test_client.headers["Authorization"] = "Bearer " + token
        yield test_client


@pytest.fixture
def profile_id(client):
    response = client.post("/api/profiles", json={"name": "Демо-профиль"})
    assert response.status_code == 201
    return response.json()["id"]
