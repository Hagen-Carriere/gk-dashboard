"""
Tests for metric computation (03_compute_metrics.py).

Unit tests run the real functions from 03 on small hand-made inputs, with the
expected values worked out by hand. The normalization tests check the shipped
data in frontend/public/data, so CI catches a bad pipeline run.
"""

from __future__ import annotations

import math

import importlib.util
import sys
from pathlib import Path

import pandas as pd
import pytest

_spec = importlib.util.spec_from_file_location(
    "compute_metrics", Path(__file__).resolve().parent.parent / "03_compute_metrics.py")
m = importlib.util.module_from_spec(_spec)
sys.modules["compute_metrics"] = m
_spec.loader.exec_module(m)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def shots_df(outcomes: list[str], xg: list[float] | None = None) -> pd.DataFrame:
    n = len(outcomes)
    return pd.DataFrame({
        "shot_outcome": outcomes,
        "statsbomb_xg": xg if xg is not None else [0.1] * n,
        "shot_zone": ["Box Central"] * n,
        "goal_frame_zone": ["Bottom Center"] * n,
    })


def empty_gk_events() -> pd.DataFrame:
    return pd.DataFrame({
        "gk_type": pd.Series([], dtype=object),
        "gk_technique": pd.Series([], dtype=object),
        "gk_body_part": pd.Series([], dtype=object),
        "gk_position": pd.Series([], dtype=object),
    })


def passes_df(rows: list[dict]) -> pd.DataFrame:
    base = {"pass_length": 30.0, "start_x": 10.0, "end_x": 15.0, "end_y": 40.0, "outcome": None}
    return pd.DataFrame([{**base, **r} for r in rows])


# ---------------------------------------------------------------------------
# Shot stopping
# ---------------------------------------------------------------------------

class TestSavePercentage:
    def test_basic_calculation(self) -> None:
        """save_pct = saves / shots_on_target. 5 saves, 7 on target = 0.714."""
        ss = m.compute_shot_stopping(
            shots_df(["Saved"] * 5 + ["Goal"] * 2 + ["Off Target"] * 3 + ["Blocked"]),
            empty_gk_events(),
        )
        assert ss["shots_faced"] == 11
        assert ss["shots_on_target_faced"] == 7
        assert ss["saves"] == 5
        assert ss["goals_conceded"] == 2
        assert ss["save_percentage"] == 0.714

    def test_zero_shots(self) -> None:
        """0 shots on target must not divide by zero.

        The pipeline reports 0.0 here (not None). Keepers this small are below
        MIN_MINUTES_THRESHOLD and never reach the site, so this only guards div/0.
        """
        ss = m.compute_shot_stopping(shots_df(["Off Target", "Blocked"]), empty_gk_events())
        assert ss["shots_on_target_faced"] == 0
        assert ss["save_percentage"] == 0.0

    def test_safe_rate_none_on_empty(self) -> None:
        assert m.safe_rate(3, 0) is None
        assert m.safe_rate(3, 4) == 0.75


class TestGoalsMinusXG:
    def test_outperforming_keeper(self) -> None:
        """If xG faced = 3.5 and goals conceded = 2, goals_minus_xg = -1.5."""
        ss = m.compute_shot_stopping(
            shots_df(["Goal", "Goal", "Saved", "Saved", "Off Target"],
                     xg=[0.9, 0.8, 0.7, 0.6, 0.5]),
            empty_gk_events(),
        )
        assert ss["xg_faced"] == 3.5
        assert ss["goals_minus_xg"] == -1.5

    def test_underperforming_keeper(self) -> None:
        """If xG faced = 1.2 and goals conceded = 3, goals_minus_xg = 1.8."""
        ss = m.compute_shot_stopping(
            shots_df(["Goal", "Goal", "Goal"], xg=[0.5, 0.4, 0.3]),
            empty_gk_events(),
        )
        assert ss["xg_faced"] == 1.2
        assert ss["goals_minus_xg"] == 1.8


# ---------------------------------------------------------------------------
# Coordinates
# ---------------------------------------------------------------------------

class TestCoordinateNormalization:
    def test_keeper_goal_at_x_zero(self, keeper_files_2018) -> None:
        """Shots faced are normalized so the keeper's goal is at x=0.

        Every on-target shot must end inside the keeper's own box (x <= 18);
        an un-flipped shot would end near x=120.
        """
        for pid, files in keeper_files_2018.items():
            for s in files["shots"]["shots"]:
                if s["shot_outcome"] in ("Goal", "Saved"):
                    assert s["shot_end_location"]["x"] <= 18, (pid, s["event_id"])

    def test_shot_location_in_bounds(self, keeper_files_2018) -> None:
        """All shot locations should be within 0-120 x, 0-80 y."""
        for files in keeper_files_2018.values():
            for s in files["shots"]["shots"]:
                assert 0 <= s["shot_location"]["x"] <= 120
                assert 0 <= s["shot_location"]["y"] <= 80

    def test_goal_frame_coords_in_bounds(self, keeper_files_2018) -> None:
        """Goal frame coords should be within 0-8 for both axes."""
        for files in keeper_files_2018.values():
            for s in files["shots"]["shots"]:
                gf = s["goal_frame_location"]
                if gf is not None:
                    assert 0 <= gf["gf_x"] <= 8
                    assert 0 <= gf["gf_y"] <= 8


class TestGoalFrameHeight:
    """StatsBomb gives shot end height (z) in yards, like every other axis.

    The crossbar is 8 ft = 8/3 yd. An earlier version divided by 2.44 (the
    crossbar in meters), which put shots ~9% too high: 6 on-target shots sat
    above 2.44 and were clipped to the bar, and 28 switched Bottom -> Top.
    """

    def test_crossbar_is_eight_thirds_yards(self) -> None:
        assert m.CROSSBAR_HEIGHT_YARDS == pytest.approx(8 / 3)

    def test_crossbar_height_maps_to_top_of_frame(self) -> None:
        _, gf_y = m.compute_goal_frame_coords(40.0, 8 / 3)
        assert gf_y == pytest.approx(8.0)

    def test_half_height(self) -> None:
        _, gf_y = m.compute_goal_frame_coords(40.0, 4 / 3)
        assert gf_y == pytest.approx(4.0)

    def test_highest_real_shot_not_clipped(self) -> None:
        """z = 2.6 yd (the highest on-target shot in 2018) is 7.8 ft, under the bar."""
        _, gf_y = m.compute_goal_frame_coords(40.0, 2.6)
        assert gf_y == pytest.approx(7.8)

    def test_zone_uses_feet_midline(self) -> None:
        """z = 1.25 yd = 3.75 ft is a low shot. The meters bug made it 4.1 ft (Top)."""
        gf_x, gf_y = m.compute_goal_frame_coords(40.0, 1.25)
        assert m.classify_goal_frame_zone(gf_x, gf_y) == "Bottom Center"

    def test_goal_frame_x_from_left_post(self) -> None:
        gf_x, _ = m.compute_goal_frame_coords(36.0, 0.5)
        assert gf_x == 0.0
        gf_x, _ = m.compute_goal_frame_coords(44.0, 0.5)
        assert gf_x == 8.0

    def test_missing_height(self) -> None:
        gf_x, gf_y = m.compute_goal_frame_coords(40.0, None)
        assert gf_x == 4.0 and gf_y is None
        assert m.compute_goal_frame_coords(None, 1.0) == (None, None)

    def test_shipped_data_uses_yards(self, keeper_files_2018) -> None:
        """Every shipped gf_y equals z * 3 (yards -> feet), clipped to 8."""
        n = 0
        for files in keeper_files_2018.values():
            for s in files["shots"]["shots"]:
                gf = s["goal_frame_location"]
                z = (s["shot_end_location"] or {}).get("z")
                if gf is None or z is None:
                    continue
                n += 1
                assert gf["gf_y"] == pytest.approx(min(8.0, max(0.0, z * 3))), s["event_id"]
                assert s["goal_frame_zone"] == m.classify_goal_frame_zone(gf["gf_x"], gf["gf_y"])
        assert n > 0


# ---------------------------------------------------------------------------
# Shot zones
# ---------------------------------------------------------------------------

class TestShotZoneClassification:
    def test_six_yard_box(self) -> None:
        """Shot at (3, 40) should classify as Six-Yard Box."""
        assert m.classify_shot_zone(3, 40) == "Six-Yard Box"

    def test_box_central(self) -> None:
        """Shot at (12, 35) should classify as Box Central."""
        assert m.classify_shot_zone(12, 35) == "Box Central"

    def test_outside_box(self) -> None:
        """Shot at (25, 40) should classify as Outside Box."""
        assert m.classify_shot_zone(25, 40) == "Outside Box"

    def test_box_wide(self) -> None:
        assert m.classify_shot_zone(12, 10) == "Box Wide"

    def test_six_yard_box_edges(self) -> None:
        assert m.classify_shot_zone(6, 30) == "Six-Yard Box"
        assert m.classify_shot_zone(6, 50) == "Six-Yard Box"

    def test_close_but_wide_of_six_yard_box(self) -> None:
        """The six-yard box is only 20 yd wide (y 30-50).

        An earlier version called every shot with x <= 6 'Six-Yard Box', so
        tight-angle shots from y=25 or y=17 were counted as six-yard shots.
        """
        assert m.classify_shot_zone(5, 25) == "Box Central"
        assert m.classify_shot_zone(4, 17) == "Box Wide"
        assert m.classify_shot_zone(6, 63) == "Box Wide"

    def test_shipped_zones_match_classifier(self, keeper_files_2018) -> None:
        for files in keeper_files_2018.values():
            for s in files["shots"]["shots"]:
                loc = s["shot_location"]
                assert s["shot_zone"] == m.classify_shot_zone(loc["x"], loc["y"]), s["event_id"]


# ---------------------------------------------------------------------------
# Distribution
# ---------------------------------------------------------------------------

class TestDistributionMetrics:
    def test_pass_length_categories(self) -> None:
        """Pass of length 20 = Short, 35 = Medium, 60 = Long. Bins are right-inclusive."""
        df = m.enrich_passes(passes_df([
            {"pass_length": 20}, {"pass_length": 25}, {"pass_length": 35},
            {"pass_length": 50}, {"pass_length": 60},
        ]))
        assert df["pass_length_category"].astype(str).tolist() == [
            "Short", "Short", "Medium", "Medium", "Long"]

    def test_progressive_pass(self) -> None:
        """Pass from (10, 40) to (25, 35) advances 15 units = progressive; 5 units is not."""
        df = m.enrich_passes(passes_df([
            {"start_x": 10, "end_x": 25, "end_y": 35},
            {"start_x": 10, "end_x": 15, "end_y": 35},
            {"start_x": 10, "end_x": 20, "end_y": 35},   # exactly the threshold
            {"start_x": 30, "end_x": 10, "end_y": 35},   # backwards
        ]))
        assert df["is_progressive"].tolist() == [True, False, True, False]

    def test_direction_classification(self) -> None:
        """End location y < 26.67 = Left, 26.67-53.33 = Center, > 53.33 = Right."""
        df = m.enrich_passes(passes_df([
            {"end_y": 0}, {"end_y": 10}, {"end_y": 40}, {"end_y": 70}, {"end_y": 80},
        ]))
        assert df["direction"].astype(str).tolist() == [
            "Left", "Left", "Center", "Right", "Right"]

    def test_missing_outcome_means_complete(self) -> None:
        """StatsBomb leaves pass.outcome empty for completed passes."""
        df = m.enrich_passes(passes_df([{"outcome": None}, {"outcome": "Incomplete"}]))
        assert df["outcome"].tolist() == ["Complete", "Incomplete"]


class TestShippedSummaryConsistency:
    """summary.json must agree with the shot list it was computed from."""

    def test_shot_counts_match_shot_list(self, keeper_files_2018) -> None:
        for pid, files in keeper_files_2018.items():
            shots = files["shots"]["shots"]
            ss = files["summary"]["shot_stopping"]
            saves = sum(s["shot_outcome"] == "Saved" for s in shots)
            goals = sum(s["shot_outcome"] == "Goal" for s in shots)
            assert ss["shots_faced"] == len(shots), pid
            assert ss["saves"] == saves, pid
            assert ss["goals_conceded"] == goals, pid
            assert ss["shots_on_target_faced"] == saves + goals, pid

    def test_zone_save_rates_match_shot_list(self, keeper_files_2018) -> None:
        keys = {
            "Six-Yard Box": "save_rate_six_yard", "Box Central": "save_rate_box_central",
            "Box Wide": "save_rate_box_wide", "Outside Box": "save_rate_outside_box",
            "Top Left": "save_rate_top_left", "Top Center": "save_rate_top_center",
            "Top Right": "save_rate_top_right", "Bottom Left": "save_rate_bottom_left",
            "Bottom Center": "save_rate_bottom_center", "Bottom Right": "save_rate_bottom_right",
        }
        for pid, files in keeper_files_2018.items():
            shots = files["shots"]["shots"]
            ss = files["summary"]["shot_stopping"]
            for zone, key in keys.items():
                field = "shot_zone" if key in (
                    "save_rate_six_yard", "save_rate_box_central",
                    "save_rate_box_wide", "save_rate_outside_box") else "goal_frame_zone"
                on = [s for s in shots
                      if s[field] == zone and s["shot_outcome"] in ("Goal", "Saved")]
                expected = (sum(s["shot_outcome"] == "Saved" for s in on) / len(on)) if on else None
                got = ss[key]
                if expected is None:
                    assert got is None, (pid, key)
                else:
                    assert got is not None and math.isclose(got, expected), (pid, key)
