from datetime import datetime, timedelta, timezone
from hashlib import sha256
from re import fullmatch
from secrets import token_hex, token_urlsafe
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import LoginSession, User

router = APIRouter(prefix="/api/auth", tags=["Учётная запись"])
Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)
hasher = PasswordHasher()
dummy_hash = hasher.hash(token_urlsafe(32))
ACCESS_LIFETIME = timedelta(minutes=15)
REFRESH_LIFETIME = timedelta(days=7)
COOKIE = "ryadom_refresh"


class Credentials(BaseModel):
    login: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)


def unauthorized():
    return HTTPException(401, "Требуется вход", headers={"WWW-Authenticate": "Bearer"})


def token_response(session: LoginSession, response: Response):
    # Публичный id сессии выбирает ключ. Доверяем данным JWT только после проверки подписи.
    response.headers["Cache-Control"] = "no-store"
    access = jwt.encode(
        {"sub": str(session.user_id), "jti": token_hex(16), "exp": datetime.now(timezone.utc) + ACCESS_LIFETIME},
        session.signing_key, algorithm="HS256", headers={"kid": session.id},
    )
    return {"access_token": access, "token_type": "bearer"}


def authorized_db(db: Db, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if not credentials:
        raise unauthorized()
    try:
        token = credentials.credentials
        sid = jwt.get_unverified_header(token).get("kid")
        if not isinstance(sid, str) or not fullmatch(r"[0-9a-f]{32}", sid):
            raise unauthorized()
        session = db.get(LoginSession, sid)
        if not session or session.expires_at <= datetime.now(timezone.utc):
            raise unauthorized()
        claims = jwt.decode(token, session.signing_key, algorithms=["HS256"], options={"require": ["exp", "sub"]})
        if claims["sub"] != str(session.user_id):
            raise unauthorized()
    except jwt.InvalidTokenError:
        raise unauthorized() from None
    db.info["user_id"] = session.user_id
    return db


PrivateDb = Annotated[Session, Depends(authorized_db)]


@router.post("/register", status_code=201)
def register(data: Credentials, db: Db):
    user = User(login=data.login.lower(), password_hash=hasher.hash(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Этот логин уже занят") from None
    return {"id": user.id, "login": user.login}


@router.post("/login")
def login(data: Credentials, db: Db, request: Request, response: Response):
    user = db.scalar(select(User).where(User.login == data.login.lower()))
    try:
        hasher.verify(user.password_hash if user else dummy_hash, data.password)
    except VerifyMismatchError:
        raise HTTPException(401, "Неверный логин или пароль") from None
    if not user:
        raise unauthorized()
    previous = cookie_session(request, db)
    if previous:
        db.delete(previous)
    refresh = token_urlsafe(48)
    session = LoginSession(id=token_hex(16), user_id=user.id, signing_key=token_hex(32),
                           refresh_hash=sha256(refresh.encode()).hexdigest(),
                           expires_at=datetime.now(timezone.utc) + REFRESH_LIFETIME)
    db.add(session)
    db.commit()
    response.set_cookie(COOKIE, refresh, httponly=True, samesite="strict", secure=request.url.scheme == "https",
                        path="/api/auth", max_age=int(REFRESH_LIFETIME.total_seconds()))
    return token_response(session, response)


def cookie_session(request: Request, db: Session):
    refresh = request.cookies.get(COOKIE, "")
    return db.scalar(select(LoginSession).where(LoginSession.refresh_hash == sha256(refresh.encode()).hexdigest()))


@router.post("/refresh")
def refresh(request: Request, response: Response, db: Db):
    session = cookie_session(request, db)
    if not session or session.expires_at <= datetime.now(timezone.utc):
        raise unauthorized()
    return token_response(session, response)


@router.post("/logout", status_code=204)
def logout(request: Request, db: Db):
    session = cookie_session(request, db)
    if session:
        db.delete(session)
        db.commit()
    response = Response(status_code=204)
    response.delete_cookie(COOKIE, path="/api/auth")
    return response


@router.get("/me")
def current_user(db: PrivateDb):
    user = db.get(User, db.info["user_id"])
    return {"id": user.id, "login": user.login}
