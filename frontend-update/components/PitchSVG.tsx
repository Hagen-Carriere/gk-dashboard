/**
 * Reusable SVG football pitch component.
 *
 * Renders pitch markings in the dark/gold theme. Supports half-pitch
 * (defensive end, x: 0-60) or full pitch (x: 0-120). Children are
 * rendered inside the SVG coordinate space for overlaying data.
 *
 * Coordinate system matches StatsBomb (normalized):
 *   - Keeper's goal at x=0
 *   - Pitch: 120 wide × 80 tall
 */

interface PitchSVGProps {
  /** Show half pitch (0-60) or full (0-120). Default: half */
  half?: boolean;
  /** SVG width in pixels. Height is computed from aspect ratio. */
  width?: number;
  children?: React.ReactNode;
}

// StatsBomb pitch dimensions
const FULL_X = 120;
const FULL_Y = 80;
const HALF_X = 62; // slight extra for padding

// Pitch marking coordinates (keeper's goal at x=0)
const PENALTY_AREA = { x: 0, y: 18, w: 18, h: 44 };
const SIX_YARD = { x: 0, y: 30, w: 6, h: 20 };
const GOAL = { x: -2, y: 36, w: 2, h: 8 };
const PENALTY_SPOT = { x: 12, y: 40 };
const CENTER = { x: 60, y: 40 };

const LINE_COLOR = "#2a2a30";
const LINE_COLOR_ACCENT = "rgba(201, 168, 76, 0.15)";
const GOAL_COLOR = "#c9a84c";

export function PitchSVG({ half = true, width = 580, children }: PitchSVGProps) {
  const pitchX = half ? HALF_X : FULL_X;
  const pad = 4;
  const viewW = pitchX + pad * 2;
  const viewH = FULL_Y + pad * 2;
  const height = width * (viewH / viewW);

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${viewW} ${viewH}`}
      width={width}
      height={height}
      className="w-full h-auto"
      style={{ maxWidth: width }}
    >
      {/* Pitch background */}
      <rect
        x={0} y={0}
        width={pitchX} height={FULL_Y}
        fill="none"
        stroke={LINE_COLOR}
        strokeWidth={0.5}
      />

      {/* Penalty area */}
      <rect
        x={PENALTY_AREA.x} y={PENALTY_AREA.y}
        width={PENALTY_AREA.w} height={PENALTY_AREA.h}
        fill={LINE_COLOR_ACCENT}
        stroke={LINE_COLOR}
        strokeWidth={0.4}
      />

      {/* Six-yard box */}
      <rect
        x={SIX_YARD.x} y={SIX_YARD.y}
        width={SIX_YARD.w} height={SIX_YARD.h}
        fill="none"
        stroke={LINE_COLOR}
        strokeWidth={0.4}
      />

      {/* Goal */}
      <rect
        x={GOAL.x} y={GOAL.y}
        width={GOAL.w} height={GOAL.h}
        fill="rgba(201, 168, 76, 0.08)"
        stroke={GOAL_COLOR}
        strokeWidth={0.6}
      />

      {/* Penalty spot */}
      <circle
        cx={PENALTY_SPOT.x} cy={PENALTY_SPOT.y}
        r={0.4}
        fill={LINE_COLOR}
      />

      {/* Penalty arc */}
      <path
        d={`M ${PENALTY_AREA.w} ${PENALTY_SPOT.y - 8} A 10 10 0 0 1 ${PENALTY_AREA.w} ${PENALTY_SPOT.y + 8}`}
        fill="none"
        stroke={LINE_COLOR}
        strokeWidth={0.4}
      />

      {/* Center line (if full pitch) */}
      {!half && (
        <>
          <line
            x1={CENTER.x} y1={0} x2={CENTER.x} y2={FULL_Y}
            stroke={LINE_COLOR} strokeWidth={0.4}
          />
          <circle
            cx={CENTER.x} cy={CENTER.y} r={10}
            fill="none" stroke={LINE_COLOR} strokeWidth={0.4}
          />
        </>
      )}

      {/* Half-pitch center line indicator */}
      {half && (
        <line
          x1={pitchX - pad} y1={0} x2={pitchX - pad} y2={FULL_Y}
          stroke={LINE_COLOR} strokeWidth={0.3} strokeDasharray="2 2"
        />
      )}

      {/* Data overlay */}
      {children}
    </svg>
  );
}
