import re
from typing import Any, Dict, List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db.mongodb import get_db, parse_object_id, serialize_doc

router = APIRouter(prefix="/api/public", tags=["Public Catalogue"])


def _safe_regex(term: str) -> dict:
    return {"$regex": re.escape(term.strip()), "$options": "i"}


async def _enrich_songs(db: AsyncIOMotorDatabase, songs: List[dict]) -> List[dict]:
    """Attach artist names, album title/cover, and genre names to song documents."""
    if not songs:
        return []
    artist_oids = set()
    album_oids = set()
    genre_oids = set()
    for s in songs:
        for aid in s.get("artist_ids", []):
            if ObjectId.is_valid(str(aid)):
                artist_oids.add(ObjectId(str(aid)))
        if s.get("album_id") and ObjectId.is_valid(str(s["album_id"])):
            album_oids.add(ObjectId(str(s["album_id"])))
        for gid in s.get("genre_ids", []):
            if ObjectId.is_valid(str(gid)):
                genre_oids.add(ObjectId(str(gid)))

    artists_map: Dict[str, dict] = {}
    if artist_oids:
        async for a in db.artists.find({"_id": {"$in": list(artist_oids)}}, {"name": 1, "profile_image_drive_id": 1}):
            artists_map[str(a["_id"])] = serialize_doc(a)

    albums_map: Dict[str, dict] = {}
    if album_oids:
        async for al in db.albums.find({"_id": {"$in": list(album_oids)}}, {"title": 1, "cover_drive_file_id": 1}):
            albums_map[str(al["_id"])] = serialize_doc(al)

    genres_map: Dict[str, dict] = {}
    if genre_oids:
        async for g in db.genres.find({"_id": {"$in": list(genre_oids)}}, {"name": 1, "slug": 1, "color": 1}):
            genres_map[str(g["_id"])] = serialize_doc(g)

    enriched = []
    for s in songs:
        item = serialize_doc(s)
        # Never expose raw private Drive audio file ID to unauthenticated public callers
        item.pop("audio_drive_file_id", None)
        item["artists"] = [artists_map[str(aid)] for aid in item.get("artist_ids", []) if str(aid) in artists_map]
        album_info = albums_map.get(str(item.get("album_id", "")))
        item["album"] = album_info
        if not item.get("cover_drive_file_id") and album_info:
            item["cover_drive_file_id"] = album_info.get("cover_drive_file_id")
        item["genres"] = [genres_map[str(gid)] for gid in item.get("genre_ids", []) if str(gid) in genres_map]
        enriched.append(item)
    return enriched


async def _enrich_albums(db: AsyncIOMotorDatabase, albums: List[dict]) -> List[dict]:
    if not albums:
        return []
    artist_oids = set()
    genre_oids = set()
    for al in albums:
        for aid in al.get("artist_ids", []):
            if ObjectId.is_valid(str(aid)):
                artist_oids.add(ObjectId(str(aid)))
        for gid in al.get("genre_ids", []):
            if ObjectId.is_valid(str(gid)):
                genre_oids.add(ObjectId(str(gid)))

    artists_map: Dict[str, dict] = {}
    if artist_oids:
        async for a in db.artists.find({"_id": {"$in": list(artist_oids)}}, {"name": 1, "profile_image_drive_id": 1}):
            artists_map[str(a["_id"])] = serialize_doc(a)

    genres_map: Dict[str, dict] = {}
    if genre_oids:
        async for g in db.genres.find({"_id": {"$in": list(genre_oids)}}, {"name": 1, "slug": 1, "color": 1}):
            genres_map[str(g["_id"])] = serialize_doc(g)

    enriched = []
    for al in albums:
        item = serialize_doc(al)
        item["artists"] = [artists_map[str(aid)] for aid in item.get("artist_ids", []) if str(aid) in artists_map]
        item["genres"] = [genres_map[str(gid)] for gid in item.get("genre_ids", []) if str(gid) in genres_map]
        enriched.append(item)
    return enriched


@router.get("/songs")
async def list_public_songs(
    q: Optional[str] = Query(None, max_length=120),
    genre_id: Optional[str] = None,
    language: Optional[str] = None,
    artist_id: Optional[str] = None,
    album_id: Optional[str] = None,
    sort: str = Query("newest", pattern="^(newest|popular|title)$"),
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {"is_active": True}
    if q and q.strip():
        query["$or"] = [
            {"title": _safe_regex(q)},
            {"language": _safe_regex(q)},
            {"description": _safe_regex(q)},
        ]
    if genre_id:
        query["genre_ids"] = genre_id
    if language:
        query["language"] = _safe_regex(language)
    if artist_id:
        query["artist_ids"] = artist_id
    if album_id:
        query["album_id"] = album_id

    sort_spec = {
        "newest": [("created_at", -1)],
        "popular": [("play_count", -1), ("created_at", -1)],
        "title": [("title", 1)],
    }[sort]

    skip = (page - 1) * limit
    total = await db.songs.count_documents(query)
    docs = await db.songs.find(query).sort(sort_spec).skip(skip).limit(limit).to_list(length=limit)
    items = await _enrich_songs(db, docs)
    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit if total else 0,
    }


@router.get("/songs/{song_id}")
async def get_public_song(
    song_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(song_id, "song_id")
    doc = await db.songs.find_one({"_id": oid, "is_active": True})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Song not found.")
    enriched = await _enrich_songs(db, [doc])
    return enriched[0]


@router.get("/albums")
async def list_public_albums(
    q: Optional[str] = Query(None, max_length=120),
    genre_id: Optional[str] = None,
    language: Optional[str] = None,
    artist_id: Optional[str] = None,
    sort: str = Query("newest", pattern="^(newest|title|release)$"),
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {"is_published": True}
    if q and q.strip():
        query["$or"] = [
            {"title": _safe_regex(q)},
            {"description": _safe_regex(q)},
        ]
    if genre_id:
        query["genre_ids"] = genre_id
    if language:
        query["language"] = _safe_regex(language)
    if artist_id:
        query["artist_ids"] = artist_id

    sort_spec = {
        "newest": [("created_at", -1)],
        "release": [("release_date", -1), ("created_at", -1)],
        "title": [("title", 1)],
    }[sort]

    skip = (page - 1) * limit
    total = await db.albums.count_documents(query)
    docs = await db.albums.find(query).sort(sort_spec).skip(skip).limit(limit).to_list(length=limit)
    items = await _enrich_albums(db, docs)
    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit if total else 0,
    }


@router.get("/albums/{album_id}")
async def get_public_album(
    album_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(album_id, "album_id")
    album = await db.albums.find_one({"_id": oid, "is_published": True})
    if not album:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Album not found.")
    enriched_album = (await _enrich_albums(db, [album]))[0]
    track_docs = await db.songs.find(
        {"album_id": str(oid), "is_active": True}
    ).sort([("created_at", 1)]).to_list(length=200)
    enriched_album["tracks"] = await _enrich_songs(db, track_docs)
    return enriched_album


@router.get("/artists")
async def list_public_artists(
    q: Optional[str] = Query(None, max_length=120),
    featured: Optional[bool] = None,
    language: Optional[str] = None,
    genre: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=100),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    query: Dict[str, Any] = {}
    if q and q.strip():
        query["$or"] = [{"name": _safe_regex(q)}, {"bio": _safe_regex(q)}]
    if featured is not None:
        query["is_featured"] = featured
    if language:
        query["languages"] = _safe_regex(language)
    if genre:
        query["genres"] = _safe_regex(genre)

    skip = (page - 1) * limit
    total = await db.artists.count_documents(query)
    docs = await db.artists.find(query).sort([("is_featured", -1), ("name", 1)]).skip(skip).limit(limit).to_list(length=limit)
    return {
        "items": [serialize_doc(d) for d in docs],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit if total else 0,
    }


@router.get("/artists/{artist_id}")
async def get_public_artist(
    artist_id: str,
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    oid = parse_object_id(artist_id, "artist_id")
    artist = await db.artists.find_one({"_id": oid})
    if not artist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artist not found.")
    data = serialize_doc(artist)

    albums_raw = await db.albums.find(
        {"artist_ids": str(oid), "is_published": True}
    ).sort([("release_date", -1)]).to_list(length=50)
    data["albums"] = await _enrich_albums(db, albums_raw)

    songs_raw = await db.songs.find(
        {"artist_ids": str(oid), "is_active": True}
    ).sort([("play_count", -1), ("created_at", -1)]).limit(25).to_list(length=25)
    data["popular_songs"] = await _enrich_songs(db, songs_raw)

    related_query: Dict[str, Any] = {"_id": {"$ne": oid}}
    if artist.get("genres"):
        related_query["genres"] = {"$in": artist["genres"]}
    related_raw = await db.artists.find(related_query).limit(6).to_list(length=6)
    data["related_artists"] = [serialize_doc(r) for r in related_raw]
    return data


@router.get("/genres")
async def list_public_genres(db: AsyncIOMotorDatabase = Depends(get_db)):
    docs = await db.genres.find({}).sort([("name", 1)]).to_list(length=100)
    return {"items": [serialize_doc(d) for d in docs]}


@router.get("/search")
async def global_search(
    q: str = Query(..., min_length=1, max_length=120),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    regex = _safe_regex(q)
    songs_raw = await db.songs.find(
        {"is_active": True, "$or": [{"title": regex}, {"language": regex}]}
    ).limit(12).to_list(length=12)
    albums_raw = await db.albums.find(
        {"is_published": True, "$or": [{"title": regex}, {"language": regex}]}
    ).limit(12).to_list(length=12)
    artists_raw = await db.artists.find(
        {"$or": [{"name": regex}, {"bio": regex}]}
    ).limit(12).to_list(length=12)

    return {
        "query": q,
        "songs": await _enrich_songs(db, songs_raw),
        "albums": await _enrich_albums(db, albums_raw),
        "artists": [serialize_doc(a) for a in artists_raw],
    }
