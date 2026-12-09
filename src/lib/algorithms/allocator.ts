import {
  compareProposalPriority,
  PriorityQueue,
} from "@/lib/data-structures/priorityQueue";
import type {
  AllocationScenario,
  AllocationStatus,
  AllocatorOptions,
  BudgetProposal,
  BudgetStage,
  CarryOverPolicy,
  DivisionAllocationSummary,
  ProposalAllocationResult,
  ScenarioAllocationResult,
  StageAllocationResult,
} from "@/types/budget";

export interface WaterFillCandidate {
  proposal: BudgetProposal;
  weight: number;
  cap: number;
}

/**
 * Mengklasifikasikan status pemenuhan pos anggaran berdasarkan nominal teralokasi.
 * Kompleksitas: Waktu O(1), Ruang O(1).
 */
export function classifyAllocationStatus(
  allocated: number,
  proposal: Pick<BudgetProposal, "minNeed" | "idealNeed" | "maxCap">
): AllocationStatus {
  if (proposal.minNeed > 0 && allocated <= 0) {
    return "TIDAK_TERDANAI";
  }
  if (allocated < proposal.minNeed) {
    return "DEFISIT_MINIMAL";
  }
  if (proposal.maxCap > proposal.idealNeed && allocated >= proposal.maxCap) {
    return "TERPENUHI_MAKSIMAL";
  }
  if (allocated >= proposal.idealNeed) {
    return "TERPENUHI_IDEAL";
  }
  return "TERPENUHI_MINIMAL";
}

/**
 * Menghitung pemecahan sisa dana akhir tahap (carry-over ke tahap berikutnya,
 * dana hangus, atau sisa tersimpan di tahap akhir) sesuai kebijakan carryOverPolicy.
 * Kompleksitas: Waktu O(1), Ruang O(1).
 */
export function computeStageCarryOver(
  unallocated: number,
  policy: CarryOverPolicy,
  capPercent: number,
  isLastStage: boolean
): {
  carryOverToNext: number;
  forfeitedBudget: number;
  retainedSurplus: number;
} {
  const safeUnallocated = Math.max(0, Math.round(unallocated));
  if (safeUnallocated === 0) {
    return { carryOverToNext: 0, forfeitedBudget: 0, retainedSurplus: 0 };
  }

  let nonForfeited = 0;
  if (policy === "FULL") {
    nonForfeited = safeUnallocated;
  } else if (policy === "PARTIAL") {
    const safeCap = Math.min(100, Math.max(0, capPercent));
    nonForfeited = Math.round(safeUnallocated * (safeCap / 100));
  } else {
    nonForfeited = 0;
  }

  const forfeitedBudget = safeUnallocated - nonForfeited;
  if (isLastStage) {
    return {
      carryOverToNext: 0,
      forfeitedBudget,
      retainedSurplus: nonForfeited,
    };
  }

  return {
    carryOverToNext: nonForfeited,
    forfeitedBudget,
    retainedSurplus: 0,
  };
}

/**
 * Mendistribusikan anggaran secara iteratif (Weighted Water-Filling) hingga batas cap
 * masing-masing kandidat. Menggunakan Largest-Remainder Rounding untuk menjaga
 * konservasi nominal Rupiah bulat tanpa kebocoran pecahan.
 *
 * Kompleksitas: Waktu O(k^2) terburuk dengan k = jumlah kandidat (maksimal k iterasi
 * karena minimal satu kandidat jenuh setiap putaran), Ruang O(k).
 */
export function distributeWeightedWaterFilling(
  availableBudget: number,
  candidates: readonly WaterFillCandidate[]
): Map<string, number> {
  const grants = new Map<string, number>();
  for (const c of candidates) {
    grants.set(c.proposal.id, 0);
  }

  let remaining = Math.max(0, Math.round(availableBudget));
  if (remaining === 0 || candidates.length === 0) {
    return grants;
  }

  let active = candidates
    .filter((c) => c.cap > 0 && c.weight > 0)
    .map((c) => ({
      proposal: c.proposal,
      weight: c.weight,
      remainingCap: Math.round(c.cap),
    }));

  while (remaining > 0 && active.length > 0) {
    const totalWeight = active.reduce((sum, c) => sum + c.weight, 0);
    if (totalWeight <= 0) {
      break;
    }

    const saturated: Array<{ id: string; grant: number }> = [];
    for (const item of active) {
      const share = (remaining * item.weight) / totalWeight;
      if (share >= item.remainingCap) {
        saturated.push({ id: item.proposal.id, grant: item.remainingCap });
      }
    }

    // Jika ada pos mencapai batas cap, kunci dan alirkan ulang overflow di iterasi berikutnya
    if (saturated.length > 0) {
      const saturatedIds = new Set<string>();
      for (const s of saturated) {
        grants.set(s.id, (grants.get(s.id) ?? 0) + s.grant);
        remaining -= s.grant;
        saturatedIds.add(s.id);
      }
      active = active.filter((item) => !saturatedIds.has(item.proposal.id));
      continue;
    }

    // Tidak ada yang jenuh: bagi tepat memakai Largest-Remainder Method
    const provisional = active.map((item) => {
      const exact = (remaining * item.weight) / totalWeight;
      const floored = Math.min(item.remainingCap, Math.floor(exact));
      return {
        item,
        floored,
        remainder: exact - floored,
      };
    });

    let distributed = 0;
    for (const p of provisional) {
      grants.set(p.item.proposal.id, (grants.get(p.item.proposal.id) ?? 0) + p.floored);
      distributed += p.floored;
    }

    let leftover = remaining - distributed;
    if (leftover > 0) {
      const sortedForRemainder = provisional
        .slice()
        .sort((a, b) => {
          if (Math.abs(b.remainder - a.remainder) > 1e-9) {
            return b.remainder - a.remainder;
          }
          return compareProposalPriority(a.item.proposal, b.item.proposal);
        });

      for (const entry of sortedForRemainder) {
        if (leftover <= 0) {
          break;
        }
        const current = grants.get(entry.item.proposal.id) ?? 0;
        const capForEntry = Math.round(
          candidates.find((c) => c.proposal.id === entry.item.proposal.id)?.cap ?? 0
        );
        if (current < capForEntry) {
          grants.set(entry.item.proposal.id, current + 1);
          leftover -= 1;
        }
      }
    }

    remaining = leftover;
    break;
  }

  return grants;
}

/**
 * Mengagregasi seluruh hasil tahap & pos menjadi ringkasan ScenarioAllocationResult.
 * Dipakai bersama oleh Priority Water-Filling, Greedy, dan Proportional.
 */
export function buildScenarioResultSummary(
  scenario: AllocationScenario,
  strategy: ScenarioAllocationResult["strategy"],
  budgetMultiplier: number,
  stageResults: StageAllocationResult[]
): ScenarioAllocationResult {
  const proposalResults = stageResults.flatMap((s) => s.proposalResults);

  const divisionMap = new Map<string, DivisionAllocationSummary>();
  for (const pr of proposalResults) {
    const divKey = pr.proposal.division.trim() || "Lainnya";
    const existing = divisionMap.get(divKey) ?? {
      division: divKey,
      totalMinNeed: 0,
      totalIdealNeed: 0,
      totalAllocated: 0,
      proposalCount: 0,
    };
    existing.totalMinNeed += pr.proposal.minNeed;
    existing.totalIdealNeed += pr.proposal.idealNeed;
    existing.totalAllocated += pr.allocated;
    existing.proposalCount += 1;
    divisionMap.set(divKey, existing);
  }

  const divisionTotals = Array.from(divisionMap.values()).sort(
    (a, b) => b.totalAllocated - a.totalAllocated
  );

  const totalBaseBudget = stageResults.reduce((s, st) => s + st.adjustedBaseBudget, 0);
  const totalEffectiveBudget = stageResults.reduce((s, st) => s + st.effectiveBudget, 0);
  const totalMinNeed = stageResults.reduce((s, st) => s + st.totalMinNeed, 0);
  const totalIdealNeed = stageResults.reduce((s, st) => s + st.totalIdealNeed, 0);
  const totalMaxCap = stageResults.reduce((s, st) => s + st.totalMaxCap, 0);
  const totalAllocated = stageResults.reduce((s, st) => s + st.totalAllocated, 0);
  const totalCarryOverTransferred = stageResults.reduce(
    (s, st) => s + st.carryOverToNext,
    0
  );
  const totalForfeited = stageResults.reduce((s, st) => s + st.forfeitedBudget, 0);
  const totalRetainedSurplus = stageResults.reduce((s, st) => s + st.retainedSurplus, 0);

  const absorptionRate =
    totalBaseBudget > 0
      ? Math.round((totalAllocated / totalBaseBudget) * 1000) / 10
      : 0;

  const criticalProposals = proposalResults.filter((p) => p.proposal.priorityTier === 1);
  const criticalTotalCount = criticalProposals.length;
  const criticalFulfilledCount = criticalProposals.filter(
    (p) => p.allocated >= p.proposal.minNeed
  ).length;
  const criticalFulfillmentRate =
    criticalTotalCount > 0
      ? Math.round((criticalFulfilledCount / criticalTotalCount) * 1000) / 10
      : 100;

  const deficitProposalCount = proposalResults.filter(
    (p) => p.minDeficit > 0
  ).length;

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    strategy,
    budgetMultiplier,
    stages: stageResults,
    proposalResults,
    divisionTotals,
    totalBaseBudget,
    totalEffectiveBudget,
    totalMinNeed,
    totalIdealNeed,
    totalMaxCap,
    totalAllocated,
    absorptionRate,
    totalCarryOverTransferred,
    totalForfeited,
    totalRetainedSurplus,
    criticalTotalCount,
    criticalFulfilledCount,
    criticalFulfillmentRate,
    deficitProposalCount,
  };
}

export function getSortedStagesAndProposals(scenario: AllocationScenario): {
  sortedStages: BudgetStage[];
  proposalsByStage: Map<string, BudgetProposal[]>;
} {
  const sortedStages = scenario.stages
    .slice()
    .sort((a, b) => a.stageOrder - b.stageOrder);

  const proposalsByStage = new Map<string, BudgetProposal[]>();
  for (const st of sortedStages) {
    proposalsByStage.set(st.id, []);
  }
  for (const prop of scenario.proposals) {
    const list = proposalsByStage.get(prop.stageId);
    if (list) {
      list.push(prop);
    }
  }
  return { sortedStages, proposalsByStage };
}

/**
 * Algoritma Utama: Multi-Stage Water-Filling & Carry-Over Allocator.
 * Memproses tiap tahap berdasarkan stageOrder ASC dengan 3 fase:
 * - Fase 1 (Mandatory Floor): alokasi minNeed memakai PriorityQueue<BudgetProposal>.
 * - Fase 2 (Weighted Water-Filling): sisa anggaran dibagi proporsional priorityWeight hingga idealNeed.
 * - Fase 3 (Surplus & Carry-Over): distribusi surplus hingga maxCap + penerusan sisa dana antar tahap.
 *
 * Kompleksitas: Waktu O(S * k^2) dengan S = jumlah tahap, k = maks pos per tahap; Ruang O(N).
 */
export function allocateScenario(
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

    // Fase 1: Mandatory Floor (minNeed) via Binary Heap PriorityQueue
    const pq = new PriorityQueue<BudgetProposal>(
      compareProposalPriority,
      stageProposals
    );
    const orderedProposals = pq.toSortedArray();

    const phase1Map = new Map<string, number>();
    const queue = new PriorityQueue<BudgetProposal>(
      compareProposalPriority,
      stageProposals
    );

    while (!queue.isEmpty()) {
      const prop = queue.dequeue()!;
      const grant = Math.min(remaining, Math.max(0, Math.round(prop.minNeed)));
      phase1Map.set(prop.id, grant);
      remaining -= grant;
    }

    // Fase 2: Iterative Weighted Water-Filling (minNeed -> idealNeed)
    const phase2Candidates: WaterFillCandidate[] = orderedProposals.map((p) => {
      const p1 = phase1Map.get(p.id) ?? 0;
      const gap = Math.max(0, Math.round(p.idealNeed) - p1);
      return {
        proposal: p,
        weight: Math.max(1, p.priorityWeight),
        cap: gap,
      };
    });
    const phase2Map = distributeWeightedWaterFilling(remaining, phase2Candidates);
    for (const g of phase2Map.values()) {
      remaining -= g;
    }

    // Fase 3: Optional Surplus (idealNeed -> maxCap)
    const phase3Map = new Map<string, number>();
    if (allowSurplusToMaxCap && remaining > 0) {
      const phase3Candidates: WaterFillCandidate[] = orderedProposals.map((p) => {
        const allocatedSoFar =
          (phase1Map.get(p.id) ?? 0) + (phase2Map.get(p.id) ?? 0);
        const cap = Math.max(0, Math.round(p.maxCap) - allocatedSoFar);
        return {
          proposal: p,
          weight: Math.max(1, p.priorityWeight),
          cap,
        };
      });
      const surplusGrants = distributeWeightedWaterFilling(
        remaining,
        phase3Candidates
      );
      for (const [id, g] of surplusGrants.entries()) {
        phase3Map.set(id, g);
        remaining -= g;
      }
    }

    const proposalResults: ProposalAllocationResult[] = orderedProposals.map((p) => {
      const p1 = phase1Map.get(p.id) ?? 0;
      const p2 = phase2Map.get(p.id) ?? 0;
      const p3 = phase3Map.get(p.id) ?? 0;
      const allocated = p1 + p2 + p3;
      const minDeficit = Math.max(0, Math.round(p.minNeed) - allocated);
      const idealGap = Math.max(0, Math.round(p.idealNeed) - allocated);

      return {
        proposal: p,
        stageId: stage.id,
        stageOrder: stage.stageOrder,
        stageName: stage.name,
        phase1Floor: p1,
        phase2WaterFill: p2,
        phase3Surplus: p3,
        allocated,
        minDeficit,
        idealGap,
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

    const totalMinNeed = stageProposals.reduce((s, p) => s + p.minNeed, 0);
    const totalIdealNeed = stageProposals.reduce((s, p) => s + p.idealNeed, 0);
    const totalMaxCap = stageProposals.reduce((s, p) => s + p.maxCap, 0);
    const absorptionRate =
      effectiveBudget > 0
        ? Math.round((totalAllocated / effectiveBudget) * 1000) / 10
        : 0;

    stageResults.push({
      stage,
      effectivePolicy,
      effectiveCapPercent,
      adjustedBaseBudget,
      incomingCarryOver,
      effectiveBudget,
      totalMinNeed,
      totalIdealNeed,
      totalMaxCap,
      totalAllocated,
      unallocated,
      carryOverToNext,
      forfeitedBudget,
      retainedSurplus,
      absorptionRate,
      proposalResults,
    });

    incomingCarryOver = carryOverToNext;
  }

  return buildScenarioResultSummary(
    scenario,
    "PRIORITY_WATER_FILLING",
    budgetMultiplier,
    stageResults
  );
}
