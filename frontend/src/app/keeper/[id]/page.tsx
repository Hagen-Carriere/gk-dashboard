import fs from "fs";
import path from "path";
import Link from "next/link";
import type { SummaryFile, KeepersFile } from "@/lib/types";

// Generate static paths for all keepers
export async function generateStaticParams() {
  const keepersPath = path.join(
    process.cwd(),
    "public/data/43_3/keepers.json"
  );
  const keepers: KeepersFile = JSON.parse(
    fs.readFileSync(keepersPath, "utf-8")
  );
  return keepers.keepers.map((k) => ({ id: String(k.player_id) }));
}

async function getSummary(id: string): Promise<SummaryFile | null> {
  const filePath = path.join(
    process.cwd(),
    `public/data/43_3/${id}/summary.json`
  );
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xs font-mono text-text-muted mb-1">{label}</div>
      <div className="text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-xs text-text-dim mt-0.5">{sub}</div>}
    </div>
  );
}

export default async function KeeperPage({
  params,
}: {
  params: { id: string };
}) {
  const summary = await getSummary(params.id);

  if (!summary) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-2">Keeper not found</h1>
          <Link href="/" className="text-accent hover:underline text-sm">
            Back to overview
          </Link>
        </div>
      </main>
    );
  }

  const ss = summary.shot_stopping;
  const dist = summary.distribution;
  const sw = summary.sweeping;

  const goalsXgColor =
    ss.goals_minus_xg < 0
      ? "text-emerald-400"
      : ss.goals_minus_xg > 0
      ? "text-red-400"
      : "text-text";

  return (
    <main className="min-h-screen">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-bg/85 backdrop-blur-lg border-b border-border">
        <div className="max-w-5xl mx-auto px-6 py-3.5 flex justify-between items-center">
          <Link
            href="/"
            className="font-mono text-sm font-medium text-accent tracking-tight hover:opacity-80 transition-opacity"
          >
            ← gk-dashboard
          </Link>
        </div>
      </nav>

      {/* Header */}
      <section className="max-w-5xl mx-auto px-6 pt-24 pb-6">
        <div className="flex items-baseline gap-3 mb-1">
          <h1 className="text-3xl font-semibold tracking-tight">
            {summary.player_name}
          </h1>
        </div>
        <p className="text-text-muted text-sm">
          {summary.team} · {summary.matches_played} matches ·{" "}
          {summary.minutes_played} minutes · {summary.clean_sheets} clean sheet
          {summary.clean_sheets !== 1 ? "s" : ""}
        </p>
      </section>

      {/* Key stats */}
      <section className="max-w-5xl mx-auto px-6 pb-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard
            label="Save %"
            value={`${(ss.save_percentage * 100).toFixed(1)}%`}
            sub={`${ss.saves} saves / ${ss.shots_on_target_faced} on target`}
          />
          <div className="bg-bg-card border border-border rounded-card p-4">
            <div className="text-xs font-mono text-text-muted mb-1">
              Goals − xG
            </div>
            <div className={`text-2xl font-semibold tracking-tight ${goalsXgColor}`}>
              {ss.goals_minus_xg >= 0 ? "+" : ""}
              {ss.goals_minus_xg.toFixed(1)}
            </div>
            <div className="text-xs text-text-dim mt-0.5">
              {ss.goals_conceded} conceded / {ss.xg_faced.toFixed(1)} xG faced
            </div>
          </div>
          <StatCard
            label="Pass completion"
            value={`${(dist.completion_rate * 100).toFixed(0)}%`}
            sub={`${dist.total_passes} passes`}
          />
          <StatCard
            label="Sweeper actions"
            value={String(sw.total_actions)}
            sub={
              sw.total_actions > 0
                ? `avg ${sw.avg_distance_from_goal.toFixed(0)}yds from goal`
                : "No sweeper actions"
            }
          />
        </div>
      </section>

      {/* Shot stopping detail */}
      <section className="max-w-5xl mx-auto px-6 pb-8">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
          Shot Stopping
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <StatCard
            label="Shots faced"
            value={String(ss.shots_faced)}
          />
          <StatCard
            label="Diving saves"
            value={String(ss.diving_saves)}
            sub={ss.saves > 0 ? `${((ss.diving_saves / ss.saves) * 100).toFixed(0)}% of saves` : undefined}
          />
          <StatCard
            label="Standing saves"
            value={String(ss.standing_saves)}
          />
          <StatCard
            label="From outside box"
            value={ss.save_rate_outside_box != null ? `${(ss.save_rate_outside_box * 100).toFixed(0)}%` : "—"}
            sub="save rate"
          />
        </div>

        {/* Goal frame zone grid */}
        <div className="bg-bg-card border border-border rounded-card p-5">
          <div className="text-xs font-mono text-text-muted mb-3">
            Goal frame save rates
          </div>
          <div className="grid grid-cols-3 gap-1 max-w-xs">
            {(["Top Left", "Top Center", "Top Right", "Bottom Left", "Bottom Center", "Bottom Right"] as const).map(
              (zone) => {
                const key = `save_rate_${zone.toLowerCase().replace(" ", "_")}` as keyof typeof ss;
                const rate = ss[key] as number | null;
                return (
                  <div
                    key={zone}
                    className="bg-bg border border-border/50 rounded p-2 text-center"
                  >
                    <div className="text-xs text-text-dim mb-0.5">
                      {zone.replace("Top ", "↑").replace("Bottom ", "↓")}
                    </div>
                    <div
                      className={`text-sm font-mono font-medium ${
                        rate == null
                          ? "text-text-dim"
                          : rate >= 0.7
                          ? "text-emerald-400"
                          : rate <= 0.4
                          ? "text-red-400"
                          : "text-text-muted"
                      }`}
                    >
                      {rate != null ? `${(rate * 100).toFixed(0)}%` : "—"}
                    </div>
                  </div>
                );
              }
            )}
          </div>
          <div className="text-[10px] text-text-dim mt-2 font-mono">
            Keeper's perspective facing the field. Green ≥ 70%, Red ≤ 40%.
          </div>
        </div>
      </section>

      {/* Distribution detail */}
      <section className="max-w-5xl mx-auto px-6 pb-8">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
          Distribution
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
          <StatCard
            label="Short passes"
            value={`${(dist.short_accuracy * 100).toFixed(0)}%`}
            sub={`${dist.short_passes} attempts`}
          />
          <StatCard
            label="Long passes"
            value={`${(dist.long_accuracy * 100).toFixed(0)}%`}
            sub={`${dist.long_passes} attempts`}
          />
          <StatCard
            label="Goal kicks"
            value={String(dist.goal_kicks)}
            sub={dist.goal_kicks > 0 ? `avg ${dist.goal_kick_avg_length.toFixed(0)} yds` : undefined}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="→ Left" value={`${(dist.pct_left * 100).toFixed(0)}%`} />
          <StatCard label="→ Center" value={`${(dist.pct_center * 100).toFixed(0)}%`} />
          <StatCard label="→ Right" value={`${(dist.pct_right * 100).toFixed(0)}%`} />
        </div>
      </section>

      {/* Sweeping detail */}
      <section className="max-w-5xl mx-auto px-6 pb-16">
        <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
          Sweeping & Claiming
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard
            label="Success rate"
            value={sw.total_actions > 0 ? `${(sw.success_rate * 100).toFixed(0)}%` : "—"}
          />
          <StatCard label="Collections" value={String(sw.collections)} />
          <StatCard label="Punches" value={String(sw.punches)} />
          <StatCard label="Sweeps" value={String(sw.sweeps)} />
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-8 border-t border-border">
        <div className="text-xs text-text-dim">
          Data provided by{" "}
          <a href="https://statsbomb.com" className="text-text-muted hover:text-accent transition-colors">
            StatsBomb
          </a>{" "}
          · Built by{" "}
          <a href="https://hagen-carriere.github.io" className="text-text-muted hover:text-accent transition-colors">
            Hagen Carriere
          </a>
        </div>
      </footer>
    </main>
  );
}
