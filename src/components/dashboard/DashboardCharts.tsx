"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactIDR, formatIDR } from "@/lib/formatters";
import type { ScenarioAllocationResult } from "@/types/budget";

const PIE_COLORS = ["#059669", "#4f46e5", "#0284c7", "#d97706", "#e11d48"];

function ChartSkeleton() {
  return (
    <div className="h-72 w-full rounded-xl bg-slate-100 animate-pulse" />
  );
}

export function DashboardCharts({
  allocation,
}: {
  allocation: ScenarioAllocationResult;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const divisionPieData = allocation.divisionTotals.map((d) => ({
    name: d.division,
    value: d.totalAllocated,
  }));

  const stageComparisonData = allocation.stages.map((st) => ({
    stage: `Tahap ${st.stage.stageOrder}`,
    Minimal: st.totalMinNeed,
    Ideal: st.totalIdealNeed,
    Teralokasi: st.totalAllocated,
  }));

  const stageFlowData = allocation.stages.map((st) => ({
    stage: `Tahap ${st.stage.stageOrder}`,
    "Anggaran Dasar": st.adjustedBaseBudget,
    "Carry-Over Masuk": st.incomingCarryOver,
    Teralokasi: st.totalAllocated,
    Hangus: st.forfeitedBudget,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 1. Distribusi Alokasi per Divisi */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Distribusi Alokasi per Divisi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Proporsi dana teralokasi lintas divisi pelaksana
          </p>
        </div>
        <div className="h-72 w-full">
          {!mounted ? (
            <ChartSkeleton />
          ) : divisionPieData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              Belum ada pos anggaran pada skenario ini.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={divisionPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {divisionPieData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [formatIDR(Number(value ?? 0)), "Teralokasi"]}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 2. Perbandingan Minimal vs Ideal vs Aktual per Tahap */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Kebutuhan vs Alokasi per Tahap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Perbandingan total minNeed, idealNeed, dan alokasi aktual
          </p>
        </div>
        <div className="h-72 w-full">
          {!mounted ? (
            <ChartSkeleton />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stageComparisonData}
                margin={{ top: 8, right: 10, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis
                  tickFormatter={(v) => formatCompactIDR(Number(v))}
                  tick={{ fontSize: 11, fill: "#475569" }}
                  width={68}
                />
                <Tooltip
                  formatter={(value) => [formatIDR(Number(value ?? 0)), ""]}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Minimal" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Ideal" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Teralokasi" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* 3. Aliran Dana Multi-Tahap */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Aliran Dana Multi-Tahap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Anggaran dasar, carry-over masuk, serapan, dan dana hangus
          </p>
        </div>
        <div className="h-72 w-full">
          {!mounted ? (
            <ChartSkeleton />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stageFlowData}
                margin={{ top: 8, right: 10, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis
                  tickFormatter={(v) => formatCompactIDR(Number(v))}
                  tick={{ fontSize: 11, fill: "#475569" }}
                  width={68}
                />
                <Tooltip
                  formatter={(value) => [formatIDR(Number(value ?? 0)), ""]}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="Anggaran Dasar"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="Carry-Over Masuk"
                  fill="#8b5cf6"
                  radius={[4, 4, 0, 0]}
                />
                <Bar dataKey="Teralokasi" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Hangus" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
}
