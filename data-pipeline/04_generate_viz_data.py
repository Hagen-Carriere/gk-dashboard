"""
Step 4: Generate frontend-ready JSON files.

Reads enriched intermediate data from step 3 and serializes into the
JSON schema defined in schemas.py:

    {OUTPUT_DIR}/competitions.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/keepers.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/{keeper_id}/shots.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/{keeper_id}/distribution.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/{keeper_id}/sweeping.json
    {OUTPUT_DIR}/{comp_id}_{season_id}/{keeper_id}/summary.json

Usage:
    python 04_generate_viz_data.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import COMPETITIONS, OUTPUT_DIR, MIN_MINUTES_THRESHOLD

INTERMEDIATE_DIR = PROJECT_ROOT / OUTPUT_DIR / "intermediate"
FINAL_OUTPUT_DIR = PROJECT_ROOT / OUTPUT_DIR


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def clean_val(v):
    """Convert pandas/numpy types to JSON-safe Python types."""
    if isinstance(v, float) and pd.isna(v):
        return None
    if hasattr(v, "item"):  # numpy scalar
        return v.item()
    return v


def clean_dict(d: dict) -> dict:
    """Recursively clean a dict for JSON serialization."""
    return {k: clean_val(v) for k, v in d.items()}


def write_json(data: dict | list, path: Path) -> None:
    """Write JSON with compact formatting."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------------------
# Outcome / pattern mapping
# ---------------------------------------------------------------------------

SHOT_OUTCOME_MAP = {
    "Goal": "Goal",
    "Saved": "Saved",
    "Off T": "Off Target",
    "Blocked": "Blocked",
    "Post": "Post",
    "Wayward": "Wayward",
    "Saved To Post": "Post",
    "Saved Off Target": "Off Target",
}

PLAY_PATTERN_MAP = {
    "Regular Play": "Regular Play",
    "From Corner": "From Corner",
    "From Free Kick": "From Free Kick",
    "From Counter": "From Counter",
    "From Throw In": "From Throw In",
    "From Goal Kick": "From Goal Kick",
    "From Keeper": "From Keeper",
}

PASS_OUTCOME_MAP = {
    "Complete": "Complete",
    "Incomplete": "Incomplete",
    "Out": "Out",
    "Injury Clearance": "Injury Clearance",
    "Pass Offside": "Incomplete",
    "Unknown": "Unknown",
}


def map_shot_outcome(raw: str | None) -> str:
    return SHOT_OUTCOME_MAP.get(raw, "Off Target") if raw else "Off Target"


def map_play_pattern(raw: str | None) -> str:
    return PLAY_PATTERN_MAP.get(raw, "Other") if raw else "Other"


def map_pass_outcome(raw: str | None) -> str:
    return PASS_OUTCOME_MAP.get(raw, "Unknown") if raw else "Unknown"


# ---------------------------------------------------------------------------
# competitions.json
# ---------------------------------------------------------------------------

def generate_competitions(summaries: pd.DataFrame, matches: pd.DataFrame) -> dict:
    comps = []
    for comp in COMPETITIONS:
        comp_matches = matches[
            (matches["competition_id"] == comp.competition_id)
            & (matches["season_id"] == comp.season_id)
        ]
        comp_keepers = summaries[
            summaries["minutes_played"] >= MIN_MINUTES_THRESHOLD
        ]
        comps.append({
            "competition_id": comp.competition_id,
            "season_id": comp.season_id,
            "competition_name": comp.competition_name,
            "season_name": comp.season_name,
            "match_count": len(comp_matches),
            "keeper_count": len(comp_keepers),
        })
    return {"competitions": comps}


# ---------------------------------------------------------------------------
# keepers.json
# ---------------------------------------------------------------------------

def generate_keepers_json(
    summaries: pd.DataFrame, comp_id: int, season_id: int, comp_name: str, season_name: str
) -> dict:
    qualified = summaries[summaries["minutes_played"] >= MIN_MINUTES_THRESHOLD].copy()
    qualified = qualified.sort_values("minutes_played", ascending=False)

    keepers = []
    for _, row in qualified.iterrows():
        ss = json.loads(row["shot_stopping_json"])
        dist = json.loads(row["distribution_json"])
        sw = json.loads(row["sweeping_json"])

        keepers.append(clean_dict({
            "player_id": row["player_id"],
            "player_name": row["player_name"],
            "team": row["team_name"],
            "matches_played": row["matches_played"],
            "minutes_played": row["minutes_played"],
            "shots_faced": ss["shots_faced"],
            "shots_on_target_faced": ss["shots_on_target_faced"],
            "saves": ss["saves"],
            "goals_conceded": ss["goals_conceded"],
            "save_percentage": ss["save_percentage"],
            "xg_faced": ss["xg_faced"],
            "goals_minus_xg": ss["goals_minus_xg"],
            "clean_sheets": row["clean_sheets"],
            "pass_completion_pct": dist["completion_rate"],
            "sweeper_actions": sw["total_actions"],
            "avg_sweep_distance": sw["avg_distance_from_goal"],
        }))

    return {
        "competition_id": comp_id,
        "season_id": season_id,
        "competition_name": comp_name,
        "season_name": season_name,
        "min_minutes_threshold": MIN_MINUTES_THRESHOLD,
        "keepers": keepers,
    }


# ---------------------------------------------------------------------------
# Per-keeper: shots.json
# ---------------------------------------------------------------------------

def generate_shots_json(
    keeper_shots: pd.DataFrame, player_id: int, player_name: str,
    team: str, comp_id: int
) -> dict:
    shots = []
    for _, r in keeper_shots.iterrows():
        # Parse freeze frame
        ff_raw = r.get("freeze_frame_json")
        freeze_frame = None
        if ff_raw and not pd.isna(ff_raw):
            try:
                ff_parsed = json.loads(ff_raw)
                freeze_frame = [
                    {
                        "player_id": p.get("player_id"),
                        "player_name": p.get("player_name"),
                        "position": p.get("position"),
                        "location": {"x": p.get("location_x"), "y": p.get("location_y")},
                        "teammate": p.get("teammate", False),
                    }
                    for p in ff_parsed
                ]
            except (json.JSONDecodeError, TypeError):
                freeze_frame = None

        keeper_loc = None
        if r.get("keeper_ff_x") is not None and not pd.isna(r.get("keeper_ff_x", float("nan"))):
            keeper_loc = {"x": clean_val(r["keeper_ff_x"]), "y": clean_val(r["keeper_ff_y"])}

        gf_loc = None
        if r.get("gf_x") is not None and not pd.isna(r.get("gf_x", float("nan"))):
            gf_loc = {"gf_x": clean_val(r["gf_x"]), "gf_y": clean_val(r["gf_y"])}

        end_loc = None
        if r.get("shot_end_x") is not None and not pd.isna(r.get("shot_end_x", float("nan"))):
            end_loc = {
                "x": clean_val(r["shot_end_x"]),
                "y": clean_val(r["shot_end_y"]),
                "z": clean_val(r.get("shot_end_z")),
            }

        shots.append(clean_dict({
            "event_id": r["event_id"],
            "match_id": r["match_id"],
            "match_label": r["match_label"],
            "minute": r["minute"],
            "second": r["second"],
            "period": r["period"],
            "shot_location": {"x": clean_val(r["shot_location_x"]), "y": clean_val(r["shot_location_y"])},
            "shot_end_location": end_loc,
            "goal_frame_location": gf_loc,
            "goal_frame_zone": clean_val(r.get("goal_frame_zone")),
            "shot_outcome": map_shot_outcome(r.get("shot_outcome")),
            "shot_zone": r.get("shot_zone"),
            "statsbomb_xg": clean_val(r["statsbomb_xg"]),
            "shot_body_part": clean_val(r.get("shot_body_part")),
            "shot_technique": clean_val(r.get("shot_technique")),
            "play_pattern": map_play_pattern(r.get("play_pattern")),
            "gk_action_type": clean_val(r.get("gk_action_type")),
            "gk_technique": clean_val(r.get("gk_technique")),
            "gk_body_part": clean_val(r.get("gk_body_part")),
            "gk_position": clean_val(r.get("gk_position")),
            "keeper_location": keeper_loc,
            "freeze_frame": freeze_frame,
        }))

    return {
        "player_id": int(player_id),
        "player_name": player_name,
        "team": team,
        "competition_id": comp_id,
        "shots": shots,
    }


# ---------------------------------------------------------------------------
# Per-keeper: distribution.json
# ---------------------------------------------------------------------------

def generate_distribution_json(
    keeper_passes: pd.DataFrame, player_id: int, player_name: str,
    team: str, comp_id: int
) -> dict:
    passes = []
    for _, r in keeper_passes.iterrows():
        passes.append(clean_dict({
            "event_id": r["event_id"],
            "match_id": r["match_id"],
            "match_label": r["match_label"],
            "minute": r["minute"],
            "second": r["second"],
            "period": r["period"],
            "start_location": {"x": clean_val(r["start_x"]), "y": clean_val(r["start_y"])},
            "end_location": {"x": clean_val(r["end_x"]), "y": clean_val(r["end_y"])},
            "pass_length": clean_val(r.get("pass_length")),
            "pass_length_category": clean_val(r.get("pass_length_category")),
            "outcome": map_pass_outcome(r.get("outcome")),
            "height": clean_val(r.get("height")),
            "body_part": clean_val(r.get("body_part")),
            "pass_type": clean_val(r.get("pass_type")),
            "is_progressive": bool(r.get("is_progressive", False)),
            "direction": clean_val(r.get("direction")),
        }))

    return {
        "player_id": int(player_id),
        "player_name": player_name,
        "team": team,
        "competition_id": comp_id,
        "passes": passes,
    }


# ---------------------------------------------------------------------------
# Per-keeper: sweeping.json
# ---------------------------------------------------------------------------

def generate_sweeping_json(
    keeper_sweep: pd.DataFrame, player_id: int, player_name: str,
    team: str, comp_id: int
) -> dict:
    actions = []
    for _, r in keeper_sweep.iterrows():
        actions.append(clean_dict({
            "event_id": r["event_id"],
            "match_id": r["match_id"],
            "match_label": r["match_label"],
            "minute": r["minute"],
            "second": r["second"],
            "period": r["period"],
            "location": {"x": clean_val(r["location_x"]), "y": clean_val(r["location_y"])},
            "action_type": clean_val(r.get("action_type")),
            "outcome_success": bool(r.get("outcome_success", False)),
            "distance_from_goal": clean_val(r.get("distance_from_goal")),
        }))

    return {
        "player_id": int(player_id),
        "player_name": player_name,
        "team": team,
        "competition_id": comp_id,
        "actions": actions,
    }


# ---------------------------------------------------------------------------
# Per-keeper: summary.json
# ---------------------------------------------------------------------------

def generate_summary_json(
    row: pd.Series, comp_id: int
) -> dict:
    ss = json.loads(row["shot_stopping_json"])
    dist = json.loads(row["distribution_json"])
    sw = json.loads(row["sweeping_json"])
    radar = json.loads(row["radar_json"])

    return {
        "player_id": int(row["player_id"]),
        "player_name": row["player_name"],
        "team": row["team_name"],
        "competition_id": comp_id,
        "matches_played": int(row["matches_played"]),
        "minutes_played": int(row["minutes_played"]),
        "clean_sheets": int(row["clean_sheets"]),
        "shot_stopping": clean_dict(ss),
        "distribution": clean_dict(dist),
        "sweeping": clean_dict(sw),
        "radar": clean_dict(radar),
    }


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    print("Loading intermediate data...")
    shots = pd.read_parquet(INTERMEDIATE_DIR / "shots_enriched.parquet")
    passes = pd.read_parquet(INTERMEDIATE_DIR / "passes_enriched.parquet")
    sweeping = pd.read_parquet(INTERMEDIATE_DIR / "sweeping.parquet")
    summaries = pd.read_parquet(INTERMEDIATE_DIR / "keeper_summaries.parquet")
    matches = pd.read_parquet(INTERMEDIATE_DIR / "matches.parquet")

    # Generate competitions.json
    comps = generate_competitions(summaries, matches)
    write_json(comps, FINAL_OUTPUT_DIR / "competitions.json")
    print(f"Wrote competitions.json ({len(comps['competitions'])} competitions)")

    for comp in COMPETITIONS:
        comp_dir_name = f"{comp.competition_id}_{comp.season_id}"
        comp_dir = FINAL_OUTPUT_DIR / comp_dir_name
        print(f"\nProcessing {comp.competition_name} {comp.season_name}...")

        # keepers.json
        keepers_data = generate_keepers_json(
            summaries, comp.competition_id, comp.season_id,
            comp.competition_name, comp.season_name,
        )
        write_json(keepers_data, comp_dir / "keepers.json")
        qualified_count = len(keepers_data["keepers"])
        print(f"  keepers.json: {qualified_count} keepers (>= {MIN_MINUTES_THRESHOLD} min)")

        # Per-keeper files
        for _, row in summaries.iterrows():
            pid = int(row["player_id"])
            pname = row["player_name"]
            team = row["team_name"]
            keeper_dir = comp_dir / str(pid)

            k_shots = shots[shots["keeper_player_id"] == pid]
            k_passes = passes[passes["player_id"] == pid]
            k_sweep = sweeping[sweeping["player_id"] == pid]

            write_json(
                generate_shots_json(k_shots, pid, pname, team, comp.competition_id),
                keeper_dir / "shots.json",
            )
            write_json(
                generate_distribution_json(k_passes, pid, pname, team, comp.competition_id),
                keeper_dir / "distribution.json",
            )
            write_json(
                generate_sweeping_json(k_sweep, pid, pname, team, comp.competition_id),
                keeper_dir / "sweeping.json",
            )
            write_json(
                generate_summary_json(row, comp.competition_id),
                keeper_dir / "summary.json",
            )

        print(f"  Per-keeper files: {len(summaries)} keepers × 4 files = {len(summaries) * 4} files")

    # Summary
    total_files = 1 + len(COMPETITIONS) + len(summaries) * 4 * len(COMPETITIONS)
    print(f"\nGeneration complete: {total_files} JSON files written to {FINAL_OUTPUT_DIR}")


if __name__ == "__main__":
    main()