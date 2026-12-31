from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.deps import get_current_user
from app.db.mongodb import get_db, parse_object_id
from app.services.gdrive import drive_service

router = APIRouter(tags=["Media Streaming"])


@router.get("/api/songs/{song_id}/stream")
async def stream_song(
    song_id: str,
    request: Request,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db),
):
    """Stream actual audio from private Google Drive for authenticated users ONLY.

    Supports HTTP Range requests (206 Partial Content / 416 Range Not Satisfiable)
    for seamless seeking without buffering the entire file in memory.
    """
    oid = parse_object_id(song_id, "song_id")
    song = await db.songs.find_one({"_id": oid})
    if not song:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Song not found.",
        )
    if not song.get("is_active", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This song is currently unavailable for streaming.",
        )

    drive_file_id = song.get("audio_drive_file_id")
    if not drive_file_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No audio file is attached to this song.",
        )

    range_header = request.headers.get("range")
    chunk_iter, status_code, headers = await drive_service.stream_audio(
        file_id=drive_file_id,
        range_header=range_header,
    )

    # Record play count & listening history only on initial play request (no Range or start=0)
    if not range_header or range_header.strip().startswith("bytes=0-"):
        now = datetime.now(timezone.utc)
        await db.songs.update_one({"_id": oid}, {"$inc": {"play_count": 1}})
        await db.listening_history.insert_one({
            "user_id": current_user["_id"],
            "song_id": str(oid),
            "played_at": now,
        })

    return StreamingResponse(
        chunk_iter,
        status_code=status_code,
        headers=headers,
        media_type=headers.get("Content-Type", "audio/mpeg"),
    )


@router.get("/api/public/media/{file_id}")
async def serve_public_image(file_id: str):
    """Proxy album cover / artist image assets from private Google Drive.

    Strictly validates that the Drive file MIME type is an allowed image (JPEG/PNG/WebP)
    so audio files can NEVER be accessed through this public endpoint.
    """
    if not file_id or len(file_id) > 128:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file ID.")
    chunk_iter, headers = await drive_service.stream_image(file_id)
    return StreamingResponse(
        chunk_iter,
        status_code=status.HTTP_200_OK,
        headers=headers,
        media_type=headers.get("Content-Type", "image/jpeg"),
    )
