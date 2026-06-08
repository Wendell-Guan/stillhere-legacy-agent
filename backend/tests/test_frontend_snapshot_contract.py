from pathlib import Path
import re
from typing import get_args

from app.models.stillhere import (
    Asset,
    AssetStatus,
    AssetType,
    BillCycle,
    BillStatus,
    BillSubscription,
    Contact,
    ContactRole,
    DigitalAccount,
    Language,
    PersonaMode,
    PersonalWish,
    ProfileSettings,
    QuotaStatus,
    Routine,
    RoutineChannel,
    RoutineFrequency,
    RoutineStatus,
    SensitivityLevel,
    StillHereSnapshot,
    WishChannel,
    WishFrequency,
)


REPO_ROOT = Path(__file__).resolve().parents[2]
CONTRACT_PATH = REPO_ROOT / "frontend" / "src" / "lib" / "stillhere-contract.ts"


def _read_contract() -> str:
    return CONTRACT_PATH.read_text(encoding="utf-8")


def _array_values(name: str) -> list[str]:
    source = _read_contract()
    match = re.search(
        rf"export const {re.escape(name)} = \[(.*?)\] as const",
        source,
        flags=re.DOTALL,
    )
    assert match, f"{name} export not found in {CONTRACT_PATH}"
    return re.findall(r'"([^"]+)"', match.group(1))


def _model_fields(model: type) -> list[str]:
    return list(model.model_fields.keys())


def _literal_values(alias: object) -> list[str]:
    return list(get_args(alias))


def test_frontend_contract_covers_backend_snapshot_fields() -> None:
    expected = {
        "STILLHERE_SNAPSHOT_FIELDS": _model_fields(StillHereSnapshot),
        "CONTACT_FIELDS": _model_fields(Contact),
        "ASSET_FIELDS": _model_fields(Asset),
        "BILL_SUBSCRIPTION_FIELDS": _model_fields(BillSubscription),
        "DIGITAL_ACCOUNT_FIELDS": _model_fields(DigitalAccount),
        "PERSONAL_WISH_FIELDS": _model_fields(PersonalWish),
        "ROUTINE_FIELDS": _model_fields(Routine),
        "PROFILE_SETTINGS_FIELDS": _model_fields(ProfileSettings),
    }

    for export_name, backend_fields in expected.items():
        frontend_fields = _array_values(export_name)
        assert frontend_fields == backend_fields, (
            f"{export_name} drifted from backend model fields. "
            f"frontend={frontend_fields!r} backend={backend_fields!r}"
        )


def test_frontend_contract_covers_backend_snapshot_enums() -> None:
    expected = {
        "CONTACT_ROLES": _literal_values(ContactRole),
        "ASSET_TYPES": _literal_values(AssetType),
        "SENSITIVITY_LEVELS": _literal_values(SensitivityLevel),
        "ASSET_STATUSES": _literal_values(AssetStatus),
        "BILLING_CYCLES": _literal_values(BillCycle),
        "BILL_STATUSES": _literal_values(BillStatus),
        "WISH_CHANNELS": _literal_values(WishChannel),
        "WISH_FREQUENCIES": _literal_values(WishFrequency),
        "ROUTINE_FREQUENCIES": _literal_values(RoutineFrequency),
        "ROUTINE_CHANNELS": _literal_values(RoutineChannel),
        "ROUTINE_STATUSES": _literal_values(RoutineStatus),
        "PERSONA_MODES": _literal_values(PersonaMode),
        "LANGUAGES": _literal_values(Language),
        "QUOTA_STATUSES": _literal_values(QuotaStatus),
    }

    for export_name, backend_values in expected.items():
        frontend_values = _array_values(export_name)
        assert frontend_values == backend_values, (
            f"{export_name} drifted from backend enum values. "
            f"frontend={frontend_values!r} backend={backend_values!r}"
        )


def test_crypto_wallet_is_backend_supported_but_not_asset_ui_type() -> None:
    assert "Crypto Wallet" in _array_values("ASSET_TYPES")
    assert "Crypto Wallet" not in _array_values("ASSET_UI_TYPES")


def test_editable_settings_exclude_system_quota_status() -> None:
    editable_fields = _array_values("EDITABLE_PROFILE_SETTINGS_FIELDS")

    assert "language" in editable_fields
    assert "dailyReminderEnabled" in editable_fields
    assert "checkInFrequencyDays" in editable_fields
    assert "emergencyVerifyAfterDays" in editable_fields
    assert "voiceCloneConsent" in editable_fields
    assert "secretPassphrase" in editable_fields
    assert "billingApiQuotaStatus" not in editable_fields
    assert "agentPersonaMode" not in editable_fields


def test_frontend_contract_declares_all_plan_module_routes() -> None:
    source = _read_contract()
    expected_routes = [
        "/profile/plan/people",
        "/profile/plan/assets",
        "/profile/plan/digital-accounts",
        "/profile/plan/bills",
        "/profile/plan/routines",
        "/profile/plan/wishes",
    ]

    for route in expected_routes:
        assert f'route: "{route}"' in source

    assert "Crypto belongs in Digital Accounts" in source
