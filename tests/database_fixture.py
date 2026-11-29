"""Каждый прогон использует свою временную схему внутри базы *_test."""
import os
from contextlib import contextmanager
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.schema import CreateSchema, DropSchema


@contextmanager
def isolated_database():
    url = make_url(os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://"))
    if url.drivername != "postgresql+psycopg" or not (url.database or "").endswith("_test"):
        raise RuntimeError("Укажите TEST_DATABASE_URL для отдельной PostgreSQL базы *_test")
    engine = create_engine(url)
    schema = "journal_" + uuid4().hex
    with engine.begin() as connection:
        connection.execute(CreateSchema(schema))
    try:
        scoped = url.update_query_dict({"options": "-c search_path=" + schema})
        yield scoped.render_as_string(hide_password=False)
    finally:
        with engine.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))
        engine.dispose()
