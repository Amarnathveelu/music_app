from datetime import datetime, timezone
from typing import List

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.deps import get_current_user, verify_csrf
from app.db.mongodb import get_db, parse_object_id, serialize_doc
from app.models.schemas import (
    PlaylistCreate,
    PlaylistSongPayload,
    PlaylistUpdate,
    UserProfileUpdate,
)
from app.routers.public import _enrich_songs

router = APIRouter(
    prefix="/api/users/me",
    tags=["User Library"],
    dependencies=[Depends(verify_csrf)],
)


async def _fetch_songs_in_order(db: AsyncIOMotorDatabase, song_ids: List[str]) -> List[dict]:
    oids = [ObjectId(sid) for sid in song_ids if ObjectId.is_valid(sid)]
    if not oids:
        return []
    docs = await db.songs.find({"_id": {"$in": oids}, "is_active": True}).to_list(length=len(oids))
    doc_map = {str(d["_id"]): d for d in docs}
    ordered = [doc_map[sid] for sid in song_ids if sid in doc_map]
    return await _enrich_songs(db, ordered)


# ------------------------------------------------------------------
# Profile
# ------------------------------------------------------------------
@router.patch("/profile")
async def update_profile(
    payload: UserProfileUpdate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    updates = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name.strip()
    if updates:
        updates["updated_at"] = datetime.now(timezone.utc)
        await db.users.update_one({"_id": current_user["_id"]}, {"$set": updates})
    updated = await db.users.find_one({"_id": current_user["_id"]}, {"password_hash": 0})
    return {"user": serialize_doc(updated)}


# ------------------------------------------------------------------
# Favorites
# ------------------------------------------------------------------
@router.get("/favorites")
async def list_favorites(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    favs = await db.favorites.find(
        {"user_id": current_user["_id"]}
    ).sort([("created_at", -1)]).to_list(length=500)
    song_ids = [f["song_id"] for f in favs]
    songs = await _fetch_songs_in_order(db, song_ids)
    return {"items": songs, "ids": song_ids, "total": len(songs)}


@router.post("/favorites/{song_id}", status_code=status.HTTP_201_CREATED)
async def add_favorite(
    song_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(song_id, "song_id")
    song = await db.songs.find_one({"_id": oid, "is_active": True})
    if not song:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Song not found.")

    await db.favorites.update_one(
        {"user_id": current_user["_id"], "song_id": str(oid)},
        {"$setOnInsert": {"created_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return {"message": "Added to favorites.", "song_id": str(oid)}


@router.delete("/favorites/{song_id}")
async def remove_favorite(
    song_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    parse_object_id(song_id, "song_id")
    await db.favorites.delete_one({"user_id": current_user["_id"], "song_id": song_id})
    return {"message": "Removed from favorites.", "song_id": song_id}


# ------------------------------------------------------------------
# Playlists
# ------------------------------------------------------------------
@router.get("/playlists")
async def list_playlists(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    docs = await db.playlists.find(
        {"user_id": current_user["_id"]}
    ).sort([("created_at", -1)]).to_list(length=100)
    return {"items": [serialize_doc(d) for d in docs]}


@router.post("/playlists", status_code=status.HTTP_201_CREATED)
async def create_playlist(
    payload: PlaylistCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    doc = {
        "user_id": current_user["_id"],
        "name": payload.name.strip(),
        "description": payload.description.strip(),
        "song_ids": [],
        "created_at": now,
        "updated_at": now,
    }
    res = await db.playlists.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_doc(doc)


@router.get("/playlists/{playlist_id}")
async def get_playlist(
    playlist_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(playlist_id, "playlist_id")
    playlist = await db.playlists.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")
    if playlist["user_id"] != current_user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    data = serialize_doc(playlist)
    data["songs"] = await _fetch_songs_in_order(db, playlist.get("song_ids", []))
    return data


@router.put("/playlists/{playlist_id}")
async def update_playlist(
    playlist_id: str,
    payload: PlaylistUpdate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(playlist_id, "playlist_id")
    playlist = await db.playlists.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")
    if playlist["user_id"] != current_user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    updates = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.description is not None:
        updates["description"] = payload.description.strip()
    if updates:
        updates["updated_at"] = datetime.now(timezone.utc)
        await db.playlists.update_one({"_id": oid}, {"$set": updates})
    updated = await db.playlists.find_one({"_id": oid})
    return serialize_doc(updated)


@router.delete("/playlists/{playlist_id}")
async def delete_playlist(
    playlist_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(playlist_id, "playlist_id")
    playlist = await db.playlists.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")
    if playlist["user_id"] != current_user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    await db.playlists.delete_one({"_id": oid})
    return {"message": "Playlist deleted."}


@router.post("/playlists/{playlist_id}/songs")
async def add_song_to_playlist(
    playlist_id: str,
    payload: PlaylistSongPayload,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(playlist_id, "playlist_id")
    song_oid = parse_object_id(payload.song_id, "song_id")
    playlist = await db.playlists.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")
    if playlist["user_id"] != current_user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    song = await db.songs.find_one({"_id": song_oid, "is_active": True})
    if not song:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Song not found.")

    await db.playlists.update_one(
        {"_id": oid},
        {
            "$addToSet": {"song_ids": str(song_oid)},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
    )
    updated = await db.playlists.find_one({"_id": oid})
    return serialize_doc(updated)


@router.delete("/playlists/{playlist_id}/songs/{song_id}")
async def remove_song_from_playlist(
    playlist_id: str,
    song_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(playlist_id, "playlist_id")
    playlist = await db.playlists.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found.")
    if playlist["user_id"] != current_user["_id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    await db.playlists.update_one(
        {"_id": oid},
        {
            "$pull": {"song_ids": song_id},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
    )
    updated = await db.playlists.find_one({"_id": oid})
    return serialize_doc(updated)


# ------------------------------------------------------------------
# Listening History
# ------------------------------------------------------------------
@router.get("/history")
async def get_listening_history(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    records = await db.listening_history.find(
        {"user_id": current_user["_id"]}
    ).sort([("played_at", -1)]).limit(50).to_list(length=50)

    seen = set()
    ordered_ids: List[str] = []
    for r in records:
        sid = r.get("song_id")
        if sid and sid not in seen:
            seen.add(sid)
            ordered_ids.append(sid)

    songs = await _fetch_songs_in_order(db, ordered_ids)
    return {"items": songs, "total": len(songs)}
