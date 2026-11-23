"""Shared pytest fixtures for pipeline tests."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

PIPELINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = PIPELINE_DIR.parent

# The data the site actually ships. It is committed to git, so these tests run
# in CI without re-running the pipeline (data-pipeline/output/ is gitignored).
DATA_DIR = REPO_ROOT / "frontend" / "public" / "data"
WC_2018 = "43_3"

# Raw StatsBomb clone (gitignored, large). Ingest tests skip when it's absent.
RAW_SB_DIR = PIPELINE_DIR / "raw" / "open-data" / "data"


def read_json(path: Path) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="session")
def data_dir() -> Path:
    if not DATA_DIR.exists():
        pytest.skip("frontend/public/data not found -- run the pipeline first")
    return DATA_DIR


@pytest.fixture(scope="session")
def competitions_json(data_dir: Path) -> dict:
    path = data_dir / "competitions.json"
    if not path.exists():
        pytest.skip("competitions.json not found")
    return read_json(path)


@pytest.fixture(scope="session")
def keepers_json_2018(data_dir: Path) -> dict:
    """keepers.json for the 2018 World Cup (competition_id=43, season_id=3)."""
    path = data_dir / WC_2018 / "keepers.json"
    if not path.exists():
        pytest.skip("2018 WC keepers.json not found")
    return read_json(path)


@pytest.fixture(scope="session")
def keeper_files_2018(data_dir: Path, keepers_json_2018: dict) -> dict[int, dict[str, dict]]:
    """{player_id: {"shots": ..., "distribution": ..., "sweeping": ..., "summary": ...}}."""
    out: dict[int, dict[str, dict]] = {}
    for k in keepers_json_2018["keepers"]:
        kdir = data_dir / WC_2018 / str(k["player_id"])
        out[k["player_id"]] = {
            name: read_json(kdir / f"{name}.json")
            for name in ("shots", "distribution", "sweeping", "summary")
        }
    return out


@pytest.fixture(scope="session")
def raw_dir() -> Path:
    if not RAW_SB_DIR.exists():
        pytest.skip("Raw StatsBomb data not cloned (gitignored) -- run 01_ingest.py locally")
    return RAW_SB_DIR
