import { z } from "zod";
import { clonePresetScenarios } from "@/lib/data/presets";
import { scenarioSchema } from "@/lib/validation/schemas";
import type { AllocationScenario } from "@/types/budget";

export const STORAGE_KEY = "fundoptima:v1:state";

export interface StoredAppState {
  scenarios: AllocationScenario[];
  activeScenarioId: string;
}

const storedStateSchema = z.object({
  scenarios: z.array(scenarioSchema).min(1),
  activeScenarioId: z.string().min(1),
});

export function getDefaultAppState(): StoredAppState {
  const presets = clonePresetScenarios();
  return {
    scenarios: presets,
    activeScenarioId: presets[0].id,
  };
}

export function loadAppStateFromStorage(): StoredAppState {
  if (typeof window === "undefined") {
    return getDefaultAppState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultAppState();
    }
    const parsed = JSON.parse(raw);
    const validated = storedStateSchema.safeParse(parsed);
    if (!validated.success) {
      return getDefaultAppState();
    }

    const exists = validated.data.scenarios.some(
      (s) => s.id === validated.data.activeScenarioId
    );
    return {
      scenarios: validated.data.scenarios,
      activeScenarioId: exists
        ? validated.data.activeScenarioId
        : validated.data.scenarios[0].id,
    };
  } catch {
    return getDefaultAppState();
  }
}

export function saveAppStateToStorage(state: StoredAppState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
