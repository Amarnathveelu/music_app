import logging
from datetime import datetime, timezone
from typing import Dict

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.db.mongodb import serialize_doc
from app.services.gdrive import drive_service

logger = logging.getLogger(__name__)


async def sync_collection_to_drive(db: AsyncIOMotorDatabase, collection_name: str, filename: str) -> Dict:
    docs = await db[collection_name].find({}).to_list(length=5000)
    serialized = [serialize_doc(doc) for doc in docs]
    payload = {
        "collection": collection_name,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "count": len(serialized),
        "items": serialized,
    }
    return drive_service.sync_metadata_to_drive(filename, payload)


async def sync_all_metadata_to_drive(db: AsyncIOMotorDatabase) -> Dict:
    """Export MongoDB catalogue collections into Google Drive METADATA/*.json files."""
    if not drive_service.is_configured():
        return {
            "synced": False,
            "reason": "Google Drive is not configured.",
            "files": {},
        }
    targets = {
        "songs": "songs.json",
        "albums": "albums.json",
        "artists": "artists.json",
        "genres": "genres.json",
    }
    results = {}
    for col, fname in targets.items():
        try:
            meta = await sync_collection_to_drive(db, col, fname)
            results[fname] = {"ok": True, "drive_file_id": meta.get("id")}
        except Exception as exc:
            logger.warning("Failed to sync %s to Drive: %s", fname, exc)
            results[fname] = {"ok": False, "error": str(exc)}
    return {
        "synced": all(v.get("ok") for v in results.values()),
        "synced_at": datetime.now(timezone.utc).isoformat(),
        "files": results,
    }


async def safe_sync_collection(db: AsyncIOMotorDatabase, collection_name: str, filename: str) -> None:
    """Best-effort Drive JSON sync after admin writes (never blocks DB write success)."""
    if not drive_service.is_configured():
        return
    try:
        await sync_collection_to_drive(db, collection_name, filename)
    except Exception as exc:
        logger.warning("Background metadata sync failed for %s: %s", filename, exc)
