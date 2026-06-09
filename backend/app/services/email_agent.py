"""Agent 4: Email Delivery — sends legacy messages and estate summaries via Resend.

Triggered alongside Agent 3 when liveness state → CONFIRMED_UNAVAILABLE.
Respects each contact's deliveryMethods preference (phone | email | both).
"""
from __future__ import annotations

import logging
import os
from datetime import datetime, timezone

import resend

from app.core.config import get_settings
from app.core.database import get_database

logger = logging.getLogger(__name__)


def _resend_client():
    settings = get_settings()
    resend.api_key = settings.resend_api_key
    return resend.Emails


# ── Email templates ───────────────────────────────────────────────────────────

def _build_personal_email(
    recipient_name: str,
    owner_name: str,
    wish_message: str,
    verify_url: str,
) -> tuple[str, str]:
    """Returns (subject, html) for a personal legacy message."""
    first = recipient_name.split()[0]
    subject = f"A message left for you by {owner_name}"
    html = f"""
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: Georgia, serif; background: #f9f6f2; margin: 0; padding: 0; }}
    .container {{ max-width: 600px; margin: 40px auto; background: white;
                  border-radius: 12px; overflow: hidden; box-shadow: 0 2px 16px rgba(0,0,0,0.08); }}
    .header {{ background: #1a1a2e; color: white; padding: 32px 40px; }}
    .header h1 {{ margin: 0; font-size: 22px; font-weight: 400; letter-spacing: 1px; }}
    .header p {{ margin: 8px 0 0; opacity: 0.7; font-size: 14px; }}
    .body {{ padding: 40px; color: #333; line-height: 1.8; }}
    .message-box {{ background: #f9f6f2; border-left: 3px solid #c9a96e;
                    padding: 24px; margin: 24px 0; border-radius: 0 8px 8px 0;
                    font-style: italic; font-size: 17px; color: #444; }}
    .unlock-btn {{ display: inline-block; background: #1a1a2e; color: white;
                   padding: 14px 28px; border-radius: 8px; text-decoration: none;
                   font-size: 15px; margin: 24px 0; }}
    .footer {{ background: #f0ede8; padding: 20px 40px; font-size: 12px;
               color: #888; text-align: center; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>StillHere</h1>
      <p>A message from beyond</p>
    </div>
    <div class="body">
      <p>Dear {first},</p>
      <p>
        Someone who cared about you left a message through StillHere —
        a service that preserves what matters most.
      </p>
      <div class="message-box">
        {wish_message}
      </div>
      <p>
        This message was written by <strong>{owner_name}</strong> and
        held safely until now.
      </p>
      <p>
        To read the full, unabridged version and access any additional
        documents they left for you, click below:
      </p>
      <a href="{verify_url}" class="unlock-btn">Read the full message →</a>
      <p style="font-size:13px;color:#999;">
        This link is personal to you. Please do not share it.
      </p>
    </div>
    <div class="footer">
      StillHere · Preserving what matters · stillhere.app
    </div>
  </div>
</body>
</html>
"""
    return subject, html


def _build_estate_summary_email(
    recipient_name: str,
    owner_name: str,
    assets: list[dict],
    bills: list[dict],
    digital_accounts: list[dict],
    instructions: str,
) -> tuple[str, str]:
    """Returns (subject, html) for an estate/executor summary email."""
    subject = f"Estate Summary — {owner_name}"

    def _rows(items: list[dict], fields: list[str]) -> str:
        if not items:
            return "<tr><td colspan='10' style='color:#999;padding:8px'>None recorded</td></tr>"
        rows = ""
        for item in items:
            cells = "".join(f"<td style='padding:6px 12px;border-bottom:1px solid #eee'>{item.get(f,'—')}</td>" for f in fields)
            rows += f"<tr>{cells}</tr>"
        return rows

    asset_rows = _rows(assets, ["name", "type", "estimatedValue"])
    bill_rows = _rows(bills, ["name", "provider", "amount", "frequency"])
    digital_rows = _rows(digital_accounts, ["platform", "username", "notes"])

    html = f"""
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: Arial, sans-serif; background:#f5f5f5; margin:0; padding:0; }}
    .container {{ max-width:700px; margin:40px auto; background:white;
                  border-radius:10px; box-shadow:0 2px 12px rgba(0,0,0,0.08); overflow:hidden; }}
    .header {{ background:#1a1a2e; color:white; padding:28px 36px; }}
    .header h1 {{ margin:0; font-size:20px; }}
    .section {{ padding:28px 36px; border-bottom:1px solid #eee; }}
    .section h2 {{ font-size:15px; color:#555; text-transform:uppercase;
                   letter-spacing:1px; margin:0 0 16px; }}
    table {{ width:100%; border-collapse:collapse; font-size:14px; }}
    th {{ text-align:left; padding:8px 12px; background:#f5f5f5;
          font-size:12px; color:#777; text-transform:uppercase; }}
    .instructions {{ background:#fffbf0; border-left:3px solid #f0a500;
                     padding:16px 20px; border-radius:0 8px 8px 0;
                     font-size:14px; line-height:1.7; white-space:pre-wrap; }}
    .footer {{ padding:20px 36px; font-size:12px; color:#aaa; text-align:center; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Estate Summary — {owner_name}</h1>
      <p style="margin:6px 0 0;opacity:0.7;font-size:13px">
        Prepared by StillHere · {datetime.now(timezone.utc).strftime("%B %d, %Y")}
      </p>
    </div>

    <div class="section">
      <h2>Assets</h2>
      <table>
        <tr><th>Name</th><th>Type</th><th>Est. Value</th></tr>
        {asset_rows}
      </table>
    </div>

    <div class="section">
      <h2>Bills &amp; Subscriptions to Cancel</h2>
      <table>
        <tr><th>Service</th><th>Provider</th><th>Amount</th><th>Frequency</th></tr>
        {bill_rows}
      </table>
    </div>

    <div class="section">
      <h2>Digital Accounts</h2>
      <table>
        <tr><th>Platform</th><th>Username</th><th>Notes</th></tr>
        {digital_rows}
      </table>
    </div>

    {"" if not instructions else f'''
    <div class="section">
      <h2>Instructions from {owner_name}</h2>
      <div class="instructions">{instructions}</div>
    </div>
    '''}

    <div class="footer">
      This document was prepared by StillHere on behalf of {owner_name}.
      Handle with care and in accordance with applicable law.
    </div>
  </div>
</body>
</html>
"""
    return subject, html


# ── Main send functions ───────────────────────────────────────────────────────

async def send_legacy_emails_for_user(user_id: str) -> list[dict]:
    """
    Send emails to all legacy_recipient contacts who have email delivery enabled.
    Called by admin.py / status_detection.py on CONFIRMED_UNAVAILABLE.
    """
    settings = get_settings()
    if not settings.resend_api_key:
        logger.warning("RESEND_API_KEY not set — skipping email delivery")
        return []

    db = get_database()

    # Owner info
    user_doc = await db["users"].find_one({"_id": user_id}) or {}
    owner_name = user_doc.get("displayName") or "Your loved one"
    profile = await db["profile_settings"].find_one({"userId": user_id}) or {}
    executor_instructions = profile.get("executorInstructions", "")

    # Estate data (for executor emails)
    assets = await db["assets"].find({"userId": user_id}).to_list(50)
    bills = await db["bills_subscriptions"].find({"userId": user_id}).to_list(50)
    digital_accounts = await db["digital_accounts"].find({"userId": user_id}).to_list(50)

    # Contacts with email delivery enabled
    contacts = await db["contacts"].find(
        {"userId": user_id, "roles": "legacy_recipient"}
    ).to_list(50)

    results = []
    emails_client = _resend_client()

    for contact in contacts:
        delivery_methods = contact.get("deliveryMethods", ["phone"])
        if "email" not in delivery_methods:
            continue

        contact_email = (contact.get("email") or "").strip()
        if not contact_email:
            logger.info("Skipping %s — no email address", contact.get("name"))
            continue

        contact_id = str(contact.get("id", contact.get("_id", "")))
        contact_name = contact.get("name", "Friend")
        contact_role = contact.get("executorRole", "")  # "executor" | "lawyer" | ""

        # Fetch wishes for this contact
        wishes = await db["wishes"].find(
            {"userId": user_id, "recipientContactId": contact_id}
        ).to_list(10)
        wish_texts = [w.get("message", "") for w in wishes if w.get("message")]

        try:
            sent = []

            # 1. Personal message email (if they have wishes)
            if wish_texts:
                combined = "\n\n".join(wish_texts)
                verify_url = f"https://stillhere.app/legacy/verify?userId={user_id}&contactId={contact_id}"
                subject, html = _build_personal_email(contact_name, owner_name, combined, verify_url)
                resp = emails_client.send({
                    "from": settings.resend_from_email,
                    "to": [contact_email],
                    "subject": subject,
                    "html": html,
                })
                sent.append(f"personal:{resp.get('id','?')}")
                logger.info("Personal email sent to %s (%s)", contact_name, contact_email)

            # 2. Estate summary (for executor / lawyer role)
            if contact_role in ("executor", "lawyer") and (assets or bills or digital_accounts):
                subject, html = _build_estate_summary_email(
                    contact_name, owner_name, assets, bills, digital_accounts, executor_instructions
                )
                resp = emails_client.send({
                    "from": settings.resend_from_email,
                    "to": [contact_email],
                    "subject": subject,
                    "html": html,
                })
                sent.append(f"estate:{resp.get('id','?')}")
                logger.info("Estate summary sent to %s (%s)", contact_name, contact_email)

            results.append({
                "contactId": contact_id,
                "contactName": contact_name,
                "email": contact_email,
                "sent": sent,
            })

            # Log to audit
            now = datetime.now(timezone.utc)
            await db["audit_logs"].insert_one({
                "id": f"audit_email_{user_id}_{contact_id}_{int(now.timestamp())}",
                "userId": user_id,
                "agentName": "EmailDelivery",
                "eventType": "legacy_email_sent",
                "summary": f"Sent {len(sent)} email(s) to {contact_name} <{contact_email}>",
                "evidence": sent,
                "result": {"contactId": contact_id, "emailIds": sent},
                "createdAt": now,
            })

        except Exception as exc:
            logger.error("Email send failed for %s: %s", contact_name, exc)
            results.append({"contactId": contact_id, "contactName": contact_name, "error": str(exc)})

    return results
