import { useId } from 'react';
import type { Verdict } from '@shared/types';

interface PressureGaugeProps {
  score: number;
  verdict: Verdict;
}

const RADIUS = 92;
const ARC_LENGTH = Math.PI * RADIUS;

const VERDICT_LABEL: Record<Verdict, string> = {
  unclear: 'Low / Unclear',
  suspicious: 'Suspicious Tactics',
  scam: 'High Risk — Scam',
};

export function PressureGauge({ score, verdict }: PressureGaugeProps) {
  const gradientId = useId();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const dashOffset = ARC_LENGTH * (1 - clamped / 100);
  const angleDeg = (clamped / 100) * 180 - 90;

  return (
    <section className="card" aria-labelledby="pressure-heading">
      <h2 id="pressure-heading" className="card-title">
        Pressure Meter
      </h2>

      <div className="gauge-wrap">
        <svg
          className="gauge-svg"
          viewBox="0 0 240 142"
          role="img"
          aria-label={`Pressure meter: ${clamped} out of 100. ${VERDICT_LABEL[verdict]}.`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22c55e" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>

          {/* Track arc */}
          <path
            d="M 28 120 A 92 92 0 0 1 212 120"
            fill="none"
            stroke="rgba(148, 163, 184, 0.25)"
            strokeWidth="18"
            strokeLinecap="round"
          />

          {/* Active arc */}
          <path
            className="gauge-arc-fill"
            d="M 28 120 A 92 92 0 0 1 212 120"
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={ARC_LENGTH}
            strokeDashoffset={dashOffset}
          />

          {/* Needle */}
          <g
            className="gauge-needle"
            style={{ transform: `rotate(${angleDeg}deg)` }}
          >
            <line
              x1="120"
              y1="120"
              x2="120"
              y2="42"
              stroke="#f8fafc"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="120" cy="120" r="8" fill="#f8fafc" />
          </g>

          <text
            x="24"
            y="138"
            fill="#86efac"
            fontSize="12"
            fontWeight="700"
            textAnchor="middle"
          >
            0
          </text>
          <text
            x="120"
            y="18"
            fill="#fde68a"
            fontSize="12"
            fontWeight="700"
            textAnchor="middle"
          >
            50
          </text>
          <text
            x="216"
            y="138"
            fill="#fca5a5"
            fontSize="12"
            fontWeight="700"
            textAnchor="middle"
          >
            100
          </text>
        </svg>

        <div className="gauge-score">{clamped} / 100</div>
        <span className={`gauge-verdict verdict-${verdict}`}>
          {VERDICT_LABEL[verdict]}
        </span>
      </div>
    </section>
  );
}
