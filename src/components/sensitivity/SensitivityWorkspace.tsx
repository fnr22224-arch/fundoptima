"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  ShieldAlert,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useScenarios } from "@/context/ScenarioContext";
import { analyzeSensitivity } from "@/lib/algorithms/sensitivityAnalyzer";
import { formatIDR, formatNumber, formatPercent } from "@/lib/formatters";

export function SensitivityWorkspace() {
  const { activeScenario, scenarios, selectScenario, isHydrated } =
    useScenarios();

  const [mounted, setMounted] = useState(false);
  const [allowSurplusToMaxCap, setAllowSurplusToMaxCap] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sensitivity = useMemo(() => {
    if (!activeScenario) return null;
    return analyzeSensitivity(activeScenario, { allowSurplusToMaxCap });
  }, [activeScenario, allowSurplusToMaxCap]);

  const chartData = useMemo(() => {
    if (!sensitivity) return [];
    return sensitivity.points.map((pt) => ({
      label: pt.label,
      deltaPercent: pt.deltaPercent,
      absorptionRate: Number(pt.absorptionRate.toFixed(1)),
      strategicUtilityScore: Number(pt.strategicUtilityScore.toFixed(1)),
      criticalFulfillmentRate: Number(pt.criticalFulfillmentRate.toFixed(1)),
      deficitCount: pt.deficitCount,
      criticalDeficitCount: pt.criticalDeficitCount,
    }));
  }, [sensitivity]);

  if (!isHydrated) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (!activeScenario || !sensitivity) {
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

  const { tippingPoint, points } = sensitivity;

  const tippingVariant = tippingPoint.isAlreadyFailingAtBaseline
    ? "danger"
    : tippingPoint.hasTippingPoint
      ? "warning"
      : "safe";

  const tippingCardStyles =
    tippingVariant === "danger"
      ? "border-rose-200 bg-rose-50/80 text-rose-900"
      : tippingVariant === "warning"
        ? "border-amber-200 bg-amber-50/80 text-amber-900"
        : "border-emerald-200 bg-emerald-50/80 text-emerald-900";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Activity className="h-3.5 w-3.5" />
            Uji Ketahanan &amp; Titik Kritis Anggaran
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Analisis Sensitivitas &amp; Tipping Point
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Simulasi variasi pagu dari -30% hingga +30% (langkah 5%) beserta
            pencarian biner untuk mendeteksi batas pemotongan dana saat pos
            kritis Tier 1 mulai defisit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-[220px]">
            <label
              htmlFor="sens-scenario-select"
              className="block text-xs font-medium text-slate-500"
            >
              Skenario Aktif
            </label>
            <select
              id="sens-scenario-select"
              value={activeScenario.id}
              onChange={(e) => selectScenario(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.name}
                </option>
              ))}
            </select>
          </div>

          <label className="mt-5 flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={allowSurplusToMaxCap}
              onChange={(e) => setAllowSurplusToMaxCap(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Aktifkan Surplus ke Max Cap
          </label>
        </div>
      </div>

      {/* Tipping Point Alert Card */}
      <div className={`rounded-2xl border p-6 shadow-sm ${tippingCardStyles}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-xl bg-white/80 p-2.5 shadow-sm">
              {tippingVariant === "danger" ? (
                <ShieldAlert className="h-6 w-6 text-rose-600" />
              ) : tippingVariant === "warning" ? (
                <AlertTriangle className="h-6 w-6 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold">
                {tippingPoint.isAlreadyFailingAtBaseline
                  ? "Peringatan: Pos Kritis Sudah Defisit pada Anggaran Dasar (0%)"
                  : tippingPoint.hasTippingPoint
                    ? `Tipping Point Pos Kritis Terdeteksi di Pemotongan ${tippingPoint.exactThresholdPercent}%`
                    : "Pos Kritis Aman Hingga Pemotongan -30%"}
              </h2>
              <p className="mt-1 text-sm opacity-90">{tippingPoint.message}</p>

              {tippingPoint.firstImpactedCriticalProposals.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold">
                    Pos Tier 1 terdampak pertama:
                  </span>
                  {tippingPoint.firstImpactedCriticalProposals.map((name) => (
                    <span
                      key={name}
                      className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-white/80 px-4 py-2.5 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">
                Defisit Kritis (0%)
              </div>
              <div className="mt-0.5 text-lg font-bold text-slate-900">
                {tippingPoint.baselineCriticalDeficitCount} pos
              </div>
            </div>
            <div className="rounded-xl bg-white/80 px-4 py-2.5 shadow-sm">
              <div className="text-[11px] font-medium text-slate-500">
                Batas Grid (5%)
              </div>
              <div className="mt-0.5 text-lg font-bold text-slate-900">
                {tippingPoint.gridThresholdPercent !== null
                  ? `${tippingPoint.gridThresholdPercent}%`
                  : "Aman"}
              </div>
            </div>
            <div className="col-span-2 rounded-xl bg-white/80 px-4 py-2.5 shadow-sm sm:col-span-1">
              <div className="text-[11px] font-medium text-slate-500">
                Batas Presisi (Biner)
              </div>
              <div className="mt-0.5 text-lg font-bold text-slate-900">
                {tippingPoint.exactThresholdPercent !== null
                  ? `${tippingPoint.exactThresholdPercent}%`
                  : "Aman"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LineChart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Kurva Sensitivitas Anggaran (-30% s.d. +30%)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Sumbu kiri menampilkan persentase Utilitas Strategis, Pemenuhan
            Kritis, dan Serapan; sumbu kanan menampilkan jumlah pos yang gagal
            mencapai kebutuhan minimal.
          </p>
        </div>

        <div className="mt-4 h-80 w-full">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 16, left: -8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#475569" }}
                />
                <YAxis
                  yAxisId="left"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#e11d48" }}
                />
                <ReferenceLine
                  yAxisId="left"
                  x="0%"
                  stroke="#64748b"
                  strokeDasharray="4 4"
                  label={{
                    value: "Baseline (0%)",
                    position: "top",
                    fill: "#475569",
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const labelStr = String(name ?? "");
                    if (labelStr.includes("Defisit")) {
                      return [`${num} pos`, labelStr];
                    }
                    return [`${num.toFixed(1)}%`, labelStr];
                  }}
                  contentStyle={{
                    borderRadius: "0.75rem",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="strategicUtilityScore"
                  name="Skor Utilitas (%)"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="criticalFulfillmentRate"
                  name="Pemenuhan Pos Kritis (%)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="absorptionRate"
                  name="Serapan Anggaran (%)"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 2.5 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="deficitCount"
                  name="Jumlah Pos Defisit"
                  stroke="#e11d48"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
          )}
        </div>
      </div>

      {/* 13-Row Projection Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Tabel Proyeksi Perubahan Status (13 Titik Uji)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Rincian metrik alokasi Priority Water-Filling di setiap tingkat
          variasi pagu anggaran.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Variasi</th>
                <th className="px-3 py-3 text-right">Pagu Dasar</th>
                <th className="px-3 py-3 text-right">Teralokasi</th>
                <th className="px-3 py-3 text-right">Serapan</th>
                <th className="px-3 py-3 text-right">Dana Hangus</th>
                <th className="px-3 py-3 text-right">Utilitas</th>
                <th className="px-3 py-3 text-right">Fairness</th>
                <th className="px-3 py-3 text-right">Pos Kritis</th>
                <th className="pl-3 py-3 text-right">Defisit (Total / Tier 1)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {points.map((pt) => {
                const isBaseline = pt.deltaPercent === 0;
                const isCriticalTippingRow =
                  tippingPoint.gridThresholdPercent !== null &&
                  pt.deltaPercent === tippingPoint.gridThresholdPercent &&
                  !tippingPoint.isAlreadyFailingAtBaseline;

                return (
                  <tr
                    key={pt.label}
                    className={
                      isBaseline
                        ? "bg-indigo-50/60 font-medium"
                        : isCriticalTippingRow
                          ? "bg-amber-50/70"
                          : "hover:bg-slate-50"
                    }
                  >
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ${
                          pt.deltaPercent < 0
                            ? "bg-rose-50 text-rose-700"
                            : pt.deltaPercent > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-indigo-100 text-indigo-800"
                        }`}
                      >
                        {pt.label}
                      </span>
                      {isBaseline && (
                        <span className="ml-2 text-[11px] font-semibold text-indigo-700">
                          Baseline
                        </span>
                      )}
                      {isCriticalTippingRow && (
                        <span className="ml-2 text-[11px] font-semibold text-amber-700">
                          Tipping Point
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {formatIDR(pt.totalBaseBudget)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">
                      {formatIDR(pt.totalAllocated)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {formatPercent(pt.absorptionRate, 1)}
                    </td>
                    <td className="px-3 py-3 text-right text-rose-600">
                      {formatIDR(pt.totalForfeited)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-indigo-700">
                      {formatNumber(pt.strategicUtilityScore, 1)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700">
                      {formatNumber(pt.jainsFairnessIndex, 3)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-800">
                      {formatPercent(pt.criticalFulfillmentRate, 1)}
                    </td>
                    <td className="pl-3 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          pt.criticalDeficitCount > 0
                            ? "text-rose-700"
                            : pt.deficitCount > 0
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }`}
                      >
                        {pt.deficitCount} pos ({pt.criticalDeficitCount} kritis)
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
