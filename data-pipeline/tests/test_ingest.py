"""
Tests for data ingestion (01_ingest.py).

These read the raw StatsBomb open-data clone, which is large and gitignored.
They run locally after `python data-pipeline/01_ingest.py` and skip in CI,
where the clone isn't present. The shipped-data tests in test_output_schema.py
and test_metrics.py are the CI gate.

Validates:
    - Match counts per competition match expected totals
    - Event files load without parse errors
    - Lineup files contain goalkeeper entries
    - No null match_ids or player_ids in loaded data
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

WC_2018 = (43, 3)


def read(path: Path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="module")
def wc_matches(raw_dir: Path) -> list[dict]:
    path = raw_dir / "matches" / str(WC_2018[0]) / f"{WC_2018[1]}.json"
    if not path.exists():
        pytest.skip(f"{path} missing")
    return read(path)


class TestIngestion:
    def test_2018_wc_match_count(self, wc_matches) -> None:
        """2018 World Cup should have 64 matches."""
        assert len(wc_matches) == 64

    def test_events_load_without_errors(self, raw_dir: Path, wc_matches) -> None:
        """Every match event file should parse as valid JSON and be non-empty."""
        for m in wc_matches:
            events = read(raw_dir / "events" / f"{m['match_id']}.json")
            assert isinstance(events, list) and events, m["match_id"]

    def test_lineups_contain_goalkeepers(self, raw_dir: Path, wc_matches) -> None:
        """Every match lineup should have at least one GK per team."""
        for m in wc_matches:
            lineups = read(raw_dir / "lineups" / f"{m['match_id']}.json")
            assert len(lineups) == 2, m["match_id"]
            for team in lineups:
                keepers = [
                    p for p in team["lineup"]
                    if any(pos.get("position") == "Goalkeeper" for pos in p.get("positions", []))
                ]
                assert keepers, (m["match_id"], team["team_name"])

    def test_no_null_ids(self, raw_dir: Path, wc_matches) -> None:
        """No null match_id or player_id in loaded data."""
        for m in wc_matches:
            assert m.get("match_id") is not None
            for team in read(raw_dir / "lineups" / f"{m['match_id']}.json"):
                for p in team["lineup"]:
                    assert p.get("player_id") is not None, (m["match_id"], p.get("player_name"))
