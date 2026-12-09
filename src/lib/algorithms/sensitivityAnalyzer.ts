import { allocateScenario } from "@/lib/algorithms/allocator";
import {
  calculateJainsFairnessIndex,
  calculateStrategicUtilityScore,
} from "@/lib/algorithms/strategyComparator";
import type {
  AllocationScenario,
  AllocatorOptions,
  SensitivityAnalysisResult,
  SensitivityPoint,
} from "@/types/budget";

const SENSITIVITY_DELTAS = [
  -30, -25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30,
] as const;

function evaluateAtDelta(
  scenario: AllocationScenario,
  deltaPercent: number,
  baseOptions: Omit<AllocatorOptions, "budgetMultiplier">
): SensitivityPoint {
  const multiplier = Math.max(0, Number((1 + deltaPercent / 100).toFixed(4)));
  const result = allocateScenario(scenario, {
    ...baseOptions,
    budgetMultiplier: multiplier,
  });

  const impactedCriticalNames = result.proposalResults
    .filter((r) => r.proposal.priorityTier === 1 && r.minDeficit > 0)
    .map((r) => `${r.proposal.name} (Tahap ${r.stageOrder})`);

  const label = deltaPercent > 0 ? `+${deltaPercent}%` : `${deltaPercent}%`;

  return {
    deltaPercent,
    label,
    multiplier,
    totalBaseBudget: result.totalBaseBudget,
    totalAllocated: result.totalAllocated,
    absorptionRate: result.absorptionRate,
    totalForfeited: result.totalForfeited,
    strategicUtilityScore: calculateStrategicUtilityScore(result.proposalResults),
    jainsFairnessIndex: calculateJainsFairnessIndex(result.proposalResults),
    deficitCount: result.deficitProposalCount,
    criticalDeficitCount: impactedCriticalNames.length,
    criticalFulfillmentRate: result.criticalFulfillmentRate,
    impactedCriticalNames,
  };
}

/**
 * Menganalisis sensitivitas alokasi anggaran terhadap fluktuasi dana -30% s.d. +30%
 * (langkah 5%), serta mendeteksi Tipping Point (ambang pemotongan saat pos Tier 1 Kritis
 * pertama kali gagal memenuhi minNeed) menggunakan binary search presisi 0.1%.
 *
 * Kompleksitas: Waktu O((G + log2(1000)) * S * k^2) dengan G = 13 titik grid; Ruang O(G + N).
 */
export function analyzeSensitivity(
  scenario: AllocationScenario,
  baseOptions: Omit<AllocatorOptions, "budgetMultiplier"> = {}
): SensitivityAnalysisResult {
  const points = SENSITIVITY_DELTAS.map((delta) =>
    evaluateAtDelta(scenario, delta, baseOptions)
  );

  const hasCriticalProposals = scenario.proposals.some(
    (p) => p.priorityTier === 1 && p.minNeed > 0
  );

  if (!hasCriticalProposals) {
    return {
      points,
      tippingPoint: {
        baselineCriticalDeficitCount: 0,
        hasTippingPoint: false,
        isAlreadyFailingAtBaseline: false,
        gridThresholdPercent: null,
        exactThresholdPercent: null,
        firstImpactedCriticalProposals: [],
        message:
          "Skenario tidak memiliki pos Tier 1 (Kritis) dengan kebutuhan minimal > 0.",
      },
    };
  }

  const baselinePoint = points.find((p) => p.deltaPercent === 0)!;

  // Kasus 1: Bahkan pada baseline 0% sudah ada pos Tier 1 kritis yang defisit
  if (baselinePoint.criticalDeficitCount > 0) {
    // Cari seberapa besar tambahan anggaran (+) agar semua pos kritis terpenuhi
    let low = 0;
    let high = 200;
    for (let iter = 0; iter < 14; iter += 1) {
      const mid = (low + high) / 2;
      const probe = evaluateAtDelta(scenario, mid, baseOptions);
      if (probe.criticalDeficitCount === 0) {
        high = mid;
      } else {
        low = mid;
      }
    }
    const recoveryPercent = Math.round(high * 10) / 10;
    return {
      points,
      tippingPoint: {
        baselineCriticalDeficitCount: baselinePoint.criticalDeficitCount,
        hasTippingPoint: true,
        isAlreadyFailingAtBaseline: true,
        gridThresholdPercent: 0,
        exactThresholdPercent: recoveryPercent,
        firstImpactedCriticalProposals: baselinePoint.impactedCriticalNames,
        message: `Peringatan: Pada anggaran dasar (0%), sudah terdapat ${baselinePoint.criticalDeficitCount} pos Tier 1 Kritis yang defisit. Dibutuhkan tambahan sekitar +${recoveryPercent}% anggaran agar seluruh pos kritis memenuhi kebutuhan minimal.`,
      },
    };
  }

  // Kasus 2: Baseline 0% aman — cari batas pemotongan negatif via grid & binary search
  const negativeGridDesc = points
    .filter((p) => p.deltaPercent < 0)
    .sort((a, b) => b.deltaPercent - a.deltaPercent); // -5, -10, ..., -30

  const firstFailingGrid = negativeGridDesc.find(
    (p) => p.criticalDeficitCount > 0
  );

  // Binary search di rentang [-100, 0] untuk menemukan batas pemotongan persis (0.1%)
  const atMinus100 = evaluateAtDelta(scenario, -100, baseOptions);
  if (atMinus100.criticalDeficitCount === 0) {
    return {
      points,
      tippingPoint: {
        baselineCriticalDeficitCount: 0,
        hasTippingPoint: false,
        isAlreadyFailingAtBaseline: false,
        gridThresholdPercent: null,
        exactThresholdPercent: null,
        firstImpactedCriticalProposals: [],
        message: "Seluruh pos kritis tetap terpenuhi hingga pemotongan -100%.",
      },
    };
  }

  let failBound = -100; // pasti gagal
  let safeBound = 0; // pasti aman
  for (let iter = 0; iter < 14; iter += 1) {
    const mid = (failBound + safeBound) / 2;
    const probe = evaluateAtDelta(scenario, mid, baseOptions);
    if (probe.criticalDeficitCount > 0) {
      failBound = mid;
    } else {
      safeBound = mid;
    }
  }

  const exactThresholdPercent = Math.round(failBound * 10) / 10;
  const exactProbe = evaluateAtDelta(
    scenario,
    Math.min(-0.1, failBound - 0.1),
    baseOptions
  );
  const impacted =
    exactProbe.impactedCriticalNames.length > 0
      ? exactProbe.impactedCriticalNames
      : firstFailingGrid?.impactedCriticalNames ?? [];

  const gridText = firstFailingGrid
    ? `Pada simulasi grid, kegagalan pertama terdeteksi di ${firstFailingGrid.label}.`
    : "Pada rentang -30% s.d. +30%, seluruh pos Tier 1 Kritis masih aman.";

  return {
    points,
    tippingPoint: {
      baselineCriticalDeficitCount: 0,
      hasTippingPoint: true,
      isAlreadyFailingAtBaseline: false,
      gridThresholdPercent: firstFailingGrid?.deltaPercent ?? null,
      exactThresholdPercent,
      firstImpactedCriticalProposals: impacted,
      message: `Tipping Point terdeteksi pada pemotongan anggaran ${exactThresholdPercent}%. ${gridText} Pos kritis pertama yang terdampak: ${impacted.join(", ")}.`,
    },
  };
}
