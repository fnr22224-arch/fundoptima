import {
  ALLOCATION_STATUS_LABELS,
  CARRY_OVER_POLICY_LABELS,
  PRIORITY_TIER_SHORT_LABELS,
  type AllocationStatus,
  type CarryOverPolicy,
  type PriorityTier,
} from "@/types/budget";

export function AllocationStatusBadge({ status }: { status: AllocationStatus }) {
  const styles: Record<AllocationStatus, string> = {
    TIDAK_TERDANAI: "bg-red-50 text-red-700 ring-red-600/20",
    DEFISIT_MINIMAL: "bg-orange-50 text-orange-700 ring-orange-600/20",
    TERPENUHI_MINIMAL: "bg-amber-50 text-amber-800 ring-amber-600/20",
    TERPENUHI_IDEAL: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    TERPENUHI_MAKSIMAL: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}
    >
      {ALLOCATION_STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityTierBadge({ tier }: { tier: PriorityTier }) {
  const styles: Record<PriorityTier, string> = {
    1: "bg-rose-50 text-rose-700 ring-rose-600/20",
    2: "bg-sky-50 text-sky-700 ring-sky-600/20",
    3: "bg-slate-100 text-slate-700 ring-slate-600/20",
    4: "bg-zinc-100 text-zinc-600 ring-zinc-500/20",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[tier]}`}
    >
      Tier {tier} · {PRIORITY_TIER_SHORT_LABELS[tier]}
    </span>
  );
}

export function CarryOverBadge({
  policy,
  capPercent,
}: {
  policy: CarryOverPolicy;
  capPercent: number;
}) {
  const styles: Record<CarryOverPolicy, string> = {
    FULL: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    PARTIAL: "bg-amber-50 text-amber-800 ring-amber-600/20",
    FORFEIT: "bg-red-50 text-red-700 ring-red-600/20",
  };

  const label =
    policy === "PARTIAL"
      ? `Sebagian (Maks ${capPercent}%)`
      : CARRY_OVER_POLICY_LABELS[policy];

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${styles[policy]}`}
    >
      {label}
    </span>
  );
}
