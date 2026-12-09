import { describe, expect, it } from "vitest";
import {
  calculateJainsFairnessIndex,
  calculateStrategicUtilityScore,
  compareStrategies,
} from "@/lib/algorithms/strategyComparator";
import type { AllocationScenario } from "@/types/budget";

describe("strategyComparator algorithm", () => {
  const tightScenario: AllocationScenario = {
    id: "sc-comp",
    name: "Uji Komparasi",
    description: "",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    stages: [
      {
        id: "st-1",
        stageOrder: 1,
        name: "Tahap 1",
        baseBudget: 50_000_000,
        carryOverPolicy: "FORFEIT",
        carryOverCapPercent: 0,
      },
    ],
    proposals: [
      {
        id: "p1",
        stageId: "st-1",
        division: "Riset",
        name: "Pos Kritis 1",
        minNeed: 20_000_000,
        idealNeed: 35_000_000,
        maxCap: 40_000_000,
        priorityTier: 1,
        priorityWeight: 95,
      },
      {
        id: "p2",
        stageId: "st-1",
        division: "Hardware",
        name: "Pos Tinggi 2",
        minNeed: 15_000_000,
        idealNeed: 25_000_000,
        maxCap: 30_000_000,
        priorityTier: 2,
        priorityWeight: 60,
      },
      {
        id: "p3",
        stageId: "st-1",
        division: "Publikasi",
        name: "Pos Opsional 3",
        minNeed: 10_000_000,
        idealNeed: 20_000_000,
        maxCap: 25_000_000,
        priorityTier: 4,
        priorityWeight: 20,
      },
    ],
  };

  it("compares Priority Water-Filling, Greedy Tier-First, and Proportional Equal accurately", () => {
    const comparison = compareStrategies(tightScenario);
    expect(comparison.entries).toHaveLength(3);

    const wf = comparison.entries.find(
      (e) => e.strategy === "PRIORITY_WATER_FILLING"
    )!;
    const greedy = comparison.entries.find(
      (e) => e.strategy === "GREEDY_TIER_FIRST"
    )!;
    const prop = comparison.entries.find(
      (e) => e.strategy === "PROPORTIONAL_EQUAL"
    )!;

    // Water-filling satisfies all minNeeds (20+15+10=45 jt <= 50 jt) AND keeps critical 100%
    expect(wf.criticalFulfillmentRate).toBe(100);
    expect(wf.deficitProposalCount).toBe(0);

    // Greedy funds p1 fully to 35 jt, leaving 15 jt for p2, starving p3 (0 jt -> lower Jain's fairness)
    expect(greedy.result.proposalResults.find((r) => r.proposal.id === "p3")?.allocated).toBe(0);
    expect(greedy.jainsFairnessIndex).toBeLessThan(wf.jainsFairnessIndex);

    // Proportional divides 50/80 = 62.5% of idealNeed -> p1 gets 21.875 jt (>20), p2 gets 15.625 jt, p3 gets 12.5 jt
    expect(prop.jainsFairnessIndex).toBeCloseTo(1, 2);

    for (const entry of comparison.entries) {
      expect(entry.strategicUtilityScore).toBeGreaterThanOrEqual(0);
      expect(entry.strategicUtilityScore).toBeLessThanOrEqual(100);
      expect(entry.jainsFairnessIndex).toBeGreaterThanOrEqual(0);
      expect(entry.jainsFairnessIndex).toBeLessThanOrEqual(1);
    }
  });

  it("handles empty proposal arrays safely in metric helpers", () => {
    expect(calculateStrategicUtilityScore([])).toBe(0);
    expect(calculateJainsFairnessIndex([])).toBe(1);
  });
});
