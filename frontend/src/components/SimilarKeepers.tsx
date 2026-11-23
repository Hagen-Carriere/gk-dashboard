/**
 * "Most similar keepers" - from data-pipeline/05_similarity.py (similarity.json).
 *
 * Each match shows the score, the traits the two keepers share and the one where
 * they differ most, and links to the compare page with both keepers loaded.
 * The method note below it says what the model can and can't tell you.
 */

import Link from "next/link";
import type { SimilarityFile, SimilarityTrait } from "@/lib/types";

function fmt(value: number, unit: SimilarityTrait["unit"]): string {
  if (unit === "pct") return `${(value * 100).toFixed(0)}%`;
  if (unit === "per90") return `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
  return `${value.toFixed(1)} yds`;
}

function ScoreBar({ score }: { score: number }) {
  // cosine -1..1 shown as 0..100% fill
  const pct = Math.max(0, Math.min(100, ((score + 1) / 2) * 100));
  return (
    <div className="flex items-center gap-2" title={`Cosine similarity ${score.toFixed(2)}`}>
      <div className="h-1.5 w-20 rounded-full bg-border overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-xs text-text-muted">{score.toFixed(2)}</span>
    </div>
  );
}

export function SimilarKeepers({ playerId, data }: { playerId: number; data: SimilarityFile | null }) {
  if (!data) return null;
  const entry = data.keepers[String(playerId)];
  const excluded = data.excluded.find((e) => e.player_id === playerId);

  if (!entry) {
    return (
      <p className="text-sm text-text-dim">
        {excluded
          ? `Not compared: ${excluded.minutes_played} minutes played, under the ${data.method.min_minutes}-minute floor. Too little evidence to say who this keeper plays like.`
          : "No similarity data for this keeper."}
      </p>
    );
  }

  return (
    <div>
      {entry.profile_strength < 0.5 && (
        <p className="text-xs text-text-dim mb-4">
          This keeper&apos;s profile sits close to the tournament average on most features, so
          these matches are looser than most.
        </p>
      )}
      <div className="space-y-3">
        {entry.similar.map((s) => (
          <div key={s.player_id} className="bg-bg-card border border-border rounded-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div>
                <Link href={`/keeper/${s.player_id}`} className="font-medium hover:text-accent transition-colors">
                  {s.player_name}
                </Link>
                <span className="text-text-dim text-sm"> · {s.team}</span>
              </div>
              <div className="flex items-center gap-4">
                <ScoreBar score={s.score} />
                <Link
                  href={`/compare?a=${playerId}&b=${s.player_id}`}
                  className="text-xs font-mono text-accent hover:underline"
                >
                  compare →
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mb-2">
              {s.shared.map((t) => (
                <span
                  key={t.feature}
                  className="text-xs bg-tag-bg text-tag-text rounded px-2 py-1"
                  title={`${fmt(t.value, t.unit)} vs ${fmt(t.other_value, t.unit)}`}
                >
                  {t.label}: {t.description}
                </span>
              ))}
            </div>
            <p className="text-xs text-text-dim">
              Differ most on <span className="text-text-muted">{s.different.label}</span>:{" "}
              {fmt(s.different.value, s.different.unit)} vs {fmt(s.different.other_value, s.different.unit)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SimilarityMethod({ data }: { data: SimilarityFile | null }) {
  if (!data) return null;
  const m = data.method;
  return (
    <details className="mt-5 text-xs text-text-dim leading-relaxed">
      <summary className="cursor-pointer text-text-muted hover:text-accent transition-colors">
        How similarity works
      </summary>
      <div className="mt-3 space-y-2 max-w-3xl">
        <p>
          {m.keepers_compared} keepers with at least {m.min_minutes} minutes are compared on{" "}
          {m.features.map((f) => f.label).join(", ")}. Similarity is the cosine of their
          standardised (z-score) profiles: 1 means the same shape of strengths and weaknesses.
        </p>
        <p>
          <span className="text-text-muted">Small samples are shrunk toward the tournament average</span>{" "}
          before comparing: a keeper who won 2 of 2 aerial duels isn&apos;t treated as a perfect
          claimer. Each rate is blended with the average in proportion to how little evidence there is.
        </p>
        {data.method.dropped_features.length > 0 && (
          <p>
            <span className="text-text-muted">Left out, with no detectable signal:</span>{" "}
            {m.dropped_features
              .map((f) => `${f.label} (reliability ${f.reliability.toFixed(2)})`)
              .join(", ")}
            . In one tournament, keepers differ on these no more than luck alone would make them
            at their sample sizes, so including them would match keepers on noise.
          </p>
        )}
        <p>
          Limits: one tournament (2018 World Cup), three to seven matches per keeper, event data
          only (no tracking). Treat a match as a lead to watch film on, not a verdict.
        </p>
      </div>
    </details>
  );
}
