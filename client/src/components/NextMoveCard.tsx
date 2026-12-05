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
        <h2 id="next-move-heading" className="card-title next-move-label">
          Their Next Move
        </h2>
        <span className="source-pill">
          {isAnalyzing
            ? 'Checking script…'
            : source === 'gemini'
              ? 'AI insight'
              : 'Instant shield'}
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
