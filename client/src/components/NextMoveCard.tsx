import type { AnalysisResult } from '@shared/types';

interface NextMoveCardProps {
  analysis: AnalysisResult;
  source: 'gemini' | 'fallback' | 'local';
  isAnalyzing: boolean;
}

export function NextMoveCard({
  analysis,
  source,
  isAnalyzing,
}: NextMoveCardProps) {
  const highRisk = analysis.pressureScore >= 70;

  return (
    <section
      className={`next-move-card ${highRisk ? 'high-risk' : ''}`}
      aria-labelledby="next-move-heading"
    >
      <div className="next-move-header">
        <div className="next-move-title-group">
          <span className="next-move-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3L14.5 9.5L21 12L14.5 14.5L12 21L9.5 14.5L3 12L9.5 9.5L12 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <h2 id="next-move-heading" className="card-title next-move-label">
            Their Next Move
          </h2>
        </div>

        <span className="source-pill">
          {isAnalyzing
            ? 'Checking script…'
            : source === 'gemini'
              ? 'AI analysis'
              : 'Instant check'}
        </span>
      </div>

      <div aria-live="polite">
        <p className="next-move-headline">
          <span aria-hidden="true">⚠ </span>
          Next they will probably: {analysis.nextMove}
        </p>

        <p className="next-move-calm">{analysis.calmMessage}</p>

        {analysis.tacticsDetected.length > 0 ? (
          <ul className="tactics-list" aria-label="Tactics spotted so far">
            {analysis.tacticsDetected.map((tactic) => (
              <li key={tactic} className="tactic-chip">
                {tactic}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
