import logging
from typing import Optional

from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import ASCENDING, DESCENDING, IndexModel

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_client: Optional[AsyncIOMotorClient] = None
_db: Optional[AsyncIOMotorDatabase] = None


async def connect_to_mongo() -> None:
    global _client, _db
    settings = get_settings()
    if not settings.MONGODB_URI:
        logger.warning(
            "MONGODB_URI is not configured. Database-backed routes will return 503 until configured."
        )
        return
    try:
        _client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=5000,
            uuidRepresentation="standard",
        )
        _db = _client[settings.MONGODB_DB_NAME]
        await _client.admin.command("ping")
        await ensure_indexes(_db)
        logger.info("Connected to MongoDB database '%s'", settings.MONGODB_DB_NAME)
    except Exception as exc:
        logger.error("Failed to connect to MongoDB: %s", exc)
        _client = None
        _db = None


async def close_mongo_connection() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
        _client = None
        _db = None
        logger.info("Closed MongoDB connection")


def get_db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not available. Please configure MONGODB_URI.",
        )
    return _db


def is_db_connected() -> bool:
    return _db is not None


def set_db_for_testing(db: Optional[AsyncIOMotorDatabase]) -> None:
    global _db
    _db = db


def parse_object_id(value: str, field_name: str = "id") -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name} format.",
        )
    return ObjectId(value)


def serialize_doc(doc: Optional[dict]) -> Optional[dict]:
    """Recursively convert ObjectId values to strings for JSON serialization."""
    if doc is None:
        return None
    result = {}
    for key, val in doc.items():
        new_key = "id" if key == "_id" else key
        if isinstance(val, ObjectId):
            result[new_key] = str(val)
        elif isinstance(val, list):
            result[new_key] = [
                str(item) if isinstance(item, ObjectId)
                else serialize_doc(item) if isinstance(item, dict)
                else item
                for item in val
            ]
        elif isinstance(val, dict):
            result[new_key] = serialize_doc(val)
        else:
            result[new_key] = val
    return result


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    await db.users.create_indexes([
        IndexModel([("email", ASCENDING)], unique=True, name="idx_users_email"),
        IndexModel([("role", ASCENDING)], name="idx_users_role"),
        IndexModel([("created_at", DESCENDING)], name="idx_users_created_at"),
    ])
    await db.songs.create_indexes([
        IndexModel([("title", ASCENDING)], name="idx_songs_title"),
        IndexModel([("album_id", ASCENDING)], name="idx_songs_album_id"),
        IndexModel([("artist_ids", ASCENDING)], name="idx_songs_artist_ids"),
        IndexModel([("genre_ids", ASCENDING)], name="idx_songs_genre_ids"),
        IndexModel([("language", ASCENDING)], name="idx_songs_language"),
        IndexModel([("is_active", ASCENDING), ("created_at", DESCENDING)], name="idx_songs_active_created"),
        IndexModel([("play_count", DESCENDING)], name="idx_songs_play_count"),
    ])
    await db.albums.create_indexes([
        IndexModel([("title", ASCENDING)], name="idx_albums_title"),
        IndexModel([("artist_ids", ASCENDING)], name="idx_albums_artist_ids"),
        IndexModel([("genre_ids", ASCENDING)], name="idx_albums_genre_ids"),
        IndexModel([("is_published", ASCENDING), ("release_date", DESCENDING)], name="idx_albums_pub_release"),
    ])
    await db.artists.create_indexes([
        IndexModel([("name", ASCENDING)], name="idx_artists_name"),
        IndexModel([("is_featured", ASCENDING)], name="idx_artists_featured"),
        IndexModel([("genres", ASCENDING)], name="idx_artists_genres"),
    ])
    await db.genres.create_indexes([
        IndexModel([("name", ASCENDING)], unique=True, name="idx_genres_name"),
        IndexModel([("slug", ASCENDING)], unique=True, name="idx_genres_slug"),
    ])
    await db.playlists.create_indexes([
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_playlists_user"),
    ])
    await db.favorites.create_indexes([
        IndexModel([("user_id", ASCENDING), ("song_id", ASCENDING)], unique=True, name="idx_favorites_unique"),
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_favorites_user"),
    ])
    await db.listening_history.create_indexes([
        IndexModel([("user_id", ASCENDING), ("played_at", DESCENDING)], name="idx_history_user_time"),
    ])
    await db.password_reset_tokens.create_indexes([
        IndexModel([("token_hash", ASCENDING)], unique=True, name="idx_reset_token_hash"),
        IndexModel([("expires_at", ASCENDING)], expireAfterSeconds=0, name="idx_reset_ttl"),
    ])
    await db.admin_activity_logs.create_indexes([
        IndexModel([("created_at", DESCENDING)], name="idx_audit_created_at"),
        IndexModel([("admin_id", ASCENDING)], name="idx_audit_admin_id"),
    ])
