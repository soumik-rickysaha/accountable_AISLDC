from __future__ import annotations

from sqlalchemy import Engine, create_engine, event, select
from sqlalchemy.pool import StaticPool

from app.config import get_database_url
from app.schema import app_meta, metadata

_engine: Engine | None = None
_engine_url: str | None = None


def _attach_sqlite_foreign_keys(engine: Engine) -> None:
    if not engine.url.drivername.startswith("sqlite"):
        return

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


def create_db_engine(database_url: str | None = None) -> Engine:
    url = database_url or get_database_url()
    connect_args: dict[str, object] = {}
    kwargs: dict[str, object] = {"future": True}

    if url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        if url.endswith(":memory:"):
            kwargs["poolclass"] = StaticPool

    engine = create_engine(url, connect_args=connect_args, **kwargs)
    _attach_sqlite_foreign_keys(engine)
    return engine


def get_engine() -> Engine:
    global _engine, _engine_url
    url = get_database_url()
    if _engine is None or _engine_url != url:
        if _engine is not None:
            _engine.dispose()
        _engine = create_db_engine(url)
        _engine_url = url
    return _engine


def reset_engine() -> None:
    global _engine, _engine_url
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_url = None


def init_db(engine: Engine | None = None) -> None:
    target = engine or get_engine()
    metadata.create_all(target)
    with target.begin() as conn:
        initialized = conn.execute(
            select(app_meta.c.value).where(app_meta.c.key == "initialized")
        ).first()
    if initialized is None:
        from app.seed import seed_database

        seed_database(target, reset=False)
