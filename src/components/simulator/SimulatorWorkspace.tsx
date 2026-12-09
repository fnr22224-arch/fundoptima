"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  FolderKanban,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AllocationStatusBadge,
  CarryOverBadge,
  PriorityTierBadge,
} from "@/components/Badges";
import { useScenarios } from "@/context/ScenarioContext";
import { compareStrategies } from "@/lib/algorithms/strategyComparator";
import {
  formatCompactIDR,
  formatIDR,
  formatNumber,
  formatPercent,
} from "@/lib/formatters";
import {
  CARRY_OVER_POLICIES,
  CARRY_OVER_POLICY_LABELS,
  type AllocationStrategy,
  type AllocatorOptions,
  type CarryOverPolicy,
} from "@/types/budget";

const STRATEGY_BADGE_STYLES: Record<AllocationStrategy, string> = {
  PRIORITY_WATER_FILLING: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  GREEDY_TIER_FIRST: "bg-amber-50 text-amber-800 ring-amber-600/20",
  PROPORTIONAL_EQUAL: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
};

export function SimulatorWorkspace() {
  const { activeScenario, scenarios, selectScenario, isHydrated } =
    useScenarios();

  const [mounted, setMounted] = useState(false);
  const [multiplierPercent, setMultiplierPercent] = useState<number>(100);
  const [allowSurplusToMaxCap, setAllowSurplusToMaxCap] =
    useState<boolean>(false);
  const [overridePolicy, setOverridePolicy] = useState<
    "DEFAULT" | CarryOverPolicy
  >("DEFAULT");
  const [overrideCapPercent, setOverrideCapPercent] = useState<number>(50);
  const [selectedStageFilter, setSelectedStageFilter] = useState<string>("ALL");

  useEffect(() => {
    setMounted(true);
  }, []);

  const simulatorOptions: AllocatorOptions = useMemo(
    () => ({
      budgetMultiplier: multiplierPercent / 100,
      allowSurplusToMaxCap,
      overrideCarryOverPolicy:
        overridePolicy === "DEFAULT" ? null : overridePolicy,
      overrideCarryOverCapPercent: overrideCapPercent,
    }),
    [
      multiplierPercent,
      allowSurplusToMaxCap,
      overridePolicy,
      overrideCapPercent,
    ]
  );

  const comparison = useMemo(() => {
    if (!activeScenario) return null;
    return compareStrategies(activeScenario, simulatorOptions);
  }, [activeScenario, simulatorOptions]);

  const primaryEntry = useMemo(() => {
    if (!comparison) return null;
    return (
      comparison.entries.find(
        (entry) => entry.strategy === "PRIORITY_WATER_FILLING"
      ) ?? comparison.entries[0]
    );
  }, [comparison]);

  const strategyChartData = useMemo(() => {
    if (!comparison) return [];
    return comparison.entries.map((entry) => ({
      name:
        entry.strategy === "PRIORITY_WATER_FILLING"
          ? "Water-Filling"
          : entry.strategy === "GREEDY_TIER_FIRST"
            ? "Greedy Tier"
            : "Proportional",
      utilitas: Number(entry.strategicUtilityScore.toFixed(1)),
      keadilan: Number((entry.jainsFairnessIndex * 100).toFixed(1)),
      kritis: Number(entry.criticalFulfillmentRate.toFixed(1)),
      serapan: Number(entry.absorptionRate.toFixed(1)),
    }));
  }, [comparison]);

  const filteredProposalResults = useMemo(() => {
    if (!primaryEntry) return [];
    if (selectedStageFilter === "ALL") {
      return primaryEntry.result.proposalResults;
    }
    return primaryEntry.result.proposalResults.filter(
      (item) => item.stageId === selectedStageFilter
    );
  }, [primaryEntry, selectedStageFilter]);

  const handleResetSimulation = () => {
    setMultiplierPercent(100);
    setAllowSurplusToMaxCap(false);
    setOverridePolicy("DEFAULT");
    setOverrideCapPercent(50);
    setSelectedStageFilter("ALL");
  };

  if (!isHydrated) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (!activeScenario || !comparison || !primaryEntry) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-900">
          Belum ada skenario anggaran aktif
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Buat atau muat skenario terlebih dahulu melalui menu Skenario &amp; Pos.
        </p>
        <Link
          href="/scenarios"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <FolderKanban className="h-4 w-4" />
          Buka Skenario &amp; Pos
        </Link>
      </div>
    );
  }

  const primaryResult = primaryEntry.result;

  return (
    <div className="space-y-6">
      {/* Header & Scenario Picker */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sliders className="h-3.5 w-3.5" />
              Simulasi What-If Real-Time
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Simulator &amp; Komparasi Strategi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Uji perubahan pagu anggaran, distribusi surplus hingga batas maksimal,
            dan kebijakan carry-over, lalu bandingkan performa 3 strategi alokasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px]">
            <label
              htmlFor="sim-scenario-select"
              className="block text-xs font-medium text-slate-500"
            >
              Skenario Aktif
            </label>
            <select
              id="sim-scenario-select"
              value={activeScenario.id}
              onChange={(e) => {
                selectScenario(e.target.value);
                setSelectedStageFilter("ALL");
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Simulasi
          </button>
        </div>
      </div>

      {/* What-If Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-3">
        {/* Slider Pengali Anggaran */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="budget-multiplier-slider"
              className="text-sm font-semibold text-slate-800"
            >
              Pengali Pagu Anggaran
            </label>
            <span
              className={`rounded-lg px-2.5 py-0.5 text-sm font-bold ${
                multiplierPercent < 100
                  ? "bg-amber-100 text-amber-800"
                  : multiplierPercent > 100
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-indigo-100 text-indigo-800"
              }`}
            >
              {multiplierPercent}%
            </span>
          </div>
          <input
            id="budget-multiplier-slider"
            type="range"
            min={50}
            max={150}
            step={5}
            value={multiplierPercent}
            onChange={(e) => setMultiplierPercent(Number(e.target.value))}
            className="mt-3 w-full accent-indigo-600"
          />
          <div className="mt-1.5 flex justify-between text-xs text-slate-500">
            <span>50% (Hemat Ekstrem)</span>
            <span>100%</span>
            <span>150% (Ekspansi)</span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Total pagu dasar tersimulasi:{" "}
            <span className="font-semibold text-slate-900">
              {formatIDR(primaryResult.totalBaseBudget)}
            </span>
          </p>
        </div>

        {/* Toggle Fase 3 Surplus */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div>
            <span className="text-sm font-semibold text-slate-800">
              Distribusi Surplus (Fase 3)
            </span>
            <p className="mt-1 text-xs text-slate-600">
              Jika aktif, sisa dana setelah semua pos mencapai{" "}
              <code className="rounded bg-slate-200 px-1 py-0.5 text-[11px]">
                idealNeed
              </code>{" "}
              tetap disalurkan hingga batas{" "}
              <code className="rounded bg-slate-200 px-1 py-0.5 text-[11px]">
                maxCap
              </code>{" "}
              sebelum dihitung sebagai carry-over.
            </p>
          </div>
          <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <span className="text-sm font-medium text-slate-800">
              {allowSurplusToMaxCap
                ? "Aktif (Salurkan hingga Max Cap)"
                : "Nonaktif (Simpan setelah Ideal)"}
            </span>
            <input
              type="checkbox"
              checked={allowSurplusToMaxCap}
              onChange={(e) => setAllowSurplusToMaxCap(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
        </div>

        {/* Override Kebijakan Carry-Over */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <label
            htmlFor="carryover-override-select"
            className="block text-sm font-semibold text-slate-800"
          >
            Override Kebijakan Carry-Over
          </label>
          <p className="mt-1 text-xs text-slate-600">
            Uji dampak aturan sisa dana lintas tahap secara serentak tanpa
            mengubah data skenario tersimpan.
          </p>
          <select
            id="carryover-override-select"
            value={overridePolicy}
            onChange={(e) =>
              setOverridePolicy(e.target.value as "DEFAULT" | CarryOverPolicy)
            }
            className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="DEFAULT">Gunakan Bawaan Masing-Masing Tahap</option>
            {CARRY_OVER_POLICIES.map((policy) => (
              <option key={policy} value={policy}>
                Paksa Semua Tahap: {CARRY_OVER_POLICY_LABELS[policy]}
              </option>
            ))}
          </select>

          {overridePolicy === "PARTIAL" && (
            <div className="mt-3 flex items-center gap-3">
              <label
                htmlFor="override-cap-input"
                className="text-xs font-medium text-slate-700"
              >
                Batas Lanjut (%):
              </label>
              <input
                id="override-cap-input"
                type="number"
                min={0}
                max={100}
                value={overrideCapPercent}
                onChange={(e) =>
                  setOverrideCapPercent(
                    Math.min(100, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900"
              />
            </div>
          )}
        </div>
      </div>

      {/* Strategy Recommendation Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-xl bg-indigo-600 p-2 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
              Rekomendasi Evaluator Multi-Strategi
            </p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {comparison.summaryNote}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-xl bg-white px-3.5 py-2 shadow-sm ring-1 ring-indigo-200">
          <Award className="h-4 w-4 text-indigo-600" />
          <span className="text-xs font-semibold text-slate-700">
            Utilitas Water-Filling:{" "}
            <strong className="text-indigo-700">
              {formatNumber(primaryEntry.strategicUtilityScore, 1)}/100
            </strong>
          </span>
        </div>
      </div>

      {/* Strategy Comparison Table + Grouped BarChart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Perbandingan Metrik 3 Strategi Alokasi
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Evaluasi objektif berdasarkan Skor Utilitas Strategis, Jain&apos;s
                Fairness Index, pemenuhan pos kritis, dan dana hangus.
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Strategi</th>
                  <th className="px-3 py-3 text-right">Total Teralokasi</th>
                  <th className="px-3 py-3 text-right">Dana Hangus</th>
                  <th className="px-3 py-3 text-right">Pos Kritis</th>
                  <th className="px-3 py-3 text-right">Skor Utilitas</th>
                  <th className="pl-3 py-3 text-right">Fairness Index</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparison.entries.map((entry) => {
                  const isRecommended =
                    entry.strategy === comparison.recommendedStrategy;
                  return (
                    <tr
                      key={entry.strategy}
                      className={
                        isRecommended ? "bg-indigo-50/40" : "hover:bg-slate-50"
                      }
                    >
                      <td className="py-3.5 pr-4 align-top">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${STRATEGY_BADGE_STYLES[entry.strategy]}`}
                          >
                            {entry.label}
                          </span>
                          {isRecommended && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Terbaik
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {entry.description}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold text-slate-900">
                        {formatIDR(entry.totalAllocated)}
                        <div className="text-xs font-normal text-slate-500">
                          {formatPercent(entry.absorptionRate, 1)} serapan
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-medium text-rose-600">
                        {formatIDR(entry.totalForfeited)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-medium text-slate-800">
                        {formatPercent(entry.criticalFulfillmentRate, 1)}
                        <div className="text-xs font-normal text-slate-500">
                          {entry.deficitProposalCount} pos defisit
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-bold text-indigo-700">
                        {formatNumber(entry.strategicUtilityScore, 1)}
                      </td>
                      <td className="pl-3 py-3.5 text-right font-semibold text-slate-800">
                        {formatNumber(entry.jainsFairnessIndex, 3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">
              Grafik Komparasi Performa (%)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Skor Utilitas, Indeks Keadilan Jain (x100), Pemenuhan Kritis, dan
            Serapan Anggaran.
          </p>

          <div className="mt-4 h-72 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={strategyChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    unit="%"
                  />
                  <Tooltip
                    formatter={(value) => [
                      `${Number(value ?? 0).toFixed(1)}%`,
                      "",
                    ]}
                    contentStyle={{
                      borderRadius: "0.75rem",
                      borderColor: "#e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="utilitas"
                    name="Utilitas"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="keadilan"
                    name="Keadilan (Jain)"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="kritis"
                    name="Pos Kritis"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="serapan"
                    name="Serapan"
                    fill="#0ea5e9"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            )}
          </div>
        </div>
      </div>

      {/* Stage Flow Cards (Priority Water-Filling Result) */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Aliran Dana per Tahap (Priority Water-Filling)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {primaryResult.stages.map((stageRes) => (
            <div
              key={stageRes.stage.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Tahap {stageRes.stage.stageOrder}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    {stageRes.stage.name}
                  </h3>
                </div>
                <CarryOverBadge
                  policy={stageRes.effectivePolicy}
                  capPercent={stageRes.effectiveCapPercent}
                />
              </div>

              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <dt>Pagu Dasar Tersimulasi</dt>
                  <dd className="font-medium text-slate-900">
                    {formatIDR(stageRes.adjustedBaseBudget)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Carry-Over Masuk</dt>
                  <dd className="font-medium text-emerald-700">
                    +{formatIDR(stageRes.incomingCarryOver)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-800">
                  <dt>Anggaran Efektif</dt>
                  <dd>{formatIDR(stageRes.effectiveBudget)}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Total Teralokasi ({formatPercent(stageRes.absorptionRate, 1)})</dt>
                  <dd className="font-semibold text-indigo-700">
                    {formatIDR(stageRes.totalAllocated)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Carry-Over ke Tahap Berikut</dt>
                  <dd className="font-medium text-emerald-700">
                    {formatIDR(stageRes.carryOverToNext)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Dana Hangus</dt>
                  <dd className="font-medium text-rose-600">
                    {formatIDR(stageRes.forfeitedBudget)}
                  </dd>
                </div>
                {stageRes.retainedSurplus > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <dt>Sisa Saldo Akhir Tahap</dt>
                    <dd className="font-medium text-slate-800">
                      {formatIDR(stageRes.retainedSurplus)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          ))}
        </div>
      </div>

      {/* Proposal-Level Allocation Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rincian Alokasi per Pos (Fase 1, Fase 2, &amp; Fase 3)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Menunjukkan hasil dekomposisi Priority Water-Filling dari pagu{" "}
              {formatCompactIDR(primaryResult.totalBaseBudget)} (pengali{" "}
              {multiplierPercent}%).
            </p>
          </div>
          <select
            aria-label="Filter tahap pada tabel rincian pos"
            value={selectedStageFilter}
            onChange={(e) => setSelectedStageFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="ALL">Semua Tahap ({primaryResult.stages.length})</option>
            {primaryResult.stages.map((s) => (
              <option key={s.stage.id} value={s.stage.id}>
                Tahap {s.stage.stageOrder}: {s.stage.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Pos &amp; Divisi</th>
                <th className="px-3 py-3">Prioritas</th>
                <th className="px-3 py-3 text-right">Min / Ideal</th>
                <th className="px-3 py-3 text-right">Fase 1 (Floor)</th>
                <th className="px-3 py-3 text-right">Fase 2 (Water-Fill)</th>
                <th className="px-3 py-3 text-right">Fase 3 (Surplus)</th>
                <th className="px-3 py-3 text-right">Total Alokasi</th>
                <th className="pl-3 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProposalResults.map((item) => (
                <tr key={item.proposal.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900">
                      {item.proposal.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      Tahap {item.stageOrder} · {item.proposal.division} · Bobot{" "}
                      {item.proposal.priorityWeight}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <PriorityTierBadge tier={item.proposal.priorityTier} />
                  </td>
                  <td className="px-3 py-3 text-right text-xs text-slate-600">
                    <div>Min: {formatCompactIDR(item.proposal.minNeed)}</div>
                    <div>Ideal: {formatCompactIDR(item.proposal.idealNeed)}</div>
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-slate-700">
                    {formatIDR(item.phase1Floor)}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-indigo-600">
                    {formatIDR(item.phase2WaterFill)}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-emerald-600">
                    {formatIDR(item.phase3Surplus)}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-slate-900">
                    {formatIDR(item.allocated)}
                    {item.minDeficit > 0 && (
                      <div className="text-xs font-medium text-rose-600">
                        Defisit: {formatIDR(item.minDeficit)}
                      </div>
                    )}
                  </td>
                  <td className="pl-3 py-3 text-right">
                    <AllocationStatusBadge status={item.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
