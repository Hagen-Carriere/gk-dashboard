"""
Tests for output JSON schema validation (04_generate_viz_data.py, 05_similarity.py).

Checks the JSON the site ships (frontend/public/data, committed to git):
    - All required fields are present
    - Field types match the schema (no strings where numbers expected, etc.)
    - Enum values are within the allowed set
    - Numeric ranges are sane (rates 0-1, coordinates in bounds)
    - Referential integrity (every keeper in keepers.json has its files, and
      similarity.json only points at keepers that exist)

These run as the CI gate: if a pipeline change breaks the contract with the
frontend, they fail before the site is deployed. Stdlib only.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path
from typing import Any

_spec = importlib.util.spec_from_file_location(
    "schemas", Path(__file__).resolve().parent.parent / "schemas.py")
schemas = importlib.util.module_from_spec(_spec)
sys.modules["schemas"] = schemas
_spec.loader.exec_module(schemas)

SHOT_OUTCOMES = {e.value for e in schemas.ShotOutcome}
SHOT_ZONES = {e.value for e in schemas.ShotZone}
GOAL_FRAME_ZONES = {e.value for e in schemas.GoalFrameZone}
PASS_OUTCOMES = {e.value for e in schemas.PassOutcome}
PASS_LENGTHS = {e.value for e in schemas.PassLength}
SWEEP_TYPES = {e.value for e in schemas.SweepActionType}

NUMBER = (int, float)


def is_number(v: Any) -> bool:
    return isinstance(v, NUMBER) and not isinstance(v, bool)


def all_items(keeper_files: dict, file: str, key: str):
    for pid, files in keeper_files.items():
        for item in files[file][key]:
            yield pid, item


class TestCompetitionsJson:
    def test_required_fields(self, competitions_json) -> None:
        for c in competitions_json["competitions"]:
            for field in ("competition_id", "season_id", "competition_name",
                          "season_name", "match_count", "keeper_count"):
                assert field in c, field
            assert is_number(c["match_count"]) and c["match_count"] > 0

    def test_at_least_one_competition(self, competitions_json) -> None:
        assert len(competitions_json["competitions"]) >= 1

    def test_keeper_count_matches_keepers_json(self, competitions_json, keepers_json_2018) -> None:
        wc = next(c for c in competitions_json["competitions"]
                  if (c["competition_id"], c["season_id"]) == (43, 3))
        assert wc["keeper_count"] == len(keepers_json_2018["keepers"])


class TestKeepersJson:
    REQUIRED = {
        "player_id": int, "player_name": str, "team": str, "matches_played": int,
        "minutes_played": int, "shots_faced": int, "shots_on_target_faced": int,
        "saves": int, "goals_conceded": int, "save_percentage": NUMBER,
        "xg_faced": NUMBER, "goals_minus_xg": NUMBER, "clean_sheets": int,
    }

    def test_required_fields(self, keepers_json_2018) -> None:
        assert keepers_json_2018["keepers"], "no keepers"
        for k in keepers_json_2018["keepers"]:
            for field, typ in self.REQUIRED.items():
                assert field in k, (k.get("player_id"), field)
                assert isinstance(k[field], typ) and not isinstance(k[field], bool), (
                    k["player_id"], field, k[field])

    def test_unique_ids(self, keepers_json_2018) -> None:
        ids = [k["player_id"] for k in keepers_json_2018["keepers"]]
        assert len(ids) == len(set(ids))

    def test_save_percentage_range(self, keepers_json_2018) -> None:
        """save_percentage should be 0-1 for all keepers."""
        for k in keepers_json_2018["keepers"]:
            assert 0 <= k["save_percentage"] <= 1, k["player_id"]

    def test_minutes_above_threshold(self, keepers_json_2018) -> None:
        """All listed keepers should meet the min_minutes_threshold."""
        threshold = keepers_json_2018["min_minutes_threshold"]
        for k in keepers_json_2018["keepers"]:
            assert k["minutes_played"] >= threshold, k["player_id"]

    def test_overview_matches_summary(self, keepers_json_2018, keeper_files_2018) -> None:
        for k in keepers_json_2018["keepers"]:
            ss = keeper_files_2018[k["player_id"]]["summary"]["shot_stopping"]
            for field in ("shots_faced", "shots_on_target_faced", "saves", "goals_conceded"):
                assert k[field] == ss[field], (k["player_id"], field)


class TestKeeperFiles:
    def test_every_keeper_has_its_files(self, keeper_files_2018, keepers_json_2018) -> None:
        """Referential integrity: each keeper's four files exist and name that keeper."""
        assert set(keeper_files_2018) == {k["player_id"] for k in keepers_json_2018["keepers"]}
        for pid, files in keeper_files_2018.items():
            for name, data in files.items():
                assert data["player_id"] == pid, (pid, name)


class TestShotsJson:
    def test_shot_outcomes_valid(self, keeper_files_2018) -> None:
        """Every shot_outcome should be in the ShotOutcome enum."""
        for pid, s in all_items(keeper_files_2018, "shots", "shots"):
            assert s["shot_outcome"] in SHOT_OUTCOMES, (pid, s["shot_outcome"])

    def test_zones_valid(self, keeper_files_2018) -> None:
        for pid, s in all_items(keeper_files_2018, "shots", "shots"):
            assert s["shot_zone"] in SHOT_ZONES, (pid, s["shot_zone"])
            if s["goal_frame_zone"] is not None:
                assert s["goal_frame_zone"] in GOAL_FRAME_ZONES

    def test_on_target_shots_have_goal_frame(self, keeper_files_2018) -> None:
        for pid, s in all_items(keeper_files_2018, "shots", "shots"):
            on_target = s["shot_outcome"] in ("Goal", "Saved")
            assert (s["goal_frame_location"] is not None) == on_target, (pid, s["event_id"])

    def test_coordinates_in_bounds(self, keeper_files_2018) -> None:
        """shot_location x: 0-120, y: 0-80. goal_frame gf_x: 0-8, gf_y: 0-8."""
        for pid, s in all_items(keeper_files_2018, "shots", "shots"):
            assert 0 <= s["shot_location"]["x"] <= 120
            assert 0 <= s["shot_location"]["y"] <= 80
            gf = s["goal_frame_location"]
            if gf is not None:
                assert 0 <= gf["gf_x"] <= 8 and 0 <= gf["gf_y"] <= 8, (pid, s["event_id"])

    def test_xg_range(self, keeper_files_2018) -> None:
        """statsbomb_xg should be 0.0-1.0."""
        for pid, s in all_items(keeper_files_2018, "shots", "shots"):
            assert is_number(s["statsbomb_xg"]) and 0 <= s["statsbomb_xg"] <= 1, pid

    def test_unique_event_ids(self, keeper_files_2018) -> None:
        ids = [s["event_id"] for _, s in all_items(keeper_files_2018, "shots", "shots")]
        assert len(ids) == len(set(ids))


class TestDistributionJson:
    def test_pass_outcomes_valid(self, keeper_files_2018) -> None:
        for pid, p in all_items(keeper_files_2018, "distribution", "passes"):
            assert p["outcome"] in PASS_OUTCOMES, (pid, p["outcome"])

    def test_pass_length_positive(self, keeper_files_2018) -> None:
        for pid, p in all_items(keeper_files_2018, "distribution", "passes"):
            assert is_number(p["pass_length"]) and p["pass_length"] > 0, (pid, p["event_id"])

    def test_pass_categories_valid(self, keeper_files_2018) -> None:
        for pid, p in all_items(keeper_files_2018, "distribution", "passes"):
            assert p["pass_length_category"] in PASS_LENGTHS, (pid, p["pass_length_category"])
            assert p["direction"] in ("Left", "Center", "Right"), (pid, p["direction"])
            assert isinstance(p["is_progressive"], bool)

    def test_pass_count_matches_summary(self, keeper_files_2018) -> None:
        for pid, files in keeper_files_2018.items():
            assert (files["summary"]["distribution"]["total_passes"]
                    == len(files["distribution"]["passes"])), pid


class TestSweepingJson:
    def test_action_types_valid(self, keeper_files_2018) -> None:
        for pid, a in all_items(keeper_files_2018, "sweeping", "actions"):
            assert a["action_type"] in SWEEP_TYPES, (pid, a["action_type"])

    def test_distance_non_negative(self, keeper_files_2018) -> None:
        for pid, a in all_items(keeper_files_2018, "sweeping", "actions"):
            assert is_number(a["distance_from_goal"]) and a["distance_from_goal"] >= 0, pid


class TestSummaryJson:
    def test_radar_values_zero_to_one(self, keeper_files_2018) -> None:
        """All radar profile values should be 0-1 (percentile ranks)."""
        for pid, files in keeper_files_2018.items():
            for key, v in files["summary"]["radar"].items():
                assert is_number(v) and 0 <= v <= 1, (pid, key, v)

    def test_counts_non_negative(self, keeper_files_2018) -> None:
        """No negative counts in shot stopping, distribution, or sweeping profiles."""
        for pid, files in keeper_files_2018.items():
            for section in ("shot_stopping", "distribution", "sweeping"):
                for key, v in files["summary"][section].items():
                    if isinstance(v, int) and not isinstance(v, bool):
                        assert v >= 0, (pid, section, key, v)

    def test_rates_zero_to_one_or_null(self, keeper_files_2018) -> None:
        """Every *_rate / *_percentage / *_accuracy field is 0-1, or null when no attempts."""
        for pid, files in keeper_files_2018.items():
            for section in ("shot_stopping", "distribution", "sweeping"):
                for key, v in files["summary"][section].items():
                    if key.startswith(("save_rate", "pct_")) or key.endswith(
                            ("_rate", "_percentage", "_accuracy")):
                        assert v is None or (is_number(v) and 0 <= v <= 1), (pid, key, v)


class TestSimilarityJson:
    def test_points_only_at_real_keepers(self, data_dir, keepers_json_2018) -> None:
        import json
        path = data_dir / "43_3" / "similarity.json"
        if not path.exists():
            return
        sim = json.loads(path.read_text(encoding="utf-8"))
        known = {str(k["player_id"]) for k in keepers_json_2018["keepers"]}
        assert set(sim["keepers"]) <= known
        for pid, entry in sim["keepers"].items():
            for other in entry["similar"]:
                assert str(other["player_id"]) in known
                assert str(other["player_id"]) != pid
                assert -1 <= other["score"] <= 1
