"use client";

import { useState } from "react";
import { PitchSVG } from "./PitchSVG";
import type { SweepAction } from "@/lib/types";

interface SweeperMapProps {
  actions: SweepAction[];
}

const ACTION_COLORS: Record<string, string> = {
  "Keeper Sweep": "#c9a84c",
  Collected: "#34d399",
  Smother: "#60a5fa",
  Punch: "#f59e0b",
  Clear: "#8b8991",
  "Keeper Pick-Up": "#a78bfa",
};

type FilterKey = "all" | "Keeper Sweep" | "Collected" | "Punch";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "Keeper Sweep", label: "Sweeps" },
  { key: "Collected", label: "Collections" },
  { key: "Punch", label: "Punches" },
];

export function SweeperMap({ actions }: SweeperMapProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [hovered, setHovered] = useState<SweepAction | null>(null);

  const filtered = filter === "all"
    ? actions
    : actions.filter((a) => a.action_type === filter);

  if (actions.length === 0) {
    return (
      <div className="text-sm text-text-dim italic py-4">
        No sweeper actions recorded for this keeper.
      </div>
    );
  }

  return (
    <div>
      <div className="flex gap-1.5 mb-3 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-2.5 py-1 text-xs font-mono rounded transition-colors ${
              filter === f.key
                ? "bg-accent/20 text-accent border border-accent/40"
                : "bg-tag-bg text-tag-text border border-border hover:border-text-dim"
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="text-xs text-text-dim font-mono self-center ml-2">
          {filtered.length} actions
        </span>
      </div>

      <div className="relative">
        <PitchSVG half={true}>
          {filtered.map((action) => (
            <g key={action.event_id}>
              <circle
                cx={action.location.x}
                cy={action.location.y}
                r={1.3}
                fill={ACTION_COLORS[action.action_type] ?? "#8b8991"}
                fillOpacity={action.outcome_success ? 0.8 : 0.3}
                stroke={
                  hovered?.event_id === action.event_id
                    ? "#e8e6e3"
                    : action.outcome_success ? "none" : "#ef4444"
                }
                strokeWidth={action.outcome_success ? 0.5 : 0.4}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(action)}
                onMouseLeave={() => setHovered(null)}
              />
              {/* X mark for failed actions */}
              {!action.outcome_success && (
                <>
                  <line
                    x1={action.location.x - 0.7} y1={action.location.y - 0.7}
                    x2={action.location.x + 0.7} y2={action.location.y + 0.7}
                    stroke="#ef4444" strokeWidth={0.3} strokeOpacity={0.7}
                    pointerEvents="none"
                  />
                  <line
                    x1={action.location.x + 0.7} y1={action.location.y - 0.7}
                    x2={action.location.x - 0.7} y2={action.location.y + 0.7}
                    stroke="#ef4444" strokeWidth={0.3} strokeOpacity={0.7}
                    pointerEvents="none"
                  />
                </>
              )}
            </g>
          ))}
        </PitchSVG>

        {hovered && (
          <div className="absolute top-2 right-2 bg-bg-card border border-border rounded-lg p-3 text-xs shadow-lg max-w-[200px] pointer-events-none">
            <div className="font-medium text-text mb-1">{hovered.match_label}</div>
            <div className="text-text-muted">
              {hovered.minute}&apos; · {hovered.action_type}
            </div>
            <div className="text-text-muted">
              {hovered.distance_from_goal.toFixed(0)} yds from goal ·{" "}
              {hovered.outcome_success ? "Success" : "Failed"}
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-4 mt-3 text-[11px] text-text-dim font-mono flex-wrap">
        {Object.entries(ACTION_COLORS).slice(0, 4).map(([name, color]) => (
          <span key={name} className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: color }} />
            {name}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="text-red-400">✕</span> Failed
        </span>
      </div>
    </div>
  );
}
