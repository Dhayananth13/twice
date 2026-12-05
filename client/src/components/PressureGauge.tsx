import { useId } from 'react';
import { SCAM_STAGES, type ScamStage, type Verdict } from '@shared/types';

interface PressureGaugeProps {
  score: number;
  verdict: Verdict;
  stage?: ScamStage;
}

const SEGMENT_COUNT = 20;
const VERDICT_LABEL: Record<Verdict, string> = {
  unclear: 'Low / Unclear',
  suspicious: 'Suspicious Tactics',
  scam: 'High Risk — Scam',
};

function interpolateSegmentColor(
  index: number,
  total: number,
  isDanger: boolean,
): string {
  if (isDanger) return '#FF5A5F';
  const ratio = index / Math.max(1, total - 1);
  if (ratio < 0.5) {
    // #375BA7 -> #629EC3
    const t = ratio * 2;
    const r = Math.round(55 + (98 - 55) * t);
    const g = Math.round(91 + (158 - 91) * t);
    const b = Math.round(167 + (195 - 167) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }
  // #629EC3 -> #81C069
  const t = (ratio - 0.5) * 2;
  const r = Math.round(98 + (129 - 98) * t);
  const g = Math.round(158 + (192 - 158) * t);
  const b = Math.round(195 + (105 - 195) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function PressureGauge({
  score,
  verdict,
  stage = 'approach',
}: PressureGaugeProps) {
  const glowId = useId();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const filledCount = Math.round((clamped / 100) * SEGMENT_COUNT);
  const isDanger = clamped >= 70;

  const stageIndex = Math.max(
    0,
    SCAM_STAGES.findIndex((item) => item.id === stage),
  );
  const stageNumber = stageIndex + 1;

  // Visual confidence indicator derived purely from existing score & verdict
  const confidencePct =
    clamped === 0 && verdict === 'unclear'
      ? 0
      : Math.min(98, Math.max(42, Math.round(44 + clamped * 0.54)));

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const confidenceOffset = ringCircumference * (1 - confidencePct / 100);
  const stageOffset =
    ringCircumference * (1 - stageNumber / SCAM_STAGES.length);

  return (
    <section className="card" aria-labelledby="pressure-heading">
      <h2 id="pressure-heading" className="card-title">
        Pressure Meter
      </h2>

      <div className="gauge-wrap">
        <svg
          className="gauge-svg"
          viewBox="0 0 260 152"
          role="img"
          aria-label={`Scam pressure ${clamped} out of 100. ${VERDICT_LABEL[verdict]}. Confidence ${confidencePct} percent. Script stage ${stageNumber} of 5.`}
        >
          <defs>
            <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {Array.from({ length: SEGMENT_COUNT }, (_, i) => {
            // Span semi-circle from -90deg (left) to +90deg (right) around (130, 128)
            const angleDeg = -85 + (i / (SEGMENT_COUNT - 1)) * 170;
            const isFilled = i < filledCount;
            const fill = isFilled
              ? interpolateSegmentColor(i, SEGMENT_COUNT, isDanger)
              : 'rgba(255, 255, 255, 0.14)';

            return (
              <rect
                key={i}
                className="gauge-segment"
                x={130 - 4}
                y={18}
                width={8}
                height={24}
                rx={4}
                fill={fill}
                filter={isFilled ? `url(#${glowId})` : undefined}
                transform={`rotate(${angleDeg} 130 128)`}
              />
            );
          })}

          <text
            x="130"
            y="108"
            textAnchor="middle"
            className="gauge-center-number"
          >
            {clamped}
          </text>
          <text
            x="130"
            y="132"
            textAnchor="middle"
            className="gauge-center-label"
          >
            Scam pressure
          </text>
        </svg>

        <span className={`gauge-verdict verdict-${verdict}`}>
          {VERDICT_LABEL[verdict]}
        </span>

        <div className="stat-rings-row">
          <div className="stat-ring-card">
            <svg
              className="mini-ring-svg"
              viewBox="0 0 68 68"
              aria-hidden="true"
            >
              <circle
                className="mini-ring-track"
                cx="34"
                cy="34"
                r={ringRadius}
              />
              <circle
                className="mini-ring-fill"
                cx="34"
                cy="34"
                r={ringRadius}
                stroke={isDanger ? '#FF5A5F' : '#629EC3'}
                strokeDasharray={ringCircumference}
                strokeDashoffset={confidenceOffset}
              />
              <text
                x="34"
                y="39"
                textAnchor="middle"
                className="mini-ring-value"
              >
                {confidencePct}%
              </text>
            </svg>
            <span className="stat-ring-label">Confidence</span>
          </div>

          <div className="stat-ring-card">
            <svg
              className="mini-ring-svg"
              viewBox="0 0 68 68"
              aria-hidden="true"
            >
              <circle
                className="mini-ring-track"
                cx="34"
                cy="34"
                r={ringRadius}
              />
              <circle
                className="mini-ring-fill"
                cx="34"
                cy="34"
                r={ringRadius}
                stroke={isDanger ? '#FF5A5F' : '#81C069'}
                strokeDasharray={ringCircumference}
                strokeDashoffset={stageOffset}
              />
              <text
                x="34"
                y="39"
                textAnchor="middle"
                className="mini-ring-value"
              >
                {stageNumber}/{SCAM_STAGES.length}
              </text>
            </svg>
            <span className="stat-ring-label">Script stage</span>
          </div>
        </div>
      </div>
    </section>
  );
}
