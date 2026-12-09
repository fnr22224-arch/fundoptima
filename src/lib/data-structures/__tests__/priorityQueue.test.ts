import { describe, expect, it } from "vitest";
import {
  compareProposalPriority,
  PriorityQueue,
} from "@/lib/data-structures/priorityQueue";
import type { BudgetProposal } from "@/types/budget";

function makeProposal(overrides: Partial<BudgetProposal>): BudgetProposal {
  return {
    id: "p1",
    stageId: "s1",
    division: "Riset",
    name: "Komponen",
    minNeed: 1_000_000,
    idealNeed: 2_000_000,
    maxCap: 3_000_000,
    priorityTier: 2,
    priorityWeight: 50,
    ...overrides,
  };
}

describe("Binary Heap PriorityQueue", () => {
  it("orders numeric items as a min-heap", () => {
    const pq = new PriorityQueue<number>((a, b) => a - b, [42, 7, 19, 3, 25]);
    expect(pq.size()).toBe(5);
    expect(pq.peek()).toBe(3);

    pq.enqueue(1);
    pq.enqueue(10);

    const drained: number[] = [];
    while (!pq.isEmpty()) {
      drained.push(pq.dequeue()!);
    }
    expect(drained).toEqual([1, 3, 7, 10, 19, 25, 42]);
    expect(pq.dequeue()).toBeUndefined();
    expect(pq.peek()).toBeUndefined();
  });

  it("orders BudgetProposals by priorityTier ASC, priorityWeight DESC, then name ASC", () => {
    const pA = makeProposal({ id: "1", name: "Beta", priorityTier: 2, priorityWeight: 90 });
    const pB = makeProposal({ id: "2", name: "Gamma", priorityTier: 1, priorityWeight: 30 });
    const pC = makeProposal({ id: "3", name: "Alpha", priorityTier: 1, priorityWeight: 80 });
    const pD = makeProposal({ id: "4", name: "Delta", priorityTier: 1, priorityWeight: 80 });

    const pq = new PriorityQueue<BudgetProposal>(compareProposalPriority);
    pq.enqueue(pA);
    pq.enqueue(pB);
    pq.enqueue(pC);
    pq.enqueue(pD);

    expect(pq.toSortedArray().map((p) => p.name)).toEqual([
      "Alpha", // Tier 1, weight 80, name Alpha < Delta
      "Delta", // Tier 1, weight 80
      "Gamma", // Tier 1, weight 30
      "Beta",  // Tier 2, weight 90
    ]);
    // Original queue remains intact after toSortedArray()
    expect(pq.size()).toBe(4);
  });
});
