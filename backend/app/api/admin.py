from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DatabaseSession

from app.database import get_db
from app.models import User
from app.security import (
    require_admin,
    require_same_origin,
    hash_password,
)
from app.api.auth import serialize_user


router = APIRouter(
    prefix="/api/admin",
    tags=["Administration"],
    dependencies=[Depends(require_admin)]
)


class CreateUserRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=8, max_length=128)


@router.get("/users")
def list_users(
    db: DatabaseSession = Depends(get_db)
):
    users = db.scalars(
        select(User).order_by(User.id)
    ).all()

    return [serialize_user(user) for user in users]


@router.post("/users", status_code=201)
def create_user(
    data: CreateUserRequest,
    db: DatabaseSession = Depends(get_db),
    _: None = Depends(require_same_origin)
):
    username = data.username.strip()

    if not username:
        raise HTTPException(
            status_code=400,
            detail="Username cannot be empty"
        )

    user = User(
        username=username,
        password_hash=hash_password(data.password),
        role="user"
    )

    db.add(user)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Username already exists"
        )

    db.refresh(user)

    return serialize_user(user)


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: DatabaseSession = Depends(get_db),
    _: None = Depends(require_same_origin)
):
    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if user.role == "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator cannot be deleted"
        )

    db.delete(user)
    db.commit()

    return {"message": "User deleted"}