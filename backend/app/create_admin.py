from getpass import getpass

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Base, engine, SessionLocal
from app.models import User
from app.security import hash_password


def main():
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        existing_admin = db.scalar(
            select(User).where(User.role == "admin")
        )

        if existing_admin:
            print("An administrator already exists.")
            return

        username = input("Admin username: ").strip()
        password = getpass("Admin password: ")
        confirmation = getpass("Confirm password: ")

        if not username or len(username) > 50:
            print("Username must contain 1-50 characters.")
            return

        if len(password) < 8 or len(password) > 128:
            print("Password must contain 8-128 characters.")
            return

        if password != confirmation:
            print("Passwords do not match.")
            return

        admin = User(
            username=username,
            password_hash=hash_password(password),
            role="admin"
        )

        db.add(admin)

        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            print("Unable to create administrator.")
            return

        print(f"Administrator '{username}' created.")


if __name__ == "__main__":
    main()