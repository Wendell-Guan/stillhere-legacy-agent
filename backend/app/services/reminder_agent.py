"""Reminder Agent — L2 / L3 / L4 check-in reminders.

L2  CHECKIN_MISSED  → email the owner (registered email)
L3  AT_RISK         → call the owner (ownerPhone from profile_settings)
L4  UNRESPONSIVE    → email + call the emergency_contact
"""
from __future__ import annotations

import logging
import os
import re
from datetime import datetime, timezone

import httpx

from app.core.config import get_settings
from app.core.database import get_database

logger = logging.getLogger(__name__)


# ── helpers ───────────────────────────────────────────────────────────────────

async def _get_owner_info(user_id: str) -> dict:
    db = get_database()
    user = await db["users"].find_one({"_id": user_id}) or {}
    settings = await db["profile_settings"].find_one({"userId": user_id}) or {}
    name = (user.get("displayName") or "there").split()[0]
    return {
        "name": name,
        "email": user.get("email") or "",
        "phone": settings.get("ownerPhone") or "",
    }


async def _already_sent(user_id: str, level: str, within_hours: int = 48) -> bool:
    """Suppress duplicate reminders within the cooldown window."""
    from datetime import timedelta
    db = get_database()
    cutoff = datetime.now(timezone.utc) - timedelta(hours=within_hours)
    doc = await db["reminder_logs"].find_one({
        "userId": user_id,
        "level": level,
        "sentAt": {"$gte": cutoff},
    })
    return doc is not None


async def _log_reminder(user_id: str, level: str, method: str, target: str):
    db = get_database()
    await db["reminder_logs"].insert_one({
        "userId": user_id,
        "level": level,
        "method": method,
        "target": target,
        "sentAt": datetime.now(timezone.utc),
    })


def _mask_target(value: str, kind: str) -> str:
    """Return a masked-audit-safe target — never raw email or phone.

    Email  → ``email:***@***``
    Phone  → ``call:***1234`` (last 4 digits preserved, rest masked)
    """
    if kind == "email":
        return "email:***@***"
    if kind == "call":
        digits = re.sub(r"\D", "", value)
        if len(digits) >= 4:
            return f"call:***{digits[-4:]}"
        return "call:***"
    return f"{kind}:***"


async def _log_reminder_audit(
    *,
    user_id: str,
    level: str,
    event_type: str,
    summary: str,
    method: str,
    masked_target: str,
) -> None:
    """Write an agent-style ``audit_logs`` row for a sent reminder.

    Mirrors the ``StatusDetection`` audit insert shape
    (``status_detection.py``).  An audit failure must never break
    delivery, so the insert is wrapped in a try/except.
    """
    try:
        db = get_database()
        now = datetime.now(timezone.utc)
        await db["audit_logs"].insert_one({
            "id": f"audit_reminder_{level}_{user_id}_{int(now.timestamp())}",
            "userId": user_id,
            "agentName": "ReminderAgent",
            "eventType": event_type,
            "summary": summary,
            "evidence": [
                f"method={method}",
                f"level={level}",
                f"target={masked_target}",
            ],
            "result": {"level": level, "method": method},
            "createdAt": now,
        })
    except Exception:
        logger.exception("Reminder audit write failed — continuing")


async def _send_email(to_email: str, to_name: str, subject: str, html: str) -> bool:
    try:
        import resend
        s = get_settings()
        resend.api_key = s.resend_api_key or os.getenv("RESEND_API_KEY", "")
        resend.Emails.send({
            "from": s.resend_from_email or "StillHere <hello@heretoday.cards>",
            "to": [f"{to_name} <{to_email}>"],
            "subject": subject,
            "html": html,
        })
        return True
    except Exception as exc:
        logger.error("Reminder email failed: %s", exc)
        return False


async def _send_call(phone: str, name: str, message: str, user_id: str, purpose: str) -> bool:
    s = get_settings()
    if not s.vapi_api_key or not phone:
        return False
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://api.vapi.ai/call/phone",
                headers={"Authorization": f"Bearer {s.vapi_api_key}"},
                json={
                    "assistantId": s.vapi_assistant_id,
                    "phoneNumberId": s.vapi_phone_number_id,
                    "assistantOverrides": {
                        "firstMessage": message,
                        "endCallPhrases": ["goodbye.", "take care. goodbye"],
                    },
                    "customer": {"number": phone, "name": name},
                    "metadata": {"userId": user_id, "purpose": purpose},
                },
            )
            return resp.status_code == 201
    except Exception as exc:
        logger.error("Reminder call failed: %s", exc)
        return False


# ── L2: gentle email to owner ─────────────────────────────────────────────────

async def send_l2_reminder(user_id: str):
    """L2 — CHECKIN_MISSED: email the owner."""
    if await _already_sent(user_id, "L2", within_hours=48):
        return
    owner = await _get_owner_info(user_id)
    if not owner["email"]:
        logger.info("L2: no email for user %s", user_id)
        return

    html = f"""
<div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">
  <div style="background:#1a1a2e;padding:24px 28px;text-align:center">
    <p style="color:#c9a96e;font-size:18px;font-weight:bold;margin:0;letter-spacing:2px">STILLHERE</p>
  </div>
  <div style="padding:28px">
    <p style="font-size:17px;color:#1a1a2e;font-weight:600">Hey {owner['name']}, we miss you 👋</p>
    <p style="font-size:15px;color:#555;line-height:1.7">
      You haven't checked in for a while. StillHere is here whenever you're ready —
      just open the app and tap <strong>Check-in</strong>.
    </p>
    <div style="text-align:center;margin:24px 0">
      <a href="{os.getenv('APP_URL','http://localhost:3000')}/home"
         style="background:#c9a96e;color:#fff;padding:13px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">
        Check in now
      </a>
    </div>
    <p style="font-size:13px;color:#999;text-align:center">
      If everything is fine, no worries — just check in when you can.<br>
      StillHere — heretoday.cards
    </p>
  </div>
</div>"""

    sent = await _send_email(owner["email"], owner["name"], f"Hey {owner['name']}, we miss you", html)
    if sent:
        await _log_reminder(user_id, "L2", "email", owner["email"])
        await _log_reminder_audit(
            user_id=user_id,
            level="L2",
            event_type="reminder_l2_sent",
            summary="L2 gentle reminder emailed to owner",
            method="email",
            masked_target=_mask_target(owner["email"], "email"),
        )
        logger.info("L2 email sent to %s", owner["email"])


# ── L3: firm phone call to owner ──────────────────────────────────────────────

async def send_l3_reminder(user_id: str):
    """L3 — AT_RISK: call the owner on their own phone."""
    if await _already_sent(user_id, "L3", within_hours=72):
        return
    owner = await _get_owner_info(user_id)

    # Also send an email as backup regardless of phone
    if owner["email"]:
        html = f"""
<div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">
  <div style="background:#1a1a2e;padding:24px 28px;text-align:center">
    <p style="color:#c9a96e;font-size:18px;font-weight:bold;margin:0;letter-spacing:2px">STILLHERE</p>
  </div>
  <div style="padding:28px">
    <p style="font-size:17px;color:#1a1a2e;font-weight:600">{owner['name']}, this is an important reminder</p>
    <p style="font-size:15px;color:#555;line-height:1.7">
      We haven't heard from you in some time and we're a bit concerned.
      Please check in to let us know you're okay.
    </p>
    <div style="background:#fff8e8;border:1px solid #c9a96e;border-radius:10px;padding:16px;margin:20px 0">
      <p style="font-size:14px;color:#8b6914;margin:0">
        If we don't hear from you soon, we'll reach out to your emergency contact.
      </p>
    </div>
    <div style="text-align:center;margin:20px 0">
      <a href="{os.getenv('APP_URL','http://localhost:3000')}/home"
         style="background:#c9a96e;color:#fff;padding:13px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px">
        I'm okay — check in now
      </a>
    </div>
    <p style="font-size:13px;color:#999;text-align:center">StillHere — heretoday.cards</p>
  </div>
</div>"""
        sent = await _send_email(
            owner["email"], owner["name"],
            f"Important: we need to hear from you, {owner['name']}",
            html,
        )
        if sent:
            await _log_reminder(user_id, "L3_email", "email", owner["email"])
            await _log_reminder_audit(
                user_id=user_id,
                level="L3",
                event_type="reminder_l3_sent",
                summary="L3 firm reminder emailed to owner",
                method="email",
                masked_target=_mask_target(owner["email"], "email"),
            )

    # Phone call if number set
    if owner["phone"]:
        msg = (
            f"Hello {owner['name']}, this is StillHere. "
            f"We haven't received a check-in from you in a while and wanted to make sure you're okay. "
            f"If you're doing well, please open the StillHere app and tap check-in. "
            f"We care about you. Take care. Goodbye."
        )
        sent = await _send_call(owner["phone"], owner["name"], msg, user_id, "l3_owner_reminder")
        if sent:
            await _log_reminder(user_id, "L3", "call", owner["phone"])
            await _log_reminder_audit(
                user_id=user_id,
                level="L3",
                event_type="reminder_l3_sent",
                summary="L3 firm reminder call placed to owner",
                method="call",
                masked_target=_mask_target(owner["phone"], "call"),
            )
            logger.info("L3 call placed to %s", owner["phone"])
    else:
        logger.info("L3: no ownerPhone for user %s — email only", user_id)


# ── L4: contact emergency contact ─────────────────────────────────────────────

async def send_l4_reminder(user_id: str):
    """L4 — UNRESPONSIVE: email + call the emergency_contact."""
    if await _already_sent(user_id, "L4", within_hours=72):
        return

    db = get_database()
    owner = await _get_owner_info(user_id)

    ec = await db["contacts"].find_one({"userId": user_id, "roles": "emergency_contact"})
    if not ec:
        logger.info("L4: no emergency_contact for user %s", user_id)
        return

    ec_name  = (ec.get("name") or "there").split()[0]
    ec_email = ec.get("email") or ""
    ec_phone = ec.get("phone") or ""

    if ec_email:
        html = f"""
<div style="font-family:Georgia,serif;max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.08)">
  <div style="background:#1a1a2e;padding:24px 28px;text-align:center">
    <p style="color:#c9a96e;font-size:18px;font-weight:bold;margin:0;letter-spacing:2px">STILLHERE</p>
  </div>
  <div style="padding:28px">
    <p style="font-size:17px;color:#1a1a2e;font-weight:600">Hi {ec_name},</p>
    <p style="font-size:15px;color:#555;line-height:1.7">
      You're listed as the emergency contact for <strong>{owner['name']}</strong>,
      who uses StillHere to keep their legacy safe.
    </p>
    <p style="font-size:15px;color:#555;line-height:1.7">
      We haven't been able to reach {owner['name']} for an extended period.
      Could you check in on them and let them know we're thinking of them?
    </p>
    <div style="background:#fef3cd;border:1px solid #f0c040;border-radius:10px;padding:16px;margin:20px 0">
      <p style="font-size:14px;color:#7a5c00;margin:0">
        If {owner['name']} is okay, please ask them to open StillHere and check in.
        If you're unable to reach them, no action is needed — our system will follow up.
      </p>
    </div>
    <p style="font-size:13px;color:#999;text-align:center;margin-top:20px">StillHere — heretoday.cards</p>
  </div>
</div>"""
        sent = await _send_email(
            ec_email, ec_name,
            f"We need your help reaching {owner['name']}",
            html,
        )
        if sent:
            await _log_reminder(user_id, "L4_email", "email", ec_email)
            await _log_reminder_audit(
                user_id=user_id,
                level="L4",
                event_type="reminder_l4_sent",
                summary="L4 emergency-contact email sent",
                method="email",
                masked_target=_mask_target(ec_email, "email"),
            )
            logger.info("L4 email sent to emergency contact %s", ec_email)

    if ec_phone:
        msg = (
            f"Hello {ec_name}, this is StillHere calling. "
            f"You're listed as the emergency contact for {owner['name']}. "
            f"We haven't been able to reach them for a while and we're concerned. "
            f"Could you check on them when you get a chance? Thank you. Goodbye."
        )
        sent = await _send_call(ec_phone, ec_name, msg, user_id, "l4_emergency_contact")
        if sent:
            await _log_reminder(user_id, "L4", "call", ec_phone)
            await _log_reminder_audit(
                user_id=user_id,
                level="L4",
                event_type="reminder_l4_sent",
                summary="L4 emergency-contact call placed",
                method="call",
                masked_target=_mask_target(ec_phone, "call"),
            )
            logger.info("L4 call placed to emergency contact %s", ec_name)
