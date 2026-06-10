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

    def sort(self, key_or_list, direction: int | None = None) -> "FakeCursor":
        sort_fields = (
            key_or_list
            if isinstance(key_or_list, list)
            else [(key_or_list, direction or 1)]
        )
        documents = list(self._documents)

        for key, order in reversed(sort_fields):
            documents.sort(
                key=lambda document: document.get(key),
                reverse=order == -1,
            )

        return FakeCursor(documents)

    def limit(self, limit: int) -> "FakeCursor":
        return FakeCursor(self._documents[:limit])

    async def to_list(self, length: int | None = None) -> list[dict]:
        documents = self._documents if length is None else self._documents[:length]
        return [dict(document) for document in documents]


class FakeDeleteResult:
    def __init__(self, deleted_count: int) -> None:
        self.deleted_count = deleted_count


class FakeCollection:
    def __init__(self) -> None:
        self.documents: list[dict] = []
        self.operations: list[tuple[str, dict]] = []

    def find(self, query: dict, projection: dict | None = None) -> FakeCursor:
        if projection is None:
            self.operations.append(("find", dict(query)))
        else:
            self.operations.append(("find", {"query": dict(query), "projection": dict(projection)}))
        return FakeCursor([
            _project(doc, projection)
            for doc in self.documents
            if _matches(doc, query)
        ])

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

    async def find_one(
        self,
        query: dict,
        projection: dict | None = None,
        sort: list[tuple[str, int]] | None = None,
    ) -> dict | None:
        if projection is None and sort is None:
            self.operations.append(("find_one", dict(query)))
        else:
            self.operations.append(
                (
                    "find_one",
                    {
                        "query": dict(query),
                        "projection": dict(projection or {}),
                        "sort": list(sort or []),
                    },
                )
            )
        matches = [document for document in self.documents if _matches(document, query)]
        if sort:
            matches = FakeCursor(matches).sort(sort)._documents

        for document in matches:
            if _matches(document, query):
                return _project(document, projection)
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

    async def count_documents(self, query: dict) -> int:
        self.operations.append(("count_documents", dict(query)))
        return len([doc for doc in self.documents if _matches(doc, query)])


class FakeDatabase(defaultdict):
    def __init__(self) -> None:
        super().__init__(FakeCollection)

    async def command(self, name: str) -> dict:
        return {"ok": 1, "command": name}


def _matches(document: dict, query: dict) -> bool:
    for key, expected in query.items():
        actual = document.get(key)
        if isinstance(expected, dict):
            if "$nin" in expected:
                if actual in expected["$nin"]:
                    return False
                continue
            if "$in" in expected:
                if actual not in expected["$in"]:
                    return False
                continue
            if "$gt" in expected:
                if actual is None or actual <= expected["$gt"]:
                    return False
                continue
            if "$gte" in expected:
                if actual is None or actual < expected["$gte"]:
                    return False
                continue
            if "$lt" in expected:
                if actual is None or actual >= expected["$lt"]:
                    return False
                continue
            if "$lte" in expected:
                if actual is None or actual > expected["$lte"]:
                    return False
                continue
        if actual != expected:
            return False
    return True


def _project(document: dict, projection: dict | None) -> dict:
    if not projection:
        return dict(document)

    include_keys = {key for key, enabled in projection.items() if enabled}
    if include_keys:
        projected = {key: document[key] for key in include_keys if key in document}
    else:
        projected = dict(document)

    for key, enabled in projection.items():
        if not enabled:
            projected.pop(key, None)

    return projected


@pytest.fixture(autouse=True)
def clear_settings_cache() -> Iterator[None]:
    from app.core.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def fake_db(monkeypatch: pytest.MonkeyPatch) -> FakeDatabase:
    db = FakeDatabase()

    from app.api import admin, routes
    from app.core import database
    from app.services import actors, activity_monitor, audit, budget_agent, journal_processing, journal_store, liveness, reminder_agent, snapshot_store
    from app.services.voice import storage as voice_storage

    monkeypatch.setattr(database, "get_database", lambda: db)
    monkeypatch.setattr(actors, "get_database", lambda: db)
    monkeypatch.setattr(activity_monitor, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(admin, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(audit, "get_database", lambda: db)
    monkeypatch.setattr(budget_agent, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: db)
    monkeypatch.setattr(journal_processing, "get_database", lambda: db, raising=False)
    monkeypatch.setattr(liveness, "get_database", lambda: db)
    monkeypatch.setattr(reminder_agent, "get_database", lambda: db, raising=False)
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
