import { describe, expect, it } from "vitest";
import {
  allocateScenario,
  computeStageCarryOver,
  distributeWeightedWaterFilling,
} from "@/lib/algorithms/allocator";
import type { AllocationScenario, BudgetProposal } from "@/types/budget";

function makeProposal(overrides: Partial<BudgetProposal>): BudgetProposal {
  return {
    id: "p1",
    stageId: "s1",
    division: "Riset",
    name: "Pos A",
    minNeed: 10_000_000,
    idealNeed: 20_000_000,
    maxCap: 25_000_000,
    priorityTier: 1,
    priorityWeight: 50,
    ...overrides,
  };
}

describe("allocator algorithm (Multi-Stage Water-Filling & Carry-Over)", () => {
  it("redistributes overflow iteratively in weighted water-filling with exact Rupiah conservation", () => {
    const p1 = makeProposal({ id: "p1", name: "Sensor", priorityTier: 1, priorityWeight: 80 });
    const p2 = makeProposal({ id: "p2", name: "Rangka", priorityTier: 2, priorityWeight: 40 });
    const p3 = makeProposal({ id: "p3", name: "Dokumen", priorityTier: 3, priorityWeight: 40 });

    // Available 15 jt across caps (5 jt, 10 jt, 10 jt) with weights (80, 40, 40)
    // Round 1 gives 7.5 jt to p1 (caps at 5 jt -> 2.5 jt overflow), Round 2 splits remaining 10 jt 50/50
    const grants = distributeWeightedWaterFilling(15_000_000, [
      { proposal: p1, weight: 80, cap: 5_000_000 },
      { proposal: p2, weight: 40, cap: 10_000_000 },
      { proposal: p3, weight: 40, cap: 10_000_000 },
    ]);

    expect(grants.get("p1")).toBe(5_000_000);
    expect(grants.get("p2")).toBe(5_000_000);
    expect(grants.get("p3")).toBe(5_000_000);

    // Odd Rupiah largest-remainder rounding conserves exact 100 Rupiah
    const oddGrants = distributeWeightedWaterFilling(100, [
      { proposal: p1, weight: 1, cap: 100 },
      { proposal: p2, weight: 1, cap: 100 },
      { proposal: p3, weight: 1, cap: 100 },
    ]);
    const totalOdd =
      (oddGrants.get("p1") ?? 0) +
      (oddGrants.get("p2") ?? 0) +
      (oddGrants.get("p3") ?? 0);
    expect(totalOdd).toBe(100);
    expect(oddGrants.get("p1")).toBe(34);
  });

  it("enforces FULL, PARTIAL, and FORFEIT carry-over policies across stages", () => {
    expect(computeStageCarryOver(10_000_000, "FULL", 50, false)).toEqual({
      carryOverToNext: 10_000_000,
      forfeitedBudget: 0,
      retainedSurplus: 0,
    });
    expect(computeStageCarryOver(10_000_000, "PARTIAL", 40, false)).toEqual({
      carryOverToNext: 4_000_000,
      forfeitedBudget: 6_000_000,
      retainedSurplus: 0,
    });
    expect(computeStageCarryOver(10_000_000, "FORFEIT", 100, false)).toEqual({
      carryOverToNext: 0,
      forfeitedBudget: 10_000_000,
      retainedSurplus: 0,
    });
    // Last stage converts non-forfeited into retainedSurplus instead of carryOverToNext
    expect(computeStageCarryOver(10_000_000, "FULL", 100, true)).toEqual({
      carryOverToNext: 0,
      forfeitedBudget: 0,
      retainedSurplus: 10_000_000,
    });
  });

  it("allocates across multiple stages and marks TIDAK_TERDANAI / DEFISIT_MINIMAL when tight", () => {
    const scenario: AllocationScenario = {
      id: "sc-1",
      name: "Uji Multi-Tahap",
      description: "",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      stages: [
        {
          id: "st-1",
          stageOrder: 1,
          name: "Tahap 1",
          baseBudget: 30_000_000,
          carryOverPolicy: "PARTIAL",
          carryOverCapPercent: 50,
        },
        {
          id: "st-2",
          stageOrder: 2,
          name: "Tahap 2",
          baseBudget: 10_000_000,
          carryOverPolicy: "FORFEIT",
          carryOverCapPercent: 0,
        },
      ],
      proposals: [
        makeProposal({
          id: "p1",
          stageId: "st-1",
          name: "Inti Tahap 1",
          minNeed: 10_000_000,
          idealNeed: 15_000_000,
          maxCap: 20_000_000,
          priorityTier: 1,
          priorityWeight: 90,
        }),
        makeProposal({
          id: "p2",
          stageId: "st-2",
          name: "Wajib Tahap 2",
          minNeed: 8_000_000,
          idealNeed: 12_000_000,
          maxCap: 15_000_000,
          priorityTier: 1,
          priorityWeight: 80,
        }),
        makeProposal({
          id: "p3",
          stageId: "st-2",
          name: "Opsional Tahap 2",
          minNeed: 10_000_000,
          idealNeed: 12_000_000,
          maxCap: 15_000_000,
          priorityTier: 4,
          priorityWeight: 20,
        }),
      ],
    };

    const res = allocateScenario(scenario);
    // Stage 1 takes maxCap 20 jt, leaves 10 jt unallocated -> PARTIAL 50% => 5 jt carry-over, 5 jt forfeited
    expect(res.stages[0].totalAllocated).toBe(20_000_000);
    expect(res.stages[0].carryOverToNext).toBe(5_000_000);
    expect(res.stages[0].forfeitedBudget).toBe(5_000_000);

    // Stage 2 gets 10 jt + 5 jt = 15 jt: p2 gets minNeed 8 jt, p3 gets remaining 7 jt (< 10 jt minNeed -> DEFISIT_MINIMAL)
    expect(res.stages[1].effectiveBudget).toBe(15_000_000);
    const p2Res = res.proposalResults.find((r) => r.proposal.id === "p2")!;
    const p3Res = res.proposalResults.find((r) => r.proposal.id === "p3")!;
    expect(p2Res.allocated).toBe(8_000_000);
    expect(p2Res.status).toBe("TERPENUHI_MINIMAL");
    expect(p3Res.allocated).toBe(7_000_000);
    expect(p3Res.status).toBe("DEFISIT_MINIMAL");
    expect(p3Res.minDeficit).toBe(3_000_000);
  });

  it("handles zero budget cleanly with TIDAK_TERDANAI", () => {
    const scenario: AllocationScenario = {
      id: "sc-zero",
      name: "Nol",
      description: "",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      stages: [
        {
          id: "st-1",
          stageOrder: 1,
          name: "Tahap 1",
          baseBudget: 0,
          carryOverPolicy: "FORFEIT",
          carryOverCapPercent: 0,
        },
      ],
      proposals: [makeProposal({ id: "p1", stageId: "st-1", minNeed: 5_000_000 })],
    };

    const res = allocateScenario(scenario);
    expect(res.proposalResults[0].status).toBe("TIDAK_TERDANAI");
    expect(res.criticalFulfillmentRate).toBe(0);
  });
});
