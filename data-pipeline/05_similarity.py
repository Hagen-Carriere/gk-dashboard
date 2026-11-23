"""
Step 5: Keeper similarity.

For each keeper, the keepers whose profile is most like theirs - and why.

Reads the files step 4 wrote:

    {OUTPUT_DIR}/{comp_id}_{season_id}/keepers.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/{keeper_id}/summary.json

and writes:

    {OUTPUT_DIR}/{comp_id}_{season_id}/similarity.json

Method (also shown on the keeper page, "How similarity works"):

1. Keepers under SIMILARITY_MIN_MINUTES are left out, and listed as such.
2. Seven features, one tournament: save %, goals - xG per 90, short and long pass
   accuracy, progressive pass rate, average sweeping distance, aerial success.
3. Small samples are shrunk toward the tournament average before anything else.
   A keeper who won 2 of 2 aerial duels isn't treated as a 100% claimer: a rate
   becomes (successes + k * average) / (attempts + k), so it moves toward the
   average in proportion to how little evidence there is. k is per feature (PRIORS).
4. Reliability check: for each rate, is the spread between keepers bigger than
   luck alone would produce at their sample sizes? (observed variance vs the
   average binomial variance p(1-p)/n). A rate with reliability <= MIN_RELIABILITY
   has no detectable signal in this tournament and is dropped - reported, not hidden.
   On the 2018 World Cup that drops short pass accuracy (everyone completes ~98%)
   and aerial success (~4 attempts each).
5. Each remaining feature becomes a z-score across the keepers compared.
6. Similarity is the cosine of two keepers' z-score vectors (1 = the same shape of
   strengths and weaknesses, 0 = unrelated, -1 = opposite). For each pair it also
   names the traits they share most and the one where they differ most.

Standard library only, so it runs anywhere the pipeline's JSON exists.

Usage:
    python 05_similarity.py
"""

from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

try:
    from config import COMPETITIONS, OUTPUT_DIR
except ImportError:  # imported by tests without the pipeline's config
    COMPETITIONS, OUTPUT_DIR = [], Path("data-pipeline/output")

SIMILARITY_MIN_MINUTES = 270      # three full matches
MIN_RELIABILITY = 0.0             # rates at or below this carry no detectable signal
TOP_N = 5
SHARED_TRAITS = 3


# ---------------------------------------------------------------------------
# Features
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class Feature:
    key: str
    label: str
    higher_is_better: bool
    # (value, sample size) from a summary.json; value None = no data
    read: Callable[[dict], tuple[float | None, float]]
    prior_strength: float          # k: how many "average" observations to blend in
    unit: str = "pct"              # pct | per90 | yards


def _rate(section: str, rate_key: str, n_key: str) -> Callable[[dict], tuple[float | None, float]]:
    def read(s: dict) -> tuple[float | None, float]:
        n = float(s[section].get(n_key) or 0)
        v = s[section].get(rate_key)
        return (None, 0.0) if n == 0 or v is None else (float(v), n)
    return read


def _goals_minus_xg_per90(s: dict) -> tuple[float | None, float]:
    minutes = float(s.get("minutes_played") or 0)
    v = s["shot_stopping"].get("goals_minus_xg")
    if minutes == 0 or v is None:
        return None, 0.0
    return float(v) * 90.0 / minutes, minutes / 90.0          # sample = matches


def _sweep_distance(s: dict) -> tuple[float | None, float]:
    n = float(s["sweeping"].get("total_actions") or 0)
    v = s["sweeping"].get("avg_distance_from_goal")
    return (None, 0.0) if n == 0 or v is None else (float(v), n)


FEATURES: list[Feature] = [
    Feature("save_percentage", "Save %", True,
            _rate("shot_stopping", "save_percentage", "shots_on_target_faced"), 10),
    Feature("goals_minus_xg_per90", "Goals - xG per 90", False, _goals_minus_xg_per90, 3,
            "per90"),
    Feature("short_accuracy", "Short pass accuracy", True,
            _rate("distribution", "short_accuracy", "short_passes"), 20),
    Feature("long_accuracy", "Long pass accuracy", True,
            _rate("distribution", "long_accuracy", "long_passes"), 20),
    Feature("progressive_pass_rate", "Progressive pass rate", True,
            _rate("distribution", "progressive_pass_rate", "total_passes"), 20),
    Feature("sweep_distance", "Sweeping distance", True, _sweep_distance, 3, "yards"),
    Feature("aerial_success_rate", "Aerial success", True,
            _rate("sweeping", "aerial_success_rate", "aerial_attempts"), 5),
]


# ---------------------------------------------------------------------------
# Maths (plain Python: 30-odd keepers x 7 features)
# ---------------------------------------------------------------------------

def shrink(value: float | None, n: float, prior: float, k: float) -> float:
    """Blend toward the prior in proportion to how little evidence there is."""
    if value is None or n <= 0:
        return prior
    return (value * n + prior * k) / (n + k)


def weighted_mean(pairs: list[tuple[float, float]]) -> float:
    total = sum(n for _, n in pairs)
    if total == 0:
        return 0.0
    return sum(v * n for v, n in pairs) / total


def reliability(pairs: list[tuple[float, float]]) -> float | None:
    """Share of the between-keeper variance of a rate that isn't sampling noise.
    1 = all signal, 0 = what luck alone would give, < 0 = less spread than luck."""
    pairs = [(v, n) for v, n in pairs if n > 0]
    if len(pairs) < 3:
        return None
    p = weighted_mean(pairs)
    xs = [v for v, _ in pairs]
    m = sum(xs) / len(xs)
    observed = sum((x - m) ** 2 for x in xs) / len(xs)
    noise = sum(p * (1 - p) / n for _, n in pairs) / len(pairs)
    if observed == 0:
        return 0.0
    return (observed - noise) / observed


def zscores(values: list[float]) -> list[float]:
    m = sum(values) / len(values)
    sd = math.sqrt(sum((v - m) ** 2 for v in values) / len(values))
    return [0.0 if sd == 0 else (v - m) / sd for v in values]


def cosine(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0 or nb == 0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def describe(z: float, higher_is_better: bool) -> str:
    """Plain words for where a keeper sits on one feature (in the good direction)."""
    good = z if higher_is_better else -z
    if good >= 1.0:
        return "well above average"
    if good >= 0.4:
        return "above average"
    if good <= -1.0:
        return "well below average"
    if good <= -0.4:
        return "below average"
    return "around average"


# ---------------------------------------------------------------------------
# The model
# ---------------------------------------------------------------------------

def compute_similarity(summaries: list[dict], min_minutes: int = SIMILARITY_MIN_MINUTES,
                       top_n: int = TOP_N) -> dict:
    """summaries: summary.json dicts. Returns the similarity.json payload (no ids)."""
    included = [s for s in summaries if (s.get("minutes_played") or 0) >= min_minutes]
    excluded = [{"player_id": s["player_id"], "player_name": s["player_name"],
                 "team": s.get("team"), "minutes_played": s.get("minutes_played"),
                 "reason": f"under {min_minutes} minutes"}
                for s in summaries if (s.get("minutes_played") or 0) < min_minutes]
    if len(included) < 3:
        return {"keepers": {}, "excluded": excluded, "features": [],
                "note": "fewer than 3 keepers above the minutes floor"}

    raw = {f.key: [f.read(s) for s in included] for f in FEATURES}
    priors = {f.key: weighted_mean([(v, n) for v, n in raw[f.key] if v is not None])
              for f in FEATURES}
    rel = {f.key: (reliability([(v, n) for v, n in raw[f.key] if v is not None])
                   if f.unit == "pct" else None) for f in FEATURES}
    active = [f for f in FEATURES if rel[f.key] is None or rel[f.key] > MIN_RELIABILITY]
    dropped = [f for f in FEATURES if f not in active]
    adjusted = {f.key: [shrink(v, n, priors[f.key], f.prior_strength) for v, n in raw[f.key]]
                for f in FEATURES}
    z = {f.key: zscores(adjusted[f.key]) for f in active}

    vectors = [[z[f.key][i] for f in active] for i in range(len(included))]
    out: dict[str, dict] = {}
    for i, s in enumerate(included):
        scored = []
        for j, o in enumerate(included):
            if i == j:
                continue
            scored.append((cosine(vectors[i], vectors[j]), j))
        scored.sort(key=lambda t: (-t[0], included[t[1]]["player_name"]))

        similar = []
        for score, j in scored[:top_n]:
            gaps = []
            for f in active:
                zi, zj = z[f.key][i], z[f.key][j]
                gaps.append((abs(zi - zj), f, zi, zj))
            # the biggest gap is the difference; shared traits come from the rest:
            # closest on features where both are away from average in the same
            # direction, then closest overall
            diff = max(gaps, key=lambda g: g[0])
            others = [g for g in gaps if g[1] != diff[1]]
            meaningful = [g for g in others
                          if g[2] * g[3] > 0 and min(abs(g[2]), abs(g[3])) >= 0.4]
            shared = sorted(meaningful, key=lambda g: g[0])[:SHARED_TRAITS]
            if len(shared) < SHARED_TRAITS:
                rest = [g for g in sorted(others, key=lambda g: g[0]) if g not in shared]
                shared += rest[:SHARED_TRAITS - len(shared)]

            def trait(g) -> dict:
                _, f, zi, zj = g
                return {"feature": f.key, "label": f.label, "unit": f.unit,
                        "value": round(adjusted[f.key][i], 4),
                        "other_value": round(adjusted[f.key][j], 4),
                        "z": round(zi, 2), "other_z": round(zj, 2),
                        "description": describe(zi, f.higher_is_better),
                        "other_description": describe(zj, f.higher_is_better)}

            o = included[j]
            similar.append({"player_id": o["player_id"], "player_name": o["player_name"],
                            "team": o.get("team"), "score": round(score, 3),
                            "shared": [trait(g) for g in shared],
                            "different": trait(diff)})

        strength = math.sqrt(sum(x * x for x in vectors[i]) / len(active))
        out[str(s["player_id"])] = {
            "player_name": s["player_name"], "team": s.get("team"),
            "minutes_played": s.get("minutes_played"),
            # how far from an all-average profile; near 0, cosine matches mean little
            "profile_strength": round(strength, 3),
            "similar": similar,
        }

    return {
        "method": {
            "features": [{"key": f.key, "label": f.label, "higher_is_better": f.higher_is_better,
                          "prior_strength": f.prior_strength,
                          "tournament_average": round(priors[f.key], 4),
                          "reliability": None if rel[f.key] is None else round(rel[f.key], 2)}
                         for f in active],
            "dropped_features": [{"key": f.key, "label": f.label,
                                  "reliability": round(rel[f.key], 2),
                                  "reason": "no detectable signal: keepers differ no more than "
                                            "luck would make them at these sample sizes"}
                                 for f in dropped],
            "min_reliability": MIN_RELIABILITY,
            "min_minutes": min_minutes,
            "similarity": "cosine of z-scored, sample-size-shrunk, reliability-checked features",
            "keepers_compared": len(included),
        },
        "keepers": out,
        "excluded": excluded,
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def load_summaries(comp_dir: Path) -> list[dict]:
    keepers = json.loads((comp_dir / "keepers.json").read_text(encoding="utf-8"))
    out = []
    for k in keepers["keepers"]:
        p = comp_dir / str(k["player_id"]) / "summary.json"
        if p.exists():
            out.append(json.loads(p.read_text(encoding="utf-8")))
    return out


def main() -> None:
    root = PROJECT_ROOT / OUTPUT_DIR
    for comp in COMPETITIONS:
        comp_dir = root / f"{comp.competition_id}_{comp.season_id}"
        if not (comp_dir / "keepers.json").exists():
            print(f"skip {comp_dir.name}: no keepers.json (run step 4 first)")
            continue
        result = compute_similarity(load_summaries(comp_dir))
        result.update({"competition_id": comp.competition_id, "season_id": comp.season_id,
                       "competition_name": comp.competition_name,
                       "season_name": comp.season_name})
        (comp_dir / "similarity.json").write_text(
            json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"{comp_dir.name}: similarity for {len(result['keepers'])} keepers, "
              f"{len(result['excluded'])} under the minutes floor")


if __name__ == "__main__":
    main()
