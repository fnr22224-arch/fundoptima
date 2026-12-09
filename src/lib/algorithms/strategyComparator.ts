import {
  allocateScenario,
  buildScenarioResultSummary,
  classifyAllocationStatus,
  computeStageCarryOver,
  distributeWeightedWaterFilling,
  getSortedStagesAndProposals,
  type WaterFillCandidate,
} from "@/lib/algorithms/allocator";
import {
  compareProposalPriority,
  PriorityQueue,
} from "@/lib/data-structures/priorityQueue";
import {
  STRATEGY_LABELS,
  type AllocationScenario,
  type AllocatorOptions,
  type BudgetProposal,
  type ProposalAllocationResult,
  type ScenarioAllocationResult,
  type StageAllocationResult,
  type StrategyComparisonEntry,
  type StrategyComparisonResult,
} from "@/types/budget";

/**
 * Menghitung Skor Utilitas Strategis (0–100) dengan kurva utilitas cekung (diminishing returns):
 * - 0..minNeed: menyumbang 60% nilai pos (tertinggi karena pemenuhan wajib)
 * - minNeed..idealNeed: menyumbang 30% (atau 40% bila maxCap === idealNeed)
 * - idealNeed..maxCap: menyumbang 10%
 * Bobot strategis tiap pos: W_i = (5 - priorityTier) * priorityWeight.
 *
 * Kompleksitas: Waktu O(n), Ruang O(1).
 */
export function calculateStrategicUtilityScore(
  proposalResults: readonly ProposalAllocationResult[]
): number {
  if (proposalResults.length === 0) {
    return 0;
  }

  let weightedUtilitySum = 0;
  let totalStrategicWeight = 0;

  for (const res of proposalResults) {
    const { minNeed, idealNeed, maxCap, priorityTier, priorityWeight } =
      res.proposal;
    const allocated = res.allocated;
    const strategicWeight = (5 - priorityTier) * Math.max(1, priorityWeight);

    let itemUtility = 0;
    const hasSurplusBand = maxCap > idealNeed;
    const floorShare = 0.6;
    const idealShare = hasSurplusBand ? 0.3 : 0.4;
    const surplusShare = hasSurplusBand ? 0.1 : 0;

    // Band 1: 0 -> minNeed
    if (minNeed <= 0) {
      itemUtility += floorShare;
    } else {
      itemUtility += floorShare * Math.min(1, allocated / minNeed);
    }

    // Band 2: minNeed -> idealNeed
    const idealSpan = idealNeed - minNeed;
    if (allocated >= minNeed) {
      if (idealSpan <= 0) {
        itemUtility += idealShare;
      } else {
        itemUtility +=
          idealShare * Math.min(1, (allocated - minNeed) / idealSpan);
      }
    }

    // Band 3: idealNeed -> maxCap
    if (hasSurplusBand && allocated > idealNeed) {
      const surplusSpan = maxCap - idealNeed;
      itemUtility +=
        surplusShare * Math.min(1, (allocated - idealNeed) / surplusSpan);
    }

    weightedUtilitySum += strategicWeight * Math.min(1, itemUtility);
    totalStrategicWeight += strategicWeight;
  }

  if (totalStrategicWeight <= 0) {
    return 0;
  }

  return Math.round((weightedUtilitySum / totalStrategicWeight) * 1000) / 10;
}

/**
 * Menghitung Jain's Fairness Index (0–1) atas rasio pemenuhan kebutuhan ideal:
 * x_i = min(1, allocated_i / idealNeed_i)
 * J(x) = (sum x_i)^2 / (n * sum x_i^2)
 *
 * Kompleksitas: Waktu O(n), Ruang O(1).
 */
export function calculateJainsFairnessIndex(
  proposalResults: readonly ProposalAllocationResult[]
): number {
  const valid = proposalResults.filter((r) => r.proposal.idealNeed > 0);
  const n = valid.length;
  if (n === 0) {
    return 1;
  }

  let sumX = 0;
  let sumXSq = 0;
  for (const r of valid) {
    const x = Math.min(1, r.allocated / r.proposal.idealNeed);
    sumX += x;
    sumXSq += x * x;
  }

  if (sumXSq <= 0) {
    return 0;
  }

  const index = (sumX * sumX) / (n * sumXSq);
  return Math.round(index * 1000) / 1000;
}

/**
 * Strategi Pembanding 1: Greedy Tier-First.
 * Menggunakan PriorityQueue untuk mendanai tiap pos penuh hingga idealNeed secara
 * berurutan sebelum melanjutkan ke pos berikutnya (rentan starvation pada tier bawah).
 *
 * Kompleksitas: Waktu O(S * k log k), Ruang O(N).
 */
export function allocateGreedyTierFirst(
  scenario: AllocationScenario,
  options: AllocatorOptions = {}
): ScenarioAllocationResult {
  const budgetMultiplier =
    typeof options.budgetMultiplier === "number" &&
    Number.isFinite(options.budgetMultiplier) &&
    options.budgetMultiplier >= 0
      ? options.budgetMultiplier
      : 1;
  const allowSurplusToMaxCap = options.allowSurplusToMaxCap ?? true;

  const { sortedStages, proposalsByStage } = getSortedStagesAndProposals(scenario);
  const stageResults: StageAllocationResult[] = [];
  let incomingCarryOver = 0;

  for (let idx = 0; idx < sortedStages.length; idx += 1) {
    const stage = sortedStages[idx];
    const isLastStage = idx === sortedStages.length - 1;
    const stageProposals = proposalsByStage.get(stage.id) ?? [];

    const effectivePolicy = options.overrideCarryOverPolicy ?? stage.carryOverPolicy;
    const effectiveCapPercent =
      options.overrideCarryOverCapPercent ?? stage.carryOverCapPercent;

    const adjustedBaseBudget = Math.max(
      0,
      Math.round(stage.baseBudget * budgetMultiplier)
    );
    const effectiveBudget = adjustedBaseBudget + incomingCarryOver;
    let remaining = effectiveBudget;

    const orderedProposals = new PriorityQueue<BudgetProposal>(
      compareProposalPriority,
      stageProposals
    ).toSortedArray();

    const allocMap = new Map<string, number>();
    // Putaran 1: penuhi penuh hingga idealNeed satu per satu sesuai prioritas
    for (const p of orderedProposals) {
      const target = Math.max(0, Math.round(p.idealNeed));
      const grant = Math.min(remaining, target);
      allocMap.set(p.id, grant);
      remaining -= grant;
    }

    // Putaran 2: jika surplus diizinkan, penuhi hingga maxCap
    if (allowSurplusToMaxCap && remaining > 0) {
      for (const p of orderedProposals) {
        const current = allocMap.get(p.id) ?? 0;
        const capGap = Math.max(0, Math.round(p.maxCap) - current);
        const grant = Math.min(remaining, capGap);
        allocMap.set(p.id, current + grant);
        remaining -= grant;
      }
    }

    const proposalResults: ProposalAllocationResult[] = orderedProposals.map((p) => {
      const allocated = allocMap.get(p.id) ?? 0;
      const minNeed = Math.round(p.minNeed);
      const idealNeed = Math.round(p.idealNeed);
      const p1 = Math.min(allocated, minNeed);
      const p2 = Math.max(0, Math.min(allocated, idealNeed) - p1);
      const p3 = Math.max(0, allocated - p1 - p2);

      return {
        proposal: p,
        stageId: stage.id,
        stageOrder: stage.stageOrder,
        stageName: stage.name,
        phase1Floor: p1,
        phase2WaterFill: p2,
        phase3Surplus: p3,
        allocated,
        minDeficit: Math.max(0, minNeed - allocated),
        idealGap: Math.max(0, idealNeed - allocated),
        status: classifyAllocationStatus(allocated, p),
      };
    });

    const totalAllocated = proposalResults.reduce((s, r) => s + r.allocated, 0);
    const unallocated = Math.max(0, effectiveBudget - totalAllocated);
    const { carryOverToNext, forfeitedBudget, retainedSurplus } =
      computeStageCarryOver(
        unallocated,
        effectivePolicy,
        effectiveCapPercent,
        isLastStage
      );

    stageResults.push({
      stage,
      effectivePolicy,
      effectiveCapPercent,
      adjustedBaseBudget,
      incomingCarryOver,
      effectiveBudget,
      totalMinNeed: stageProposals.reduce((s, p) => s + p.minNeed, 0),
      totalIdealNeed: stageProposals.reduce((s, p) => s + p.idealNeed, 0),
      totalMaxCap: stageProposals.reduce((s, p) => s + p.maxCap, 0),
      totalAllocated,
      unallocated,
      carryOverToNext,
      forfeitedBudget,
      retainedSurplus,
      absorptionRate:
        effectiveBudget > 0
          ? Math.round((totalAllocated / effectiveBudget) * 1000) / 10
          : 0,
      proposalResults,
    });

    incomingCarryOver = carryOverToNext;
  }

  return buildScenarioResultSummary(
    scenario,
    "GREEDY_TIER_FIRST",
    budgetMultiplier,
    stageResults
  );
}

/**
 * Strategi Pembanding 2: Proportional Equal.
 * Membagi anggaran tahap secara proporsional terhadap idealNeed tanpa membedakan
 * priorityTier maupun priorityWeight.
 *
 * Kompleksitas: Waktu O(S * k^2), Ruang O(N).
 */
export function allocateProportionalEqual(
  scenario: AllocationScenario,
  options: AllocatorOptions = {}
): ScenarioAllocationResult {
  const budgetMultiplier =
    typeof options.budgetMultiplier === "number" &&
    Number.isFinite(options.budgetMultiplier) &&
    options.budgetMultiplier >= 0
      ? options.budgetMultiplier
      : 1;
  const allowSurplusToMaxCap = options.allowSurplusToMaxCap ?? true;

  const { sortedStages, proposalsByStage } = getSortedStagesAndProposals(scenario);
  const stageResults: StageAllocationResult[] = [];
  let incomingCarryOver = 0;

  for (let idx = 0; idx < sortedStages.length; idx += 1) {
    const stage = sortedStages[idx];
    const isLastStage = idx === sortedStages.length - 1;
    const stageProposals = proposalsByStage.get(stage.id) ?? [];

    const effectivePolicy = options.overrideCarryOverPolicy ?? stage.carryOverPolicy;
    const effectiveCapPercent =
      options.overrideCarryOverCapPercent ?? stage.carryOverCapPercent;

    const adjustedBaseBudget = Math.max(
      0,
      Math.round(stage.baseBudget * budgetMultiplier)
    );
    const effectiveBudget = adjustedBaseBudget + incomingCarryOver;
    let remaining = effectiveBudget;

    const orderedProposals = new PriorityQueue<BudgetProposal>(
      compareProposalPriority,
      stageProposals
    ).toSortedArray();

    // Putaran 1: bagi proporsional terhadap idealNeed
    const idealCandidates: WaterFillCandidate[] = orderedProposals.map((p) => ({
      proposal: p,
      weight: Math.max(1, Math.round(p.idealNeed)),
      cap: Math.max(0, Math.round(p.idealNeed)),
    }));
    const idealGrants = distributeWeightedWaterFilling(remaining, idealCandidates);
    for (const g of idealGrants.values()) {
      remaining -= g;
    }

    // Putaran 2: jika surplus diizinkan, bagi proporsional sisa kapasitas maxCap
    const surplusGrants = new Map<string, number>();
    if (allowSurplusToMaxCap && remaining > 0) {
      const surplusCandidates: WaterFillCandidate[] = orderedProposals.map((p) => {
        const allocatedSoFar = idealGrants.get(p.id) ?? 0;
        const cap = Math.max(0, Math.round(p.maxCap) - allocatedSoFar);
        return {
          proposal: p,
          weight: Math.max(1, cap),
          cap,
        };
      });
      const sg = distributeWeightedWaterFilling(remaining, surplusCandidates);
      for (const [id, g] of sg.entries()) {
        surplusGrants.set(id, g);
        remaining -= g;
      }
    }

    const proposalResults: ProposalAllocationResult[] = orderedProposals.map((p) => {
      const allocated = (idealGrants.get(p.id) ?? 0) + (surplusGrants.get(p.id) ?? 0);
      const minNeed = Math.round(p.minNeed);
      const idealNeed = Math.round(p.idealNeed);
      const p1 = Math.min(allocated, minNeed);
      const p2 = Math.max(0, Math.min(allocated, idealNeed) - p1);
      const p3 = Math.max(0, allocated - p1 - p2);

      return {
        proposal: p,
        stageId: stage.id,
        stageOrder: stage.stageOrder,
        stageName: stage.name,
        phase1Floor: p1,
        phase2WaterFill: p2,
        phase3Surplus: p3,
        allocated,
        minDeficit: Math.max(0, minNeed - allocated),
        idealGap: Math.max(0, idealNeed - allocated),
        status: classifyAllocationStatus(allocated, p),
      };
    });

    const totalAllocated = proposalResults.reduce((s, r) => s + r.allocated, 0);
    const unallocated = Math.max(0, effectiveBudget - totalAllocated);
    const { carryOverToNext, forfeitedBudget, retainedSurplus } =
      computeStageCarryOver(
        unallocated,
        effectivePolicy,
        effectiveCapPercent,
        isLastStage
      );

    stageResults.push({
      stage,
      effectivePolicy,
      effectiveCapPercent,
      adjustedBaseBudget,
      incomingCarryOver,
      effectiveBudget,
      totalMinNeed: stageProposals.reduce((s, p) => s + p.minNeed, 0),
      totalIdealNeed: stageProposals.reduce((s, p) => s + p.idealNeed, 0),
      totalMaxCap: stageProposals.reduce((s, p) => s + p.maxCap, 0),
      totalAllocated,
      unallocated,
      carryOverToNext,
      forfeitedBudget,
      retainedSurplus,
      absorptionRate:
        effectiveBudget > 0
          ? Math.round((totalAllocated / effectiveBudget) * 1000) / 10
          : 0,
      proposalResults,
    });

    incomingCarryOver = carryOverToNext;
  }

  return buildScenarioResultSummary(
    scenario,
    "PROPORTIONAL_EQUAL",
    budgetMultiplier,
    stageResults
  );
}

/**
 * Membandingkan 3 strategi alokasi pada skenario yang sama dan menghasilkan
 * metrik objektif (Total Teralokasi, Dana Hangus, Pemenuhan Pos Kritis,
 * Skor Utilitas Strategis, dan Jain's Fairness Index).
 *
 * Kompleksitas: Waktu O(S * k^2), Ruang O(N).
 */
export function compareStrategies(
  scenario: AllocationScenario,
  options: AllocatorOptions = {}
): StrategyComparisonResult {
  const wf = allocateScenario(scenario, options);
  const greedy = allocateGreedyTierFirst(scenario, options);
  const prop = allocateProportionalEqual(scenario, options);

  const buildEntry = (
    result: ScenarioAllocationResult,
    description: string
  ): StrategyComparisonEntry => ({
    strategy: result.strategy,
    label: STRATEGY_LABELS[result.strategy],
    description,
    result,
    strategicUtilityScore: calculateStrategicUtilityScore(result.proposalResults),
    jainsFairnessIndex: calculateJainsFairnessIndex(result.proposalResults),
    totalAllocated: result.totalAllocated,
    absorptionRate: result.absorptionRate,
    totalForfeited: result.totalForfeited,
    criticalFulfillmentRate: result.criticalFulfillmentRate,
    deficitProposalCount: result.deficitProposalCount,
  });

  const entries: StrategyComparisonEntry[] = [
    buildEntry(
      wf,
      "Menjamin lantai kebutuhan minimal (minNeed) prioritas tertinggi terlebih dahulu, lalu membagikan sisa dana secara proporsional berbobot menuju idealNeed."
    ),
    buildEntry(
      greedy,
      "Mendanai penuh satu per satu pos teratas hingga idealNeed menggunakan Priority Queue sebelum melangkah ke pos berikutnya."
    ),
    buildEntry(
      prop,
      "Membagi anggaran secara proporsional murni terhadap idealNeed tanpa membedakan tier kritis maupun bobot strategis."
    ),
  ];

  // Pilih strategi terbaik berdasarkan pemenuhan pos kritis, skor utilitas, lalu fairness
  const ranked = entries.slice().sort((a, b) => {
    if (a.criticalFulfillmentRate !== b.criticalFulfillmentRate) {
      return b.criticalFulfillmentRate - a.criticalFulfillmentRate;
    }
    const scoreA = a.strategicUtilityScore * 0.7 + a.jainsFairnessIndex * 100 * 0.3;
    const scoreB = b.strategicUtilityScore * 0.7 + b.jainsFairnessIndex * 100 * 0.3;
    return scoreB - scoreA;
  });

  const best = ranked[0];
  const summaryNote = `${best.label} direkomendasikan dengan pemenuhan pos kritis ${best.criticalFulfillmentRate}%, Skor Utilitas Strategis ${best.strategicUtilityScore}, dan Jain's Fairness Index ${best.jainsFairnessIndex}.`;

  return {
    entries,
    recommendedStrategy: best.strategy,
    summaryNote,
  };
}
