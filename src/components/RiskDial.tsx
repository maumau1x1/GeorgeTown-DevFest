import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import type { CopySet } from '../utils/i18n';

interface RiskDialProps {
  currentScore: number;
  projectedScore: number;
  hasFixedAny: boolean;
  copy: CopySet;
}

const RADIUS = 56;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function getRiskVisual(score: number): {
  stroke: string;
  text: string;
  band: (c: CopySet) => string;
} {
  if (score >= 50) {
    return {
      stroke: '#C2410C',
      text: '#C2410C',
      band: (c) => c.riskBandHigh,
    };
  }
  if (score >= 20) {
    return {
      stroke: '#B7791F',
      text: '#7C500A',
      band: (c) => c.riskBandModerate,
    };
  }
  return {
    stroke: '#2F7D46',
    text: '#1F5B32',
    band: (c) => c.riskBandLow,
  };
}

export default function RiskDial({
  currentScore,
  projectedScore,
  hasFixedAny,
  copy,
}: RiskDialProps) {
  const [displayScore, setDisplayScore] = useState(0);
  const tweenObjRef = useRef({ val: 0 });

  const targetScore = hasFixedAny ? projectedScore : currentScore;
  const reducedPts = Math.max(0, currentScore - projectedScore);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      tweenObjRef.current.val = targetScore;
      setDisplayScore(targetScore);
      return;
    }

    const tween = gsap.to(tweenObjRef.current, {
      val: targetScore,
      duration: 0.7,
      ease: 'power2.out',
      onUpdate: () => {
        setDisplayScore(Math.round(tweenObjRef.current.val));
      },
    });

    return () => {
      tween.kill();
    };
  }, [targetScore]);

  const progress = Math.min(100, Math.max(0, displayScore)) / 100;
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const visual = getRiskVisual(displayScore);

  return (
    <div
      className="flex items-center gap-6 pb-5 border-b border-[#1B1F23]/20"
      data-testid="risk-dial"
    >
      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg
          viewBox="0 0 136 136"
          className="w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="68"
            cy="68"
            r={RADIUS}
            fill="none"
            stroke="#DFD6C5"
            strokeWidth="11"
          />
          <circle
            cx="68"
            cy="68"
            r={RADIUS}
            fill="none"
            stroke={visual.stroke}
            strokeWidth="11"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            strokeLinecap="butt"
            style={{ transition: 'stroke 250ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-editorial text-5xl font-bold leading-none tabular-nums text-[#1B1F23]"
            data-testid="risk-score-value"
          >
            {displayScore}
          </span>
          <span className="text-xs text-[#474D54] mt-1 tabular-nums">
            {copy.outOf100}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#474D54]">
          {hasFixedAny ? copy.projectedRisk : copy.currentRisk}
        </p>
        <div className="flex flex-wrap items-baseline gap-3 mt-0.5">
          <p
            className="font-editorial text-3xl font-semibold leading-tight"
            style={{ color: visual.text }}
          >
            {visual.band(copy)}
          </p>
          {hasFixedAny && reducedPts > 0 && (
            <span className="text-sm font-semibold text-[#1F5B32] tabular-nums">
              {copy.pointsReduced(reducedPts)}
            </span>
          )}
        </div>
        {hasFixedAny && (
          <p className="text-sm text-[#474D54] mt-1.5 tabular-nums">
            {copy.currentRisk}: {currentScore}/100 → {copy.projectedRisk}:{' '}
            <strong className="text-[#1F5B32]">{projectedScore}/100</strong>
          </p>
        )}
      </div>
    </div>
  );
}
