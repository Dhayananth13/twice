import { SCAM_STAGES, type ScamStage } from '@shared/types';

interface ScamScriptBarProps {
  currentStage: ScamStage;
  pressureScore: number;
}

export function ScamScriptBar({
  currentStage,
  pressureScore,
}: ScamScriptBarProps) {
  const currentIndex = Math.max(
    0,
    SCAM_STAGES.findIndex((stage) => stage.id === currentStage),
  );
  const activeStage = SCAM_STAGES[currentIndex];
  const highRisk = pressureScore >= 70;

  return (
    <section className="card" aria-labelledby="script-heading">
      <h2 id="script-heading" className="card-title">
        Scam Script Progress
      </h2>

      <ol className="script-steps">
        {SCAM_STAGES.map((stage, index) => {
          const isCurrent = index === currentIndex;
          const isPassed = index < currentIndex;
          const className = [
            'script-step',
            isPassed ? 'passed' : '',
            isCurrent ? 'current' : '',
            isCurrent && highRisk ? 'high-risk' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <li
              key={stage.id}
              className={className}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <div>
                {index + 1}. {stage.label}
              </div>
            </li>
          );
        })}
      </ol>

      <p className="stage-description">
        <strong>Current stage ({activeStage.label}):</strong>{' '}
        {activeStage.description}
      </p>
    </section>
  );
}
