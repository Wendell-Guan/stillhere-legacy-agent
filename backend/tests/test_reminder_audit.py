"""D-12: Reminder audit contract — failing tests (red state).

These tests assert that after a successful send, each reminder level
(L2/L3/L4) inserts exactly one ``audit_logs`` document with
``agentName="ReminderAgent"`` scoped to the seeded ``userId``.

They currently FAIL because the reminder agent only writes to
``reminder_logs`` (via ``_log_reminder``) and does NOT yet write to
``audit_logs``.  This is the Wave-0 red state — the audit-shape and
no-sensitive-payload contract is locked in before implementation.
"""

import asyncio
import json
import re

import pytest


# ── stubs: avoid real network calls ────────────────────────────────────────────

async def _stub_send_email(to_email: str, to_name: str, subject: str, html: str) -> bool:
    return True


async def _stub_send_call(phone: str, name: str, message: str, user_id: str, purpose: str) -> bool:
    return True


# ── helpers ───────────────────────────────────────────────────────────────────

_PHONE_RE = re.compile(r"\+?[1-9]\d{6,14}")


def _seed_owner(fake_db, user_id: str, *, email: str, phone: str = ""):
    """Seed the minimal fake_db documents needed for a reminder send."""
    fake_db["users"].documents.append(
        {"_id": user_id, "displayName": "Test User", "email": email}
    )
    fake_db["profile_settings"].documents.append(
        {"userId": user_id, "ownerPhone": phone}
    )


# ── L2: gentle email to owner ─────────────────────────────────────────────────

def test_l2_reminder_inserts_audit_log(monkeypatch, fake_db):
    """After a successful L2 email, audit_logs MUST contain one row with
    agentName=ReminderAgent and eventType=reminder_l2_sent."""
    monkeypatch.setattr(
        "app.services.reminder_agent._send_email", _stub_send_email
    )
    _seed_owner(fake_db, "user_l2", email="alice@example.com")

    from app.services.reminder_agent import send_l2_reminder

    asyncio.run(send_l2_reminder("user_l2"))

    audits = [
        d
        for d in fake_db["audit_logs"].documents
        if d.get("agentName") == "ReminderAgent"
    ]
    assert len(audits) == 1, (
        f"Expected 1 ReminderAgent audit_logs row, got {len(audits)}"
    )
    audit = audits[0]
    assert audit["eventType"] == "reminder_l2_sent"
    assert audit["userId"] == "user_l2"


# ── L3: firm phone call to owner ──────────────────────────────────────────────

def test_l3_reminder_inserts_audit_log(monkeypatch, fake_db):
    """After a successful L3 phone call, audit_logs MUST contain a row with
    eventType=reminder_l3_sent."""
    monkeypatch.setattr(
        "app.services.reminder_agent._send_call", _stub_send_call
    )
    # No email so only the phone-call path is taken.
    _seed_owner(fake_db, "user_l3", email="", phone="+15551234567")

    from app.services.reminder_agent import send_l3_reminder

    asyncio.run(send_l3_reminder("user_l3"))

    audits = [
        d
        for d in fake_db["audit_logs"].documents
        if d.get("agentName") == "ReminderAgent"
    ]
    assert len(audits) >= 1, (
        f"Expected >=1 ReminderAgent audit_logs rows, got {len(audits)}"
    )
    l3_audits = [a for a in audits if a.get("eventType") == "reminder_l3_sent"]
    assert len(l3_audits) >= 1, "No audit_logs row with eventType=reminder_l3_sent"


# ── L4: contact emergency contact ─────────────────────────────────────────────

def test_l4_reminder_inserts_audit_log(monkeypatch, fake_db):
    """After a successful L4 emergency-contact call, audit_logs MUST contain a
    row with eventType=reminder_l4_sent."""
    monkeypatch.setattr(
        "app.services.reminder_agent._send_call", _stub_send_call
    )
    _seed_owner(fake_db, "user_l4", email="")
    fake_db["contacts"].documents.append(
        {
            "userId": "user_l4",
            "name": "Emergency Contact",
            "email": "ec@example.com",
            "phone": "+15559876543",
            "roles": "emergency_contact",
        }
    )

    from app.services.reminder_agent import send_l4_reminder

    asyncio.run(send_l4_reminder("user_l4"))

    audits = [
        d
        for d in fake_db["audit_logs"].documents
        if d.get("agentName") == "ReminderAgent"
    ]
    assert len(audits) >= 1, (
        f"Expected >=1 ReminderAgent audit_logs rows, got {len(audits)}"
    )
    l4_audits = [a for a in audits if a.get("eventType") == "reminder_l4_sent"]
    assert len(l4_audits) >= 1, "No audit_logs row with eventType=reminder_l4_sent"


# ── sensitive data ────────────────────────────────────────────────────────────

def test_reminder_audit_contains_no_raw_pii(monkeypatch, fake_db):
    """The serialized audit_logs document MUST NOT contain raw email addresses
    or raw phone numbers — only a masked ``target``."""
    monkeypatch.setattr(
        "app.services.reminder_agent._send_email", _stub_send_email
    )
    _seed_owner(fake_db, "user_pii", email="secret@example.com")

    from app.services.reminder_agent import send_l2_reminder

    asyncio.run(send_l2_reminder("user_pii"))

    audits = [
        d
        for d in fake_db["audit_logs"].documents
        if d.get("agentName") == "ReminderAgent"
    ]
    assert len(audits) == 1, "Expected exactly 1 ReminderAgent audit_logs row"

    # Serialize only the fields that could carry PII — exclude `id`
    # (whose numeric timestamp can falsely match the phone regex).
    pii_fields = {k: audits[0][k] for k in ("evidence", "result", "summary")}
    payload = json.dumps(pii_fields, default=str)
    assert "secret@example.com" not in payload, (
        "Audit doc leaked raw email address"
    )
    assert not _PHONE_RE.search(payload), (
        "Audit doc contains raw phone number pattern"
    )
