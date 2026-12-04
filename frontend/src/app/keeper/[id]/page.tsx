import fs from "fs";
import path from "path";
import Link from "next/link";
import type { SummaryFile, KeepersFile, ShotsFile, DistributionFile, SweepingFile, SimilarityFile } from "@/lib/types";
import { ShotMap } from "@/components/ShotMap";
import { GoalFrameViz } from "@/components/GoalFrameViz";
import { DistributionMap } from "@/components/DistributionMap";
import { SweeperMap } from "@/components/SweeperMap";
import { KeeperRadarChart } from "@/components/RadarChart";
import { SimilarKeepers, SimilarityMethod } from "@/components/SimilarKeepers";

const DATA_DIR = "public/data/43_3";

export async function generateStaticParams() {
  const keepersPath = path.join(process.cwd(), DATA_DIR, "keepers.json");
  const keepers: KeepersFile = JSON.parse(fs.readFileSync(keepersPath, "utf-8"));
  return keepers.keepers.map((k) => ({ id: String(k.player_id) }));
}

function readJSON<T>(id: string, file: string): T | null {
  try {
    const p = path.join(process.cwd(), DATA_DIR, id, file);
    return JSON.parse(fs.readFileSync(p, "utf-8"));
  } catch {
    return null;
  }
}

function readSimilarity(): SimilarityFile | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), DATA_DIR, "similarity.json"), "utf-8"));
  } catch {
    return null;
  }
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xs font-mono text-text-muted mb-1">{label}</div>
      <div className="text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-xs text-text-dim mt-0.5">{sub}</div>}
    </div>
  );
}

export default async function KeeperPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const summary = readJSON<SummaryFile>(params.id, "summary.json");
  const shotsFile = readJSON<ShotsFile>(params.id, "shots.json");
  const distFile = readJSON<DistributionFile>(params.id, "distribution.json");
  const sweepFile = readJSON<SweepingFile>(params.id, "sweeping.json");
  const similarity = readSimilarity();

  if (!summary) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-2">Keeper not found</h1>
          <Link href="/" className="text-accent hover:underline text-sm">Back to overview</Link>
        </div>
      </main>
    );
  }

  const ss = summary.shot_stopping;
  const dist = summary.distribution;
  const sw = summary.sweeping;

  const goalsXgColor =
    ss.goals_minus_xg < 0 ? "text-emerald-400" : ss.goals_minus_xg > 0 ? "text-red-400" : "text-text";

  return (
    <main className="min-h-screen">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-bg/85 backdrop-blur-lg border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-3.5 flex justify-between items-center">
          <Link href="/" className="font-mono text-sm font-medium text-accent tracking-tight hover:opacity-80 transition-opacity">
            ← gk-dashboard
          </Link>
        </div>
      </nav>

      {/* Header */}
      <section className="max-w-5xl mx-auto px-6 pt-24 pb-6">
        <h1 className="text-3xl font-semibold tracking-tight mb-1">{summary.player_name}</h1>
        <p className="text-text-muted text-sm">
          {summary.team} · {summary.matches_played} matches · {summary.minutes_played} min · {summary.clean_sheets} clean sheet{summary.clean_sheets !== 1 ? "s" : ""}
        </p>
      </section>

      {/* Key stats row */}
      <section className="max-w-5xl mx-auto px-6 pb-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Save %" value={`${(ss.save_percentage * 100).toFixed(1)}%`} sub={`${ss.saves} saves / ${ss.shots_on_target_faced} on target`} />
          <div className="bg-bg-card border border-border rounded-card p-4">
            <div className="text-xs font-mono text-text-muted mb-1">Goals − xG</div>
            <div className={`text-2xl font-semibold tracking-tight ${goalsXgColor}`}>
              {ss.goals_minus_xg >= 0 ? "+" : ""}{ss.goals_minus_xg.toFixed(1)}
            </div>
            <div className="text-xs text-text-dim mt-0.5">{ss.goals_conceded} conceded / {ss.xg_faced.toFixed(1)} xG faced</div>
          </div>
          <StatCard label="Pass completion" value={`${(dist.completion_rate * 100).toFixed(0)}%`} sub={`${dist.total_passes} passes`} />
          <StatCard label="Sweeper actions" value={String(sw.total_actions)} sub={sw.total_actions > 0 ? `avg ${sw.avg_distance_from_goal.toFixed(0)}yds from goal` : "No actions"} />
        </div>
      </section>

      {/* Radar profile */}
      <section className="max-w-5xl mx-auto px-6 pb-10">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-5 pb-2 border-b border-border">
          Profile
        </h2>
        <div className="flex flex-col sm:flex-row items-start gap-6">
          <KeeperRadarChart profile={summary.radar} label={summary.player_name} />
          <div className="text-xs text-text-dim leading-relaxed max-w-xs pt-2">
            <p className="mb-2">
              Percentile rank among all goalkeepers in the competition. 
              Higher values (outer ring) indicate stronger performance relative to peers.
            </p>
            <p>
              Shot-stopping axes are on the left, distribution on the right, 
              sweeping at the bottom.
            </p>
          </div>
        </div>
      </section>

      {/* ============ SIMILAR KEEPERS ============ */}
      {similarity && (
        <section className="max-w-5xl mx-auto px-6 pb-10">
          <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-5 pb-2 border-b border-border">
            Most Similar Keepers
          </h2>
          <SimilarKeepers playerId={summary.player_id} data={similarity} />
          <SimilarityMethod data={similarity} />
        </section>
      )}

      {/* ============ SHOT STOPPING ============ */}
      <section className="max-w-5xl mx-auto px-6 pb-10">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-5 pb-2 border-b border-border">
          Shot Stopping
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Shot map */}
          <div>
            <h3 className="text-sm font-medium text-text-muted mb-3">Shots faced</h3>
            {shotsFile && <ShotMap shots={shotsFile.shots} />}
          </div>

          {/* Goal frame */}
          <div>
            <h3 className="text-sm font-medium text-text-muted mb-3">Goal frame</h3>
            {shotsFile && <GoalFrameViz shots={shotsFile.shots} />}

            {/* Technique breakdown */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <StatCard label="Diving saves" value={String(ss.diving_saves)} sub={ss.saves > 0 ? `${((ss.diving_saves / ss.saves) * 100).toFixed(0)}% of saves` : undefined} />
              <StatCard label="Standing saves" value={String(ss.standing_saves)} />
            </div>
          </div>
        </div>

        {/* Zone save rates */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([
            ["Six-yard box", ss.save_rate_six_yard],
            ["Box central", ss.save_rate_box_central],
            ["Box wide", ss.save_rate_box_wide],
            ["Outside box", ss.save_rate_outside_box],
          ] as const).map(([label, rate]) => (
            <StatCard
              key={label}
              label={label}
              value={rate != null ? `${(rate * 100).toFixed(0)}%` : "—"}
              sub="save rate"
            />
          ))}
        </div>
      </section>

      {/* ============ DISTRIBUTION ============ */}
      <section className="max-w-5xl mx-auto px-6 pb-10">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-5 pb-2 border-b border-border">
          Distribution
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Distribution map */}
          <div>
            <h3 className="text-sm font-medium text-text-muted mb-3">Pass map</h3>
            {distFile && <DistributionMap passes={distFile.passes} />}
          </div>

          {/* Distribution stats */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="Short" value={`${(dist.short_accuracy * 100).toFixed(0)}%`} sub={`${dist.short_passes} passes`} />
              <StatCard label="Medium" value={`${(dist.medium_accuracy * 100).toFixed(0)}%`} sub={`${dist.medium_passes} passes`} />
              <StatCard label="Long" value={`${(dist.long_accuracy * 100).toFixed(0)}%`} sub={`${dist.long_passes} passes`} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="→ Left" value={`${(dist.pct_left * 100).toFixed(0)}%`} />
              <StatCard label="→ Center" value={`${(dist.pct_center * 100).toFixed(0)}%`} />
              <StatCard label="→ Right" value={`${(dist.pct_right * 100).toFixed(0)}%`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Goal kicks" value={String(dist.goal_kicks)} sub={dist.goal_kicks > 0 ? `avg ${dist.goal_kick_avg_length.toFixed(0)} yds` : undefined} />
              <StatCard label="Progressive" value={String(dist.progressive_passes)} sub={`${(dist.progressive_pass_rate * 100).toFixed(0)}% of passes`} />
            </div>
          </div>
        </div>
      </section>

      {/* ============ SWEEPING ============ */}
      <section className="max-w-5xl mx-auto px-6 pb-16">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-5 pb-2 border-b border-border">
          Sweeping & Claiming
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div>
            <h3 className="text-sm font-medium text-text-muted mb-3">Action map</h3>
            {sweepFile && <SweeperMap actions={sweepFile.actions} />}
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Success rate" value={sw.total_actions > 0 ? `${(sw.success_rate * 100).toFixed(0)}%` : "—"} />
              <StatCard label="Avg distance" value={sw.total_actions > 0 ? `${sw.avg_distance_from_goal.toFixed(0)} yds` : "—"} sub="from goal line" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Collections" value={String(sw.collections)} />
              <StatCard label="Punches" value={String(sw.punches)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Sweeps" value={String(sw.sweeps)} />
              <StatCard label="Aerial success" value={sw.aerial_attempts > 0 ? `${(sw.aerial_success_rate * 100).toFixed(0)}%` : "—"} sub={`${sw.aerial_attempts} attempts`} />
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-8 border-t border-border">
        <div className="text-xs text-text-dim">
          Data provided by{" "}
          <a href="https://statsbomb.com" className="text-text-muted hover:text-accent transition-colors">StatsBomb</a>
          {" · Built by "}
          <a href="https://hagen-carriere.github.io" className="text-text-muted hover:text-accent transition-colors">Hagen Carriere</a>
        </div>
      </footer>
    </main>
  );
}
