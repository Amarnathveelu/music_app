import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.rate_limit import get_client_ip, rate_limiter
from app.db.mongodb import close_mongo_connection, connect_to_mongo, is_db_connected
from app.routers import admin, auth, media, public, user
from app.services.gdrive import drive_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    yield
    await close_mongo_connection()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="Production Music Streaming API backed by MongoDB Atlas & private Google Drive storage.",
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token", "Range", "Authorization"],
        expose_headers=["Content-Range", "Content-Length", "Accept-Ranges"],
    )

    @app.middleware("http")
    async def security_and_rate_limit_middleware(request: Request, call_next):
        # Skip rate limiting for lightweight health checks
        if request.url.path != "/api/health":
            try:
                rate_limiter.check(
                    f"global:{get_client_ip(request)}",
                    settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
                )
            except Exception as exc:
                if hasattr(exc, "status_code"):
                    return JSONResponse(
                        status_code=exc.status_code,
                        content={"detail": exc.detail},
                        headers=getattr(exc, "headers", None),
                    )
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    @app.get("/api/health", tags=["Health"])
    async def health_check():
        return {
            "status": "ok",
            "service": settings.APP_NAME,
            "database_connected": is_db_connected(),
            "drive_configured": drive_service.is_configured(),
        }

    app.include_router(auth.router)
    app.include_router(public.router)
    app.include_router(media.router)
    app.include_router(user.router)
    app.include_router(admin.router)

    return app


app = create_app()
