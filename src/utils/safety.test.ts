import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareSummary,
  computeFixedCostRM,
  computeRiskScore,
  getCategoryHighestSeverity,
  sanitizeScanResult,
  sortHazardsForPlan,
  validateAndClampBox,
} from './safety';
import type { Hazard } from '../types';

test('validateAndClampBox clamps out-of-range coordinates and enforces min span', () => {
  assert.deepEqual(validateAndClampBox([-50, 1200, 300, 200]), [0, 200, 300, 1000]);
  assert.deepEqual(validateAndClampBox([500, 500, 500, 500]), [500, 500, 520, 520]);
  assert.deepEqual(validateAndClampBox(null), [100, 100, 300, 300]);
});

test('computeRiskScore uses high=25, medium=12, low=5 and clamps to 100', () => {
  const hazards: Hazard[] = [
    {
      id: 'h1',
      label: 'Loose rug',
      category: 'floor',
      severity: 'high',
      box_2d: [100, 100, 200, 200],
      why: 'Slips easily',
      fix: 'Add non-slip pad',
      estCostRM: 25,
      diy: true,
    },
    {
      id: 'h2',
      label: 'Dim hallway',
      category: 'lighting',
      severity: 'medium',
      box_2d: [50, 50, 150, 150],
      why: 'Hard to see steps',
      fix: 'Add night light',
      estCostRM: 18,
      diy: true,
    },
    {
      id: 'h3',
      label: 'Shoe box',
      category: 'clutter',
      severity: 'low',
      box_2d: [600, 600, 700, 700],
      why: 'Minor trip hazard',
      fix: 'Move into closet',
      estCostRM: 0,
      diy: true,
    },
  ];

  assert.equal(computeRiskScore(hazards), 42);
  assert.equal(computeRiskScore(hazards, new Set(['h1'])), 17);
  assert.equal(computeRiskScore(hazards, new Set(['h1', 'h2', 'h3'])), 0);

  const manyHigh = Array.from({ length: 5 }, (_, i) => ({
    ...hazards[0],
    id: `high-${i}`,
  }));
  assert.equal(computeRiskScore(manyHigh), 100);
});

test('sortHazardsForPlan sorts high severity first, then cheapest RM', () => {
  const unsorted: Hazard[] = [
    {
      id: 'a',
      label: 'Low expensive',
      category: 'other',
      severity: 'low',
      box_2d: [0, 0, 50, 50],
      why: '',
      fix: '',
      estCostRM: 80,
      diy: false,
    },
    {
      id: 'b',
      label: 'High expensive',
      category: 'support',
      severity: 'high',
      box_2d: [0, 0, 50, 50],
      why: '',
      fix: '',
      estCostRM: 120,
      diy: false,
    },
    {
      id: 'c',
      label: 'High cheap',
      category: 'floor',
      severity: 'high',
      box_2d: [0, 0, 50, 50],
      why: '',
      fix: '',
      estCostRM: 15,
      diy: true,
    },
    {
      id: 'd',
      label: 'Medium cheap',
      category: 'clutter',
      severity: 'medium',
      box_2d: [0, 0, 50, 50],
      why: '',
      fix: '',
      estCostRM: 0,
      diy: true,
    },
  ];

  const sorted = sortHazardsForPlan(unsorted);
  assert.deepEqual(
    sorted.map((h) => h.id),
    ['c', 'b', 'd', 'a'],
  );
});

test('sanitizeScanResult handles not_a_room and invalid payloads gracefully', () => {
  const notRoom = sanitizeScanResult({
    roomType: 'not_a_room',
    summary: 'A bowl of noodles.',
    hazards: [{ id: 'x', label: 'Fake' }],
  });
  assert.equal(notRoom.roomType, 'not_a_room');
  assert.equal(notRoom.hazards.length, 0);

  const valid = sanitizeScanResult({
    roomType: 'Living Room',
    summary: 'Two hazards found.',
    hazards: [
      {
        id: '1',
        label: 'Curling rug',
        category: 'floor',
        severity: 'HIGH',
        box_2d: [800, 100, 1200, 900],
        why: 'Can catch toes',
        fix: 'Tape edges down',
        estCostRM: -10,
        diy: true,
      },
    ],
  });
  assert.equal(valid.hazards[0].severity, 'high');
  assert.deepEqual(valid.hazards[0].box_2d, [800, 100, 1000, 900]);
  assert.equal(valid.hazards[0].estCostRM, 0);
});

test('computeFixedCostRM, category severity map, and share summary work together', () => {
  const result = sanitizeScanResult({
    roomType: 'Bathroom',
    summary: 'Slippery tiles near shower.',
    hazards: [
      {
        id: 'w1',
        label: 'Wet floor',
        category: 'wet',
        severity: 'high',
        box_2d: [500, 200, 900, 800],
        why: 'Causes slips',
        fix: 'Place non-slip mat',
        estCostRM: 35,
        diy: true,
      },
      {
        id: 's1',
        label: 'No grab bar',
        category: 'support',
        severity: 'medium',
        box_2d: [200, 100, 500, 250],
        why: 'No handhold',
        fix: 'Install grab bar',
        estCostRM: 95,
        diy: false,
      },
    ],
  });

  const fixed = new Set(['w1']);
  assert.equal(computeFixedCostRM(result.hazards, fixed), 35);
  assert.deepEqual(getCategoryHighestSeverity(result.hazards, fixed), {
    wet: 'safe',
    support: 'medium',
  });

  const summaryMs = buildShareSummary(result, fixed, 'ms');
  assert.ok(summaryMs.includes('RM 35'));
  assert.ok(summaryMs.includes('[Selesai]'));

  const summaryZh = buildShareSummary(result, fixed, 'zh');
  assert.ok(summaryZh.includes('RM 35'));
  assert.ok(summaryZh.includes('[已勾选]'));
});
