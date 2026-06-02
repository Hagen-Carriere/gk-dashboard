"use client";

import { useState } from "react";
import { PitchSVG } from "./PitchSVG";
import type { ShotFaced } from "@/lib/types";

interface ShotMapProps {
  shots: ShotFaced[];
}

const OUTCOME_COLORS: Record<string, string> = {
  Goal: "#ef4444",        // red
  Saved: "#34d399",       // green
  "Off Target": "#4b5563", // gray
  Blocked: "#6b7280",     // gray
  Post: "#f59e0b",        // amber
  Wayward: "#374151",     // dark gray
};

type FilterKey = "all" | "Goal" | "Saved" | "open_play" | "set_piece";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "Goal", label: "Goals" },
  { key: "Saved", label: "Saves" },
  { key: "open_play", label: "Open play" },
  { key: "set_piece", label: "Set pieces" },
];

function filterShots(shots: ShotFaced[], filter: FilterKey): ShotFaced[] {
  switch (filter) {
    case "Goal":
      return shots.filter((s) => s.shot_outcome === "Goal");
    case "Saved":
      return shots.filter((s) => s.shot_outcome === "Saved");
    case "open_play":
      return shots.filter((s) => s.play_pattern === "Regular Play" || s.play_pattern === "From Counter");
    case "set_piece":
      return shots.filter((s) =>
        ["From Corner", "From Free Kick", "From Throw In"].includes(s.play_pattern)
      );
    default:
      return shots;
  }
}

export function ShotMap({ shots }: ShotMapProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [hoveredShot, setHoveredShot] = useState<ShotFaced | null>(null);

  const filtered = filterShots(shots, filter);

  // Scale xG to circle radius: min 1.2, max 4
  const xgToRadius = (xg: number) => 1.2 + xg * 6;

  return (
    <div>
      {/* Filter pills */}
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
          {filtered.length} shots
        </span>
      </div>

      {/* Pitch with shots */}
      <div className="relative">
        <PitchSVG half={true}>
          {filtered.map((shot) => (
            <circle
              key={shot.event_id}
              cx={shot.shot_location.x}
              cy={shot.shot_location.y}
              r={xgToRadius(shot.statsbomb_xg)}
              fill={OUTCOME_COLORS[shot.shot_outcome] ?? "#6b7280"}
              fillOpacity={0.7}
              stroke={
                hoveredShot?.event_id === shot.event_id
                  ? "#e8e6e3"
                  : "none"
              }
              strokeWidth={0.5}
              className="cursor-pointer transition-opacity"
              onMouseEnter={() => setHoveredShot(shot)}
              onMouseLeave={() => setHoveredShot(null)}
            />
          ))}
        </PitchSVG>

        {/* Tooltip */}
        {hoveredShot && (
          <div className="absolute top-2 right-2 bg-bg-card border border-border rounded-lg p-3 text-xs shadow-lg max-w-[200px] pointer-events-none">
            <div className="font-medium text-text mb-1">
              {hoveredShot.match_label}
            </div>
            <div className="text-text-muted">
              {hoveredShot.minute}&apos; · {hoveredShot.shot_outcome}
            </div>
            <div className="text-text-muted">
              xG: {hoveredShot.statsbomb_xg.toFixed(2)} · {hoveredShot.shot_body_part}
            </div>
            <div className="text-text-muted">{hoveredShot.play_pattern}</div>
            {hoveredShot.gk_technique && (
              <div className="text-text-dim mt-1">
                Save: {hoveredShot.gk_technique} · {hoveredShot.gk_body_part}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-3 text-[11px] text-text-dim font-mono">
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400" />
          Saved
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500" />
          Goal
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-gray-500" />
          Off target / Blocked
        </span>
        <span className="text-text-dim">
          Size = xG
        </span>
      </div>
    </div>
  );
}
