"""
Tests for 05_similarity.py - keeper similarity (C-007).

The model is tested on small hand-made profiles, so these run without the
pipeline's output. One test also checks the real similarity.json when it exists.
"""

from __future__ import annotations

import importlib.util
import json
import math
import sys
from pathlib import Path

import pytest

_spec = importlib.util.spec_from_file_location(
    "similarity", Path(__file__).resolve().parent.parent / "05_similarity.py")
sim = importlib.util.module_from_spec(_spec)
sys.modules["similarity"] = sim          # dataclasses look their module up by name
_spec.loader.exec_module(sim)


def keeper(pid: int, *, minutes: int = 450, save_pct: float = 0.7, on_target: int = 20,
           gmx: float = 0.0, short_acc: float = 0.9, short_n: int = 30, long_acc: float = 0.5,
           long_n: int = 40, prog: float = 0.5, total_passes: int = 100, sweep_dist: float = 10.0,
           sweep_n: int = 5, aerial: float = 0.8, aerial_n: int = 5) -> dict:
    return {
        "player_id": pid, "player_name": f"Keeper {pid}", "team": f"Team {pid}",
        "minutes_played": minutes,
        "shot_stopping": {"save_percentage": save_pct, "shots_on_target_faced": on_target,
                          "goals_minus_xg": gmx},
        "distribution": {"short_accuracy": short_acc, "short_passes": short_n,
                         "long_accuracy": long_acc, "long_passes": long_n,
                         "progressive_pass_rate": prog, "total_passes": total_passes},
        "sweeping": {"avg_distance_from_goal": sweep_dist, "total_actions": sweep_n,
                     "aerial_success_rate": aerial, "aerial_attempts": aerial_n},
    }


@pytest.fixture
def pool() -> list[dict]:
    return [
        keeper(1, save_pct=0.80, gmx=-2.0, short_acc=0.95, long_acc=0.30, sweep_dist=14),
        keeper(2, save_pct=0.80, gmx=-2.0, short_acc=0.95, long_acc=0.30, sweep_dist=14),
        keeper(3, save_pct=0.55, gmx=2.5, short_acc=0.70, long_acc=0.65, sweep_dist=6),
        keeper(4, save_pct=0.65, gmx=0.5, short_acc=0.85, long_acc=0.50, sweep_dist=9),
        keeper(5, save_pct=0.72, gmx=-0.5, short_acc=0.90, long_acc=0.45, sweep_dist=11),
        keeper(6, minutes=90),
    ]


def test_a_keeper_is_never_in_its_own_list(pool):
    result = sim.compute_similarity(pool)
    for pid, entry in result["keepers"].items():
        assert all(str(s["player_id"]) != pid for s in entry["similar"])


def test_identical_profiles_are_each_others_first_match(pool):
    result = sim.compute_similarity(pool)
    assert result["keepers"]["1"]["similar"][0]["player_id"] == 2
    assert result["keepers"]["2"]["similar"][0]["player_id"] == 1
    assert result["keepers"]["1"]["similar"][0]["score"] == pytest.approx(1.0)


def test_score_is_symmetric(pool):
    result = sim.compute_similarity(pool, top_n=10)
    score = {(int(a), s["player_id"]): s["score"]
             for a, e in result["keepers"].items() for s in e["similar"]}
    for (a, b), v in score.items():
        assert score[(b, a)] == pytest.approx(v)


def test_minutes_floor_excludes_and_reports(pool):
    result = sim.compute_similarity(pool, min_minutes=270)
    assert "6" not in result["keepers"]
    assert [e["player_id"] for e in result["excluded"]] == [6]
    assert "270" in result["excluded"][0]["reason"]


def test_small_samples_are_shrunk_toward_the_average():
    # 2 of 2 aerials must not count as a perfect claimer next to 18 of 20
    few = keeper(1, aerial=1.0, aerial_n=2)
    many = keeper(2, aerial=0.9, aerial_n=20)
    avg = sim.weighted_mean([(1.0, 2), (0.9, 20)])
    assert sim.shrink(1.0, 2, avg, 5) < sim.shrink(0.9, 20, avg, 5) + 0.05
    assert sim.shrink(1.0, 2, avg, 5) < 1.0
    assert sim.shrink(None, 0, avg, 5) == avg
    # and the model runs with them
    sim.compute_similarity([few, many, keeper(3), keeper(4)])


def test_missing_data_is_the_average_not_a_crash():
    no_aerials = keeper(1, aerial=0.0, aerial_n=0, sweep_n=0)
    result = sim.compute_similarity([no_aerials, keeper(2), keeper(3, aerial=0.4)])
    assert set(result["keepers"]) == {"1", "2", "3"}


def test_each_match_explains_itself(pool):
    result = sim.compute_similarity(pool)
    first = result["keepers"]["3"]["similar"][0]
    assert len(first["shared"]) == sim.SHARED_TRAITS
    keys = {t["feature"] for t in first["shared"]} | {first["different"]["feature"]}
    assert keys <= {f.key for f in sim.FEATURES}
    assert first["different"]["feature"] not in {t["feature"] for t in first["shared"]}


def test_the_difference_is_never_also_a_shared_trait():
    # Found on the 2018 data (Lloris - Halldorsson): both far above average on long
    # passing, but by very different amounts - the biggest gap, and still "shared".
    base = dict(on_target=40, total_passes=200, long_n=120, short_n=2, aerial_n=1)
    pool = [keeper(1, long_acc=0.95, save_pct=0.70, prog=0.5, **base),
            keeper(2, long_acc=0.62, save_pct=0.70, prog=0.5, **base),
            keeper(3, long_acc=0.30, save_pct=0.55, prog=0.8, sweep_dist=4, **base),
            keeper(4, long_acc=0.25, save_pct=0.85, prog=0.3, sweep_dist=16, **base),
            keeper(5, long_acc=0.35, save_pct=0.60, prog=0.7, gmx=2.0, **base),
            keeper(6, long_acc=0.28, save_pct=0.78, prog=0.4, gmx=-2.0, **base)]
    result = sim.compute_similarity(pool, top_n=5)
    pair = next(s for s in result["keepers"]["1"]["similar"] if s["player_id"] == 2)
    assert pair["different"]["feature"] == "long_accuracy"
    for entry in result["keepers"].values():
        for s in entry["similar"]:
            assert s["different"]["feature"] not in {t["feature"] for t in s["shared"]}


def test_goals_minus_xg_lower_is_described_as_better():
    assert sim.describe(-1.5, higher_is_better=False) == "well above average"
    assert sim.describe(1.5, higher_is_better=True) == "well above average"


def test_too_few_keepers_returns_a_note():
    result = sim.compute_similarity([keeper(1), keeper(2)])
    assert result["keepers"] == {} and "note" in result


def test_a_rate_with_no_signal_is_dropped_and_reported():
    # every keeper's true aerial rate is the same; tiny samples make it look different
    pool = [keeper(i, aerial=a, aerial_n=2, prog=0.3 + 0.1 * i, total_passes=200)
            for i, a in enumerate([1.0, 0.5, 1.0, 0.5, 1.0, 1.0], start=1)]
    result = sim.compute_similarity(pool)
    used = {f["key"] for f in result["method"]["features"]}
    dropped = {f["key"]: f for f in result["method"]["dropped_features"]}
    assert "aerial_success_rate" in dropped and "aerial_success_rate" not in used
    assert dropped["aerial_success_rate"]["reliability"] <= sim.MIN_RELIABILITY
    assert "progressive_pass_rate" in used               # real spread on 200 passes
    for entry in result["keepers"].values():
        for s in entry["similar"]:
            assert all(t["feature"] in used for t in s["shared"])


def test_reliability_basics():
    assert sim.reliability([(0.5, 1000), (0.9, 1000), (0.1, 1000)]) > 0.95
    assert sim.reliability([(1.0, 2), (0.5, 2), (1.0, 2), (0.5, 2)]) < 0
    assert sim.reliability([(0.5, 10)]) is None


def test_cosine_basics():
    assert sim.cosine([1, 0], [1, 0]) == pytest.approx(1.0)
    assert sim.cosine([1, 0], [-1, 0]) == pytest.approx(-1.0)
    assert sim.cosine([0, 0], [1, 1]) == 0.0
    assert math.isclose(sim.cosine([1, 1], [1, 0]), 1 / math.sqrt(2))


def test_real_output_schema_if_generated():
    path = Path(__file__).resolve().parent.parent / "output" / "43_3" / "similarity.json"
    if not path.exists():
        pytest.skip("similarity.json not generated - run 05_similarity.py")
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["method"]["min_minutes"] == sim.SIMILARITY_MIN_MINUTES
    assert data["keepers"], "no keepers compared"
    keepers = json.loads((path.parent / "keepers.json").read_text(encoding="utf-8"))
    known = {k["player_id"] for k in keepers["keepers"]}
    for pid, entry in data["keepers"].items():
        assert int(pid) in known
        assert 0 < len(entry["similar"]) <= sim.TOP_N
        for s in entry["similar"]:
            assert -1.0 <= s["score"] <= 1.0
            assert s["player_id"] in known
