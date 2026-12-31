import base64
import io
import json
import logging
import re
from typing import Any, AsyncIterator, Dict, Optional, Tuple

import httpx
from fastapi import HTTPException, status
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaIoBaseUpload

from app.core.config import get_settings

logger = logging.getLogger(__name__)

DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive"]
FOLDER_MIME = "application/vnd.google-apps.folder"
STREAM_CHUNK_SIZE = 256 * 1024  # 256 KB streaming chunks

ALLOWED_AUDIO_MIME_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/flac",
    "audio/ogg",
    "audio/mp4",
    "audio/aac",
}

ALLOWED_IMAGE_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

LANGUAGE_FOLDER_MAP = {
    "tamil": "TAMIL",
    "english": "ENGLISH",
    "hindi": "HINDI",
}

RANGE_HEADER_RE = re.compile(r"^bytes=(\d*)-(\d*)$")


def parse_byte_range(range_header: Optional[str], total_size: int) -> Optional[Tuple[int, int]]:
    """Parse an HTTP Range header (bytes=start-end).

    Returns:
      - None if no Range header was provided.
      - (start, end) inclusive tuple if valid.
    Raises:
      - HTTPException(416) if the range is invalid or unsatisfiable.
    """
    if not range_header:
        return None
    range_header = range_header.strip()
    match = RANGE_HEADER_RE.match(range_header)
    if not match or total_size <= 0:
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Requested range is not satisfiable.",
            headers={"Content-Range": f"bytes */{total_size}"},
        )
    start_str, end_str = match.groups()
    if start_str == "" and end_str == "":
        raise HTTPException(
            status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
            detail="Requested range is not satisfiable.",
            headers={"Content-Range": f"bytes */{total_size}"},
        )
    if start_str == "":
        # Suffix range: bytes=-N
        length = int(end_str)
        if length <= 0:
            raise HTTPException(
                status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
                detail="Requested range is not satisfiable.",
                headers={"Content-Range": f"bytes */{total_size}"},
            )
        start = max(0, total_size - length)
        end = total_size - 1
    else:
        start = int(start_str)
        end = int(end_str) if end_str != "" else total_size - 1
        if start >= total_size or start > end:
            raise HTTPException(
                status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
                detail="Requested range is not satisfiable.",
                headers={"Content-Range": f"bytes */{total_size}"},
            )
        end = min(end, total_size - 1)
    return start, end


class GoogleDriveService:
    """Private Google Drive API v3 storage service using a Service Account.

    Never exposes credentials or permanent public file URLs to the frontend.
    Streams audio via Drive's alt=media endpoint with HTTP Range forwarding.
    """

    def __init__(self) -> None:
        self._credentials: Optional[service_account.Credentials] = None
        self._service: Any = None
        self._folder_cache: Dict[str, str] = {}

    def is_configured(self) -> bool:
        settings = get_settings()
        has_creds = bool(settings.GOOGLE_APPLICATION_CREDENTIALS or settings.GOOGLE_SERVICE_ACCOUNT_JSON_B64)
        return has_creds and bool(settings.GDRIVE_ROOT_FOLDER_ID)

    def _load_credentials(self) -> service_account.Credentials:
        if self._credentials is not None:
            return self._credentials
        settings = get_settings()
        try:
            if settings.GOOGLE_SERVICE_ACCOUNT_JSON_B64:
                raw = base64.b64decode(settings.GOOGLE_SERVICE_ACCOUNT_JSON_B64).decode("utf-8")
                info = json.loads(raw)
                self._credentials = service_account.Credentials.from_service_account_info(
                    info, scopes=DRIVE_SCOPES
                )
            elif settings.GOOGLE_APPLICATION_CREDENTIALS:
                self._credentials = service_account.Credentials.from_service_account_file(
                    settings.GOOGLE_APPLICATION_CREDENTIALS, scopes=DRIVE_SCOPES
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Google Drive credentials are not configured on the server.",
                )
            return self._credentials
        except HTTPException:
            raise
        except Exception as exc:
            logger.error("Failed to load Google Service Account credentials: %s", exc)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Failed to initialize Google Drive credentials.",
            )

    def _get_service(self) -> Any:
        if self._service is None:
            creds = self._load_credentials()
            self._service = build("drive", "v3", credentials=creds, cache_discovery=False)
        return self._service

    def _get_access_token(self) -> str:
        creds = self._load_credentials()
        if not creds.valid or not creds.token:
            creds.refresh(GoogleAuthRequest())
        return creds.token

    def _handle_drive_error(self, exc: HttpError, action: str) -> HTTPException:
        status_code = getattr(exc.resp, "status", 500)
        logger.error("Google Drive API error during %s (status=%s): %s", action, status_code, exc)
        if status_code == 404:
            return HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Requested media file was not found in Google Drive.",
            )
        if status_code in (403, 429):
            return HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Google Drive quota or rate limit reached. Please try again shortly.",
            )
        return HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Google Drive storage error during {action}.",
        )

    def _get_or_create_folder(self, name: str, parent_id: str) -> str:
        cache_key = f"{parent_id}/{name}"
        if cache_key in self._folder_cache:
            return self._folder_cache[cache_key]
        service = self._get_service()
        safe_name = name.replace("'", "\\'")
        query = (
            f"name = '{safe_name}' and '{parent_id}' in parents "
            f"and mimeType = '{FOLDER_MIME}' and trashed = false"
        )
        try:
            res = service.files().list(
                q=query,
                fields="files(id, name)",
                pageSize=1,
                supportsAllDrives=True,
                includeItemsFromAllDrives=True,
            ).execute()
            files = res.get("files", [])
            if files:
                folder_id = files[0]["id"]
            else:
                meta = {
                    "name": name,
                    "mimeType": FOLDER_MIME,
                    "parents": [parent_id],
                }
                created = service.files().create(
                    body=meta, fields="id", supportsAllDrives=True
                ).execute()
                folder_id = created["id"]
            self._folder_cache[cache_key] = folder_id
            return folder_id
        except HttpError as exc:
            raise self._handle_drive_error(exc, f"folder lookup ({name})")

    def ensure_folder_structure(self) -> Dict[str, str]:
        """Ensure private MUSIC_STREAMING_STORAGE subfolder layout exists."""
        settings = get_settings()
        root_id = settings.GDRIVE_ROOT_FOLDER_ID
        if not root_id:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GDRIVE_ROOT_FOLDER_ID is not configured.",
            )
        audio_id = self._get_or_create_folder("AUDIO", root_id)
        folders = {
            "ROOT": root_id,
            "AUDIO": audio_id,
            "AUDIO/TAMIL": self._get_or_create_folder("TAMIL", audio_id),
            "AUDIO/ENGLISH": self._get_or_create_folder("ENGLISH", audio_id),
            "AUDIO/HINDI": self._get_or_create_folder("HINDI", audio_id),
            "AUDIO/OTHER": self._get_or_create_folder("OTHER", audio_id),
            "ALBUM_COVERS": self._get_or_create_folder("ALBUM_COVERS", root_id),
            "ARTIST_IMAGES": self._get_or_create_folder("ARTIST_IMAGES", root_id),
            "PLAYLIST_COVERS": self._get_or_create_folder("PLAYLIST_COVERS", root_id),
            "METADATA": self._get_or_create_folder("METADATA", root_id),
            "BACKUPS": self._get_or_create_folder("BACKUPS", root_id),
        }
        return folders

    def _upload_bytes(
        self,
        data: bytes,
        filename: str,
        mime_type: str,
        folder_id: str,
    ) -> Dict[str, Any]:
        service = self._get_service()
        media = MediaIoBaseUpload(io.BytesIO(data), mimetype=mime_type, resumable=len(data) > 5 * 1024 * 1024)
        body = {"name": filename, "parents": [folder_id]}
        try:
            uploaded = service.files().create(
                body=body,
                media_body=media,
                fields="id, name, mimeType, size, createdTime",
                supportsAllDrives=True,
            ).execute()
            return uploaded
        except HttpError as exc:
            raise self._handle_drive_error(exc, f"file upload ({filename})")

    def upload_audio(
        self,
        data: bytes,
        filename: str,
        mime_type: str,
        language: str = "OTHER",
    ) -> Dict[str, Any]:
        if mime_type not in ALLOWED_AUDIO_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported audio format. Allowed types: MP3, WAV, FLAC, OGG, M4A, AAC.",
            )
        folders = self.ensure_folder_structure()
        subfolder = LANGUAGE_FOLDER_MAP.get(language.strip().lower(), "OTHER")
        folder_id = folders[f"AUDIO/{subfolder}"]
        return self._upload_bytes(data, filename, mime_type, folder_id)

    def upload_album_cover(self, data: bytes, filename: str, mime_type: str) -> Dict[str, Any]:
        if mime_type not in ALLOWED_IMAGE_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Allowed types: JPEG, PNG, WebP.",
            )
        folders = self.ensure_folder_structure()
        return self._upload_bytes(data, filename, mime_type, folders["ALBUM_COVERS"])

    def upload_artist_image(self, data: bytes, filename: str, mime_type: str) -> Dict[str, Any]:
        if mime_type not in ALLOWED_IMAGE_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Allowed types: JPEG, PNG, WebP.",
            )
        folders = self.ensure_folder_structure()
        return self._upload_bytes(data, filename, mime_type, folders["ARTIST_IMAGES"])

    def get_file_metadata(self, file_id: str) -> Dict[str, Any]:
        service = self._get_service()
        try:
            meta = service.files().get(
                fileId=file_id,
                fields="id, name, mimeType, size, modifiedTime, trashed",
                supportsAllDrives=True,
            ).execute()
            if meta.get("trashed"):
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Media file is no longer available.",
                )
            return meta
        except HttpError as exc:
            raise self._handle_drive_error(exc, "get_file_metadata")

    def update_file(
        self,
        file_id: str,
        data: bytes,
        mime_type: str,
        new_name: Optional[str] = None,
    ) -> Dict[str, Any]:
        service = self._get_service()
        media = MediaIoBaseUpload(io.BytesIO(data), mimetype=mime_type, resumable=False)
        body = {"name": new_name} if new_name else {}
        try:
            return service.files().update(
                fileId=file_id,
                body=body,
                media_body=media,
                fields="id, name, mimeType, size, modifiedTime",
                supportsAllDrives=True,
            ).execute()
        except HttpError as exc:
            raise self._handle_drive_error(exc, "update_file")

    def delete_file(self, file_id: str) -> bool:
        service = self._get_service()
        try:
            service.files().delete(fileId=file_id, supportsAllDrives=True).execute()
            return True
        except HttpError as exc:
            if getattr(exc.resp, "status", 0) == 404:
                return False
            raise self._handle_drive_error(exc, "delete_file")

    def sync_metadata_to_drive(self, filename: str, payload: Any) -> Dict[str, Any]:
        """Create or update a JSON export file inside METADATA/ on Google Drive."""
        folders = self.ensure_folder_structure()
        metadata_folder_id = folders["METADATA"]
        service = self._get_service()
        encoded = json.dumps(payload, indent=2, default=str).encode("utf-8")
        safe_name = filename.replace("'", "\\'")
        query = (
            f"name = '{safe_name}' and '{metadata_folder_id}' in parents and trashed = false"
        )
        try:
            res = service.files().list(
                q=query,
                fields="files(id, name)",
                pageSize=1,
                supportsAllDrives=True,
                includeItemsFromAllDrives=True,
            ).execute()
            files = res.get("files", [])
            if files:
                return self.update_file(files[0]["id"], encoded, "application/json", filename)
            return self._upload_bytes(encoded, filename, "application/json", metadata_folder_id)
        except HttpError as exc:
            raise self._handle_drive_error(exc, f"sync_metadata_to_drive ({filename})")

    async def stream_audio(
        self,
        file_id: str,
        range_header: Optional[str] = None,
    ) -> Tuple[AsyncIterator[bytes], int, Dict[str, str]]:
        """Stream an audio file from private Google Drive with HTTP Range support.

        Returns (chunk_iterator, status_code, response_headers).
        Does NOT load the entire audio file into memory.
        """
        meta = self.get_file_metadata(file_id)
        total_size = int(meta.get("size") or 0)
        mime_type = meta.get("mimeType") or "audio/mpeg"
        if mime_type not in ALLOWED_AUDIO_MIME_TYPES:
            # Normalize generic binary stream if uploaded without specific audio MIME
            if mime_type == "application/octet-stream":
                mime_type = "audio/mpeg"

        byte_range = parse_byte_range(range_header, total_size) if total_size > 0 else None
        access_token = self._get_access_token()
        url = f"https://www.googleapis.com/drive/v3/files/{file_id}?alt=media&supportsAllDrives=true"

        upstream_headers = {"Authorization": f"Bearer {access_token}"}
        response_headers: Dict[str, str] = {
            "Accept-Ranges": "bytes",
            "Content-Type": mime_type,
            "Cache-Control": "private, max-age=0, must-revalidate",
            "X-Content-Type-Options": "nosniff",
        }
        status_code = status.HTTP_200_OK

        if byte_range is not None:
            start, end = byte_range
            upstream_headers["Range"] = f"bytes={start}-{end}"
            response_headers["Content-Range"] = f"bytes {start}-{end}/{total_size}"
            response_headers["Content-Length"] = str(end - start + 1)
            status_code = status.HTTP_206_PARTIAL_CONTENT
        elif total_size > 0:
            response_headers["Content-Length"] = str(total_size)

        async def iter_chunks() -> AsyncIterator[bytes]:
            timeout = httpx.Timeout(connect=15.0, read=60.0, write=15.0, pool=15.0)
            async with httpx.AsyncClient(timeout=timeout) as client:
                async with client.stream("GET", url, headers=upstream_headers) as resp:
                    if resp.status_code in (403, 429):
                        logger.error("Drive stream rate/quota limit for file %s: %s", file_id, resp.status_code)
                        return
                    if resp.status_code == 404:
                        logger.error("Drive stream file not found: %s", file_id)
                        return
                    if resp.status_code not in (200, 206):
                        logger.error("Unexpected Drive stream status %s for %s", resp.status_code, file_id)
                        return
                    async for chunk in resp.aiter_bytes(chunk_size=STREAM_CHUNK_SIZE):
                        yield chunk

        return iter_chunks(), status_code, response_headers

    async def stream_image(self, file_id: str) -> Tuple[AsyncIterator[bytes], Dict[str, str]]:
        """Stream album cover / artist image bytes from private Google Drive."""
        meta = self.get_file_metadata(file_id)
        mime_type = meta.get("mimeType") or "image/jpeg"
        if mime_type not in ALLOWED_IMAGE_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Requested file is not an allowed image asset.",
            )
        access_token = self._get_access_token()
        url = f"https://www.googleapis.com/drive/v3/files/{file_id}?alt=media&supportsAllDrives=true"
        headers = {"Authorization": f"Bearer {access_token}"}
        response_headers = {
            "Content-Type": mime_type,
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff",
        }
        if meta.get("size"):
            response_headers["Content-Length"] = str(meta["size"])

        async def iter_chunks() -> AsyncIterator[bytes]:
            timeout = httpx.Timeout(connect=10.0, read=30.0, write=10.0, pool=10.0)
            async with httpx.AsyncClient(timeout=timeout) as client:
                async with client.stream("GET", url, headers=headers) as resp:
                    if resp.status_code != 200:
                        return
                    async for chunk in resp.aiter_bytes(chunk_size=65536):
                        yield chunk

        return iter_chunks(), response_headers

    def check_connection(self) -> Dict[str, Any]:
        """Test connectivity to the configured private Google Drive root folder."""
        if not self.is_configured():
            return {
                "connected": False,
                "configured": False,
                "message": "Google Drive credentials or GDRIVE_ROOT_FOLDER_ID not configured.",
            }
        try:
            settings = get_settings()
            service = self._get_service()
            folder = service.files().get(
                fileId=settings.GDRIVE_ROOT_FOLDER_ID,
                fields="id, name, mimeType",
                supportsAllDrives=True,
            ).execute()
            return {
                "connected": True,
                "configured": True,
                "root_folder_name": folder.get("name"),
                "root_folder_id": folder.get("id"),
                "message": "Successfully connected to Google Drive storage.",
            }
        except HTTPException as exc:
            return {
                "connected": False,
                "configured": True,
                "message": exc.detail,
            }
        except Exception as exc:
            logger.error("Drive connection test failed: %s", exc)
            return {
                "connected": False,
                "configured": True,
                "message": "Unable to access the configured Google Drive folder. Verify Service Account sharing.",
            }


drive_service = GoogleDriveService()
