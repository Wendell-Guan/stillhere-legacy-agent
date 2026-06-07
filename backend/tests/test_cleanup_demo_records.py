import anyio


from conftest import FakeDatabase


def seed_demo_cleanup_db() -> FakeDatabase:
    db = FakeDatabase()
    db["contacts"].documents.extend(
        [
            {
                "userId": "owner_demo",
                "id": "contact_emma",
                "name": "Emma Chen",
                "note": "private note should not print",
                "seedSource": "demo",
            },
            {
                "userId": "owner_demo",
                "id": "contact_emma",
                "name": "Emma Chen",
                "note": "duplicate private note should not print",
                "seedSource": "demo",
            },
            {
                "userId": "owner_demo",
                "id": "contact_daniel",
                "name": "Daniel Chen",
                "note": "another private note",
                "seedSource": "demo",
            },
            {
                "userId": "owner_real",
                "id": "contact_real_emma",
                "name": "Emma",
                "note": "real person, same first name",
            },
            {
                "userId": "owner_real",
                "id": "contact_emerald",
                "name": "Emmaline",
                "note": "similar name",
                "seedSource": "demo",
            },
        ]
    )
    db["wishes"].documents.extend(
        [
            {
                "userId": "owner_demo",
                "id": "wish_demo_story",
                "title": "Family stories",
                "message": "private wish body should not print",
                "recipientContactId": "contact_emma",
                "seedSource": "demo",
            },
            {
                "userId": "owner_real",
                "id": "wish_real",
                "title": "Real wish",
                "message": "real private wish",
                "recipientContactId": "contact_real_emma",
            },
        ]
    )
    db["assets"].documents.append(
        {
            "userId": "owner_demo",
            "id": "asset_demo",
            "title": "Daniel",
            "accessDetails": "vault secret should not print",
            "seedSource": "demo",
        }
    )
    return db


def run_cleanup(db: FakeDatabase, **kwargs):
    from scripts.cleanup_demo_records import cleanup_demo_records

    async def runner():
        return await cleanup_demo_records(db, **kwargs)

    return anyio.run(runner)


def test_cleanup_dry_run_reports_matches_without_mutating_or_leaking_values():
    db = seed_demo_cleanup_db()
    before_contacts = list(db["contacts"].documents)

    evidence = run_cleanup(db, apply=False)

    assert db["contacts"].documents == before_contacts
    contacts = _collection(evidence, "contacts")
    assert contacts["beforeCount"] == 5
    assert contacts["matchedCount"] == 3
    assert contacts["afterCount"] == 5
    assert sorted(contacts["matchedIds"]) == [
        "contact_daniel",
        "contact_emma",
        "contact_emma",
    ]
    serialized = str(evidence)
    assert "private note should not print" not in serialized
    assert "private wish body should not print" not in serialized
    assert "vault secret should not print" not in serialized


def test_cleanup_apply_removes_only_demo_matches_and_is_idempotent():
    db = seed_demo_cleanup_db()

    first = run_cleanup(db, apply=True)
    second = run_cleanup(db, apply=True)

    remaining_contact_ids = [doc["id"] for doc in db["contacts"].documents]
    assert remaining_contact_ids == ["contact_real_emma", "contact_emerald"]
    assert [doc["id"] for doc in db["wishes"].documents] == ["wish_real"]
    assert db["assets"].documents == []
    assert _collection(first, "contacts")["matchedCount"] == 3
    assert _collection(second, "contacts")["matchedCount"] == 0
    assert _collection(second, "contacts")["afterCount"] == 2


def test_cleanup_user_id_target_allows_exact_demo_name_only_in_scope():
    db = FakeDatabase()
    db["contacts"].documents.extend(
        [
            {"userId": "owner_target", "id": "target_1", "name": "Emma"},
            {"userId": "owner_other", "id": "other_1", "name": "Emma"},
            {"userId": "owner_target", "id": "target_2", "name": "Emmaline"},
        ]
    )

    evidence = run_cleanup(db, apply=True, user_id="owner_target")

    assert [doc["id"] for doc in db["contacts"].documents] == ["other_1", "target_2"]
    contacts = _collection(evidence, "contacts")
    assert contacts["matchedIds"] == ["target_1"]
    assert contacts["userId"] == "owner_target"


def test_cleanup_can_filter_collection():
    db = seed_demo_cleanup_db()

    evidence = run_cleanup(db, apply=True, collection="contacts")

    assert _collection(evidence, "contacts")["matchedCount"] == 3
    assert [doc["id"] for doc in db["wishes"].documents] == [
        "wish_demo_story",
        "wish_real",
    ]
    assert [item["collection"] for item in evidence["collections"]] == ["contacts"]


def _collection(evidence: dict, name: str) -> dict:
    return next(item for item in evidence["collections"] if item["collection"] == name)
