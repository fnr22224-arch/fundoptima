import { z } from "zod";
import {
  CARRY_OVER_POLICIES,
  type AllocationScenario,
  type BudgetProposal,
} from "@/types/budget";

export const stageSchema = z.object({
  id: z.string().trim().min(1, "ID tahap wajib ada."),
  stageOrder: z.coerce
    .number({ invalid_type_error: "Urutan tahap harus berupa angka." })
    .int("Urutan tahap harus berupa bilangan bulat.")
    .min(1, "Urutan tahap minimal 1."),
  name: z
    .string()
    .trim()
    .min(2, "Nama tahap minimal 2 karakter.")
    .max(120, "Nama tahap maksimal 120 karakter."),
  baseBudget: z.coerce
    .number({ invalid_type_error: "Anggaran dasar tahap harus berupa angka." })
    .min(0, "Anggaran dasar tahap tidak boleh negatif."),
  carryOverPolicy: z.enum(CARRY_OVER_POLICIES, {
    errorMap: () => ({
      message: "Kebijakan carry-over harus FULL, PARTIAL, atau FORFEIT.",
    }),
  }),
  carryOverCapPercent: z.coerce
    .number({ invalid_type_error: "Batas persentase carry-over harus berupa angka." })
    .min(0, "Persentase carry-over minimal 0%.")
    .max(100, "Persentase carry-over maksimal 100%."),
});

export const proposalSchema = z
  .object({
    id: z.string().trim().min(1, "ID pos anggaran wajib ada."),
    stageId: z.string().trim().min(1, "Pilih tahap pelaksanaan yang valid."),
    division: z
      .string()
      .trim()
      .min(2, "Nama divisi minimal 2 karakter.")
      .max(80, "Nama divisi maksimal 80 karakter."),
    name: z
      .string()
      .trim()
      .min(2, "Nama pos anggaran minimal 2 karakter.")
      .max(140, "Nama pos anggaran maksimal 140 karakter."),
    minNeed: z.coerce
      .number({ invalid_type_error: "Kebutuhan minimal harus berupa angka." })
      .min(0, "Kebutuhan minimal tidak boleh negatif."),
    idealNeed: z.coerce
      .number({ invalid_type_error: "Kebutuhan ideal harus berupa angka." })
      .min(0, "Kebutuhan ideal tidak boleh negatif."),
    maxCap: z.coerce
      .number({ invalid_type_error: "Batas maksimal harus berupa angka." })
      .min(0, "Batas maksimal tidak boleh negatif."),
    priorityTier: z.coerce
      .number({ invalid_type_error: "Tier prioritas harus angka 1–4." })
      .int("Tier prioritas harus bilangan bulat 1–4.")
      .min(1, "Tier prioritas minimal 1.")
      .max(4, "Tier prioritas maksimal 4.")
      .transform((val) => val as 1 | 2 | 3 | 4),
    priorityWeight: z.coerce
      .number({ invalid_type_error: "Bobot strategis harus angka 1–100." })
      .min(1, "Bobot strategis minimal 1.")
      .max(100, "Bobot strategis maksimal 100."),
  })
  .refine((data) => data.minNeed <= data.idealNeed, {
    message:
      "Kebutuhan ideal harus lebih besar atau sama dengan kebutuhan minimal (minNeed <= idealNeed).",
    path: ["idealNeed"],
  })
  .refine((data) => data.idealNeed <= data.maxCap, {
    message:
      "Batas maksimal harus lebih besar atau sama dengan kebutuhan ideal (idealNeed <= maxCap).",
    path: ["maxCap"],
  });

export const scenarioSchema = z
  .object({
    id: z.string().trim().min(1, "ID skenario wajib ada."),
    name: z
      .string()
      .trim()
      .min(2, "Nama skenario minimal 2 karakter.")
      .max(120, "Nama skenario maksimal 120 karakter."),
    description: z.string().trim().max(500).default(""),
    createdAt: z.string().trim().min(1),
    updatedAt: z.string().trim().min(1),
    stages: z
      .array(stageSchema)
      .min(1, "Skenario harus memiliki minimal 1 tahap anggaran."),
    proposals: z.array(proposalSchema),
  })
  .superRefine((scenario, ctx) => {
    // 1. Check unique stageOrder
    const seenOrders = new Set<number>();
    const stageIds = new Set<string>();
    for (let i = 0; i < scenario.stages.length; i += 1) {
      const st = scenario.stages[i];
      if (seenOrders.has(st.stageOrder)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Urutan tahap ke-${st.stageOrder} terduplikasi. Setiap tahap harus memiliki nomor urut unik.`,
          path: ["stages", i, "stageOrder"],
        });
      }
      seenOrders.add(st.stageOrder);
      stageIds.add(st.id);
    }

    // 2. Check proposal stage references & case-insensitive unique (stageId, name)
    const seenProposalKeys = new Set<string>();
    for (let i = 0; i < scenario.proposals.length; i += 1) {
      const prop = scenario.proposals[i];
      if (!stageIds.has(prop.stageId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Pos "${prop.name}" merujuk ke tahap yang tidak ditemukan.`,
          path: ["proposals", i, "stageId"],
        });
      }
      const key = `${prop.stageId}::${prop.name.trim().toLowerCase()}`;
      if (seenProposalKeys.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Kombinasi tahap dan nama pos anggaran sudah terdaftar (duplikat terdeteksi).",
          path: ["proposals", i, "name"],
        });
      }
      seenProposalKeys.add(key);
    }
  });

/**
 * Validasi unik case-insensitive pada kombinasi (stageId, name).
 */
export function validateProposalUniqueness(
  proposals: BudgetProposal[],
  stageId: string,
  name: string,
  excludeProposalId?: string
): { valid: boolean; message?: string } {
  const normalizedName = name.trim().toLowerCase();
  const duplicate = proposals.find(
    (p) =>
      p.id !== excludeProposalId &&
      p.stageId === stageId &&
      p.name.trim().toLowerCase() === normalizedName
  );

  if (duplicate) {
    return {
      valid: false,
      message:
        "Kombinasi tahap dan nama pos anggaran sudah terdaftar (duplikat terdeteksi).",
    };
  }
  return { valid: true };
}

export function validateStageOrderUniqueness(
  stages: AllocationScenario["stages"],
  stageOrder: number,
  excludeStageId?: string
): { valid: boolean; message?: string } {
  const duplicate = stages.find(
    (s) => s.id !== excludeStageId && s.stageOrder === stageOrder
  );
  if (duplicate) {
    return {
      valid: false,
      message: `Urutan tahap ke-${stageOrder} sudah dipakai oleh "${duplicate.name}".`,
    };
  }
  return { valid: true };
}
