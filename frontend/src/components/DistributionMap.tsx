"use client";

import { useState } from "react";
import { PitchSVG } from "./PitchSVG";
import type { KeeperPass } from "@/lib/types";

interface DistributionMapProps {
  passes: KeeperPass[];
}

type FilterKey = "all" | "Complete" | "Incomplete" | "Goal Kick" | "open_play" | "Short" | "Long";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "Complete", label: "Complete" },
  { key: "Incomplete", label: "Incomplete" },
  { key: "Goal Kick", label: "Goal kicks" },
  { key: "open_play", label: "Open play" },
  { key: "Short", label: "Short" },
  { key: "Long", label: "Long" },
];

function applyFilter(passes: KeeperPass[], filter: FilterKey): KeeperPass[] {
  switch (filter) {
    case "Complete":
      return passes.filter((p) => p.outcome === "Complete");
    case "Incomplete":
      return passes.filter((p) => p.outcome !== "Complete");
    case "Goal Kick":
      return passes.filter((p) => p.pass_type === "Goal Kick");
    case "open_play":
      return passes.filter((p) => !p.pass_type);
    case "Short":
      return passes.filter((p) => p.pass_length_category === "Short");
    case "Long":
      return passes.filter((p) => p.pass_length_category === "Long");
    default:
      return passes;
  }
}

export function DistributionMap({ passes }: DistributionMapProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const filtered = applyFilter(passes, filter);

  const complete = filtered.filter((p) => p.outcome === "Complete");
  const incomplete = filtered.filter((p) => p.outcome !== "Complete");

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
          {filtered.length} passes ·{" "}
          {filtered.length > 0
            ? `${((complete.length / filtered.length) * 100).toFixed(0)}% complete`
            : ""}
        </span>
      </div>

      <PitchSVG half={false}>
        {/* Draw incomplete first (underneath) */}
        {incomplete.map((pass) => (
          <line
            key={pass.event_id}
            x1={pass.start_location.x}
            y1={pass.start_location.y}
            x2={pass.end_location.x}
            y2={pass.end_location.y}
            stroke="#ef4444"
            strokeWidth={0.3}
            strokeOpacity={0.35}
          />
        ))}
        {/* Complete passes on top */}
        {complete.map((pass) => (
          <line
            key={pass.event_id}
            x1={pass.start_location.x}
            y1={pass.start_location.y}
            x2={pass.end_location.x}
            y2={pass.end_location.y}
            stroke="#34d399"
            strokeWidth={0.3}
            strokeOpacity={0.35}
          />
        ))}
        {/* Arrowheads for complete passes */}
        {complete.map((pass) => (
          <circle
            key={`dot-${pass.event_id}`}
            cx={pass.end_location.x}
            cy={pass.end_location.y}
            r={0.6}
            fill="#34d399"
            fillOpacity={0.5}
          />
        ))}
      </PitchSVG>

      <div className="flex gap-4 mt-3 text-[11px] text-text-dim font-mono">
        <span className="flex items-center gap-1">
          <span className="inline-block w-4 h-0.5 bg-emerald-400 rounded" />
          Complete
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-4 h-0.5 bg-red-500 rounded" />
          Incomplete
        </span>
      </div>
    </div>
  );
}
