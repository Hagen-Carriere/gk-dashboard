import { CompetitionsFile, KeepersFile } from "@/lib/types";
import { KeeperTable } from "@/components/KeeperTable";
import fs from "fs";
import path from "path";

async function getCompetitions(): Promise<CompetitionsFile> {
  const filePath = path.join(process.cwd(), "public/data/competitions.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

async function getKeepers(
  competitionId: number,
  seasonId: number
): Promise<KeepersFile> {
  const filePath = path.join(
    process.cwd(),
    `public/data/${competitionId}_${seasonId}/keepers.json`
  );
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

export default async function Home() {
  const competitions = await getCompetitions();
  const defaultComp = competitions.competitions[0];
  const keepers = await getKeepers(
    defaultComp.competition_id,
    defaultComp.season_id
  );

  return (
    <main className="min-h-screen">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-bg/85 backdrop-blur-lg border-b border-border">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex justify-between items-center">
          <span className="font-mono text-sm font-medium text-accent tracking-tight">
            gk-dashboard
          </span>
          <div className="flex items-center gap-6">
            <a
              href="/compare"
              className="text-xs font-medium text-text-muted uppercase tracking-wider hover:text-text transition-colors"
            >
              Compare
            </a>
            <a
              href="https://hagen-carriere.github.io"
              className="text-xs font-medium text-text-muted uppercase tracking-wider hover:text-text transition-colors"
            >
              Portfolio
            </a>
            <a
              href="https://github.com/Hagen-Carriere/gk-dashboard"
              className="text-xs font-medium text-text-muted uppercase tracking-wider hover:text-text transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-28 pb-10">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-3">
          Goalkeeper Analysis
        </h1>
        <p className="text-text-muted text-base max-w-xl leading-relaxed mb-2">
          Shot stopping, distribution, and sweeping metrics built on{" "}
          <a
            href="https://github.com/statsbomb/open-data"
            className="text-accent hover:underline"
          >
            StatsBomb open data
          </a>
          . Click any keeper to explore their full profile.
        </p>
        <p className="text-text-dim text-sm font-mono">
          {keepers.competition_name} {keepers.season_name} ·{" "}
          {keepers.keepers.length} goalkeepers
        </p>
        <a
          href="/compare"
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-accent/15 text-accent border border-accent/40 rounded-card text-sm font-medium hover:bg-accent/25 hover:border-accent transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
          Compare Keepers
        </a>
      </section>

      {/* Insight card */}
      <section className="max-w-6xl mx-auto px-6 pb-8">
        <div className="bg-bg-card border border-border border-l-2 border-l-accent rounded-card p-5">
          <p className="text-sm text-text-muted leading-relaxed">
            <span className="text-accent font-medium">Reading G − xG:</span>{" "}
            This metric compares actual goals conceded against the expected goals
            value of shots faced. A keeper at −3.0 conceded 3 fewer goals than a
            league-average keeper would have from the same shots. It separates
            genuine shot-stopping from the effect of a strong defense — a keeper
            behind a great back line faces easy shots and looks good on save
            percentage, but goals − xG reveals whether they&apos;re actually
            outperforming the quality of chances against them.
          </p>
        </div>
      </section>

      {/* Table */}
      <section className="max-w-6xl mx-auto px-6 pb-16">
        <KeeperTable keepers={keepers.keepers} />
      </section>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-6 py-8 border-t border-border flex flex-wrap justify-between items-center gap-4">
        <div className="text-xs text-text-dim">
          Data provided by{" "}
          <a
            href="https://statsbomb.com"
            className="text-text-muted hover:text-accent transition-colors"
          >
            StatsBomb
          </a>{" "}
          · Built by{" "}
          <a
            href="https://hagen-carriere.github.io"
            className="text-text-muted hover:text-accent transition-colors"
          >
            Hagen Carriere
          </a>
        </div>
        <div className="text-xs text-text-dim font-mono">2026</div>
      </footer>
    </main>
  );
}
