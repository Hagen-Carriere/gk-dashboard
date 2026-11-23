/**
 * Tactical insight annotation card.
 *
 * These are the project's differentiator — analysis that only someone
 * who has played goalkeeper competitively could write. Structure follows:
 * Observation (data) → Mechanism (why) → Implication (what it means).
 */

interface InsightCardProps {
  children: React.ReactNode;
}

export function InsightCard({ children }: InsightCardProps) {
  return (
    <div className="bg-bg-card border border-border border-l-2 border-l-accent rounded-card p-5 my-6">
      <div className="flex items-center gap-2 mb-2">
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          strokeLinejoin="round" className="text-accent"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span className="text-xs font-mono font-medium text-accent uppercase tracking-wider">
          Tactical Insight
        </span>
      </div>
      <div className="text-sm text-text-muted leading-relaxed">
        {children}
      </div>
    </div>
  );
}
