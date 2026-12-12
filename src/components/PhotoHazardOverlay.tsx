import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import type { Hazard, HazardSeverity } from '../types';
import type { CopySet } from '../utils/i18n';

interface PhotoHazardOverlayProps {
  imageSrc: string;
  roomType: string;
  hazards: Hazard[];
  fixedIds: ReadonlySet<string>;
  selectedHazardId: string | null;
  onSelectHazard: (id: string) => void;
  copy: CopySet;
}

function getBoxColor(severity: HazardSeverity, isFixed: boolean): string {
  if (isFixed) return '#2F7D46';
  if (severity === 'high') return '#C2410C';
  return '#B7791F';
}

export default function PhotoHazardOverlay({
  imageSrc,
  roomType,
  hazards,
  fixedIds,
  selectedHazardId,
  onSelectHazard,
  copy,
}: PhotoHazardOverlayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const rects = Array.from(
      svg.querySelectorAll<SVGRectElement>('rect[data-hazard-rect="true"]'),
    );
    if (rects.length === 0) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      rects.forEach((r) => {
        r.style.strokeDasharray = 'none';
        r.style.strokeDashoffset = '0';
      });
      return;
    }

    for (const r of rects) {
      const w = Number(r.getAttribute('width') || 100);
      const h = Number(r.getAttribute('height') || 100);
      const perimeter = 2 * (w + h);
      r.style.strokeDasharray = `${perimeter}`;
      r.style.strokeDashoffset = `${perimeter}`;
    }

    const tween = gsap.to(rects, {
      strokeDashoffset: 0,
      duration: 0.65,
      stagger: 0.12,
      ease: 'power2.out',
    });

    return () => {
      tween.kill();
    };
  }, [hazards, imageSrc]);

  const activeHazard =
    hazards.find((h) => h.id === selectedHazardId) ?? hazards[0] ?? null;
  const activeIndex = activeHazard
    ? hazards.findIndex((h) => h.id === activeHazard.id)
    : -1;

  return (
    <div className="border border-[#1B1F23] bg-[#EFE8DA]">
      <div className="relative w-full overflow-hidden">
        {/* Native aspect-ratio rendering guarantees 100% exact box_2d alignment */}
        <img
          src={imageSrc}
          alt={`${copy.photoAltPrefix} ${roomType}`}
          className="w-full h-auto block select-none"
        />

        <svg
          ref={svgRef}
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {hazards.map((hazard) => {
            const [ymin, xmin, ymax, xmax] = hazard.box_2d;
            const width = Math.max(20, xmax - xmin);
            const height = Math.max(20, ymax - ymin);
            const isFixed = fixedIds.has(hazard.id);
            const isSelected = selectedHazardId === hazard.id;
            const hasSelection = selectedHazardId !== null;
            const color = getBoxColor(hazard.severity, isFixed);

            const cornerLen = Math.min(28, width * 0.25, height * 0.25);

            return (
              <g
                key={hazard.id}
                style={{
                  opacity: hasSelection && !isSelected ? 0.42 : 1,
                  transition: 'opacity 180ms ease',
                }}
              >
                <rect
                  data-hazard-rect="true"
                  x={xmin}
                  y={ymin}
                  width={width}
                  height={height}
                  fill={color}
                  fillOpacity={isSelected ? 0.2 : 0.08}
                  stroke={color}
                  strokeWidth={isSelected ? 6 : 3.5}
                  style={{
                    transition:
                      'stroke 220ms ease, fill 220ms ease, fill-opacity 180ms ease',
                  }}
                />
                {/* Crisp architectural corner brackets */}
                <path
                  d={`M ${xmin} ${ymin + cornerLen} L ${xmin} ${ymin} L ${xmin + cornerLen} ${ymin}
                      M ${xmax - cornerLen} ${ymin} L ${xmax} ${ymin} L ${xmax} ${ymin + cornerLen}
                      M ${xmax} ${ymax - cornerLen} L ${xmax} ${ymax} L ${xmax - cornerLen} ${ymax}
                      M ${xmin + cornerLen} ${ymax} L ${xmin} ${ymax} L ${xmin} ${ymax - cornerLen}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected ? 10 : 7}
                  style={{ transition: 'stroke 220ms ease' }}
                />
              </g>
            );
          })}
        </svg>

        {/* Accessible interactive numbered markers (>=48px tap target) */}
        <div className="absolute inset-0 pointer-events-none">
          {hazards.map((hazard, index) => {
            const [ymin, xmin] = hazard.box_2d;
            const isFixed = fixedIds.has(hazard.id);
            const isSelected = selectedHazardId === hazard.id;
            const bgColor = getBoxColor(hazard.severity, isFixed);

            const topPct = Math.min(91, Math.max(2, ymin / 10));
            const leftPct = Math.min(91, Math.max(2, xmin / 10));

            return (
              <button
                key={hazard.id}
                type="button"
                onClick={() => onSelectHazard(hazard.id)}
                aria-label={`${index + 1}. ${hazard.label} (${isFixed ? copy.fixedLabel : copy.severityLabel[hazard.severity]})`}
                aria-pressed={isSelected}
                data-testid={`photo-marker-${index + 1}`}
                className="pointer-events-auto absolute -translate-x-1/4 -translate-y-1/4 min-w-[48px] min-h-[48px] flex items-center justify-center group cursor-pointer"
                style={{ top: `${topPct}%`, left: `${leftPct}%` }}
              >
                <span
                  className={`w-8 h-8 flex items-center justify-center text-sm font-bold text-white border-2 border-[#F6F1E7] tabular-nums transition-transform ${
                    isSelected
                      ? 'scale-115 ring-2 ring-[#1B1F23]'
                      : 'group-hover:scale-105'
                  }`}
                  style={{ backgroundColor: bgColor }}
                >
                  {index + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected hazard quick-read footer below photo */}
      {activeHazard && (
        <div
          className="px-4 py-3 bg-[#F6F1E7] border-t border-[#D4CBB9]"
          style={{
            borderLeft: `6px solid ${getBoxColor(
              activeHazard.severity,
              fixedIds.has(activeHazard.id),
            )}`,
          }}
        >
          <p className="text-sm font-semibold text-[#1B1F23]">
            <span className="tabular-nums mr-2">#{activeIndex + 1}</span>
            {activeHazard.label}
          </p>
          {activeHazard.why && (
            <p className="text-sm text-[#474D54] mt-0.5">{activeHazard.why}</p>
          )}
        </div>
      )}
    </div>
  );
}
