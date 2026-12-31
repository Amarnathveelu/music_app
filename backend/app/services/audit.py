from datetime import datetime, timezone
from typing import Any, Dict, Optional

from motor.motor_asyncio import AsyncIOMotorDatabase


async def log_admin_activity(
    db: AsyncIOMotorDatabase,
    admin_user: dict,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    await db.admin_activity_logs.insert_one({
        "admin_id": str(admin_user.get("_id", "")),
        "admin_email": admin_user.get("email", ""),
        "admin_name": admin_user.get("full_name", "Admin"),
        "action": action,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "details": details or {},
        "created_at": datetime.now(timezone.utc),
    })
