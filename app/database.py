import os
from datetime import timezone
from pathlib import Path

from sqlalchemy import DateTime, URL, create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.types import TypeDecorator


class Base(DeclarativeBase):
    pass


class UTCDateTime(TypeDecorator):
    """SQLite хранит время без смещения. В API и Python используем UTC."""
    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=timezone.utc)


path = Path(os.environ.get("RYADOM_DB", Path(__file__).resolve().parents[1] / "journal.sqlite3"))
engine = create_engine(URL.create("sqlite", database=str(path)))
SessionLocal = sessionmaker(bind=engine)


@event.listens_for(engine, "connect")
def enable_foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")


def get_db():
    with SessionLocal() as db:
        yield db
