from __future__ import annotations

from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import get_engine, init_db, reset_engine
from app.main import create_app


@pytest.fixture
def temp_db_path(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_file = tmp_path / "test_accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_file))
    monkeypatch.delenv("DATABASE_URL", raising=False)
    reset_engine()
    yield db_file
    reset_engine()


@pytest.fixture
def client(temp_db_path: Path) -> TestClient:
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def ref_today() -> str:
    return date.today().isoformat()


@pytest.fixture
def empty_client(temp_db_path: Path) -> TestClient:
    """Client with initialized schema & seeded flag, then cleared tables for clean unit assertions."""
    from sqlalchemy import delete

    from app.schema import activities, contacts, deals, organizations

    app = create_app()
    with TestClient(app) as test_client:
        engine = get_engine()
        with engine.begin() as conn:
            conn.execute(delete(activities))
            conn.execute(delete(deals))
            conn.execute(delete(contacts))
            conn.execute(delete(organizations))
        yield test_client
