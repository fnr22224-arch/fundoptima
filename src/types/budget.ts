export const CARRY_OVER_POLICIES = ["FULL", "PARTIAL", "FORFEIT"] as const;
export type CarryOverPolicy = (typeof CARRY_OVER_POLICIES)[number];

export const CARRY_OVER_POLICY_LABELS: Record<CarryOverPolicy, string> = {
  FULL: "Penuh (100% Lanjut)",
  PARTIAL: "Sebagian (Batas %)",
  FORFEIT: "Hangus (0% Lanjut)",
};

export const PRIORITY_TIERS = [1, 2, 3, 4] as const;
export type PriorityTier = (typeof PRIORITY_TIERS)[number];

export const PRIORITY_TIER_LABELS: Record<PriorityTier, string> = {
  1: "Tier 1 — Kritis / Wajib",
  2: "Tier 2 — Tinggi",
  3: "Tier 3 — Sedang",
  4: "Tier 4 — Opsional",
};

export const PRIORITY_TIER_SHORT_LABELS: Record<PriorityTier, string> = {
  1: "Kritis",
  2: "Tinggi",
  3: "Sedang",
  4: "Opsional",
};

export interface BudgetStage {
  id: string;
  stageOrder: number;
  name: string;
  baseBudget: number;
  carryOverPolicy: CarryOverPolicy;
  carryOverCapPercent: number;
}

export interface BudgetProposal {
  id: string;
  stageId: string;
  division: string;
  name: string;
  minNeed: number;
  idealNeed: number;
  maxCap: number;
  priorityTier: PriorityTier;
  priorityWeight: number;
}

export interface AllocationScenario {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  stages: BudgetStage[];
  proposals: BudgetProposal[];
}

export type AllocationStatus =
  | "TIDAK_TERDANAI"
  | "DEFISIT_MINIMAL"
  | "TERPENUHI_MINIMAL"
  | "TERPENUHI_IDEAL"
  | "TERPENUHI_MAKSIMAL";

export const ALLOCATION_STATUS_LABELS: Record<AllocationStatus, string> = {
  TIDAK_TERDANAI: "Tidak Terdanai",
  DEFISIT_MINIMAL: "Defisit Minimal",
  TERPENUHI_MINIMAL: "Terpenuhi Minimal",
  TERPENUHI_IDEAL: "Terpenuhi Ideal",
  TERPENUHI_MAKSIMAL: "Terpenuhi Maksimal",
};

export type AllocationStrategy =
  | "PRIORITY_WATER_FILLING"
  | "GREEDY_TIER_FIRST"
  | "PROPORTIONAL_EQUAL";

export const STRATEGY_LABELS: Record<AllocationStrategy, string> = {
  PRIORITY_WATER_FILLING: "Priority Water-Filling (Utama)",
  GREEDY_TIER_FIRST: "Greedy Tier-First",
  PROPORTIONAL_EQUAL: "Proportional Equal",
};

export interface AllocatorOptions {
  budgetMultiplier?: number;
  allowSurplusToMaxCap?: boolean;
  overrideCarryOverPolicy?: CarryOverPolicy | null;
  overrideCarryOverCapPercent?: number;
}

export interface ProposalAllocationResult {
  proposal: BudgetProposal;
  stageId: string;
  stageOrder: number;
  stageName: string;
  phase1Floor: number;
  phase2WaterFill: number;
  phase3Surplus: number;
  allocated: number;
  minDeficit: number;
  idealGap: number;
  status: AllocationStatus;
}

export interface StageAllocationResult {
  stage: BudgetStage;
  effectivePolicy: CarryOverPolicy;
  effectiveCapPercent: number;
  adjustedBaseBudget: number;
  incomingCarryOver: number;
  effectiveBudget: number;
  totalMinNeed: number;
  totalIdealNeed: number;
  totalMaxCap: number;
  totalAllocated: number;
  unallocated: number;
  carryOverToNext: number;
  forfeitedBudget: number;
  retainedSurplus: number;
  absorptionRate: number;
  proposalResults: ProposalAllocationResult[];
}

export interface DivisionAllocationSummary {
  division: string;
  totalMinNeed: number;
  totalIdealNeed: number;
  totalAllocated: number;
  proposalCount: number;
}

export interface ScenarioAllocationResult {
  scenarioId: string;
  scenarioName: string;
  strategy: AllocationStrategy;
  budgetMultiplier: number;
  stages: StageAllocationResult[];
  proposalResults: ProposalAllocationResult[];
  divisionTotals: DivisionAllocationSummary[];
  totalBaseBudget: number;
  totalEffectiveBudget: number;
  totalMinNeed: number;
  totalIdealNeed: number;
  totalMaxCap: number;
  totalAllocated: number;
  absorptionRate: number;
  totalCarryOverTransferred: number;
  totalForfeited: number;
  totalRetainedSurplus: number;
  criticalTotalCount: number;
  criticalFulfilledCount: number;
  criticalFulfillmentRate: number;
  deficitProposalCount: number;
}

export interface StrategyComparisonEntry {
  strategy: AllocationStrategy;
  label: string;
  description: string;
  result: ScenarioAllocationResult;
  strategicUtilityScore: number;
  jainsFairnessIndex: number;
  totalAllocated: number;
  absorptionRate: number;
  totalForfeited: number;
  criticalFulfillmentRate: number;
  deficitProposalCount: number;
}

export interface StrategyComparisonResult {
  entries: StrategyComparisonEntry[];
  recommendedStrategy: AllocationStrategy;
  summaryNote: string;
}

export interface SensitivityPoint {
  deltaPercent: number;
  label: string;
  multiplier: number;
  totalBaseBudget: number;
  totalAllocated: number;
  absorptionRate: number;
  totalForfeited: number;
  strategicUtilityScore: number;
  jainsFairnessIndex: number;
  deficitCount: number;
  criticalDeficitCount: number;
  criticalFulfillmentRate: number;
  impactedCriticalNames: string[];
}

export interface TippingPointInfo {
  baselineCriticalDeficitCount: number;
  hasTippingPoint: boolean;
  isAlreadyFailingAtBaseline: boolean;
  gridThresholdPercent: number | null;
  exactThresholdPercent: number | null;
  firstImpactedCriticalProposals: string[];
  message: string;
}

export interface SensitivityAnalysisResult {
  points: SensitivityPoint[];
  tippingPoint: TippingPointInfo;
}
