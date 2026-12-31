from fastapi.testclient import TestClient

from app.core.deps import get_current_user
from app.db.mongodb import get_db
from app.main import app


class _DummyDB:
    pass


def test_health_endpoint():
    with TestClient(app) as client:
        res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "database_connected" in body
    assert "drive_configured" in body


def test_unauthenticated_stream_returns_401():
    app.dependency_overrides[get_db] = lambda: _DummyDB()
    try:
        with TestClient(app) as client:
            res = client.get("/api/songs/507f1f77bcf86cd799439011/stream")
        assert res.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_regular_user_cannot_access_admin_dashboard_returns_403():
    app.dependency_overrides[get_db] = lambda: _DummyDB()
    app.dependency_overrides[get_current_user] = lambda: {
        "_id": "507f1f77bcf86cd799439012",
        "email": "listener@example.com",
        "full_name": "Listener",
        "role": "user",
        "is_active": True,
    }
    try:
        with TestClient(app) as client:
            res = client.get("/api/admin/dashboard")
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_unauthenticated_admin_routes_return_401():
    app.dependency_overrides[get_db] = lambda: _DummyDB()
    try:
        with TestClient(app) as client:
            res = client.get("/api/admin/dashboard")
        assert res.status_code == 401
    finally:
        app.dependency_overrides.clear()
