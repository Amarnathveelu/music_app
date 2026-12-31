# Auralis — Private Music Streaming Platform

A full-stack, production-ready music streaming web application built with **React + Vite + Tailwind CSS + Framer Motion + GSAP** and **Python FastAPI + MongoDB Atlas + Google Drive API v3**.

Public visitors can explore the entire music catalogue (albums, singers, genres, tracklists). Actual audio streaming is strictly restricted to authenticated registered users and proxied privately from Google Drive through FastAPI with **HTTP Range (`206 Partial Content` / `416 Range Not Satisfiable`)** support.

---

## Architecture Overview

- **Frontend (`frontend/`)**: React 18, Vite, Tailwind CSS (dark glassmorphism), React Router, Lucide Icons, Framer Motion, GSAP ScrollTrigger, Zustand global state.
- **Backend (`backend/`)**: FastAPI, Pydantic v2, Argon2 password hashing, JWT in `HttpOnly` cookies, double-submit CSRF protection, sliding-window rate limiting, RBAC.
- **Database**: MongoDB Atlas via Motor (`AsyncIOMotorClient`) with indexes across users, songs, albums, artists, genres, playlists, favorites, listening history, and audit logs.
- **Media Storage**: Private Google Drive API v3 folder accessed solely by a backend Service Account. No credentials or public audio URLs are ever sent to the browser.

### Google Drive Folder Layout

```
MUSIC_STREAMING_STORAGE/
├── AUDIO/
│   ├── TAMIL/
│   ├── ENGLISH/
│   ├── HINDI/
│   └── OTHER/
├── ALBUM_COVERS/
├── ARTIST_IMAGES/
├── PLAYLIST_COVERS/
├── METADATA/
│   ├── songs.json
│   ├── albums.json
│   ├── artists.json
│   └── genres.json
└── BACKUPS/
```

The backend automatically creates missing subfolders when you upload or sync via the Admin Studio.

---

## Quick Start (Local Development)

### 1. Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and configure:
- `JWT_SECRET_KEY` and `CSRF_SECRET_KEY` (generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"`)
- `MONGODB_URI` (MongoDB Atlas connection string)
- `GOOGLE_APPLICATION_CREDENTIALS` (path to service account JSON outside git) **or** `GOOGLE_SERVICE_ACCOUNT_JSON_B64`
- `GDRIVE_ROOT_FOLDER_ID` (ID of your private `MUSIC_STREAMING_STORAGE` folder shared with the service account email as **Editor**)

Start FastAPI:

```bash
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/api/docs`

### 2. Initialize an Admin Account

Public registration can **never** create admin accounts. Bootstrap an admin securely via CLI:

```bash
cd backend
python init_admin.py --email admin@yourdomain.com --name "Platform Admin"
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## Security Highlights

- Passwords hashed with **Argon2**.
- JWT sessions stored in **`HttpOnly` cookies** — zero tokens in `localStorage`.
- **Double-submit CSRF** (`auralis_csrf` cookie + `X-CSRF-Token` header) on authenticated state-changing requests.
- **Role-based access control** enforcing `401 Unauthorized` on unauthenticated `/api/songs/{id}/stream` and `403 Forbidden` on non-admin `/api/admin/*` calls.
- Private Google Drive media proxy validates image MIME types on `/api/public/media/{file_id}` so audio files can never be fetched publicly.
- Sliding-window rate limiting and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).

---

## Running Backend Tests

```bash
cd backend
pytest -v
```
