import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.config import get_settings
from app.core.deps import require_admin, verify_csrf
from app.db.mongodb import get_db, parse_object_id, serialize_doc
from app.models.schemas import (
    AdminUserUpdate,
    AlbumCreate,
    AlbumUpdate,
    ArtistCreate,
    ArtistUpdate,
    GenreCreate,
    GenreUpdate,
    SongCreate,
    SongUpdate,
)
from app.services.audit import log_admin_activity
from app.services.gdrive import ALLOWED_AUDIO_MIME_TYPES, ALLOWED_IMAGE_MIME_TYPES, drive_service
from app.services.metadata_sync import safe_sync_collection, sync_all_metadata_to_drive

router = APIRouter(
    prefix="/api/admin",
    tags=["Admin Management"],
    dependencies=[Depends(require_admin), Depends(verify_csrf)],
)


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().strip()).strip("-")


# ------------------------------------------------------------------
# Dashboard Overview
# ------------------------------------------------------------------
@router.get("/dashboard")
async def admin_dashboard(db: AsyncIOMotorDatabase = Depends(get_db)):
    total_users = await db.users.count_documents({})
    total_songs = await db.songs.count_documents({})
    total_albums = await db.albums.count_documents({})
    total_artists = await db.artists.count_documents({})
    total_genres = await db.genres.count_documents({})
    total_playlists = await db.playlists.count_documents({})

    # Aggregate total audio storage size
    size_agg = await db.songs.aggregate([
        {"$group": {"_id": None, "total_bytes": {"$sum": {"$ifNull": ["$audio_size_bytes", 0]}}, "total_plays": {"$sum": {"$ifNull": ["$play_count", 0]}}}}
    ]).to_list(length=1)
    storage_bytes = size_agg[0]["total_bytes"] if size_agg else 0
    total_plays = size_agg[0]["total_plays"] if size_agg else 0

    recent_songs = [serialize_doc(s) for s in await db.songs.find({}).sort([("created_at", -1)]).limit(6).to_list(length=6)]
    recent_albums = [serialize_doc(a) for a in await db.albums.find({}).sort([("created_at", -1)]).limit(6).to_list(length=6)]
    recent_activities = [serialize_doc(l) for l in await db.admin_activity_logs.find({}).sort([("created_at", -1)]).limit(12).to_list(length=12)]

    # Songs grouped by language for analytics chart
    lang_agg = await db.songs.aggregate([
        {"$group": {"_id": "$language", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ]).to_list(length=12)
    songs_by_language = [{"language": x["_id"] or "Other", "count": x["count"]} for x in lang_agg]

    return {
        "stats": {
            "total_users": total_users,
            "total_songs": total_songs,
            "total_albums": total_albums,
            "total_artists": total_artists,
            "total_genres": total_genres,
            "total_playlists": total_playlists,
            "total_plays": total_plays,
            "storage_bytes": storage_bytes,
            "drive_configured": drive_service.is_configured(),
        },
        "songs_by_language": songs_by_language,
        "recent_songs": recent_songs,
        "recent_albums": recent_albums,
        "recent_activities": recent_activities,
    }


# ------------------------------------------------------------------
# File Uploads (Google Drive)
# ------------------------------------------------------------------
@router.post("/upload/audio")
async def upload_audio_file(
    file: UploadFile = File(...),
    language: str = Form("OTHER"),
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    settings = get_settings()
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_AUDIO_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid audio file type. Supported: MP3, WAV, FLAC, OGG, M4A, AAC.",
        )
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(data) > settings.max_audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio file exceeds the {settings.MAX_AUDIO_UPLOAD_MB}MB limit.",
        )

    uploaded = drive_service.upload_audio(
        data=data,
        filename=file.filename or "track.mp3",
        mime_type=content_type,
        language=language,
    )
    await log_admin_activity(
        db, admin_user, "upload_audio", "drive_file", uploaded.get("id"),
        {"filename": file.filename, "language": language, "size_bytes": len(data)},
    )
    return {
        "drive_file_id": uploaded.get("id"),
        "name": uploaded.get("name"),
        "mime_type": content_type,
        "size_bytes": int(uploaded.get("size") or len(data)),
    }


@router.post("/upload/image")
async def upload_image_file(
    file: UploadFile = File(...),
    kind: str = Form("album_cover"),
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    settings = get_settings()
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file type. Supported: JPEG, PNG, WebP.",
        )
    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")
    if len(data) > settings.max_image_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the {settings.MAX_IMAGE_UPLOAD_MB}MB limit.",
        )

    if kind == "artist_image":
        uploaded = drive_service.upload_artist_image(data, file.filename or "artist.jpg", content_type)
    else:
        uploaded = drive_service.upload_album_cover(data, file.filename or "cover.jpg", content_type)

    await log_admin_activity(
        db, admin_user, "upload_image", "drive_file", uploaded.get("id"),
        {"filename": file.filename, "kind": kind, "size_bytes": len(data)},
    )
    return {
        "drive_file_id": uploaded.get("id"),
        "name": uploaded.get("name"),
        "mime_type": content_type,
        "size_bytes": int(uploaded.get("size") or len(data)),
    }


# ------------------------------------------------------------------
# Songs CRUD
# ------------------------------------------------------------------
@router.get("/songs")
async def admin_list_songs(
    q: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if q and q.strip():
        query["title"] = {"$regex": re.escape(q.strip()), "$options": "i"}
    total = await db.songs.count_documents(query)
    docs = await db.songs.find(query).sort([("created_at", -1)]).skip((page - 1) * limit).limit(limit).to_list(length=limit)
    return {"items": [serialize_doc(d) for d in docs], "total": total, "page": page, "limit": limit}


@router.post("/songs", status_code=status.HTTP_201_CREATED)
async def admin_create_song(
    payload: SongCreate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    doc = payload.model_dump()
    doc.update({"play_count": 0, "created_at": now, "updated_at": now})
    res = await db.songs.insert_one(doc)
    song_id = str(res.inserted_id)

    if payload.album_id and parse_object_id(payload.album_id, "album_id"):
        await db.albums.update_one(
            {"_id": parse_object_id(payload.album_id, "album_id")},
            {"$addToSet": {"song_ids": song_id}},
        )

    await log_admin_activity(db, admin_user, "create", "song", song_id, {"title": payload.title})
    bg.add_task(safe_sync_collection, db, "songs", "songs.json")
    doc["_id"] = res.inserted_id
    return serialize_doc(doc)


@router.put("/songs/{song_id}")
async def admin_update_song(
    song_id: str,
    payload: SongUpdate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(song_id, "song_id")
    existing = await db.songs.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Song not found.")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.songs.update_one({"_id": oid}, {"$set": updates})
    updated = await db.songs.find_one({"_id": oid})

    await log_admin_activity(db, admin_user, "update", "song", song_id, {"title": updated.get("title")})
    bg.add_task(safe_sync_collection, db, "songs", "songs.json")
    return serialize_doc(updated)


@router.delete("/songs/{song_id}")
async def admin_delete_song(
    song_id: str,
    bg: BackgroundTasks,
    delete_drive_file: bool = Query(False),
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(song_id, "song_id")
    existing = await db.songs.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Song not found.")

    if delete_drive_file and existing.get("audio_drive_file_id") and drive_service.is_configured():
        drive_service.delete_file(existing["audio_drive_file_id"])

    await db.songs.delete_one({"_id": oid})
    await db.albums.update_many({}, {"$pull": {"song_ids": song_id}})
    await db.playlists.update_many({}, {"$pull": {"song_ids": song_id}})
    await db.favorites.delete_many({"song_id": song_id})

    await log_admin_activity(db, admin_user, "delete", "song", song_id, {"title": existing.get("title")})
    bg.add_task(safe_sync_collection, db, "songs", "songs.json")
    return {"message": "Song deleted successfully."}


# ------------------------------------------------------------------
# Albums CRUD
# ------------------------------------------------------------------
@router.get("/albums")
async def admin_list_albums(db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.albums.find({}).sort([("created_at", -1)]).to_list(length=500)
    return {"items": [serialize_doc(d) for d in docs], "total": len(docs)}


@router.post("/albums", status_code=status.HTTP_201_CREATED)
async def admin_create_album(
    payload: AlbumCreate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    doc = payload.model_dump()
    doc.update({"created_at": now, "updated_at": now})
    res = await db.albums.insert_one(doc)
    album_id = str(res.inserted_id)

    await log_admin_activity(db, admin_user, "create", "album", album_id, {"title": payload.title})
    bg.add_task(safe_sync_collection, db, "albums", "albums.json")
    doc["_id"] = res.inserted_id
    return serialize_doc(doc)


@router.put("/albums/{album_id}")
async def admin_update_album(
    album_id: str,
    payload: AlbumUpdate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(album_id, "album_id")
    existing = await db.albums.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found.")
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.albums.update_one({"_id": oid}, {"$set": updates})
    updated = await db.albums.find_one({"_id": oid})

    await log_admin_activity(db, admin_user, "update", "album", album_id, {"title": updated.get("title")})
    bg.add_task(safe_sync_collection, db, "albums", "albums.json")
    return serialize_doc(updated)


@router.delete("/albums/{album_id}")
async def admin_delete_album(
    album_id: str,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(album_id, "album_id")
    existing = await db.albums.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found.")
    await db.albums.delete_one({"_id": oid})
    await db.songs.update_many({"album_id": album_id}, {"$set": {"album_id": None}})
    await log_admin_activity(db, admin_user, "delete", "album", album_id, {"title": existing.get("title")})
    bg.add_task(safe_sync_collection, db, "albums", "albums.json")
    return {"message": "Album deleted successfully."}


# ------------------------------------------------------------------
# Artists CRUD
# ------------------------------------------------------------------
@router.get("/artists")
async def admin_list_artists(db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.artists.find({}).sort([("name", 1)]).to_list(length=500)
    return {"items": [serialize_doc(d) for d in docs], "total": len(docs)}


@router.post("/artists", status_code=status.HTTP_201_CREATED)
async def admin_create_artist(
    payload: ArtistCreate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    doc = payload.model_dump()
    doc.update({"created_at": now, "updated_at": now})
    res = await db.artists.insert_one(doc)
    artist_id = str(res.inserted_id)

    await log_admin_activity(db, admin_user, "create", "artist", artist_id, {"name": payload.name})
    bg.add_task(safe_sync_collection, db, "artists", "artists.json")
    doc["_id"] = res.inserted_id
    return serialize_doc(doc)


@router.put("/artists/{artist_id}")
async def admin_update_artist(
    artist_id: str,
    payload: ArtistUpdate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(artist_id, "artist_id")
    existing = await db.artists.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist not found.")
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.artists.update_one({"_id": oid}, {"$set": updates})
    updated = await db.artists.find_one({"_id": oid})

    await log_admin_activity(db, admin_user, "update", "artist", artist_id, {"name": updated.get("name")})
    bg.add_task(safe_sync_collection, db, "artists", "artists.json")
    return serialize_doc(updated)


@router.delete("/artists/{artist_id}")
async def admin_delete_artist(
    artist_id: str,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(artist_id, "artist_id")
    existing = await db.artists.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist not found.")
    await db.artists.delete_one({"_id": oid})
    await db.songs.update_many({}, {"$pull": {"artist_ids": artist_id}})
    await db.albums.update_many({}, {"$pull": {"artist_ids": artist_id}})
    await log_admin_activity(db, admin_user, "delete", "artist", artist_id, {"name": existing.get("name")})
    bg.add_task(safe_sync_collection, db, "artists", "artists.json")
    return {"message": "Artist deleted successfully."}


# ------------------------------------------------------------------
# Genres CRUD
# ------------------------------------------------------------------
@router.get("/genres")
async def admin_list_genres(db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.genres.find({}).sort([("name", 1)]).to_list(length=200)
    return {"items": [serialize_doc(d) for d in docs], "total": len(docs)}


@router.post("/genres", status_code=status.HTTP_201_CREATED)
async def admin_create_genre(
    payload: GenreCreate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    slug = _slugify(payload.name)
    if await db.genres.find_one({"slug": slug}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Genre already exists.")
    now = datetime.now(timezone.utc)
    doc = payload.model_dump()
    doc.update({"slug": slug, "created_at": now})
    res = await db.genres.insert_one(doc)
    genre_id = str(res.inserted_id)

    await log_admin_activity(db, admin_user, "create", "genre", genre_id, {"name": payload.name})
    bg.add_task(safe_sync_collection, db, "genres", "genres.json")
    doc["_id"] = res.inserted_id
    return serialize_doc(doc)


@router.put("/genres/{genre_id}")
async def admin_update_genre(
    genre_id: str,
    payload: GenreUpdate,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(genre_id, "genre_id")
    existing = await db.genres.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Genre not found.")
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if "name" in updates:
        updates["slug"] = _slugify(updates["name"])
    await db.genres.update_one({"_id": oid}, {"$set": updates})
    updated = await db.genres.find_one({"_id": oid})

    await log_admin_activity(db, admin_user, "update", "genre", genre_id, {"name": updated.get("name")})
    bg.add_task(safe_sync_collection, db, "genres", "genres.json")
    return serialize_doc(updated)


@router.delete("/genres/{genre_id}")
async def admin_delete_genre(
    genre_id: str,
    bg: BackgroundTasks,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(genre_id, "genre_id")
    existing = await db.genres.find_one({"_id": oid})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Genre not found.")
    await db.genres.delete_one({"_id": oid})
    await db.songs.update_many({}, {"$pull": {"genre_ids": genre_id}})
    await db.albums.update_many({}, {"$pull": {"genre_ids": genre_id}})
    await log_admin_activity(db, admin_user, "delete", "genre", genre_id, {"name": existing.get("name")})
    bg.add_task(safe_sync_collection, db, "genres", "genres.json")
    return {"message": "Genre deleted successfully."}


# ------------------------------------------------------------------
# User Management
# ------------------------------------------------------------------
@router.get("/users")
async def admin_list_users(
    q: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if q and q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"full_name": rx}, {"email": rx}]
    total = await db.users.count_documents(query)
    docs = await db.users.find(query, {"password_hash": 0}).sort([("created_at", -1)]).skip((page - 1) * limit).limit(limit).to_list(length=limit)
    return {"items": [serialize_doc(d) for d in docs], "total": total, "page": page, "limit": limit}


@router.patch("/users/{user_id}")
async def admin_update_user(
    user_id: str,
    payload: AdminUserUpdate,
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(user_id, "user_id")
    existing = await db.users.find_one({"_id": oid}, {"password_hash": 0})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if oid == admin_user["_id"] and payload.is_active is False:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own admin account.")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.users.update_one({"_id": oid}, {"$set": updates})
    updated = await db.users.find_one({"_id": oid}, {"password_hash": 0})
    await log_admin_activity(db, admin_user, "update", "user", user_id, updates)
    return serialize_doc(updated)


# ------------------------------------------------------------------
# Storage Status & Metadata Sync
# ------------------------------------------------------------------
@router.get("/storage/status")
async def admin_storage_status(db: AsyncIOMotorDatabase = Depends(get_db)):
    drive_status = drive_service.check_connection()
    total_songs = await db.songs.count_documents({})
    album_covers = await db.albums.count_documents({"cover_drive_file_id": {"$nin": [None, ""]}})
    artist_images = await db.artists.count_documents({"profile_image_drive_id": {"$nin": [None, ""]}})
    size_agg = await db.songs.aggregate([
        {"$group": {"_id": None, "total_bytes": {"$sum": {"$ifNull": ["$audio_size_bytes", 0]}}}}
    ]).to_list(length=1)
    total_audio_bytes = size_agg[0]["total_bytes"] if size_agg else 0

    return {
        "drive": drive_status,
        "counts": {
            "stored_songs": total_songs,
            "audio_storage_bytes": total_audio_bytes,
            "album_covers": album_covers,
            "artist_images": artist_images,
        },
    }


@router.post("/storage/sync")
async def admin_sync_storage(
    admin_user: dict = Depends(require_admin),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    result = await sync_all_metadata_to_drive(db)
    await log_admin_activity(db, admin_user, "sync", "metadata", None, {"synced": result.get("synced")})
    return result
