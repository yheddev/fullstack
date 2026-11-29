from datetime import datetime, timedelta, timezone
from hashlib import sha256

import jwt
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database import SessionLocal
from app.main import app
from app.models import LoginSession, Profile, User
from app.routers.auth import COOKIE

credentials = {"login": "second-user", "password": "second-password"}


def test_private_routes_and_ownership(client, profile_id):
    data = {"profile_id": profile_id, "type": "pulse", "value": 72, "measured_at": "2026-11-30T12:00:00Z"}
    record = client.post("/api/measurements", json=data).json()["id"]
    with TestClient(app) as other:
        for path in ("/api/auth/me", "/api/journal-profile", "/api/profiles", "/api/measurements"):
            assert other.get(path).status_code == 401
        assert other.post("/api/auth/register", json=credentials).status_code == 201
        assert other.post("/api/auth/register", json=credentials).status_code == 409
        assert other.post("/api/auth/login", json={**credentials, "password": "incorrect"}).status_code == 401
        result = other.post("/api/auth/login", json=credentials)
        other.headers["Authorization"] = "Bearer " + result.json()["access_token"]
        assert other.get("/api/auth/me").json()["login"] == credentials["login"]
        assert other.get("/api/profiles").json() == []
        own = other.get("/api/journal-profile").json()["id"]
        assert own != profile_id
        assert other.get("/api/measurements").json() == []
        assert other.get(f"/api/measurements?profile_id={profile_id}").status_code == 404
        for path, body in ((f"/api/profiles/{profile_id}", {"name":"Чужой"}),
                           (f"/api/measurements/{record}", {**data, "profile_id": own})):
            assert other.get(path).status_code == 404
            assert other.put(path, json=body).status_code == 404
            assert other.delete(path).status_code == 404
        assert other.post("/api/measurements", json=data).status_code == 404
        assert client.put(f"/api/measurements/{record}", json={**data,"profile_id":own}).status_code == 404
        with SessionLocal() as db:
            assert db.scalar(select(User).where(User.login == credentials["login"])).password_hash.startswith("$argon2id$")
            old = Profile(name="Журнал без владельца")
            db.add(old)
            db.commit()
            assert other.get(f"/api/profiles/{old.id}").status_code == 404
    assert client.get(f"/api/measurements/{record}").status_code == 200


def test_token_lifecycle(client):
    cookie = client.cookies[COOKIE]
    token = client.headers["Authorization"].split()[1]
    sid = jwt.get_unverified_header(token)["kid"]
    with SessionLocal() as db:
        session = db.get(LoginSession, sid)
        assert session.refresh_hash == sha256(cookie.encode()).hexdigest()
        expired = jwt.encode({"sub":str(session.user_id), "exp":1}, session.signing_key,
                             algorithm="HS256", headers={"kid":sid})
        client.headers["Authorization"] = "Bearer " + expired
        assert client.get("/api/auth/me").status_code == 401
        fresh = client.post("/api/auth/refresh")
        assert fresh.status_code == 200
        client.headers["Authorization"] = "Bearer " + fresh.json()["access_token"]
        assert client.get("/api/auth/me").status_code == 200
        session.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
        assert client.post("/api/auth/refresh").status_code == 401
    client.cookies.clear()
    client.cookies.set(COOKIE, "invalid")
    assert client.post("/api/auth/refresh").status_code == 401


def test_logout_revokes_only_current_session(client):
    with TestClient(app) as second:
        creds = {"login":"two-sessions", "password":"session-password"}
        assert second.post("/api/auth/register",json=creds).status_code == 201
        assert second.post("/api/auth/login",json=creds).status_code == 200
        token = client.post("/api/auth/login",json=creds).json()["access_token"]
        old_cookie = client.cookies[COOKIE]
        assert client.post("/api/auth/logout").status_code == 204
        assert COOKIE not in client.cookies
        client.cookies.set(COOKIE, old_cookie)
        assert client.post("/api/auth/refresh").status_code == 401
        assert client.get("/api/auth/me",headers={"Authorization":"Bearer "+token}).status_code == 401
        assert second.post("/api/auth/refresh").status_code == 200
