import { scenarioSchema } from "@/lib/validation/schemas";
import {
  ALLOCATION_STATUS_LABELS,
  PRIORITY_TIER_SHORT_LABELS,
  type AllocationScenario,
  type ScenarioAllocationResult,
} from "@/types/budget";

export function serializeScenarioJson(scenario: AllocationScenario): string {
  return JSON.stringify(scenario, null, 2);
}

export function parseScenarioJson(rawText: string): {
  success: boolean;
  data?: AllocationScenario;
  error?: string;
} {
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawText);
  } catch {
    return {
      success: false,
      error: "Berkas atau teks JSON tidak valid (gagal parsing sintaks JSON).",
    };
  }

  const validated = scenarioSchema.safeParse(parsedRaw);
  if (!validated.success) {
    return {
      success: false,
      error:
        validated.error.issues[0]?.message ??
        "Struktur JSON skenario tidak sesuai skema FundOptima.",
    };
  }

  return {
    success: true,
    data: validated.data,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateAllocationCsv(
  scenario: AllocationScenario,
  result: ScenarioAllocationResult
): string {
  const headers = [
    "Skenario",
    "Urutan Tahap",
    "Nama Tahap",
    "Divisi",
    "Nama Pos",
    "Tier Prioritas",
    "Bobot Strategis",
    "Kebutuhan Minimal (IDR)",
    "Kebutuhan Ideal (IDR)",
    "Batas Maksimal (IDR)",
    "Alokasi Fase 1 Floor (IDR)",
    "Alokasi Fase 2 Water-Fill (IDR)",
    "Alokasi Fase 3 Surplus (IDR)",
    "Total Teralokasi (IDR)",
    "Defisit Minimal (IDR)",
    "Status Pemenuhan",
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(",")];

  for (const r of result.proposalResults) {
    rows.push(
      [
        scenario.name,
        r.stageOrder,
        r.stageName,
        r.proposal.division,
        r.proposal.name,
        `Tier ${r.proposal.priorityTier} (${PRIORITY_TIER_SHORT_LABELS[r.proposal.priorityTier]})`,
        r.proposal.priorityWeight,
        r.proposal.minNeed,
        r.proposal.idealNeed,
        r.proposal.maxCap,
        r.phase1Floor,
        r.phase2WaterFill,
        r.phase3Surplus,
        r.allocated,
        r.minDeficit,
        ALLOCATION_STATUS_LABELS[r.status],
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return rows.join("\n");
}
