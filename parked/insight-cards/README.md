# Insight cards (parked 2026-11-23)

Per-keeper tactical notes, taken off the site until they're finished. Nothing in
`frontend/` imports these, and this folder is outside `frontend/`, so it isn't built
or deployed.

- `InsightCard.tsx`: goes back to `frontend/src/components/`
- `insights.tsx`: goes back to `frontend/src/lib/`
- `wiring.patch`: the edits to `app/keeper/[id]/page.tsx` (cards on the keeper page)
  and `components/KeeperTable.tsx` (the "insight available" badge in the table)

## Restore

From the repo root:

    git mv parked/insight-cards/InsightCard.tsx frontend/src/components/InsightCard.tsx
    git mv parked/insight-cards/insights.tsx frontend/src/lib/insights.tsx
    git apply parked/insight-cards/wiring.patch

Then `npm run build` in `frontend/`. The patch was checked to apply cleanly on
2026-11-23; if the keeper page changes a lot before then, apply it with `--3way`.
