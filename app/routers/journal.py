from fastapi import APIRouter

from app import crud
from app.routers.auth import PrivateDb

router = APIRouter(tags=["Профили"])


@router.get("/api/journal-profile")
def journal_profile(db: PrivateDb):
    return {"id": crud.get_or_create_journal_profile(db).id}
