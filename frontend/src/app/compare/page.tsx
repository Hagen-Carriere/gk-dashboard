import fs from "fs";
import path from "path";
import Link from "next/link";
import type { KeepersFile } from "@/lib/types";
import { CompareClient } from "@/components/CompareClient";

const DATA_DIR = "public/data/43_3";

export default async function ComparePage() {
  const keepersPath = path.join(process.cwd(), DATA_DIR, "keepers.json");
  const keepers: KeepersFile = JSON.parse(
    fs.readFileSync(keepersPath, "utf-8")
  );

  return (
    <main className="min-h-screen">
      <nav className="fixed top-0 w-full z-50 bg-bg/85 backdrop-blur-lg border-b border-border">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex justify-between items-center">
          <Link href="/" className="font-mono text-sm font-medium text-accent tracking-tight hover:opacity-80 transition-opacity">
            ← gk-dashboard
          </Link>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 pt-24 pb-6">
        <h1 className="text-3xl font-semibold tracking-tight mb-2">
          Keeper Comparison
        </h1>
        <p className="text-text-muted text-sm">
          Select two goalkeepers to compare their profiles side by side.
        </p>
      </section>

      <CompareClient keepers={keepers.keepers} />

      <footer className="max-w-6xl mx-auto px-6 py-8 border-t border-border">
        <div className="text-xs text-text-dim">
          Data provided by{" "}
          <a href="https://statsbomb.com" className="text-text-muted hover:text-accent transition-colors">StatsBomb</a>
          {" · Built by "}
          <a href="https://hagencarriere.dev" className="text-text-muted hover:text-accent transition-colors">Hagen Carriere</a>
        </div>
      </footer>
    </main>
  );
}
