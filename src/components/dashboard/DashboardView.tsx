"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Flame,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { AllocationStatusBadge, PriorityTierBadge } from "@/components/Badges";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { useScenarios } from "@/context/ScenarioContext";
import { allocateScenario } from "@/lib/algorithms/allocator";
import { calculateStrategicUtilityScore } from "@/lib/algorithms/strategyComparator";
import { formatIDR, formatPercent } from "@/lib/formatters";

export function DashboardView() {
  const { scenarios, activeScenario, selectScenario } = useScenarios();

  const allocation = useMemo(
    () => allocateScenario(activeScenario),
    [activeScenario]
  );

  const utilityScore = useMemo(
    () => calculateStrategicUtilityScore(allocation.proposalResults),
    [allocation.proposalResults]
  );

  const attentionProposals = useMemo(() => {
    return allocation.proposalResults
      .filter(
        (r) =>
          r.minDeficit > 0 ||
          r.proposal.priorityTier === 1 ||
          r.status === "TERPENUHI_MINIMAL"
      )
      .slice(0, 8);
  }, [allocation.proposalResults]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Alokasi Anggaran
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Ringkasan eksekutif hasil optimasi{" "}
            <strong className="text-slate-700">{activeScenario.name}</strong>{" "}
            menggunakan Priority Queue &amp; Weighted Water-Filling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeScenario.id}
            onChange={(e) => selectScenario(e.target.value)}
            aria-label="Pilih Skenario Aktif"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm focus:border-emerald-500 focus:outline-none"
          >
            {scenarios.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.name}
              </option>
            ))}
          </select>

          <Link
            href="/simulator"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Buka Simulator
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Anggaran Tersedia
            </span>
            <div className="rounded-xl bg-sky-50 p-2 text-sky-600">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 truncate">
            {formatIDR(allocation.totalBaseBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {allocation.stages.length} tahap · {allocation.proposalResults.length}{" "}
            pos anggaran
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Teralokasi &amp; Serapan
            </span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-700 truncate">
            {formatIDR(allocation.totalAllocated)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Serapan {formatPercent(allocation.absorptionRate)} · Utilitas{" "}
            {utilityScore}/100
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Dana Hangus / Carry-Over
            </span>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <Flame className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 truncate">
            {formatIDR(allocation.totalForfeited)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Hangus · Carry-Over lanjut:{" "}
            {formatIDR(allocation.totalCarryOverTransferred)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Pemenuhan Pos Kritis (Tier 1)
            </span>
            <div
              className={`rounded-xl p-2 ${
                allocation.criticalFulfillmentRate === 100
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-red-50 text-red-600"
              }`}
            >
              {allocation.criticalFulfillmentRate === 100 ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-bold ${
              allocation.criticalFulfillmentRate === 100
                ? "text-emerald-700"
                : "text-red-600"
            }`}
          >
            {formatPercent(allocation.criticalFulfillmentRate)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {allocation.criticalFulfilledCount} dari{" "}
            {allocation.criticalTotalCount} pos Tier 1 memenuhi minNeed
          </p>
        </div>
      </div>

      {/* 3 Recharts Visuals */}
      <DashboardCharts allocation={allocation} />

      {/* Critical & Deficit Summary + Stage Flow Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pemantauan Pos Kritis &amp; Defisit
              </h2>
              <p className="text-xs text-slate-500">
                Prioritas Tier 1 serta pos yang belum memenuhi kebutuhan ideal
              </p>
            </div>
            <Link
              href="/scenarios"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Kelola Pos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {attentionProposals.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-6 text-center text-sm text-emerald-800">
              Seluruh pos anggaran telah mencapai kebutuhan ideal atau maksimal.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {attentionProposals.map((item) => (
                <div
                  key={item.proposal.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.proposal.name}
                      </span>
                      <PriorityTierBadge tier={item.proposal.priorityTier} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.stageName} · Divisi {item.proposal.division}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatIDR(item.allocated)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Min: {formatIDR(item.proposal.minNeed)}
                      </p>
                    </div>
                    <AllocationStatusBadge status={item.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ringkasan Aliran per Tahap
              </h2>
              <p className="text-xs text-slate-500">
                Anggaran efektif, serapan, carry-over, dan hangus
              </p>
            </div>
            <Link
              href="/sensitivity"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
            >
              Sensitivitas
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {allocation.stages.map((st) => (
              <div
                key={st.stage.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {st.stage.name}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    Serapan {formatPercent(st.absorptionRate)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    Anggaran Efektif:{" "}
                    <strong className="text-slate-900">
                      {formatIDR(st.effectiveBudget)}
                    </strong>
                  </div>
                  <div className="text-right">
                    Teralokasi:{" "}
                    <strong className="text-emerald-700">
                      {formatIDR(st.totalAllocated)}
                    </strong>
                  </div>
                  <div>
                    Carry-Over Lanjut:{" "}
                    <strong className="text-indigo-700">
                      {formatIDR(st.carryOverToNext)}
                    </strong>
                  </div>
                  <div className="text-right">
                    Dana Hangus:{" "}
                    <strong className="text-red-600">
                      {formatIDR(st.forfeitedBudget)}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
