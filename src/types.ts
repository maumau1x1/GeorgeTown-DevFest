export type Language = 'en' | 'ms' | 'zh';

export type HazardCategory =
  | 'floor'
  | 'lighting'
  | 'support'
  | 'clutter'
  | 'wet'
  | 'furniture'
  | 'other';

export type HazardSeverity = 'high' | 'medium' | 'low';

export interface Hazard {
  id: string;
  label: string;
  category: HazardCategory;
  severity: HazardSeverity;
  /** [ymin, xmin, ymax, xmax] normalized 0-1000 */
  box_2d: [number, number, number, number];
  why: string;
  fix: string;
  estCostRM: number;
  diy: boolean;
}

export interface ScanResult {
  roomType: string;
  summary: string;
  hazards: Hazard[];
}

export type AppPhase = 'idle' | 'scanning' | 'results' | 'error';
