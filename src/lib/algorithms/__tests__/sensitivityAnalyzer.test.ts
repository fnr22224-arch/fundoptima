import { describe, expect, it } from "vitest";
import { analyzeSensitivity } from "@/lib/algorithms/sensitivityAnalyzer";
import type { AllocationScenario } from "@/types/budget";

describe("sensitivityAnalyzer algorithm", () => {
  const scenario: AllocationScenario = {
    id: "sc-sens",
    name: "Uji Sensitivitas",
    description: "",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    stages: [
      {
        id: "st-1",
        stageOrder: 1,
        name: "Tahap 1",
        baseBudget: 100_000_000,
        carryOverPolicy: "FORFEIT",
        carryOverCapPercent: 0,
      },
    ],
    proposals: [
      {
        id: "p1",
        stageId: "st-1",
        division: "Inti",
        name: "Peralatan Kritis",
        minNeed: 85_000_000,
        idealNeed: 95_000_000,
        maxCap: 110_000_000,
        priorityTier: 1,
        priorityWeight: 90,
      },
      {
        id: "p2",
        stageId: "st-1",
        division: "Pendukung",
        name: "Publikasi",
        minNeed: 10_000_000,
        idealNeed: 20_000_000,
        maxCap: 25_000_000,
        priorityTier: 3,
        priorityWeight: 40,
      },
    ],
  };

  it("produces 13 sensitivity points from -30% to +30% and identifies exact Tier 1 Tipping Point", () => {
    const analysis = analyzeSensitivity(scenario);
    expect(analysis.points).toHaveLength(13);
    expect(analysis.points[0].deltaPercent).toBe(-30);
    expect(analysis.points[12].deltaPercent).toBe(30);

    // Total allocated must never decrease as budget increases
    for (let i = 1; i < analysis.points.length; i += 1) {
      expect(analysis.points[i].totalAllocated).toBeGreaterThanOrEqual(
        analysis.points[i - 1].totalAllocated
      );
    }

    // Critical minNeed is 85 jt out of 100 jt base -> fails just below -15%
    expect(analysis.tippingPoint.hasTippingPoint).toBe(true);
    expect(analysis.tippingPoint.isAlreadyFailingAtBaseline).toBe(false);
    expect(analysis.tippingPoint.gridThresholdPercent).toBe(-20);
    expect(analysis.tippingPoint.exactThresholdPercent).toBeLessThanOrEqual(-15);
    expect(analysis.tippingPoint.exactThresholdPercent).toBeGreaterThanOrEqual(-15.2);
    expect(analysis.tippingPoint.firstImpactedCriticalProposals[0]).toContain(
      "Peralatan Kritis"
    );
  });
});
