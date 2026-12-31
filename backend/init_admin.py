"""Secure CLI script to bootstrap the initial Administrator account.

Usage:
    cd backend
    python init_admin.py --email admin@example.com --name "Platform Admin"
"""
import argparse
import asyncio
import getpass
from datetime import datetime, timezone

from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import get_settings
from app.core.security import hash_password


async def create_admin(email: str, full_name: str, password: str) -> None:
    settings = get_settings()
    if not settings.MONGODB_URI:
        raise SystemExit("ERROR: MONGODB_URI is not set in backend/.env")

    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.MONGODB_DB_NAME]
    normalized_email = email.lower().strip()
    now = datetime.now(timezone.utc)

    existing = await db.users.find_one({"email": normalized_email})
    if existing:
        await db.users.update_one(
            {"_id": existing["_id"]},
            {"$set": {
                "role": "admin",
                "is_active": True,
                "password_hash": hash_password(password),
                "updated_at": now,
            }},
        )
        print(f"Updated existing user '{normalized_email}' with admin privileges.")
    else:
        await db.users.insert_one({
            "full_name": full_name.strip(),
            "email": normalized_email,
            "password_hash": hash_password(password),
            "role": "admin",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        })
        print(f"Created new admin account: {normalized_email}")

    client.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote an admin account.")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--name", default="Auralis Admin", help="Admin display name")
    args = parser.parse_args()

    password = getpass.getpass("Enter admin password (min 8 chars, letters + numbers): ")
    confirm = getpass.getpass("Confirm admin password: ")
    if password != confirm:
        raise SystemExit("ERROR: Passwords do not match.")
    if len(password) < 8:
        raise SystemExit("ERROR: Password must be at least 8 characters.")

    asyncio.run(create_admin(args.email, args.name, password))


if __name__ == "__main__":
    main()
