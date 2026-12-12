import { Check, Share2, Volume2, Square } from 'lucide-react';
import type { Hazard, HazardSeverity } from '../types';
import type { CopySet } from '../utils/i18n';
import {
  computeFixedCostRM,
  computeTotalPlanCostRM,
} from '../utils/safety';

interface FixPlanPanelProps {
  hazards: Hazard[];
  fixedIds: ReadonlySet<string>;
  selectedHazardId: string | null;
  onToggleFix: (id: string) => void;
  onSelectHazard: (id: string) => void;
  onShare: () => void;
  shareNotice: string | null;
  onToggleSpeak: () => void;
  isSpeaking: boolean;
  speechSupported: boolean;
  copy: CopySet;
}

function getBarColor(severity: HazardSeverity, isFixed: boolean): string {
  if (isFixed) return '#2F7D46';
  if (severity === 'high') return '#C2410C';
  return '#B7791F';
}

function getLabelColor(severity: HazardSeverity, isFixed: boolean): string {
  if (isFixed) return '#1F5B32';
  if (severity === 'high') return '#C2410C';
  return '#7C500A';
}

export default function FixPlanPanel({
  hazards,
  fixedIds,
  selectedHazardId,
  onToggleFix,
  onSelectHazard,
  onShare,
  shareNotice,
  onToggleSpeak,
  isSpeaking,
  speechSupported,
  copy,
}: FixPlanPanelProps) {
  const fixedCost = computeFixedCostRM(hazards, fixedIds);
  const totalCost = computeTotalPlanCostRM(hazards);

  return (
    <section aria-labelledby="fix-plan-heading" className="pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-3">
        <div>
          <h2
            id="fix-plan-heading"
            className="font-editorial text-2xl font-semibold text-[#1B1F23]"
          >
            {copy.fixPlanHeading}
          </h2>
          <p className="text-sm text-[#474D54] mt-0.5">{copy.fixPlanSub}</p>
        </div>
      </div>

      {/* Action bar: Share with family + Read aloud */}
      <div className="flex flex-wrap items-center gap-3 pb-4 border-b border-[#D4CBB9]">
        <button
          type="button"
          onClick={onShare}
          className="min-h-[48px] px-5 py-2.5 rounded-[4px] bg-[#1B1F23] text-[#F6F1E7] font-medium text-base inline-flex items-center gap-2 hover:bg-[#31373E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>{copy.shareFamily}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSpeak}
          disabled={!speechSupported}
          aria-pressed={isSpeaking}
          className="min-h-[48px] px-5 py-2.5 rounded-[4px] border border-[#1B1F23] bg-[#F6F1E7] text-[#1B1F23] font-medium text-base inline-flex items-center gap-2 hover:bg-[#EFE8DA] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isSpeaking ? (
            <Square className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{isSpeaking ? copy.stopReading : copy.readAloud}</span>
        </button>

        {shareNotice && (
          <span role="status" className="text-sm font-semibold text-[#1F5B32]">
            {shareNotice}
          </span>
        )}
        {!speechSupported && (
          <span className="text-sm text-[#474D54]">{copy.speechUnsupported}</span>
        )}
      </div>

      {/* Cost simulator ledger summary */}
      <div className="grid grid-cols-2 gap-4 py-3.5 px-4 bg-[#EFE8DA] border-b border-[#D4CBB9]">
        <div>
          <p className="text-xs font-medium text-[#474D54]">
            {copy.selectedCostLabel}
          </p>
          <p
            className="font-editorial text-2xl font-bold text-[#1B1F23] tabular-nums mt-0.5"
            data-testid="selected-cost-total"
          >
            RM {fixedCost}
          </p>
        </div>
        <div className="border-l border-[#D4CBB9] pl-4">
          <p className="text-xs font-medium text-[#474D54]">
            {copy.totalPlanCostLabel}
          </p>
          <p className="font-editorial text-2xl font-semibold text-[#474D54] tabular-nums mt-0.5">
            RM {totalCost}
          </p>
        </div>
      </div>

      {/* Prioritized Fix Plan ledger rows */}
      <ol className="divide-y divide-[#D4CBB9] border-b border-[#D4CBB9]">
        {hazards.map((hazard, index) => {
          const isFixed = fixedIds.has(hazard.id);
          const isSelected = selectedHazardId === hazard.id;
          const barColor = getBarColor(hazard.severity, isFixed);
          const labelColor = getLabelColor(hazard.severity, isFixed);
          const costText =
            hazard.estCostRM === 0 ? copy.freeLabel : `RM ${hazard.estCostRM}`;
          const effortText = hazard.diy ? copy.diyLabel : copy.helperLabel;

          return (
            <li
              key={hazard.id}
              id={`hazard-row-${hazard.id}`}
              data-testid={`fix-row-${index + 1}`}
              data-fixed={isFixed ? 'true' : 'false'}
              className={`relative pl-4 pr-3 py-4 transition-colors ${
                isSelected ? 'bg-[#EFE8DA]' : 'hover:bg-[#EFE8DA]/55'
              }`}
              style={{
                borderLeft: `6px solid ${barColor}`,
              }}
            >
              <div className="flex items-start gap-3">
                {/* Accessible >=48px checkbox toggle */}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isFixed}
                  aria-label={`${index + 1}. ${hazard.fix}`}
                  onClick={() => onToggleFix(hazard.id)}
                  data-testid={`fix-checkbox-${index + 1}`}
                  className="min-w-[48px] min-h-[48px] -ml-2 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-[3px] border-2 flex items-center justify-center transition-colors ${
                      isFixed
                        ? 'bg-[#2F7D46] border-[#2F7D46] text-white'
                        : 'bg-[#F6F1E7] border-[#1B1F23] text-transparent'
                    }`}
                  >
                    <Check className="w-5 h-5" strokeWidth={2.75} aria-hidden="true" />
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm">
                      <span className="font-bold tabular-nums text-[#1B1F23]">
                        #{index + 1}
                      </span>
                      <span
                        className="font-semibold"
                        style={{ color: labelColor }}
                      >
                        {isFixed
                          ? copy.fixedLabel
                          : copy.severityLabel[hazard.severity]}
                      </span>
                      <span aria-hidden="true" className="text-[#8B8273]">
                        ·
                      </span>
                      <span className="text-[#474D54]">{effortText}</span>
                    </div>

                    <span className="font-editorial text-lg font-semibold text-[#1B1F23] tabular-nums shrink-0">
                      {costText}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectHazard(hazard.id)}
                    className="mt-1 text-left w-full cursor-pointer min-h-[48px] flex flex-col justify-center py-0.5"
                  >
                    <span
                      className={`text-lg font-semibold leading-snug text-[#1B1F23] ${
                        isFixed ? 'line-through opacity-65' : ''
                      }`}
                    >
                      {hazard.fix}
                    </span>
                    <span className="text-sm sm:text-base text-[#474D54] mt-1">
                      {hazard.label} — {hazard.why}
                    </span>
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
