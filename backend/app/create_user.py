"""Legt einen Benutzer an: python -m app.create_user"""

import sys
from getpass import getpass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import normalize_email, password_hash
from app.db import SessionLocal
from app.models import Company, User

MIN_PASSWORD_LENGTH = 12


def create_user(db: Session, company_name: str, name: str, email: str, password: str) -> User:
    company_name, name, email = company_name.strip(), name.strip(), normalize_email(email)
    if not company_name or not name:
        raise ValueError("Firma und Name dürfen nicht leer sein.")
    if "@" not in email:
        raise ValueError("Das ist keine gültige E-Mail-Adresse.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Das Passwort braucht mindestens {MIN_PASSWORD_LENGTH} Zeichen.")
    if db.scalar(select(User).where(User.email == email)):
        raise ValueError("Diese E-Mail-Adresse gibt es schon.")

    company = db.scalar(select(Company).where(Company.name == company_name))
    user = User(
        company=company or Company(name=company_name),
        name=name,
        email=email,
        password_hash=password_hash.hash(password),
    )
    db.add(user)
    db.commit()
    return user


def main() -> None:
    company_name = input("Firma: ")
    name = input("Name: ")
    email = input("E-Mail: ")
    password = getpass("Passwort: ")
    if password != getpass("Passwort wiederholen: "):
        sys.exit("Die Passwörter stimmen nicht überein.")
    with SessionLocal() as db:
        try:
            create_user(db, company_name, name, email, password)
        except ValueError as error:
            sys.exit(str(error))
    print("Benutzer angelegt. Du kannst dich jetzt anmelden.")


if __name__ == "__main__":
    main()
