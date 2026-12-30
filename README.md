# Goalkeeper Analysis Dashboard

A web-based goalkeeper analysis tool built on [StatsBomb open data](https://github.com/statsbomb/open-data) that combines data pipeline engineering with competitive goalkeeping domain knowledge.

> **Status:** Pipeline, dashboard and keeper similarity model built; tests in CI. Live site: **[gk.hagencarriere.dev](https://gk.hagencarriere.dev)**.

## What This Does

Takes raw match event data from professional soccer competitions and transforms it into interactive goalkeeper performance analysis across three dimensions:

- **Shot stopping** — where shots came from, where they ended up on the goal frame, how the keeper responded, and what the expected goals model says about their performance
- **Distribution** — how the keeper plays the ball out, completion rates by pass type and length, directional tendencies
- **Sweeping & claiming** — how far the keeper operates from goal, how often they come for crosses, success rates on aerial challenges

Per-keeper tactical notes written from a goalkeeper's perspective are in progress (see `parked/insight-cards/`).

Plus a **keeper comparison** page and a **keeper similarity model**: for every keeper, the five keepers whose profile is most like theirs, with the traits they share and the one where they differ most.

## Keeper Similarity

`data-pipeline/05_similarity.py` - standard library only, tested in `tests/test_similarity.py`.

1. Keepers under 270 minutes are left out (and listed), not silently dropped.
2. Rates are **shrunk toward the tournament average in proportion to sample size**: 2 of 2 aerial duels isn't a perfect claimer.
3. **Reliability check:** a rate is kept only if keepers differ by more than luck alone would produce at their sample sizes (observed variance vs. binomial sampling variance). On the 2018 World Cup this drops short-pass accuracy (everyone completes ~98%) and aerial success (~4 attempts each); progressive pass rate is the most reliable feature (0.84).
4. Remaining features are z-scored; similarity is the cosine between keepers' profiles.

Limits, stated on the page too: one tournament, 3-7 matches per keeper, event data only. A match is a lead to watch film on, not a verdict.

## Data Checks

`data-pipeline/tests/` (72 tests) run in CI on every push, against the JSON the site actually ships:

- **Schema and ranges:** every field the frontend reads, enum values, rates 0-1, coordinates on the pitch and in the goal frame.
- **Consistency:** each `summary.json` is recomputed from its own shot list (counts, and save rate by zone and by goal-frame area) and must match.
- **Metric functions** from `03_compute_metrics.py`, on hand-worked examples.
- **Ingest checks** on the raw StatsBomb clone (64 matches, a goalkeeper in every lineup). These run locally and skip in CI, where the clone isn't present.

Two errors these checks caught and that are now fixed:

1. **Shot height units.** StatsBomb gives shot end height in yards; the pipeline divided by 2.44 (the crossbar in *meters*). Shots were drawn ~9% too high, 6 were clipped to the bar, and 28 moved from the bottom half of the goal to the top. The crossbar is now 8/3 yd.
2. **Six-yard box width.** Any shot from 6 yards out or closer was labelled "Six-Yard Box", including tight-angle shots from beside the box (51 shots). The six-yard box is now limited to its real width (y 30-50).

## Architecture

```
StatsBomb open data (JSON)
        │
   Python pipeline
   (ingest → extract → compute → serialize)
        │
   Pre-computed JSON
        │
   Next.js frontend
   (interactive dashboard)
```

The pipeline processes raw event data into pre-computed JSON files that the frontend reads statically. No database, no API server — the data is small enough that pre-computation keeps the architecture simple and the deployment free.

## Tech Stack

**Pipeline:** Python, pandas, mplsoccer, pytest
**Frontend:** Next.js, React, Tailwind, Recharts
**CI/CD:** GitHub Actions
**Hosting:** GitHub Pages (static export, deployed by `.github/workflows/pages.yml`)

## Running Locally

### Pipeline

```bash
cd data-pipeline
pip install -r requirements.txt
python 01_ingest.py
python 02_extract_gk_events.py
python 03_compute_metrics.py
python 04_generate_viz_data.py
python 05_similarity.py
cp output/43_3/similarity.json ../frontend/public/data/43_3/

# Run tests
python -m pytest tests/ -v
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Data Attribution

This project uses [StatsBomb open data](https://github.com/statsbomb/open-data), provided free for non-commercial use under the [StatsBomb Public Data License](https://github.com/statsbomb/open-data/blob/master/LICENSE.pdf).

Built by [Hagen Carriere](https://hagen-carriere.github.io).
