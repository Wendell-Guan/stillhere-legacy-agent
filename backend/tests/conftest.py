from collections import defaultdict
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient


BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))


class FakeCursor:
    def __init__(self, documents: list[dict]):
        self._documents = documents
        self._index = 0

    def __aiter__(self) -> "FakeCursor":
        return self

    async def __anext__(self) -> dict:
        if self._index >= len(self._documents):
            raise StopAsyncIteration

        document = self._documents[self._index]
        self._index += 1
        return dict(document)


class FakeDeleteResult:
    def __init__(self, deleted_count: int) -> None:
        self.deleted_count = deleted_count


class FakeCollection:
    def __init__(self) -> None:
        self.documents: list[dict] = []
        self.operations: list[tuple[str, dict]] = []

    def find(self, query: dict) -> FakeCursor:
        self.operations.append(("find", dict(query)))
        return FakeCursor([doc for doc in self.documents if _matches(doc, query)])

    def aggregate(self, pipeline: list[dict]) -> FakeCursor:
        self.operations.append(("aggregate", {"pipeline": list(pipeline)}))
        documents = list(self.documents)
        for stage in pipeline:
            if "$vectorSearch" in stage:
                filter_query = stage["$vectorSearch"].get("filter", {})
                documents = [doc for doc in documents if _matches(doc, filter_query)]
                documents = documents[: stage["$vectorSearch"].get("limit", len(documents))]
                continue
            if "$match" in stage:
                documents = [doc for doc in documents if _matches(doc, stage["$match"])]
        return FakeCursor(documents)

    async def find_one(self, query: dict) -> dict | None:
        self.operations.append(("find_one", dict(query)))
        for document in self.documents:
            if _matches(document, query):
                return dict(document)
        return None

    async def insert_one(self, document: dict) -> object:
        self.operations.append(("insert_one", dict(document)))
        self.documents.append(dict(document))
        return object()

    async def update_one(self, query: dict, update: dict, upsert: bool = False) -> object:
        self.operations.append(("update_one", {"query": dict(query), "update": dict(update), "upsert": upsert}))
        for document in self.documents:
            if _matches(document, query):
                if "$set" in update:
                    document.update(update["$set"])
                if "$unset" in update:
                    for key in update["$unset"]:
                        document.pop(key, None)
                return object()

        if upsert:
            document = dict(query)
            document.update(update.get("$setOnInsert", {}))
            document.update(update.get("$set", {}))
            for key in update.get("$unset", {}):
                document.pop(key, None)
            self.documents.append(document)
        return object()

    async def delete_many(self, query: dict) -> object:
        self.operations.append(("delete_many", dict(query)))
        before = len(self.documents)
        self.documents = [doc for doc in self.documents if not _matches(doc, query)]
        return FakeDeleteResult(before - len(self.documents))


class FakeDatabase(defaultdict):
    def __init__(self) -> None:
        super().__init__(FakeCollection)

    async def command(self, name: str) -> dict:
        return {"ok": 1, "command": name}


def _matches(document: dict, query: dict) -> bool:
    for key, expected in query.items():
        actual = document.get(key)
        if isinstance(expected, dict) and "$nin" in expected:
            if actual in expected["$nin"]:
                return False
            continue
        if isinstance(expected, dict) and "$in" in expected:
            if actual not in expected["$in"]:
                return False
            continue
        if actual != expected:
            return False
    return True


@pytest.fixture(autouse=True)
def clear_settings_cache() -> Iterator[None]:
    from app.core.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def fake_db(monkeypatch: pytest.MonkeyPatch) -> FakeDatabase:
    db = FakeDatabase()

    from app.api import routes
    from app.core import database
    from app.services import actors, audit, journal_processing, journal_store, snapshot_store
    from app.services.voice import storage as voice_storage

    monkeypatch.setattr(database, "get_database", lambda: db)
    monkeypatch.setattr(actors, "get_database", lambda: db)
    monkeypatch.setattr(audit, "get_database", lambda: db)
    monkeypatch.setattr(journal_store, "get_database", lambda: db)
    monkeypatch.setattr(journal_processing, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(snapshot_store, "get_database", lambda: db)
    monkeypatch.setattr(voice_storage, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(routes, "get_database", lambda: db)

    async def fake_ping_database() -> dict:
        return {"ok": 1}

    monkeypatch.setattr(routes, "ping_database", fake_ping_database)
    return db


@pytest.fixture
def firebase_tokens(monkeypatch: pytest.MonkeyPatch):
    from app.core import auth as auth_module
    from app.core.config import get_settings

    token_claims: dict[str, dict] = {}

    monkeypatch.setenv("FIREBASE_PROJECT_ID", "stillhere-test")
    get_settings.cache_clear()
    monkeypatch.setattr(auth_module, "initialize_firebase", lambda: None)

    def verify_id_token(token: str) -> dict:
        if token not in token_claims:
            raise ValueError("unknown token")
        return dict(token_claims[token])

    monkeypatch.setattr(auth_module, "verify_firebase_id_token", verify_id_token)
    return token_claims


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch, fake_db: FakeDatabase) -> Iterator[TestClient]:
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("DEMO_USER_ID", raising=False)
    monkeypatch.delenv("MONGODB_URI", raising=False)
    monkeypatch.setenv("MONGODB_DB", "stillhere_test")

    from app.main import create_app

    with TestClient(create_app()) as test_client:
        yield test_client
