"""D-04/D-05: Agent-feed endpoint contract — failing tests (red state).

These tests assert the contract for
``GET /api/admin/users/{user_id}/agent-feed?since=<iso>``:

* Admin-gating (unauthenticated → 401/403).
* Rich-row shape (``agentName``, ``evidence``, ``result`` on every feed row).
* ``since`` ISO param filters out rows on or before the given time.
* Owner-isolation — a row for a different ``userId`` must NOT leak into the
  requested user's feed.

The endpoint does **not** exist yet, so all tests fail with 404 (red) — the
Wave-0 red state.
"""

from datetime import datetime, timedelta, timezone


# ── helpers ───────────────────────────────────────────────────────────────────

def _admin_auth(
    firebase_tokens,
    token: str = "admin-token",
    user_id: str = "admin_user",
) -> dict:
    """Register a token and return an Authorization header dict."""
    firebase_tokens[token] = {
        "uid": user_id,
        "email": f"{user_id}@example.com",
        "name": user_id.replace("_", " ").title(),
    }
    return {"Authorization": f"Bearer {token}"}


def _seed_agent_audit_doc(
    fake_db,
    user_id: str,
    *,
    agent_name: str = "StatusDetection",
    event_type: str = "liveness_auto_transition",
    at: datetime | None = None,
):
    """Insert one agent-style audit_logs document into fake_db."""
    if at is None:
        at = datetime.now(timezone.utc)
    fake_db["audit_logs"].documents.append(
        {
            "id": f"audit_{user_id}_{int(at.timestamp())}",
            "userId": user_id,
            "agentName": agent_name,
            "eventType": event_type,
            "summary": f"{agent_name} did something",
            "evidence": ["confidence=0.8", "source=test"],
            "result": {
                "previousState": "ACTIVE",
                "nextState": "CHECKIN_MISSED",
                "confidence": 0.8,
            },
            "createdAt": at,
        }
    )


def _seed_liveness(fake_db, user_id: str, state: str = "CHECKIN_MISSED"):
    fake_db["liveness_state"].documents.append(
        {"userId": user_id, "state": state}
    )


# ── admin gating ─────────────────────────────────────────────────────────────

def test_agent_feed_rejects_unauthenticated(client):
    """Without an auth header the endpoint MUST return 401 or 403."""
    response = client.get("/api/admin/users/test_uid/agent-feed")
    assert response.status_code in (401, 403), (
        f"Expected 401/403, got {response.status_code}"
    )


# ── rich-row shape ───────────────────────────────────────────────────────────

def test_agent_feed_returns_rich_audit_rows(client, fake_db, firebase_tokens):
    """Response body MUST include livenessState, userId, and recentFeed
    rows with agentName, evidence, and result."""
    headers = _admin_auth(firebase_tokens)
    _seed_liveness(fake_db, "u1")
    _seed_agent_audit_doc(fake_db, "u1")

    response = client.get("/api/admin/users/u1/agent-feed", headers=headers)
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    assert body["userId"] == "u1"
    assert "livenessState" in body
    assert len(body["recentFeed"]) >= 1
    row = body["recentFeed"][0]
    assert row["agentName"] == "StatusDetection"
    assert "evidence" in row
    assert isinstance(row["evidence"], list)
    assert "result" in row
    assert isinstance(row["result"], dict)


# ── since filter ─────────────────────────────────────────────────────────────

def test_agent_feed_since_param_filters(client, fake_db, firebase_tokens):
    """Rows with createdAt <= since MUST be excluded from the feed."""
    headers = _admin_auth(firebase_tokens)
    _seed_liveness(fake_db, "u2")

    now = datetime.now(timezone.utc)
    old_at = now - timedelta(hours=2)
    recent_at = now - timedelta(minutes=5)

    # Old row — should be filtered out by since=now-1h
    _seed_agent_audit_doc(
        fake_db,
        "u2",
        agent_name="ReminderAgent",
        event_type="old_event",
        at=old_at,
    )
    # Recent row — should survive the filter
    _seed_agent_audit_doc(
        fake_db,
        "u2",
        agent_name="StatusDetection",
        event_type="recent_event",
        at=recent_at,
    )

    since_iso = (now - timedelta(hours=1)).isoformat()
    response = client.get(
        f"/api/admin/users/u2/agent-feed?since={since_iso}", headers=headers
    )
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    feed = body["recentFeed"]
    event_types = [row["eventType"] for row in feed]
    assert "recent_event" in event_types
    assert "old_event" not in event_types


# ── owner isolation ──────────────────────────────────────────────────────────

def test_agent_feed_owner_isolation(client, fake_db, firebase_tokens):
    """A row for a different userId MUST NOT appear in the requested user's feed."""
    headers = _admin_auth(firebase_tokens)
    _seed_liveness(fake_db, "u3")
    _seed_liveness(fake_db, "u4")

    _seed_agent_audit_doc(fake_db, "u3", agent_name="StatusDetection")
    _seed_agent_audit_doc(fake_db, "u4", agent_name="ReminderAgent")

    response = client.get("/api/admin/users/u3/agent-feed", headers=headers)
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    agent_names = [row["agentName"] for row in body["recentFeed"]]
    assert "StatusDetection" in agent_names
    assert "ReminderAgent" not in agent_names, (
        "Other user's ReminderAgent row leaked into u3's feed"
    )


# ── livenessState present ────────────────────────────────────────────────────

def test_agent_feed_includes_liveness_state(client, fake_db, firebase_tokens):
    """The response MUST carry the user's current livenessState string."""
    headers = _admin_auth(firebase_tokens)
    _seed_liveness(fake_db, "u5", state="AT_RISK")
    _seed_agent_audit_doc(fake_db, "u5")

    response = client.get("/api/admin/users/u5/agent-feed", headers=headers)
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    assert body["livenessState"] == "AT_RISK"


# ── budget-snapshot endpoint (D-13) ──────────────────────────────────────────


def _seed_budget_snapshot(
    fake_db,
    user_id: str,
    *,
    month: str = "2026-06",
    monthly_budget_usd: float = 25.0,
    total_spent_usd: float = 12.5,
    budget_used_pct: float = 0.5,
    remaining_usd: float = 12.5,
    status: str = "ok",
):
    fake_db["budget_snapshots"].documents.append({
        "userId": user_id,
        "month": month,
        "monthlyBudgetUsd": monthly_budget_usd,
        "totalSpentUsd": total_spent_usd,
        "budgetUsedPct": budget_used_pct,
        "remainingUsd": remaining_usd,
        "status": status,
        "gemini": {"inputTokens": 1000, "outputTokens": 500, "estimatedCostUsd": 0.01},
        "vapi": {"call_count": 2, "total_cost_usd": 0.5},
        "updatedAt": datetime.now(timezone.utc),
    })


def test_budget_snapshot_rejects_unauthenticated(client):
    """Without auth, budget-snapshot MUST return 401/403."""
    response = client.get("/api/admin/users/test_uid/budget-snapshot")
    assert response.status_code in (401, 403), (
        f"Expected 401/403, got {response.status_code}"
    )


def test_budget_snapshot_returns_real_data(client, fake_db, firebase_tokens):
    """When a budget_snapshots doc exists, return honest fields without fabrication."""
    headers = _admin_auth(firebase_tokens)
    _seed_budget_snapshot(fake_db, "u1")

    response = client.get(
        "/api/admin/users/u1/budget-snapshot", headers=headers
    )
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    assert body.get("hasData") is True
    assert body["monthlyBudgetUsd"] == 25.0
    assert body["totalSpentUsd"] == 12.5
    assert body["budgetUsedPct"] == 0.5
    assert body["status"] == "ok"
    # D-13: must not fabricate health/heartbeat fields
    assert "health" not in body
    assert "heartbeat" not in body


def test_budget_snapshot_returns_honest_empty(client, fake_db, firebase_tokens):
    """No budget_snapshots doc → honest empty state {hasData: false}, no fabricated numbers."""
    headers = _admin_auth(firebase_tokens)

    response = client.get(
        "/api/admin/users/u9/budget-snapshot", headers=headers
    )
    assert response.status_code == 200, (
        f"Expected 200, got {response.status_code}"
    )

    body = response.json()
    assert body.get("hasData") is False
    # D-13: must not fabricate default numeric health values
    assert "monthlyBudgetUsd" not in body
    assert "totalSpentUsd" not in body
    assert "health" not in body
