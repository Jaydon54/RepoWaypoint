from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
)
from pydantic import BaseModel, Field
from sqlalchemy import select, delete
from sqlalchemy.orm import Session as DatabaseSession

from app.database import get_db
from app.models import User, Session
from app.security import (
    COOKIE_NAME,
    COOKIE_SECURE,
    SESSION_DURATION_HOURS,
    DUMMY_HASH,
    verify_password,
    create_session,
    hash_token,
    get_current_user,
    require_same_origin,
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


def serialize_user(user: User):
    return {
        "id": user.id,
        "username": user.username,
        "role": user.role
    }


@router.post("/login")
def login(
    credentials: LoginRequest,
    request: Request,
    response: Response,
    db: DatabaseSession = Depends(get_db),
    _: None = Depends(require_same_origin)
):
    user = db.scalar(
        select(User).where(
            User.username == credentials.username.strip()
        )
    )

    valid = verify_password(
        credentials.password,
        user.password_hash if user else DUMMY_HASH
    )

    if not user or not valid:
        raise HTTPException(
            status_code=401,
            detail="Invalid username or password"
        )

    previous_token = request.cookies.get(COOKIE_NAME)

    if previous_token:
        db.execute(
            delete(Session).where(
                Session.token_hash == hash_token(previous_token)
            )
        )
        db.commit()

    token = create_session(db, user)

    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        max_age=SESSION_DURATION_HOURS * 3600,
        path="/"
    )

    return serialize_user(user)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    db: DatabaseSession = Depends(get_db),
    _: None = Depends(require_same_origin)
):
    token = request.cookies.get(COOKIE_NAME)

    if token:
        db.execute(
            delete(Session).where(
                Session.token_hash == hash_token(token)
            )
        )
        db.commit()

    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite="lax"
    )

    return {"message": "Logged out"}


@router.get("/me")
def current_user(
    user: User = Depends(get_current_user)
):
    return serialize_user(user)