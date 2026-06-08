from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[2]
RUNBOOK = REPO_ROOT / "demos" / "mongodb-mcp" / "README.md"
BACKEND_README = REPO_ROOT / "backend" / "README.md"


def test_mongodb_mcp_runbook_contains_reviewer_evidence_language():
    text = RUNBOOK.read_text(encoding="utf-8")

    required = [
        "MongoDB MCP",
        "Vector Search",
        "confirm",
        "modify",
        "ignore",
        "raw transcript is not persisted",
        "query_evidence.py",
        "seed_mcp_evidence.py",
        "pytest",
        "frontend demo page",
        "fallback",
        "skipped",
    ]
    for phrase in required:
        assert phrase in text


def test_mongodb_mcp_runbook_says_no_phase_03_frontend_demo_page():
    text = RUNBOOK.read_text(encoding="utf-8").lower()

    assert "no phase 03 frontend demo page" in text
    assert "mcp is not exposed to elderly owners" in text


def test_backend_readme_points_to_mongodb_mcp_runbook_and_env_vars():
    text = BACKEND_README.read_text(encoding="utf-8")

    assert "../demos/mongodb-mcp/README.md" in text
    assert "GEMINI_API_KEY" in text
    assert "STILLHERE_VECTOR_SEARCH_INDEX" in text
