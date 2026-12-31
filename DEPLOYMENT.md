# Deployment Guide (Vercel + Render + MongoDB Atlas + Google Drive)

## 1. Google Drive Setup

1. Create a Google Cloud Project and enable **Google Drive API**.
2. Create a **Service Account** and download its JSON key file.
3. **Do NOT commit this JSON file to GitHub.**
4. Create a private folder named `MUSIC_STREAMING_STORAGE` in Google Drive.
5. Share the folder with the Service Account's `client_email` as **Editor**.
6. Copy the folder ID from the URL (`https://drive.google.com/drive/folders/<GDRIVE_ROOT_FOLDER_ID>`).
7. Base64-encode the JSON key for Render:
   ```bash
   base64 -w 0 service-account.json
   ```

## 2. MongoDB Atlas Setup

1. Create a MongoDB Atlas cluster.
2. Create a database user with read/write access.
3. Allow inbound connections from Render (or `0.0.0.0/0` with strong credentials).
4. Copy the SRV connection string into `MONGODB_URI`.

## 3. Deploy Backend on Render

- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment Variables:
  - `ENVIRONMENT=production`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAMESITE=none` (required when frontend & backend live on different domains over HTTPS)
  - `ALLOWED_ORIGINS=https://your-frontend.vercel.app`
  - `FRONTEND_URL=https://your-frontend.vercel.app`
  - `JWT_SECRET_KEY=<random 48+ chars>`
  - `CSRF_SECRET_KEY=<random 48+ chars>`
  - `MONGODB_URI=<atlas srv uri>`
  - `MONGODB_DB_NAME=music_streaming`
  - `GOOGLE_SERVICE_ACCOUNT_JSON_B64=<base64 string>`
  - `GDRIVE_ROOT_FOLDER_ID=<folder id>`

After deploying, run `python init_admin.py` locally with `MONGODB_URI` pointing to Atlas to create your admin user.

## 4. Deploy Frontend on Vercel

- Root Directory: `frontend`
- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variables:
  - `VITE_API_BASE_URL=https://your-backend.onrender.com`
