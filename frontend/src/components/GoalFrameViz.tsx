"use client";

import { useState } from "react";
import type { ShotFaced } from "@/lib/types";

interface GoalFrameVizProps {
  shots: ShotFaced[];
}

const OUTCOME_COLORS: Record<string, string> = {
  Goal: "#ef4444",
  Saved: "#34d399",
  Post: "#f59e0b",
};

/**
 * Front-on goal frame visualization.
 *
 * Real goal proportions: 7.32m wide × 2.44m tall (3:1 ratio).
 * Goal frame coords from pipeline: gf_x 0-8 (yards), gf_y 0-8 (feet).
 * We render at 3:1 by mapping gf_x to 0-24 (feet) in the viewBox.
 */
export function GoalFrameViz({ shots }: GoalFrameVizProps) {
  const [hoveredShot, setHoveredShot] = useState<ShotFaced | null>(null);

  const onTarget = shots.filter((s) => s.goal_frame_location != null);

  // ViewBox in feet: 24 wide × 8 tall (3:1 ratio matching real goal)
  const goalW = 24;
  const goalH = 8;
  const pad = 1.5;
  const viewW = goalW + pad * 2;
  const viewH = goalH + pad * 2;

  // Zone grid: thirds horizontally, half vertically
  const thirdW = goalW / 3;
  const halfH = goalH / 2;

  return (
    <div>
      <div className="relative inline-block w-full">
        <svg
          viewBox={`${-pad} ${-pad} ${viewW} ${viewH}`}
          className="w-full h-auto"
          style={{ maxWidth: 520 }}
        >
          {/* Goal frame background */}
          <rect
            x={0} y={0}
            width={goalW} height={goalH}
            fill="rgba(201, 168, 76, 0.04)"
            stroke="#c9a84c"
            strokeWidth={0.15}
          />

          {/* Zone grid */}
          <line x1={thirdW} y1={0} x2={thirdW} y2={goalH}
            stroke="#2a2a30" strokeWidth={0.06} strokeDasharray="0.3 0.2" />
          <line x1={thirdW * 2} y1={0} x2={thirdW * 2} y2={goalH}
            stroke="#2a2a30" strokeWidth={0.06} strokeDasharray="0.3 0.2" />
          <line x1={0} y1={halfH} x2={goalW} y2={halfH}
            stroke="#2a2a30" strokeWidth={0.06} strokeDasharray="0.3 0.2" />

          {/* Posts and crossbar */}
          <line x1={0} y1={0} x2={0} y2={goalH}
            stroke="#c9a84c" strokeWidth={0.25} />
          <line x1={goalW} y1={0} x2={goalW} y2={goalH}
            stroke="#c9a84c" strokeWidth={0.25} />
          <line x1={0} y1={0} x2={goalW} y2={0}
            stroke="#c9a84c" strokeWidth={0.25} />

          {/* Ground line */}
          <line x1={-pad} y1={goalH} x2={goalW + pad} y2={goalH}
            stroke="#2a2a30" strokeWidth={0.08} />

          {/* Shot dots */}
          {onTarget.map((shot) => {
            const gf = shot.goal_frame_location!;
            // Map gf_x (0-8 yards) to SVG x (0-24 feet)
            const svgX = gf.gf_x * 3;
            // gf_y: 0=ground, 8=crossbar → SVG y: goalH=ground, 0=crossbar
            const svgY = goalH - gf.gf_y;

            return (
              <circle
                key={shot.event_id}
                cx={svgX}
                cy={svgY}
                r={0.45}
                fill={OUTCOME_COLORS[shot.shot_outcome] ?? "#6b7280"}
                fillOpacity={0.85}
                stroke={
                  hoveredShot?.event_id === shot.event_id
                    ? "#e8e6e3"
                    : "rgba(0,0,0,0.3)"
                }
                strokeWidth={hoveredShot?.event_id === shot.event_id ? 0.12 : 0.04}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredShot(shot)}
                onMouseLeave={() => setHoveredShot(null)}
              />
            );
          })}
        </svg>

        {/* Tooltip */}
        {hoveredShot && (
          <div className="absolute top-0 right-0 bg-bg-card border border-border rounded-lg p-3 text-xs shadow-lg max-w-[200px] pointer-events-none z-10">
            <div className="font-medium text-text mb-1">
              {hoveredShot.match_label}
            </div>
            <div className="text-text-muted">
              {hoveredShot.minute}&apos; · {hoveredShot.shot_outcome}
            </div>
            <div className="text-text-muted">
              xG: {hoveredShot.statsbomb_xg.toFixed(2)} · {hoveredShot.shot_body_part}
            </div>
            {hoveredShot.gk_technique && (
              <div className="text-text-dim mt-1">
                {hoveredShot.gk_technique} · {hoveredShot.gk_body_part}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Labels */}
      <div className="flex justify-between text-[10px] text-text-dim font-mono mt-1" style={{ maxWidth: 520 }}>
        <span>← Left post</span>
        <span>Keeper&apos;s view facing field</span>
        <span>Right post →</span>
      </div>
      <div className="flex gap-4 mt-2 text-[11px] text-text-dim font-mono">
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          Saved
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full bg-red-500" />
          Goal
        </span>
        <span className="text-text-dim">
          {onTarget.length} on target
        </span>
      </div>
    </div>
  );
}
