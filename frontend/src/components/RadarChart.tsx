"use client";

import {
  Radar,
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { RadarProfile } from "@/lib/types";

interface RadarChartProps {
  profile: RadarProfile;
  label?: string;
  /** Optional second profile for comparison overlay */
  compareProfile?: RadarProfile;
  compareLabel?: string;
}

const AXES: { key: keyof RadarProfile; label: string; shortLabel: string }[] = [
  { key: "save_percentage", label: "Save %", shortLabel: "Save%" },
  { key: "goals_minus_xg", label: "Goals − xG", shortLabel: "G−xG" },
  { key: "shot_stopping_rate_in_box", label: "In-box save rate", shortLabel: "Box" },
  { key: "claiming_success", label: "Claiming", shortLabel: "Claim" },
  { key: "sweep_distance", label: "Sweep distance", shortLabel: "Sweep" },
  { key: "progressive_pass_rate", label: "Progressive passes", shortLabel: "Prog" },
  { key: "long_pass_accuracy", label: "Long pass accuracy", shortLabel: "Long" },
  { key: "short_pass_accuracy", label: "Short pass accuracy", shortLabel: "Short" },
];

function buildData(profile: RadarProfile, compare?: RadarProfile) {
  return AXES.map((axis) => ({
    axis: axis.shortLabel,
    fullLabel: axis.label,
    value: Math.round(profile[axis.key] * 100),
    ...(compare ? { compare: Math.round(compare[axis.key] * 100) } : {}),
  }));
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="bg-bg-card border border-border rounded-lg p-2 text-xs shadow-lg">
      <div className="text-text-muted mb-0.5">{d.fullLabel}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} className="font-mono" style={{ color: p.stroke }}>
          {p.name}: {p.value}th percentile
        </div>
      ))}
    </div>
  );
}

export function KeeperRadarChart({
  profile,
  label = "Keeper",
  compareProfile,
  compareLabel = "Compare",
}: RadarChartProps) {
  const data = buildData(profile, compareProfile);

  return (
    <div className="w-full" style={{ maxWidth: 400 }}>
      <ResponsiveContainer width="100%" height={320}>
        <RechartsRadarChart data={data} cx="50%" cy="50%" outerRadius="75%">
          <PolarGrid stroke="#2a2a30" />
          <PolarAngleAxis
            dataKey="axis"
            tick={{ fill: "#8b8991", fontSize: 11, fontFamily: "var(--font-jetbrains)" }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={false}
            axisLine={false}
          />
          <Radar
            name={label}
            dataKey="value"
            stroke="#c9a84c"
            fill="#c9a84c"
            fillOpacity={0.15}
            strokeWidth={1.5}
          />
          {compareProfile && (
            <Radar
              name={compareLabel}
              dataKey="compare"
              stroke="#60a5fa"
              fill="#60a5fa"
              fillOpacity={0.08}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          )}
          <Tooltip content={<CustomTooltip />} />
        </RechartsRadarChart>
      </ResponsiveContainer>
      <div className="flex justify-center gap-4 text-[11px] font-mono text-text-dim -mt-2">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 h-0.5 bg-accent rounded" />
          {label}
        </span>
        {compareProfile && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-4 h-0.5 bg-blue-400 rounded" style={{ borderTop: "1px dashed" }} />
            {compareLabel}
          </span>
        )}
      </div>
    </div>
  );
}
