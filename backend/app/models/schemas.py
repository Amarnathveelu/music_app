from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


# ------------------------------------------------------------------
# Authentication Schemas
# ------------------------------------------------------------------
class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("password")
    @classmethod
    def strong_password(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def strong_password(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=80)


class AdminUserUpdate(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(None, pattern="^(user|admin)$")


# ------------------------------------------------------------------
# Playlist Schemas
# ------------------------------------------------------------------
class PlaylistCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str = Field("", max_length=400)


class PlaylistUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=80)
    description: Optional[str] = Field(None, max_length=400)


class PlaylistSongPayload(BaseModel):
    song_id: str = Field(..., min_length=1)


# ------------------------------------------------------------------
# Genre Schemas
# ------------------------------------------------------------------
class GenreCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)
    description: str = Field("", max_length=400)
    image_drive_file_id: Optional[str] = None
    color: str = Field("#8B5CF6", max_length=20)


class GenreUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=60)
    description: Optional[str] = Field(None, max_length=400)
    image_drive_file_id: Optional[str] = None
    color: Optional[str] = Field(None, max_length=20)


# ------------------------------------------------------------------
# Artist Schemas
# ------------------------------------------------------------------
class ArtistCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    bio: str = Field("", max_length=3000)
    profile_image_drive_id: Optional[str] = None
    date_of_birth: Optional[str] = None
    genres: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    is_featured: bool = False


class ArtistUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    bio: Optional[str] = Field(None, max_length=3000)
    profile_image_drive_id: Optional[str] = None
    date_of_birth: Optional[str] = None
    genres: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    is_featured: Optional[bool] = None


# ------------------------------------------------------------------
# Album Schemas
# ------------------------------------------------------------------
class AlbumCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    artist_ids: List[str] = Field(default_factory=list)
    cover_drive_file_id: Optional[str] = None
    release_date: Optional[str] = None
    language: str = Field("Tamil", min_length=1, max_length=50)
    genre_ids: List[str] = Field(default_factory=list)
    song_ids: List[str] = Field(default_factory=list)
    description: str = Field("", max_length=2000)
    is_published: bool = True


class AlbumUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    artist_ids: Optional[List[str]] = None
    cover_drive_file_id: Optional[str] = None
    release_date: Optional[str] = None
    language: Optional[str] = Field(None, min_length=1, max_length=50)
    genre_ids: Optional[List[str]] = None
    song_ids: Optional[List[str]] = None
    description: Optional[str] = Field(None, max_length=2000)
    is_published: Optional[bool] = None


# ------------------------------------------------------------------
# Song Schemas
# ------------------------------------------------------------------
class SongCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    artist_ids: List[str] = Field(default_factory=list)
    album_id: Optional[str] = None
    genre_ids: List[str] = Field(default_factory=list)
    language: str = Field("Tamil", min_length=1, max_length=50)
    duration: int = Field(0, ge=0, le=7200)
    release_date: Optional[str] = None
    audio_drive_file_id: str = Field(..., min_length=1)
    audio_mime_type: str = Field("audio/mpeg", max_length=80)
    audio_size_bytes: int = Field(0, ge=0)
    cover_drive_file_id: Optional[str] = None
    description: str = Field("", max_length=2000)
    lyrics: str = Field("", max_length=12000)
    is_active: bool = True


class SongUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    artist_ids: Optional[List[str]] = None
    album_id: Optional[str] = None
    genre_ids: Optional[List[str]] = None
    language: Optional[str] = Field(None, min_length=1, max_length=50)
    duration: Optional[int] = Field(None, ge=0, le=7200)
    release_date: Optional[str] = None
    audio_drive_file_id: Optional[str] = None
    audio_mime_type: Optional[str] = Field(None, max_length=80)
    audio_size_bytes: Optional[int] = Field(None, ge=0)
    cover_drive_file_id: Optional[str] = None
    description: Optional[str] = Field(None, max_length=2000)
    lyrics: Optional[str] = Field(None, max_length=12000)
    is_active: Optional[bool] = None
