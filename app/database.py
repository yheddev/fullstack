from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    pass


url = make_url(settings.database_url)
options = (str(url.query.get("options", "")) + " -c timezone=UTC").strip()
engine = create_engine(url.update_query_dict({"options": options}), pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
