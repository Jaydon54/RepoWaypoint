import os
import hashlib
import secrets

from datetime import timedelta
from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session as DatabaseSession
from pwdlib import PasswordHash

from app.database import get_db
from app.models import User, Session, utc_now


password_hasher = PasswordHash.recommended()

COOKIE_NAME = "repowaypoint_session"
SESSION_DURATION_HOURS = 24

COOKIE_SECURE = (
    os.getenv("COOKIE_SECURE", "false").lower() == "true"
)

DUMMY_HASH = password_hasher.hash(
    secrets.token_urlsafe(32)
)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hasher.verify(password, hashed)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: DatabaseSession, user: User) -> str:
    token = secrets.token_urlsafe(32)

    session = Session(
        user_id=user.id,
        token_hash=hash_token(token),
        expires_at=utc_now() + timedelta(
            hours=SESSION_DURATION_HOURS
        )
    )

    db.add(session)
    db.commit()

    return token


def require_same_origin(request: Request):
    # Protect state-changing browser requests from CSRF.
    # Non-browser clients can use the API directly.
    origin = request.headers.get("origin")
    expected = os.getenv(
        "APP_ORIGIN", "http://localhost:5173"
    )

    if origin and origin != expected:
        raise HTTPException(
            status_code=403,
            detail="Invalid request origin"
        )


def get_current_user(
    request: Request,
    db: DatabaseSession = Depends(get_db)
) -> User:

    token = request.cookies.get(COOKIE_NAME)

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )

    session = db.scalar(
        select(Session).where(
            Session.token_hash == hash_token(token),
            Session.expires_at > utc_now()
        )
    )

    if not session:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session"
        )

    user = db.get(User, session.user_id)

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Account no longer exists"
        )

    return user


def require_admin(
    user: User = Depends(get_current_user)
) -> User:

    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator access required"
        )

    return user