import type {
  Hazard,
  HazardCategory,
  HazardSeverity,
  Language,
  ScanResult,
} from '../types';

const VALID_CATEGORIES: ReadonlySet<HazardCategory> = new Set([
  'floor',
  'lighting',
  'support',
  'clutter',
  'wet',
  'furniture',
  'other',
]);

const VALID_SEVERITIES: ReadonlySet<HazardSeverity> = new Set([
  'high',
  'medium',
  'low',
]);

const SEVERITY_WEIGHT: Record<HazardSeverity, number> = {
  high: 25,
  medium: 12,
  low: 5,
};

const SEVERITY_ORDER: Record<HazardSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function validateAndClampBox(
  rawBox: unknown,
): [number, number, number, number] {
  if (!Array.isArray(rawBox) || rawBox.length < 4) {
    return [100, 100, 300, 300];
  }
  const n0 = clamp(Number(rawBox[0]), 0, 1000);
  const n1 = clamp(Number(rawBox[1]), 0, 1000);
  const n2 = clamp(Number(rawBox[2]), 0, 1000);
  const n3 = clamp(Number(rawBox[3]), 0, 1000);

  let ymin = Math.min(n0, n2);
  let ymax = Math.max(n0, n2);
  let xmin = Math.min(n1, n3);
  let xmax = Math.max(n1, n3);

  // Ensure a visible non-zero box if collapsed
  if (ymax - ymin < 20) {
    if (ymin + 20 <= 1000) ymax = ymin + 20;
    else ymin = Math.max(0, ymax - 20);
  }
  if (xmax - xmin < 20) {
    if (xmin + 20 <= 1000) xmax = xmin + 20;
    else xmin = Math.max(0, xmax - 20);
  }

  return [
    Math.round(ymin),
    Math.round(xmin),
    Math.round(ymax),
    Math.round(xmax),
  ];
}

export function sanitizeScanResult(raw: unknown): ScanResult {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const roomType =
    typeof obj.roomType === 'string' && obj.roomType.trim()
      ? obj.roomType.trim()
      : 'Room';
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : '';

  if (roomType.toLowerCase() === 'not_a_room') {
    return {
      roomType: 'not_a_room',
      summary,
      hazards: [],
    };
  }

  const rawHazards = Array.isArray(obj.hazards) ? obj.hazards : [];
  const hazards: Hazard[] = rawHazards
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
    .map((item, idx) => {
      const severityRaw =
        typeof item.severity === 'string'
          ? (item.severity.toLowerCase() as HazardSeverity)
          : 'medium';
      const severity: HazardSeverity = VALID_SEVERITIES.has(severityRaw)
        ? severityRaw
        : 'medium';

      const categoryRaw =
        typeof item.category === 'string'
          ? (item.category.toLowerCase() as HazardCategory)
          : 'other';
      const category: HazardCategory = VALID_CATEGORIES.has(categoryRaw)
        ? categoryRaw
        : 'other';

      const id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `hazard-${idx + 1}`;
      const label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim()
          : `Hazard ${idx + 1}`;
      const why =
        typeof item.why === 'string' && item.why.trim() ? item.why.trim() : '';
      const fix =
        typeof item.fix === 'string' && item.fix.trim() ? item.fix.trim() : '';

      const costRaw = Number(item.estCostRM);
      const estCostRM =
        Number.isFinite(costRaw) && costRaw >= 0 ? Math.round(costRaw) : 0;

      const diy = typeof item.diy === 'boolean' ? item.diy : true;

      return {
        id,
        label,
        category,
        severity,
        box_2d: validateAndClampBox(item.box_2d),
        why,
        fix,
        estCostRM,
        diy,
      };
    });

  return {
    roomType,
    summary,
    hazards: sortHazardsForPlan(hazards),
  };
}

export function sortHazardsForPlan(hazards: readonly Hazard[]): Hazard[] {
  return [...hazards].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.estCostRM - b.estCostRM;
  });
}

export function computeRiskScore(
  hazards: readonly Hazard[],
  fixedIds: ReadonlySet<string> = new Set(),
): number {
  let sum = 0;
  for (const hazard of hazards) {
    if (!fixedIds.has(hazard.id)) {
      sum += SEVERITY_WEIGHT[hazard.severity] ?? 0;
    }
  }
  return Math.min(100, Math.max(0, sum));
}

export function computeFixedCostRM(
  hazards: readonly Hazard[],
  fixedIds: ReadonlySet<string>,
): number {
  let total = 0;
  for (const hazard of hazards) {
    if (fixedIds.has(hazard.id)) {
      total += Math.max(0, hazard.estCostRM);
    }
  }
  return total;
}

export function computeTotalPlanCostRM(hazards: readonly Hazard[]): number {
  let total = 0;
  for (const hazard of hazards) {
    total += Math.max(0, hazard.estCostRM);
  }
  return total;
}

export function getCategoryHighestSeverity(
  hazards: readonly Hazard[],
  fixedIds: ReadonlySet<string>,
): Partial<Record<HazardCategory, HazardSeverity | 'safe'>> {
  const result: Partial<Record<HazardCategory, HazardSeverity | 'safe'>> = {};
  const byCategory = new Map<HazardCategory, Hazard[]>();

  for (const hazard of hazards) {
    const existing = byCategory.get(hazard.category) ?? [];
    existing.push(hazard);
    byCategory.set(hazard.category, existing);
  }

  for (const [category, items] of byCategory.entries()) {
    const unfixed = items.filter((h) => !fixedIds.has(h.id));
    if (unfixed.length === 0) {
      result[category] = 'safe';
      continue;
    }
    let best: HazardSeverity = 'low';
    for (const h of unfixed) {
      if (SEVERITY_ORDER[h.severity] < SEVERITY_ORDER[best]) {
        best = h.severity;
      }
    }
    result[category] = best;
  }

  return result;
}

export function buildShareSummary(
  result: ScanResult,
  fixedIds: ReadonlySet<string>,
  lang: Language,
): string {
  const initialScore = computeRiskScore(result.hazards);
  const projectedScore = computeRiskScore(result.hazards, fixedIds);
  const fixedCost = computeFixedCostRM(result.hazards, fixedIds);

  if (lang === 'ms') {
    const header = `Langkah — Semakan Keselamatan Rumah (${result.roomType})`;
    const scores = `Skor risiko semasa: ${initialScore}/100 → Unjuran selepas dibaiki: ${projectedScore}/100 (Kos dipilih: RM ${fixedCost})`;
    const lines = result.hazards.map((h, i) => {
      const done = fixedIds.has(h.id) ? '[Selesai]' : '[Perlu tindakan]';
      const cost = h.estCostRM === 0 ? 'Percuma' : `RM ${h.estCostRM}`;
      const who = h.diy ? 'Buat sendiri' : 'Perlukan pembantu';
      return `${i + 1}. ${done} ${h.label} — ${h.fix} (${cost}, ${who})`;
    });
    return [header, result.summary, scores, '', ...lines].join('\n');
  }

  if (lang === 'zh') {
    const header = `Langkah — 居家防跌安全检查 (${result.roomType})`;
    const scores = `当前风险分：${initialScore}/100 → 整改后预计：${projectedScore}/100（已选预算：RM ${fixedCost}）`;
    const lines = result.hazards.map((h, i) => {
      const done = fixedIds.has(h.id) ? '[已勾选]' : '[待处理]';
      const cost = h.estCostRM === 0 ? '免费' : `RM ${h.estCostRM}`;
      const who = h.diy ? '可自行处理' : '需家人协助';
      return `${i + 1}. ${done} ${h.label} — ${h.fix}（${cost}，${who}）`;
    });
    return [header, result.summary, scores, '', ...lines].join('\n');
  }

  const header = `Langkah — Home Safety Check (${result.roomType})`;
  const scores = `Current risk: ${initialScore}/100 -> Projected risk: ${projectedScore}/100 (Selected fixes: RM ${fixedCost})`;
  const lines = result.hazards.map((h, i) => {
    const done = fixedIds.has(h.id) ? '[Checked]' : '[To fix]';
    const cost = h.estCostRM === 0 ? 'Free' : `RM ${h.estCostRM}`;
    const who = h.diy ? 'DIY' : 'Needs helper';
    return `${i + 1}. ${done} ${h.label} — ${h.fix} (${cost}, ${who})`;
  });
  return [header, result.summary, scores, '', ...lines].join('\n');
}

export function buildSpeechText(
  result: ScanResult,
  fixedIds: ReadonlySet<string>,
  lang: Language,
): string {
  const projectedScore = computeRiskScore(result.hazards, fixedIds);
  const remaining = result.hazards.filter((h) => !fixedIds.has(h.id));

  if (lang === 'ms') {
    if (remaining.length === 0) {
      return `${result.roomType}. Tiada risiko yang tinggal. Skor risiko unjuran ialah ${projectedScore} daripada 100.`;
    }
    const items = remaining
      .map(
        (h, idx) =>
          `Langkah ${idx + 1}: ${h.label}. ${h.fix}. Anggaran kos ${h.estCostRM === 0 ? 'percuma' : `${h.estCostRM} ringgit`}.`,
      )
      .join(' ');
    return `${result.roomType}. ${result.summary} Skor risiko semasa ialah ${projectedScore} daripada 100. ${items}`;
  }

  if (lang === 'zh') {
    if (remaining.length === 0) {
      return `${result.roomType}。目前没有待处理隐患，预计风险分数为 ${projectedScore} 分（满分100）。`;
    }
    const items = remaining
      .map(
        (h, idx) =>
          `第 ${idx + 1} 项：${h.label}。建议做法：${h.fix}。预计费用${h.estCostRM === 0 ? '免费' : `${h.estCostRM} 令吉`}。`,
      )
      .join(' ');
    return `${result.roomType}。${result.summary} 预计风险分数为 ${projectedScore} 分。${items}`;
  }

  if (remaining.length === 0) {
    return `${result.roomType}. All listed hazards are checked off. Projected risk score is ${projectedScore} out of 100.`;
  }
  const items = remaining
    .map(
      (h, idx) =>
        `Item ${idx + 1}: ${h.label}. ${h.fix}. Estimated cost ${h.estCostRM === 0 ? 'free' : `${h.estCostRM} ringgit`}.`,
    )
    .join(' ');
  return `${result.roomType}. ${result.summary} Projected risk score is ${projectedScore} out of 100. ${items}`;
}
