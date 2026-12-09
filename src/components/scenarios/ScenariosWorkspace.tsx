"use client";

import { useMemo, useState } from "react";
import {
  Copy,
  Download,
  Edit3,
  FileJson,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  AllocationStatusBadge,
  CarryOverBadge,
  PriorityTierBadge,
} from "@/components/Badges";
import { useScenarios } from "@/context/ScenarioContext";
import { allocateScenario } from "@/lib/algorithms/allocator";
import { formatIDR, formatNumber } from "@/lib/formatters";
import {
  generateAllocationCsv,
  parseScenarioJson,
  serializeScenarioJson,
} from "@/lib/utils/exportImport";
import {
  CARRY_OVER_POLICIES,
  CARRY_OVER_POLICY_LABELS,
  PRIORITY_TIERS,
  PRIORITY_TIER_LABELS,
  type BudgetProposal,
  type BudgetStage,
  type CarryOverPolicy,
  type PriorityTier,
} from "@/types/budget";

export function ScenariosWorkspace() {
  const {
    scenarios,
    activeScenario,
    selectScenario,
    createScenario,
    duplicateScenario,
    deleteScenario,
    importScenario,
    resetToPresets,
    upsertStage,
    deleteStage,
    upsertProposal,
    deleteProposal,
  } = useScenarios();

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [divisionFilter, setDivisionFilter] = useState<string>("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | PriorityTier>("ALL");

  // Modals
  const [newScenarioModalOpen, setNewScenarioModalOpen] = useState(false);
  const [newScenarioName, setNewScenarioName] = useState("");
  const [newScenarioDesc, setNewScenarioDesc] = useState("");

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");

  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<BudgetStage | null>(null);
  const [stageOrder, setStageOrder] = useState("1");
  const [stageName, setStageName] = useState("");
  const [stageBaseBudget, setStageBaseBudget] = useState("50000000");
  const [stagePolicy, setStagePolicy] = useState<CarryOverPolicy>("FULL");
  const [stageCapPercent, setStageCapPercent] = useState("100");

  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<BudgetProposal | null>(
    null
  );
  const [propStageId, setPropStageId] = useState(
    activeScenario.stages[0]?.id ?? ""
  );
  const [propDivision, setPropDivision] = useState("");
  const [propName, setPropName] = useState("");
  const [propMinNeed, setPropMinNeed] = useState("5000000");
  const [propIdealNeed, setPropIdealNeed] = useState("10000000");
  const [propMaxCap, setPropMaxCap] = useState("12000000");
  const [propTier, setPropTier] = useState<PriorityTier>(2);
  const [propWeight, setPropWeight] = useState("60");

  const allocation = useMemo(
    () => allocateScenario(activeScenario),
    [activeScenario]
  );

  const allocationMap = useMemo(() => {
    const map = new Map(
      allocation.proposalResults.map((r) => [r.proposal.id, r])
    );
    return map;
  }, [allocation.proposalResults]);

  const sortedStages = useMemo(
    () =>
      activeScenario.stages
        .slice()
        .sort((a, b) => a.stageOrder - b.stageOrder),
    [activeScenario.stages]
  );

  const divisions = useMemo(() => {
    const set = new Set(activeScenario.proposals.map((p) => p.division));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [activeScenario.proposals]);

  const filteredProposals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeScenario.proposals
      .filter((p) => {
        if (stageFilter !== "ALL" && p.stageId !== stageFilter) return false;
        if (divisionFilter !== "ALL" && p.division !== divisionFilter)
          return false;
        if (tierFilter !== "ALL" && p.priorityTier !== tierFilter) return false;
        if (q) {
          const hay = `${p.name} ${p.division}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const stA =
          activeScenario.stages.find((s) => s.id === a.stageId)?.stageOrder ??
          0;
        const stB =
          activeScenario.stages.find((s) => s.id === b.stageId)?.stageOrder ??
          0;
        if (stA !== stB) return stA - stB;
        if (a.priorityTier !== b.priorityTier)
          return a.priorityTier - b.priorityTier;
        return b.priorityWeight - a.priorityWeight;
      });
  }, [
    activeScenario.proposals,
    activeScenario.stages,
    searchQuery,
    stageFilter,
    divisionFilter,
    tierFilter,
  ]);

  const handleExportJson = () => {
    const json = serializeScenarioJson(activeScenario);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fundoptima-${activeScenario.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateAllocationCsv(activeScenario, allocation);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fundoptima-alokasi-${activeScenario.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportJsonText(text);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseScenarioJson(importJsonText);
    if (!parsed.success || !parsed.data) {
      setFeedback({
        type: "error",
        text: parsed.error ?? "Gagal memvalidasi berkas JSON.",
      });
      return;
    }
    const res = importScenario(parsed.data);
    setFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    if (res.success) {
      setImportModalOpen(false);
      setImportJsonText("");
    }
  };

  const openAddStage = () => {
    const nextOrder =
      sortedStages.reduce((max, s) => Math.max(max, s.stageOrder), 0) + 1;
    setEditingStage(null);
    setStageOrder(String(nextOrder));
    setStageName(`Tahap ${nextOrder}: `);
    setStageBaseBudget("30000000");
    setStagePolicy("FULL");
    setStageCapPercent("100");
    setStageModalOpen(true);
  };

  const openEditStage = (st: BudgetStage) => {
    setEditingStage(st);
    setStageOrder(String(st.stageOrder));
    setStageName(st.name);
    setStageBaseBudget(String(st.baseBudget));
    setStagePolicy(st.carryOverPolicy);
    setStageCapPercent(String(st.carryOverCapPercent));
    setStageModalOpen(true);
  };

  const handleSaveStage = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertStage({
      id: editingStage?.id,
      stageOrder: Number(stageOrder),
      name: stageName,
      baseBudget: Number(stageBaseBudget),
      carryOverPolicy: stagePolicy,
      carryOverCapPercent:
        stagePolicy === "FULL"
          ? 100
          : stagePolicy === "FORFEIT"
          ? 0
          : Number(stageCapPercent),
    });
    setFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    if (res.success) {
      setStageModalOpen(false);
    }
  };

  const openAddProposal = () => {
    setEditingProposal(null);
    setPropStageId(sortedStages[0]?.id ?? "");
    setPropDivision("");
    setPropName("");
    setPropMinNeed("5000000");
    setPropIdealNeed("10000000");
    setPropMaxCap("12000000");
    setPropTier(2);
    setPropWeight("60");
    setProposalModalOpen(true);
  };

  const openEditProposal = (p: BudgetProposal) => {
    setEditingProposal(p);
    setPropStageId(p.stageId);
    setPropDivision(p.division);
    setPropName(p.name);
    setPropMinNeed(String(p.minNeed));
    setPropIdealNeed(String(p.idealNeed));
    setPropMaxCap(String(p.maxCap));
    setPropTier(p.priorityTier);
    setPropWeight(String(p.priorityWeight));
    setProposalModalOpen(true);
  };

  const handleSaveProposal = (e: React.FormEvent) => {
    e.preventDefault();
    const res = upsertProposal({
      id: editingProposal?.id,
      stageId: propStageId,
      division: propDivision,
      name: propName,
      minNeed: Number(propMinNeed),
      idealNeed: Number(propIdealNeed),
      maxCap: Number(propMaxCap),
      priorityTier: propTier,
      priorityWeight: Number(propWeight),
    });
    setFeedback({
      type: res.success ? "success" : "error",
      text: res.message,
    });
    if (res.success) {
      setProposalModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Skenario, Tahap &amp; Pos Anggaran
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola tahapan anggaran multi-termin, kebijakan carry-over, daftar
            pos kebutuhan, serta Import/Export JSON dan CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileJson className="h-4 w-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Scenario Control Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="scenario-picker"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1"
            >
              Skenario Terpilih
            </label>
            <select
              id="scenario-picker"
              value={activeScenario.id}
              onChange={(e) => selectScenario(e.target.value)}
              className="w-full max-w-lg rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
            >
              {scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 mt-1.5">
              {activeScenario.description || "Tanpa deskripsi skenario."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewScenarioName("");
                setNewScenarioDesc("");
                setNewScenarioModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Baru
            </button>
            <button
              type="button"
              onClick={() => {
                const res = duplicateScenario(activeScenario.id);
                setFeedback({
                  type: res.success ? "success" : "error",
                  text: res.message,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplikat
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `Hapus skenario "${activeScenario.name}" secara permanen?`
                  )
                ) {
                  const res = deleteScenario(activeScenario.id);
                  setFeedback({
                    type: res.success ? "success" : "error",
                    text: res.message,
                  });
                }
              }}
              disabled={scenarios.length <= 1}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Kembalikan seluruh data ke Preset Seed Data awal? Perubahan kustom Anda akan ditimpa."
                  )
                ) {
                  const res = resetToPresets();
                  setFeedback({
                    type: res.success ? "success" : "error",
                    text: res.message,
                  });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Preset
            </button>
          </div>
        </div>
      </section>

      {/* Stages Management */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tahap Anggaran &amp; Aturan Carry-Over ({sortedStages.length})
            </h2>
            <p className="text-xs text-slate-500">
              Setiap tahap memproses anggaran dasar ditambah sisa carry-over
              dari tahap sebelumnya.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddStage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Tahap
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sortedStages.map((st) => {
            const stRes = allocation.stages.find((r) => r.stage.id === st.id);
            return (
              <div
                key={st.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      Tahap {st.stageOrder}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditStage(st)}
                        title="Edit Tahap"
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={sortedStages.length <= 1}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Hapus "${st.name}" beserta seluruh pos di dalamnya?`
                            )
                          ) {
                            const res = deleteStage(st.id);
                            setFeedback({
                              type: res.success ? "success" : "error",
                              text: res.message,
                            });
                          }
                        }}
                        title="Hapus Tahap"
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900">
                    {st.name}
                  </h3>
                  <p className="text-lg font-bold text-emerald-700">
                    {formatIDR(st.baseBudget)}
                  </p>
                  <CarryOverBadge
                    policy={st.carryOverPolicy}
                    capPercent={st.carryOverCapPercent}
                  />
                </div>

                {stRes && (
                  <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
                    <span>Teralokasi: {formatIDR(stRes.totalAllocated)}</span>
                    <span>Hangus: {formatIDR(stRes.forfeitedBudget)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Proposals Table */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Daftar Pos Anggaran ({filteredProposals.length})
            </h2>
            <p className="text-xs text-slate-500">
              Menegakkan batas 0 &le; minNeed &le; idealNeed &le; maxCap serta
              keunikan nama per tahap.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddProposal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Pos Anggaran
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama pos atau divisi..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter Tahap"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Semua Tahap</option>
            {sortedStages.map((st) => (
              <option key={st.id} value={st.id}>
                Tahap {st.stageOrder}: {st.name}
              </option>
            ))}
          </select>

          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter Divisi"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Semua Divisi</option>
            {divisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>

          <select
            value={tierFilter}
            onChange={(e) =>
              setTierFilter(
                e.target.value === "ALL"
                  ? "ALL"
                  : (Number(e.target.value) as PriorityTier)
              )
            }
            aria-label="Filter Tier"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Semua Tier Prioritas</option>
            {PRIORITY_TIERS.map((t) => (
              <option key={t} value={t}>
                {PRIORITY_TIER_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Pos &amp; Divisi</th>
                  <th className="px-4 py-3">Tahap &amp; Prioritas</th>
                  <th className="px-4 py-3 text-right">Minimal</th>
                  <th className="px-4 py-3 text-right">Ideal</th>
                  <th className="px-4 py-3 text-right">Maks Cap</th>
                  <th className="px-4 py-3 text-right">Teralokasi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProposals.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Belum ada pos anggaran yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredProposals.map((prop) => {
                    const res = allocationMap.get(prop.id);
                    const stage = activeScenario.stages.find(
                      (s) => s.id === prop.stageId
                    );
                    return (
                      <tr key={prop.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {prop.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            Divisi {prop.division} · Bobot{" "}
                            {formatNumber(prop.priorityWeight)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-slate-600">
                              Tahap {stage?.stageOrder ?? "-"}
                            </span>
                            <PriorityTierBadge tier={prop.priorityTier} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap">
                          {formatIDR(prop.minNeed)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                          {formatIDR(prop.idealNeed)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500 whitespace-nowrap">
                          {formatIDR(prop.maxCap)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                          {formatIDR(res?.allocated ?? 0)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {res && <AllocationStatusBadge status={res.status} />}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProposal(prop)}
                              title="Edit Pos"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Hapus pos anggaran "${prop.name}"?`
                                  )
                                ) {
                                  const out = deleteProposal(prop.id);
                                  setFeedback({
                                    type: out.success ? "success" : "error",
                                    text: out.message,
                                  });
                                }
                              }}
                              title="Hapus Pos"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* MODAL: NEW SCENARIO */}
      {newScenarioModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Buat Skenario Anggaran Baru
              </h2>
              <button
                type="button"
                onClick={() => setNewScenarioModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = createScenario(newScenarioName, newScenarioDesc);
                setFeedback({
                  type: res.success ? "success" : "error",
                  text: res.message,
                });
                if (res.success) setNewScenarioModalOpen(false);
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Skenario *
                </label>
                <input
                  type="text"
                  required
                  value={newScenarioName}
                  onChange={(e) => setNewScenarioName(e.target.value)}
                  placeholder="cth. Hibah Riset AI Tahun 2027"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={newScenarioDesc}
                  onChange={(e) => setNewScenarioDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewScenarioModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Buat Skenario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPORT JSON */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Import Skenario dari JSON (Tervalidasi Zod)
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Berkas `.json`
                </label>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Atau Tempel Konten JSON
                </label>
                <textarea
                  rows={8}
                  required
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder='{"id": "...", "name": "...", "stages": [...], "proposals": [...]}'
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  Validasi &amp; Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: STAGE CRUD */}
      {stageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingStage ? "Edit Tahap Anggaran" : "Tambah Tahap Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setStageModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStage} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Urutan *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={stageOrder}
                    onChange={(e) => setStageOrder(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Tahap *
                  </label>
                  <input
                    type="text"
                    required
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Anggaran Dasar Tahap (IDR) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="1000"
                  required
                  value={stageBaseBudget}
                  onChange={(e) => setStageBaseBudget(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kebijakan Carry-Over *
                  </label>
                  <select
                    value={stagePolicy}
                    onChange={(e) =>
                      setStagePolicy(e.target.value as CarryOverPolicy)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {CARRY_OVER_POLICIES.map((pol) => (
                      <option key={pol} value={pol}>
                        {CARRY_OVER_POLICY_LABELS[pol]}
                      </option>
                    ))}
                  </select>
                </div>

                {stagePolicy === "PARTIAL" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Batas Lanjut (%) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      value={stageCapPercent}
                      onChange={(e) => setStageCapPercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStageModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Simpan Tahap
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PROPOSAL CRUD */}
      {proposalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingProposal
                  ? "Edit Pos Anggaran"
                  : "Tambah Pos Anggaran Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setProposalModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProposal} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahap Pelaksanaan *
                  </label>
                  <select
                    value={propStageId}
                    onChange={(e) => setPropStageId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {sortedStages.map((st) => (
                      <option key={st.id} value={st.id}>
                        Tahap {st.stageOrder}: {st.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Divisi *
                  </label>
                  <input
                    type="text"
                    required
                    value={propDivision}
                    onChange={(e) => setPropDivision(e.target.value)}
                    placeholder="cth. Perangkat Keras"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Pos Anggaran *
                </label>
                <input
                  type="text"
                  required
                  value={propName}
                  onChange={(e) => setPropName(e.target.value)}
                  placeholder="cth. Sensor LiDAR & Kamera Depth"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kebutuhan Minimal (IDR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1000"
                    required
                    value={propMinNeed}
                    onChange={(e) => setPropMinNeed(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kebutuhan Ideal (IDR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1000"
                    required
                    value={propIdealNeed}
                    onChange={(e) => setPropIdealNeed(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas Maksimal (IDR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1000"
                    required
                    value={propMaxCap}
                    onChange={(e) => setPropMaxCap(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tier Prioritas *
                  </label>
                  <select
                    value={propTier}
                    onChange={(e) =>
                      setPropTier(Number(e.target.value) as PriorityTier)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {PRIORITY_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {PRIORITY_TIER_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bobot Strategis (1–100) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={propWeight}
                    onChange={(e) => setPropWeight(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProposalModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Simpan Pos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
