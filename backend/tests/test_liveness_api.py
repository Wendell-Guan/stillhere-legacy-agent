from datetime import datetime, timedelta, timezone


def _auth(firebase_tokens, token: str = "owner-a-token", user_id: str = "owner_a") -> dict:
    firebase_tokens[token] = {
        "uid": user_id,
        "email": f"{user_id}@example.com",
        "name": user_id.replace("_", " ").title(),
    }
    return {"Authorization": f"Bearer {token}"}


def test_liveness_routes_require_owner_auth(client):
    assert client.get("/api/liveness/state").status_code == 401
    assert client.post("/api/agent/liveness-check").status_code == 401
    assert client.post("/api/agent/simulate-missed-checkin", json={"daysAgo": 4}).status_code == 401
    assert client.get("/api/audit/recent").status_code == 401


def test_liveness_state_bootstraps_blank_owner_as_active(client, fake_db, firebase_tokens):
    headers = _auth(firebase_tokens)

    response = client.get("/api/liveness/state", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["userId"] == "owner_a"
    assert body["state"] == "ACTIVE"
    assert body["riskLevel"] == "none"
    assert body["missedWindows"] == 0
    assert body["lastCheckInAt"] is None
    assert body["evidence"] == [
        "No check-in has been recorded yet.",
        "User is within the expected check-in window.",
    ]
    assert fake_db["liveness_state"].documents[0]["userId"] == "owner_a"


def test_liveness_state_uses_token_subject_not_other_owner_checkins(
    client,
    fake_db,
    firebase_tokens,
):
    headers = _auth(firebase_tokens)
    fake_db["users"].documents.append(
        {
            "_id": "owner_b",
            "firebaseUid": "owner_b",
            "lastCheckInAt": datetime.now(timezone.utc) - timedelta(days=10),
        }
    )
    fake_db["checkins"].documents.append(
        {
            "id": "checkin_b",
            "userId": "owner_b",
            "mood": "tired",
            "note": "other owner",
            "checkedInAt": datetime.now(timezone.utc) - timedelta(days=10),
        }
    )

    response = client.get("/api/liveness/state", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["userId"] == "owner_a"
    assert body["state"] == "ACTIVE"
    assert "owner_b" not in response.text
    assert any(
        operation[0] == "find_one"
        and (
            operation[1] == {"userId": "owner_a"}
            or operation[1].get("query") == {"userId": "owner_a"}
        )
        for operation in fake_db["checkins"].operations
    )


def test_liveness_check_records_state_and_agent_audit(client, fake_db, firebase_tokens):
    headers = _auth(firebase_tokens)
    fake_db["users"].documents.append(
        {
            "_id": "owner_a",
            "firebaseUid": "owner_a",
            "lastCheckInAt": datetime.now(timezone.utc) - timedelta(days=5),
        }
    )

    response = client.post("/api/agent/liveness-check", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["userId"] == "owner_a"
    assert body["previousState"] == "ACTIVE"
    assert body["currentState"]["state"] == "UNRESPONSIVE"
    assert body["currentState"]["riskLevel"] == "high"
    assert body["auditId"].startswith("audit_")
    assert fake_db["liveness_state"].documents[0]["userId"] == "owner_a"
    audit_doc = fake_db["audit_logs"].documents[-1]
    assert audit_doc["userId"] == "owner_a"
    assert audit_doc["agentName"] == "LivenessAgent"
    assert audit_doc["eventType"] == "liveness_check"


def test_simulate_missed_checkin_is_owner_scoped(client, fake_db, firebase_tokens):
    headers = _auth(firebase_tokens)

    response = client.post(
        "/api/agent/simulate-missed-checkin",
        json={"daysAgo": 4, "userId": "owner_b"},
        headers=headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["userId"] == "owner_a"
    assert body["currentState"]["state"] == "UNRESPONSIVE"
    assert fake_db["checkins"].documents[0]["userId"] == "owner_a"
    assert fake_db["users"].documents[0]["_id"] == "owner_a"


def test_recent_audit_logs_normalizes_liveness_and_generic_audit_shapes(
    client,
    fake_db,
    firebase_tokens,
):
    headers = _auth(firebase_tokens)
    now = datetime.now(timezone.utc)
    fake_db["audit_logs"].documents.extend(
        [
            {
                "userId": "owner_a",
                "actorType": "owner",
                "actorIdHash": "sha256:abc",
                "authMethod": "firebase_id_token",
                "action": "snapshot.save",
                "route": "/api/onboarding/snapshot",
                "result": "success",
                "requestId": "req_generic",
                "createdAt": now - timedelta(minutes=1),
                "payloadSummary": {"sensitiveFieldNames": ["secretPassphrase"]},
            },
            {
                "id": "audit_live",
                "userId": "owner_a",
                "agentName": "LivenessAgent",
                "eventType": "liveness_check",
                "summary": "Liveness Agent evaluated check-in status: ACTIVE unchanged.",
                "evidence": ["User is within the expected check-in window."],
                "result": {"nextState": "ACTIVE"},
                "createdAt": now,
            },
            {
                "id": "audit_other",
                "userId": "owner_b",
                "agentName": "LivenessAgent",
                "eventType": "liveness_check",
                "summary": "Other owner audit",
                "createdAt": now + timedelta(minutes=1),
            },
        ]
    )

    response = client.get("/api/audit/recent?limit=10", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert [record["id"] for record in body] == ["audit_live", "req_generic"]
    assert body[0]["summary"].startswith("Liveness Agent evaluated")
    assert body[1]["agentName"] == "owner"
    assert body[1]["eventType"] == "snapshot.save"
    assert body[1]["result"]["result"] == "success"
    assert "secretPassphrase" not in response.text
    assert "owner_b" not in response.text
