from app.models.stillhere import MissingItem, ReadinessReport, StillHereSnapshot


def build_readiness_report(user_id: str, snapshot: StillHereSnapshot) -> ReadinessReport:
    missing_items: list[MissingItem] = []
    risks: list[str] = []
    next_actions: list[str] = []

    has_emergency_contact = any(
        "emergency_contact" in contact.roles and (contact.phone or contact.email or contact.whatsapp)
        for contact in snapshot.contacts
    )
    has_assets = any(asset.title for asset in snapshot.assets)
    has_asset_recipient = any(asset.beneficiaryContactId for asset in snapshot.assets)
    has_bill_instructions = any(
        bill.serviceName and bill.cancelInstructions for bill in snapshot.bills
    )
    has_secret_phrase = bool(snapshot.settings.secretPassphrase.strip())
    has_wish_recipient = any(wish.recipientContactId for wish in snapshot.wishes)

    checks = [
        ("emergency_contact", has_emergency_contact, "Add a reachable emergency contact", "high"),
        ("asset", has_assets, "Add at least one important asset", "medium"),
        ("asset_recipient", has_asset_recipient, "Assign recipients to key assets", "medium"),
        ("bill_instruction", has_bill_instructions, "Add cancellation instructions for bills", "medium"),
        ("secret_phrase", has_secret_phrase, "Set an Open Sesame verification phrase", "high"),
        ("wish_recipient", has_wish_recipient, "Attach wishes to recipients", "low"),
    ]

    for code, passed, label, severity in checks:
        if not passed:
            missing_items.append(
                MissingItem(code=code, label=label, severity=severity)  # type: ignore[arg-type]
            )
            next_actions.append(label)

    high_sensitivity_assets = [
        asset for asset in snapshot.assets if asset.sensitivityLevel == "High"
    ]
    if high_sensitivity_assets:
        risks.append("High-sensitivity assets should be encrypted before production storage.")

    if any(account.serviceName for account in snapshot.digitalAccounts):
        risks.append("Digital account recovery instructions should avoid plaintext passwords.")

    if not snapshot.settings.voiceCloneConsent and any(
        routine.useVoiceClone for routine in snapshot.routines
    ):
        risks.append("A routine uses voice clone, but voice clone consent is disabled.")

    completion_score = round(((len(checks) - len(missing_items)) / len(checks)) * 100)

    if not next_actions:
        next_actions.append("Core setup is ready for the MVP demo.")

    return ReadinessReport(
        userId=user_id,
        completionScore=completion_score,
        missingItems=missing_items,
        risks=risks,
        nextActions=next_actions,
    )

