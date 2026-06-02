"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { KeeperOverviewRow } from "@/lib/types";

type SortKey = keyof KeeperOverviewRow;
type SortDir = "asc" | "desc";

// Column definitions with display labels and formatting
const COLUMNS: {
  key: SortKey;
  label: string;
  shortLabel?: string;
  format: (v: number) => string;
  defaultDir: SortDir;
  title: string;
}[] = [
  {
    key: "player_name",
    label: "Keeper",
    format: (v) => String(v),
    defaultDir: "asc",
    title: "Goalkeeper name",
  },
  {
    key: "team",
    label: "Team",
    format: (v) => String(v),
    defaultDir: "asc",
    title: "National team",
  },
  {
    key: "matches_played",
    label: "MP",
    format: (v) => String(v),
    defaultDir: "desc",
    title: "Matches played",
  },
  {
    key: "minutes_played",
    label: "Min",
    format: (v) => String(v),
    defaultDir: "desc",
    title: "Minutes played",
  },
  {
    key: "goals_conceded",
    label: "GA",
    format: (v) => String(v),
    defaultDir: "asc",
    title: "Goals conceded",
  },
  {
    key: "save_percentage",
    label: "Save%",
    format: (v) => `${(v * 100).toFixed(1)}%`,
    defaultDir: "desc",
    title: "Save percentage (saves / shots on target)",
  },
  {
    key: "xg_faced",
    label: "xG",
    format: (v) => v.toFixed(1),
    defaultDir: "desc",
    title: "Expected goals faced (sum of xG for all shots against)",
  },
  {
    key: "goals_minus_xg",
    label: "G−xG",
    shortLabel: "G−xG",
    format: (v) => (v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1)),
    defaultDir: "asc",
    title: "Goals conceded minus xG faced (negative = outperforming)",
  },
  {
    key: "clean_sheets",
    label: "CS",
    format: (v) => String(v),
    defaultDir: "desc",
    title: "Clean sheets",
  },
  {
    key: "pass_completion_pct",
    label: "Pass%",
    format: (v) => `${(v * 100).toFixed(0)}%`,
    defaultDir: "desc",
    title: "Pass completion percentage",
  },
];

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <span
      className={`ml-1 inline-block text-[10px] transition-colors ${
        active ? "text-accent" : "text-text-dim"
      }`}
    >
      {active ? (dir === "asc" ? "▲" : "▼") : "⇅"}
    </span>
  );
}

export function KeeperTable({ keepers }: { keepers: KeeperOverviewRow[] }) {
  const router = useRouter();
  const [sortKey, setSortKey] = useState<SortKey>("goals_minus_xg");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      const col = COLUMNS.find((c) => c.key === key);
      setSortKey(key);
      setSortDir(col?.defaultDir ?? "desc");
    }
  };

  const sorted = [...keepers].sort((a, b) => {
    const aVal = a[sortKey];
    const bVal = b[sortKey];
    if (typeof aVal === "string" && typeof bVal === "string") {
      return sortDir === "asc"
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    }
    const diff = (aVal as number) - (bVal as number);
    return sortDir === "asc" ? diff : -diff;
  });

  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-bg-card">
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                title={col.title}
                className={`px-3 py-3 text-left font-mono text-xs font-medium tracking-wide cursor-pointer select-none whitespace-nowrap transition-colors hover:text-accent ${
                  sortKey === col.key ? "text-accent" : "text-text-muted"
                } ${col.key === "player_name" ? "pl-4" : ""}`}
              >
                {col.shortLabel ?? col.label}
                <SortIcon active={sortKey === col.key} dir={sortDir} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((keeper, i) => (
            <tr
              key={keeper.player_id}
              onClick={() => router.push(`/keeper/${keeper.player_id}`)}
              className="border-b border-border/50 table-row-hover cursor-pointer transition-colors"
            >
              {COLUMNS.map((col) => {
                const raw = keeper[col.key];
                const val =
                  typeof raw === "number"
                    ? col.format(raw)
                    : String(raw);

                // Highlight goals_minus_xg with color
                let extraClass = "";
                if (col.key === "goals_minus_xg") {
                  const n = raw as number;
                  extraClass =
                    n < 0
                      ? "text-emerald-400 font-medium"
                      : n > 0
                      ? "text-red-400 font-medium"
                      : "text-text-muted";
                }

                return (
                  <td
                    key={col.key}
                    className={`px-3 py-2.5 whitespace-nowrap ${
                      col.key === "player_name"
                        ? "pl-4 font-medium text-text"
                        : col.key === "team"
                        ? "text-text-muted"
                        : "text-text-muted font-mono text-xs"
                    } ${extraClass}`}
                  >
                    {col.key === "player_name" ? (
                      <span className="hover:text-accent transition-colors">
                        {val}
                      </span>
                    ) : (
                      val
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
