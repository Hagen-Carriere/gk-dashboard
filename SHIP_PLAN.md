# Ship plan - goalkeeper dashboard live (C-002)

Drafted 2026-11-19 from the repo as it stands (last commit Jun 2). Tracks
`professional/career/credentials/C-002.md`. Each step ships on its own.

## Where it stands

- Pipeline 01-04, schemas and a GitHub Actions workflow: **done**.
- Tests: the original 31 were `pytest.skip("TODO")` stubs. Replaced 2026-11-23 with real
  tests (72 in all, incl. similarity) against the shipped JSON. They caught two data
  errors, fixed in `03_compute_metrics.py` and patched into the shipped JSON: shot height
  read as meters instead of yards, and the six-yard box had no width limit. See README
  "Data Checks". **Rerun 03 -> 05 on Windows once** so `output/intermediate/*.parquet`
  matches; the JSON should come out identical to what's committed.
- Frontend: Next.js static export (`output: "export"`), landing page, keeper page,
  pitch visuals, comparison tool: **done**.
- **Insight cards parked 2026-11-23** in `parked/insight-cards/`, with restore steps in its README.
- No live URL yet.

## Steps

1. **Insight cards: done (parked).** They ship later; restore steps in `parked/insight-cards/README.md`.
2. **Tests green locally:** `python -m pytest data-pipeline/tests -v` (Windows, Python
   3.14: keep the `python -m` prefix).
3. **CI builds the frontend too:** add a `frontend` job to `.github/workflows/pipeline.yml`
   (`npm ci && npm run build` in `frontend/`, Node 20+), triggered on `frontend/**`.
   The full pipeline stays out of CI: it needs the StatsBomb clone (`raw/open-data`).
   Check the repo is public (unlimited Actions minutes); a private repo shares the
   account's free minutes, which the engine repo used up.
4. **Deploy on GitHub Pages** (decided 2026-12-30, instead of Vercel - no server, no new
   account): `.github/workflows/pages.yml` reruns the data checks, builds the static
   export and publishes `frontend/out` on every push to `main`. Settings -> Pages ->
   Source: "GitHub Actions". The repo must be public. Cold-load the URL in a private
   window: every page, every keeper, and the compare page.
5. **Domain:** `hagencarriere.dev` is live (Cloudflare, Dec 28) on the portfolio.
   `gk.hagencarriere.dev`: a Cloudflare CNAME `gk` -> `hagen-carriere.github.io`,
   DNS only (grey cloud); then Settings -> Pages -> Custom domain, and Enforce HTTPS
   once the certificate is issued. No `CNAME` file: Pages ignores it for workflow
   deploys. The domain is already verified for the account, which covers subdomains.
6. **README:** status line, live URL, two screenshots, what each view shows, a CI badge.
7. **Portfolio card** on the website linking the live dashboard and the repo.

## Keeper similarity view (C-007) - for the LA Galaxy application

Added 2026-11-23. Ravichandra Ramineni (LA Galaxy, Associate Data Scientist) lists
"player similarity models" first. The pipeline already has what it needs: the eight
features behind `compute_radar_profiles` (03_compute_metrics.py) - save %, goals - xG,
short / long pass accuracy, progressive pass rate, sweep distance, claiming success,
in-box save rate. Ship it with the dashboard or right after; it shouldn't hold up the DM.

1. **Pipeline step `05_similarity.py`** (reads `keeper_summaries.parquet`):
   - Keepers under a minutes floor (e.g. 270 = three full matches) are left out and
     listed as "too few minutes", not silently dropped.
   - Standardise the eight underlying metrics (z-scores, not the percentiles: they
     throw away distance), handle missing values explicitly (e.g. no aerial duels).
   - Cosine similarity between keepers; for each keeper the top 5, each with the three
     features most alike and the one most different - the "why", which is what a
     coaching staff reads.
   - Output `similarity.json` next to the other frontend data; add it to the schema.
2. **Tests first** (`tests/test_similarity.py`): a keeper isn't in its own list; the
   score is symmetric; two keepers with identical profiles are each other's #1; the
   minutes floor excludes and reports; output matches the schema.
3. **Frontend:** a "Most similar keepers" card on `keeper/[id]` - score, the three
   shared strengths, the one difference - each linking to the existing compare page
   (`CompareClient`) with both keepers loaded.
4. **A short "How similarity works" note** on the page: features, method, and the limits
   (one tournament, small samples). Being plain about limits reads as analyst maturity.
5. **Optional, bigger pool:** turn on the 2018 + 2022 World Cups together (config.py
   already has 2022 commented out for "Milestone 7"). More keepers make the neighbours
   meaningful, and 2022 has StatsBomb 360 data - the start of the tracking-data story
   (C-004). Re-check run time and the tests' fixtures.

Evidence for the credential: the live page, the tests in CI.

## Done means (the credential's evidence)

Live URL, CI green on `main`, README with the URL. Then `/credential C-002` (in
`professional/`) drafts the resume bullets with that evidence for you to verify.
