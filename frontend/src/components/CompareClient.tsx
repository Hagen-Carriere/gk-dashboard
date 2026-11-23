"use client";

import { useState, useEffect } from "react";
import type { KeeperOverviewRow, SummaryFile, ShotsFile } from "@/lib/types";
import { KeeperRadarChart } from "./RadarChart";
import { ShotMap } from "./ShotMap";
import { GoalFrameViz } from "./GoalFrameViz";

interface CompareClientProps {
  keepers: KeeperOverviewRow[];
}

function KeeperSelect({
  keepers,
  selected,
  onChange,
  label,
}: {
  keepers: KeeperOverviewRow[];
  selected: number | null;
  onChange: (id: number) => void;
  label: string;
}) {
  return (
    <div>
      <label className="text-xs font-mono text-text-muted mb-1 block">{label}</label>
      <select
        value={selected ?? ""}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full bg-bg-card border border-border rounded-card px-3 py-2.5 text-sm text-text focus:border-accent focus:outline-none"
      >
        <option value="" disabled>Select a keeper</option>
        {keepers.map((k) => (
          <option key={k.player_id} value={k.player_id}>
            {k.player_name} ({k.team})
          </option>
        ))}
      </select>
    </div>
  );
}

function StatRow({
  label,
  valA,
  valB,
  format = "number",
  lowerBetter = false,
}: {
  label: string;
  valA: number | null;
  valB: number | null;
  format?: "number" | "pct" | "plusminus";
  lowerBetter?: boolean;
}) {
  const fmt = (v: number | null) => {
    if (v == null) return "—";
    if (format === "pct") return `${(v * 100).toFixed(1)}%`;
    if (format === "plusminus") return v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1);
    return Number.isInteger(v) ? String(v) : v.toFixed(1);
  };

  const aWins =
    valA != null && valB != null
      ? lowerBetter
        ? valA < valB
        : valA > valB
      : false;
  const bWins =
    valA != null && valB != null
      ? lowerBetter
        ? valB < valA
        : valB > valA
      : false;

  return (
    <div className="grid grid-cols-3 py-2 border-b border-border/30 text-sm">
      <div className={`font-mono text-right pr-4 ${aWins ? "text-accent font-medium" : "text-text-muted"}`}>
        {fmt(valA)}
      </div>
      <div className="text-center text-xs text-text-dim font-mono self-center">{label}</div>
      <div className={`font-mono pl-4 ${bWins ? "text-accent font-medium" : "text-text-muted"}`}>
        {fmt(valB)}
      </div>
    </div>
  );
}

export function CompareClient({ keepers }: CompareClientProps) {
  const [idA, setIdA] = useState<number | null>(null);
  const [idB, setIdB] = useState<number | null>(null);
  const [summaryA, setSummaryA] = useState<SummaryFile | null>(null);
  const [summaryB, setSummaryB] = useState<SummaryFile | null>(null);
  const [shotsA, setShotsA] = useState<ShotsFile | null>(null);
  const [shotsB, setShotsB] = useState<ShotsFile | null>(null);

  // Preselect from the URL (/compare?a=ID&b=ID), e.g. the similar-keepers links
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const a = Number(q.get("a")), b = Number(q.get("b"));
    const known = new Set(keepers.map((k) => k.player_id));
    if (known.has(a)) setIdA(a);
    if (known.has(b)) setIdB(b);
  }, [keepers]);

  // Fetch data when selection changes
  useEffect(() => {
    if (!idA) { setSummaryA(null); setShotsA(null); return; }
    fetch(`/data/43_3/${idA}/summary.json`).then((r) => r.json()).then(setSummaryA).catch(() => setSummaryA(null));
    fetch(`/data/43_3/${idA}/shots.json`).then((r) => r.json()).then(setShotsA).catch(() => setShotsA(null));
  }, [idA]);

  useEffect(() => {
    if (!idB) { setSummaryB(null); setShotsB(null); return; }
    fetch(`/data/43_3/${idB}/summary.json`).then((r) => r.json()).then(setSummaryB).catch(() => setSummaryB(null));
    fetch(`/data/43_3/${idB}/shots.json`).then((r) => r.json()).then(setShotsB).catch(() => setShotsB(null));
  }, [idB]);

  const ssA = summaryA?.shot_stopping;
  const ssB = summaryB?.shot_stopping;

  return (
    <div className="max-w-6xl mx-auto px-6 pb-12">
      {/* Dropdowns */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <KeeperSelect keepers={keepers} selected={idA} onChange={setIdA} label="Keeper A" />
        <KeeperSelect keepers={keepers} selected={idB} onChange={setIdB} label="Keeper B" />
      </div>

      {summaryA && summaryB && (
        <>
          {/* Radar overlay */}
          <section className="mb-10">
            <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
              Profile Overlay
            </h2>
            <div className="flex justify-center">
              <KeeperRadarChart
                profile={summaryA.radar}
                label={summaryA.player_name}
                compareProfile={summaryB.radar}
                compareLabel={summaryB.player_name}
              />
            </div>
          </section>

          {/* Stat comparison table */}
          <section className="mb-10">
            <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
              Head to Head
            </h2>
            <div className="grid grid-cols-3 py-2 border-b border-border text-xs font-mono text-text-dim">
              <div className="text-right pr-4">{summaryA.player_name}</div>
              <div className="text-center">Metric</div>
              <div className="pl-4">{summaryB.player_name}</div>
            </div>
            <StatRow label="Matches" valA={summaryA.matches_played} valB={summaryB.matches_played} />
            <StatRow label="Save %" valA={ssA!.save_percentage} valB={ssB!.save_percentage} format="pct" />
            <StatRow label="G − xG" valA={ssA!.goals_minus_xg} valB={ssB!.goals_minus_xg} format="plusminus" lowerBetter />
            <StatRow label="xG faced" valA={ssA!.xg_faced} valB={ssB!.xg_faced} />
            <StatRow label="Goals" valA={ssA!.goals_conceded} valB={ssB!.goals_conceded} lowerBetter />
            <StatRow label="Clean sheets" valA={summaryA.clean_sheets} valB={summaryB.clean_sheets} />
            <StatRow label="Pass %" valA={summaryA.distribution.completion_rate} valB={summaryB.distribution.completion_rate} format="pct" />
            <StatRow label="Sweeper actions" valA={summaryA.sweeping.total_actions} valB={summaryB.sweeping.total_actions} />
          </section>

          {/* Side-by-side shot maps */}
          <section className="mb-10">
            <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
              Shot Maps
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-text-muted mb-3">{summaryA.player_name}</h3>
                {shotsA && <ShotMap shots={shotsA.shots} />}
              </div>
              <div>
                <h3 className="text-sm font-medium text-text-muted mb-3">{summaryB.player_name}</h3>
                {shotsB && <ShotMap shots={shotsB.shots} />}
              </div>
            </div>
          </section>

          {/* Side-by-side goal frames */}
          <section className="mb-10">
            <h2 className="font-mono text-xs font-medium text-accent uppercase tracking-widest mb-4 pb-2 border-b border-border">
              Goal Frames
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-text-muted mb-3">{summaryA.player_name}</h3>
                {shotsA && <GoalFrameViz shots={shotsA.shots} />}
              </div>
              <div>
                <h3 className="text-sm font-medium text-text-muted mb-3">{summaryB.player_name}</h3>
                {shotsB && <GoalFrameViz shots={shotsB.shots} />}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Empty state */}
      {(!summaryA || !summaryB) && (
        <div className="text-center py-16 text-text-dim text-sm">
          Select two goalkeepers above to compare their profiles.
        </div>
      )}
    </div>
  );
}
