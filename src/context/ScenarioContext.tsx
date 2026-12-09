"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getDefaultAppState,
  loadAppStateFromStorage,
  saveAppStateToStorage,
  type StoredAppState,
} from "@/lib/storage/scenarioRepository";
import {
  proposalSchema,
  scenarioSchema,
  stageSchema,
  validateProposalUniqueness,
  validateStageOrderUniqueness,
} from "@/lib/validation/schemas";
import type {
  AllocationScenario,
  BudgetProposal,
  BudgetStage,
} from "@/types/budget";

interface ActionFeedback {
  success: boolean;
  message: string;
}

interface ScenarioContextValue {
  scenarios: AllocationScenario[];
  activeScenario: AllocationScenario;
  isHydrated: boolean;
  selectScenario: (scenarioId: string) => void;
  createScenario: (name: string, description: string) => ActionFeedback;
  duplicateScenario: (scenarioId: string) => ActionFeedback;
  deleteScenario: (scenarioId: string) => ActionFeedback;
  importScenario: (scenario: AllocationScenario) => ActionFeedback;
  resetToPresets: () => ActionFeedback;
  upsertStage: (stageInput: Omit<BudgetStage, "id"> & { id?: string }) => ActionFeedback;
  deleteStage: (stageId: string) => ActionFeedback;
  upsertProposal: (
    proposalInput: Omit<BudgetProposal, "id"> & { id?: string }
  ) => ActionFeedback;
  deleteProposal: (proposalId: string) => ActionFeedback;
}

const ScenarioContext = createContext<ScenarioContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export function ScenarioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoredAppState>(() => getDefaultAppState());
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydration-safe read from localStorage strictly after mount
  useEffect(() => {
    const loaded = loadAppStateFromStorage();
    setState(loaded);
    setIsHydrated(true);
  }, []);

  // Persist changes back to localStorage only after hydration completes
  useEffect(() => {
    if (isHydrated) {
      saveAppStateToStorage(state);
    }
  }, [state, isHydrated]);

  const activeScenario = useMemo(() => {
    return (
      state.scenarios.find((s) => s.id === state.activeScenarioId) ??
      state.scenarios[0]
    );
  }, [state.scenarios, state.activeScenarioId]);

  const selectScenario = useCallback((scenarioId: string) => {
    setState((prev) => {
      if (!prev.scenarios.some((s) => s.id === scenarioId)) {
        return prev;
      }
      return { ...prev, activeScenarioId: scenarioId };
    });
  }, []);

  const createScenario = useCallback(
    (name: string, description: string): ActionFeedback => {
      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        return { success: false, message: "Nama skenario minimal 2 karakter." };
      }

      const now = new Date().toISOString();
      const stageId = makeId("stage");
      const newScenario: AllocationScenario = {
        id: makeId("scenario"),
        name: trimmedName,
        description: description.trim(),
        createdAt: now,
        updatedAt: now,
        stages: [
          {
            id: stageId,
            stageOrder: 1,
            name: "Tahap 1: Pelaksanaan Awal",
            baseBudget: 25_000_000,
            carryOverPolicy: "FULL",
            carryOverCapPercent: 100,
          },
        ],
        proposals: [],
      };

      setState((prev) => ({
        scenarios: [...prev.scenarios, newScenario],
        activeScenarioId: newScenario.id,
      }));
      return {
        success: true,
        message: `Skenario "${trimmedName}" berhasil dibuat.`,
      };
    },
    []
  );

  const duplicateScenario = useCallback((scenarioId: string): ActionFeedback => {
    const source = state.scenarios.find((s) => s.id === scenarioId);
    if (!source) {
      return { success: false, message: "Skenario asal tidak ditemukan." };
    }

    const now = new Date().toISOString();
    const stageIdMap = new Map<string, string>();
    const clonedStages: BudgetStage[] = source.stages.map((st) => {
      const newStageId = makeId("stage");
      stageIdMap.set(st.id, newStageId);
      return { ...st, id: newStageId };
    });

    const clonedProposals: BudgetProposal[] = source.proposals.map((p) => ({
      ...p,
      id: makeId("prop"),
      stageId: stageIdMap.get(p.stageId) ?? clonedStages[0].id,
    }));

    const copy: AllocationScenario = {
      ...source,
      id: makeId("scenario"),
      name: `${source.name} (Salinan)`,
      createdAt: now,
      updatedAt: now,
      stages: clonedStages,
      proposals: clonedProposals,
    };

    setState((prev) => ({
      scenarios: [...prev.scenarios, copy],
      activeScenarioId: copy.id,
    }));
    return {
      success: true,
      message: `Skenario berhasil diduplikasi sebagai "${copy.name}".`,
    };
  }, [state.scenarios]);

  const deleteScenario = useCallback(
    (scenarioId: string): ActionFeedback => {
      if (state.scenarios.length <= 1) {
        return {
          success: false,
          message: "Minimal harus ada 1 skenario aktif di aplikasi.",
        };
      }
      const remaining = state.scenarios.filter((s) => s.id !== scenarioId);
      setState((prev) => ({
        scenarios: remaining,
        activeScenarioId:
          prev.activeScenarioId === scenarioId
            ? remaining[0].id
            : prev.activeScenarioId,
      }));
      return { success: true, message: "Skenario berhasil dihapus." };
    },
    [state.scenarios]
  );

  const importScenario = useCallback(
    (scenario: AllocationScenario): ActionFeedback => {
      const validated = scenarioSchema.safeParse(scenario);
      if (!validated.success) {
        return {
          success: false,
          message:
            validated.error.issues[0]?.message ?? "Skema JSON tidak valid.",
        };
      }

      const now = new Date().toISOString();
      const imported: AllocationScenario = {
        ...validated.data,
        id: state.scenarios.some((s) => s.id === validated.data.id)
          ? makeId("scenario")
          : validated.data.id,
        updatedAt: now,
      };

      setState((prev) => ({
        scenarios: [...prev.scenarios, imported],
        activeScenarioId: imported.id,
      }));
      return {
        success: true,
        message: `Skenario "${imported.name}" berhasil diimpor.`,
      };
    },
    [state.scenarios]
  );

  const resetToPresets = useCallback((): ActionFeedback => {
    const fresh = getDefaultAppState();
    setState(fresh);
    return {
      success: true,
      message: "Seluruh skenario berhasil dikembalikan ke Preset Seed Data awal.",
    };
  }, []);

  const upsertStage = useCallback(
    (stageInput: Omit<BudgetStage, "id"> & { id?: string }): ActionFeedback => {
      const id = stageInput.id ?? makeId("stage");
      const parsed = stageSchema.safeParse({ ...stageInput, id });
      if (!parsed.success) {
        return {
          success: false,
          message: parsed.error.issues[0]?.message ?? "Data tahap tidak valid.",
        };
      }

      const orderCheck = validateStageOrderUniqueness(
        activeScenario.stages,
        parsed.data.stageOrder,
        stageInput.id
      );
      if (!orderCheck.valid) {
        return { success: false, message: orderCheck.message! };
      }

      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== activeScenario.id) return sc;
          const exists = sc.stages.some((st) => st.id === id);
          const nextStages = exists
            ? sc.stages.map((st) => (st.id === id ? parsed.data : st))
            : [...sc.stages, parsed.data];
          return {
            ...sc,
            updatedAt: new Date().toISOString(),
            stages: nextStages.sort((a, b) => a.stageOrder - b.stageOrder),
          };
        }),
      }));

      return {
        success: true,
        message: stageInput.id
          ? `Tahap "${parsed.data.name}" berhasil diperbarui.`
          : `Tahap "${parsed.data.name}" berhasil ditambahkan.`,
      };
    },
    [activeScenario.id, activeScenario.stages]
  );

  const deleteStage = useCallback(
    (stageId: string): ActionFeedback => {
      if (activeScenario.stages.length <= 1) {
        return {
          success: false,
          message: "Skenario wajib memiliki minimal 1 tahap anggaran.",
        };
      }

      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== activeScenario.id) return sc;
          return {
            ...sc,
            updatedAt: new Date().toISOString(),
            stages: sc.stages.filter((st) => st.id !== stageId),
            proposals: sc.proposals.filter((p) => p.stageId !== stageId),
          };
        }),
      }));

      return {
        success: true,
        message: "Tahap dan pos terkait berhasil dihapus.",
      };
    },
    [activeScenario.id, activeScenario.stages.length]
  );

  const upsertProposal = useCallback(
    (
      proposalInput: Omit<BudgetProposal, "id"> & { id?: string }
    ): ActionFeedback => {
      const id = proposalInput.id ?? makeId("prop");
      const parsed = proposalSchema.safeParse({ ...proposalInput, id });
      if (!parsed.success) {
        return {
          success: false,
          message:
            parsed.error.issues[0]?.message ?? "Data pos anggaran tidak valid.",
        };
      }

      const uniqueCheck = validateProposalUniqueness(
        activeScenario.proposals,
        parsed.data.stageId,
        parsed.data.name,
        proposalInput.id
      );
      if (!uniqueCheck.valid) {
        return { success: false, message: uniqueCheck.message! };
      }

      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== activeScenario.id) return sc;
          const exists = sc.proposals.some((p) => p.id === id);
          const nextProposals = exists
            ? sc.proposals.map((p) => (p.id === id ? parsed.data : p))
            : [...sc.proposals, parsed.data];
          return {
            ...sc,
            updatedAt: new Date().toISOString(),
            proposals: nextProposals,
          };
        }),
      }));

      return {
        success: true,
        message: proposalInput.id
          ? `Pos "${parsed.data.name}" berhasil diperbarui.`
          : `Pos "${parsed.data.name}" berhasil ditambahkan.`,
      };
    },
    [activeScenario.id, activeScenario.proposals]
  );

  const deleteProposal = useCallback(
    (proposalId: string): ActionFeedback => {
      setState((prev) => ({
        ...prev,
        scenarios: prev.scenarios.map((sc) => {
          if (sc.id !== activeScenario.id) return sc;
          return {
            ...sc,
            updatedAt: new Date().toISOString(),
            proposals: sc.proposals.filter((p) => p.id !== proposalId),
          };
        }),
      }));
      return { success: true, message: "Pos anggaran berhasil dihapus." };
    },
    [activeScenario.id]
  );

  const value: ScenarioContextValue = {
    scenarios: state.scenarios,
    activeScenario,
    isHydrated,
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
  };

  return (
    <ScenarioContext.Provider value={value}>
      {children}
    </ScenarioContext.Provider>
  );
}

export function useScenarios(): ScenarioContextValue {
  const ctx = useContext(ScenarioContext);
  if (!ctx) {
    throw new Error("useScenarios harus digunakan di dalam ScenarioProvider.");
  }
  return ctx;
}
