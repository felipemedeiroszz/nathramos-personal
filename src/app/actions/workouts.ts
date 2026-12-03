"use server";
import { cardioLogSchema } from "@/lib/cardio";
import { AuditLogService } from "@/services/AuditLogService";
import {
  requireManagedStudent,
  requireManagedRecord,
  requireOwnedPrescription,
  requireOwnedKitItem,
} from "@/lib/auth/platform";

import { requirePlatformUser } from "@/lib/auth/platform";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { WorkoutService } from "@/services/WorkoutService";
import { WorkoutKitService } from "@/services/WorkoutKitService";
import { requireAuthenticated, requireRole } from "@/lib/auth/access";
import { createClientSSR, createServiceClientSSR } from "@/lib/supabase/server";
import type { ExerciseDbExercise } from "@/lib/exercisedb";
import {
  logWorkoutSetSchema,
  workoutPrescriptionSchema,
  expectedWorkoutPrescriptionSchema,
  type WorkoutPrescriptionInput,
  assignStudentWorkoutSchema,
} from "@/schemas/workouts";

export async function startWorkoutSessionAction(params: {
  dayId?: string;
  programId?: string;
  scheduledDate?: string;
}) {
  const { userId } = await requirePlatformUser();
  const parsed = z
    .object({
      dayId: z.string().uuid(),
      programId: z.string().uuid(),
      scheduledDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .safeParse(params);
  if (!parsed.success)
    return { success: false as const, message: "Treino inválido." };
  const session = await WorkoutService.startSession(
    userId,
    parsed.data.dayId,
    parsed.data.programId,
    parsed.data.scheduledDate,
  );
  if (!session) {
    return {
      success: false as const,
      message: "Falha ao iniciar sessão de treino.",
    };
  }

  const { NotificationService } =
    await import("@/services/NotificationService");
  void NotificationService.sendInApp(userId, {
    type: "workout",
    title_pt: "Treino iniciado",
    title_en: "Workout started",
    body_pt: "Bom treino! Foco e determinação.",
    body_en: "Good workout! Focus and determination.",
    url: "/treino",
  });

  revalidatePath("/[locale]/(student)/treino", "page");
  return { success: true as const, sessionId: session.id };
}

export async function logWorkoutSetAction(input: {
  session_id: string;
  workout_exercise_id?: string | null;
  exercise_id: string;
  set_number: number;
  reps_done: number;
  weight_kg?: number | null;
  completed?: boolean;
  failure_at_end?: boolean;
  drop_steps?: { reps_done: number; weight_kg: number }[];
}) {
  const { userId } = await requirePlatformUser();
  const parsed = logWorkoutSetSchema.parse(input);
  const log = await WorkoutService.logSet(userId, parsed);
  if (!log) {
    return { success: false as const, message: "Falha ao registrar série." };
  }
  revalidatePath("/[locale]/(student)/treino", "page");
  return { success: true as const, log };
}

export async function completeWorkoutSessionAction(params: {
  sessionId: string;
  cardio?: {
    status: "done" | "skipped";
    activity_id?: string | null;
    duration_min?: number | null;
  };
  feeling?: number;
  rpe?: number;
  notes?: string;
  duration_min?: number;
}) {
  const { userId } = await requirePlatformUser();
  const parsed = z
    .object({
      sessionId: z.string().uuid(),
      cardio: cardioLogSchema.optional(),
      feeling: z.number().int().min(1).max(5).optional(),
      rpe: z.number().min(1).max(10).optional(),
      notes: z.string().max(4000).optional(),
      duration_min: z.number().int().min(0).max(1440).optional(),
    })
    .safeParse(params);
  if (!parsed.success)
    return { success: false as const, message: "Dados de sessão inválidos." };
  const updated = await WorkoutService.completeSession(
    userId,
    parsed.data.sessionId,
    {
      cardio: parsed.data.cardio,
      feeling: params.feeling,
      rpe: params.rpe,
      notes: params.notes,
      duration_min: params.duration_min,
    },
  );
  if (!updated) {
    return { success: false as const, message: "Falha ao finalizar sessão." };
  }

  const { NotificationService } =
    await import("@/services/NotificationService");
  void NotificationService.sendInApp(userId, {
    type: "workout",
    title_pt: "Treino concluído!",
    title_en: "Workout completed!",
    body_pt: "Parabéns! Você completou seu treino de hoje.",
    body_en: "Congratulations! You completed today's workout.",
    url: "/dashboard",
  });

  revalidatePath("/[locale]/(student)/treino", "page");
  revalidatePath("/[locale]/(student)/progresso", "page");
  revalidatePath("/[locale]/(student)/dashboard", "page");
  return { success: true as const, session: updated };
}

export async function unassignWorkoutKitAction(swkId: string) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireManagedRecord("student_workout_kits", swkId);
  } catch (error) {
    return {
      success: false as const,
      message: error instanceof Error ? error.message : "Acesso negado.",
    };
  }
  const ok = await WorkoutKitService.unassign(swkId, adminId);
  if (!ok) {
    return { success: false as const, message: "Falha ao desatribuir treino." };
  }
  revalidatePath("/[locale]/admin/alunos/[id]", "page");
  return { success: true as const };
}

export async function assignWorkoutKitToStudentAction(input: {
  student_id: string;
  kit_id?: string | null;
  program_id?: string | null;
  start_date: string;
  end_date?: string | null;
  notes?: string | null;
}) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireManagedStudent(input.student_id);
    const parsed = assignStudentWorkoutSchema.parse(input);
    const assigned = await WorkoutKitService.assignToStudent(parsed, adminId);
    revalidatePath("/[locale]/admin/alunos/[id]", "page");
    return { success: true as const, assigned };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao atribuir treino.",
    };
  }
}

export async function deleteKitAction(kitId: string) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireOwnedPrescription("workout_kits", kitId);
    const { WorkoutKitService } = await import("@/services/WorkoutKitService");
    const ok = await WorkoutKitService.deleteKit(kitId, adminId);
    if (!ok) {
      return { success: false as const, message: "Falha ao excluir kit." };
    }
    revalidatePath("/[locale]/admin/kits", "page");
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    revalidatePath("/[locale]/admin/treinos", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao excluir kit.",
    };
  }
}

export async function saveWorkoutKitAction(input: Record<string, any>) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireOwnedPrescription("workout_kits", input.id);
    const saved = await WorkoutKitService.upsertKit(input as any, adminId);
    if (!saved) {
      return {
        success: false as const,
        message: "Falha ao salvar kit de treino.",
      };
    }
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const, kit: saved };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao salvar kit de treino.",
    };
  }
}

export async function addWorkoutKitItemAction(input: {
  target_reps?: number;
  position?: number;
  revision?: number;
  target_sets?: number;
  target_drop_sets?: number;
  kit_id: string;
  category_label?: string | null;
  day_of_week?: number | null;
  program_id?: string | null;
  exercise_id?: string | null;
  api_exercise?: ExerciseDbExercise | null;
  order_index?: number;
}) {
  await requireRole(["admin", "coach"], "/dashboard");
  try {
    const actor = await requireOwnedPrescription("workout_kits", input.kit_id);
    if (input.position !== undefined) {
      z.number().int().positive().parse(input.position);
      z.number().int().positive().parse(input.revision);
    }
    const fullPrescription = !input.program_id &&
      (input.target_sets !== undefined || input.target_drop_sets !== undefined)
      ? workoutPrescriptionSchema.parse({
          sets: input.target_sets ?? 3,
          reps: String(input.target_reps ?? ""),
          drop_sets: input.target_drop_sets ?? 0,
        })
      : undefined;
    if (
      !input.program_id &&
      (!Number.isInteger(input.target_reps) ||
        Number(input.target_reps) < 1 ||
        Number(input.target_reps) > 1000)
    )
      return {
        success: false as const,
        message: "Informe a meta de repetições do exercício (1 a 1000).",
      };
    if (!input.program_id && !input.day_of_week) {
      return {
        success: false as const,
        message: "Selecione o dia da semana do exercício.",
      };
    }
    let exerciseId = input.exercise_id ?? null;

    // Treino vindo do catálogo da API: garante o exercício no banco antes de vincular.
    if (!exerciseId && !input.program_id && input.api_exercise) {
      const { ExerciseDBService } =
        await import("@/services/ExerciseDBService");
      const exercise = await ExerciseDBService.ensureFromApiExercise(
        input.api_exercise,
      );
      if (!exercise) {
        return {
          success: false as const,
          message: "Falha ao importar exercício da API.",
        };
      }
      exerciseId = exercise.id;
    }

    const itemInput = {
      kit_id: input.kit_id,
      program_id: input.program_id ?? null,
      exercise_id: exerciseId,
      category_label: (input.category_label ?? null) as any,
      day_of_week: input.day_of_week ?? null,
      order_index: input.order_index ?? 0,
    };
    const item = input.position !== undefined
      ? await WorkoutKitService.insertKitItemAtPosition(
          itemInput, actor.userId, input.revision!, input.position,
          input.program_id ? undefined : fullPrescription || {
            sets: 3, reps: String(input.target_reps), drop_sets: 0,
          },
        )
      : await WorkoutKitService.upsertKitItem(itemInput);

    if (!item) {
      return {
        success: false as const,
        message: "Falha ao adicionar treino ao kit.",
      };
    }
    if (input.position === undefined && !input.program_id && input.target_reps !== undefined) {
      try {
        if (fullPrescription) {
          await WorkoutKitService.setItemPrescription(item.id, fullPrescription);
        } else {
          await WorkoutKitService.setItemRepetitions(item.id, input.target_reps);
        }
      } catch {
        return {
          success: false as const,
          createdItemId: item.id,
          message:
            "O exercício foi incluído, mas a meta não foi salva. Tente salvar novamente para ajustar esse mesmo item.",
        };
      }
    }

    revalidatePath("/[locale]/admin/kits/treinos", "page");
    revalidatePath("/[locale]/(student)", "layout");
    return { success: true as const, item };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao adicionar treino ao kit.",
    };
  }
}

export async function saveKitItemRepetitionsAction(
  itemId: string,
  repetitions: number,
  expected?: string | null,
) {
  await requireRole(["admin", "coach"], "/dashboard");
  try {
    const actor = await requireOwnedKitItem(itemId);
    await WorkoutKitService.setItemRepetitions(itemId, repetitions, expected);
    await AuditLogService.log({
      adminId: actor.userId,
      action: "workout_kit.repetitions",
      entity_type: "workout_kit_items",
      entity_id: itemId,
      details: { repetitions },
    });
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    revalidatePath("/[locale]/treino", "page");
    return { success: true as const };
  } catch (error) {
    return {
      success: false as const,
      message:
        error instanceof Error ? error.message : "Falha ao salvar repetições.",
    };
  }
}

export async function saveKitItemPrescriptionAction(
  itemId: string,
  input: WorkoutPrescriptionInput,
  expected?: { sets: number; reps: string | null; drop_sets: number },
) {
  await requireRole(["admin", "coach"], "/dashboard");
  try {
    z.string().uuid().parse(itemId);
    const actor = await requireOwnedKitItem(itemId);
    const prescription = workoutPrescriptionSchema.parse(input);
    const baseline = expected === undefined ? undefined : expectedWorkoutPrescriptionSchema.parse(expected);
    await WorkoutKitService.setItemPrescription(itemId, prescription, baseline);
    await AuditLogService.log({
      adminId: actor.userId,
      action: "workout_kit.prescription",
      entity_type: "workout_kit_items",
      entity_id: itemId,
      details: prescription,
    });
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    revalidatePath("/[locale]/(student)", "layout");
    return { success: true as const };
  } catch (error) {
    return {
      success: false as const,
      message: error instanceof z.ZodError
        ? "Informe 1 a 20 séries, repetições e 0 a 10 drops por série."
        : error instanceof Error ? error.message : "Falha ao salvar prescrição.",
    };
  }
}

export async function removeWorkoutKitItemAction(
  itemId: string,
  revision?: number,
) {
  await requireRole(["admin", "coach"], "/dashboard");
  try {
    const actor = await requireOwnedKitItem(itemId);
    const db = await createServiceClientSSR();
    const found: any = await (db.from("workout_kit_items") as any)
      .select("kit_id")
      .eq("id", itemId)
      .single();
    if (found.error || !found.data) throw new Error("Item indisponível.");
    const result = await (db.rpc as any)("admin_mutate_workout_items", {
      p_actor: actor.userId,
      p_kit: (found.data as { kit_id: string }).kit_id,
      p_revision: revision,
      p_operation: "remove",
      p_items: [itemId],
    });
    if (result.error) throw new Error(result.error.message);
    const ok = true;
    if (!ok) {
      return {
        success: false as const,
        message: "Falha ao remover treino do kit.",
      };
    }
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao remover treino do kit.",
    };
  }
}

export async function reorderWorkoutKitItemsAction(
  kitId: string,
  items: { id: string; order_index: number }[],
  revision?: number,
) {
  await requireRole(["admin", "coach"], "/dashboard");
  try {
    const actor = await requireOwnedPrescription("workout_kits", kitId);
    const db = await createServiceClientSSR();
    const result = await (db.rpc as any)("admin_mutate_workout_items", {
      p_actor: actor.userId,
      p_kit: kitId,
      p_revision: revision,
      p_operation: "reorder",
      p_items: items,
    });
    if (result.error) throw new Error(result.error.message);
    const ok = true;
    if (!ok) {
      return {
        success: false as const,
        message: "Falha ao reordenar treinos do kit.",
      };
    }
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao reordenar treinos do kit.",
    };
  }
}

export async function deleteProgramAction(programId: string) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireOwnedPrescription("workout_programs", programId);
    const { WorkoutService } = await import("@/services/WorkoutService");
    const ok = await WorkoutService.deleteProgram(programId, adminId);
    if (!ok) {
      return {
        success: false as const,
        message: "Falha ao arquivar programa.",
      };
    }
    revalidatePath("/[locale]/admin/treinos", "page");
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao arquivar programa.",
    };
  }
}

export async function upsertStudentOverrideAction(input: {
  student_id: string;
  assignment_id?: string | null;
  workout_exercise_id: string;
  sets?: number | null;
  reps?: string | null;
  weight_kg?: number | null;
  rest_seconds?: number | null;
  tempo?: string | null;
  notes_pt?: string | null;
  notes_en?: string | null;
  is_active?: boolean;
  id?: string;
}) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireManagedStudent(input.student_id);
    if (input.id)
      await requireManagedRecord("student_workout_overrides", input.id);
    const { WorkoutService } = await import("@/services/WorkoutService");
    const result = await WorkoutService.upsertStudentOverride(
      { ...input, is_active: input.is_active ?? true },
      adminId,
    );
    if (!result) {
      return {
        success: false as const,
        message: "Falha ao salvar personalização do treino.",
      };
    }
    revalidatePath("/[locale]/admin/alunos/[id]", "page");
    revalidatePath("/[locale]/(student)/treino", "page");
    return { success: true as const, override: result };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao salvar personalização do treino.",
    };
  }
}

export async function deleteStudentOverrideAction(overrideId: string) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireManagedRecord("student_workout_overrides", overrideId);
    const { WorkoutService } = await import("@/services/WorkoutService");
    const ok = await WorkoutService.deleteStudentOverride(overrideId, adminId);
    if (!ok) {
      return {
        success: false as const,
        message: "Falha ao remover personalização.",
      };
    }
    revalidatePath("/[locale]/admin/alunos/[id]", "page");
    revalidatePath("/[locale]/(student)/treino", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao remover personalização.",
    };
  }
}

// ---------------------------------------------------------------------------
// CATÁLOGO PRÓPRIO DE EXERCÍCIOS (admin)
// ---------------------------------------------------------------------------

const EXERCISE_ASSETS_BUCKET = "exercise-assets";
const EXERCISE_ASSET_MAX_BYTES = 20 * 1024 * 1024;
const EXERCISE_ASSET_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "mp4"];
const EXERCISE_ASSET_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "video/mp4",
];

/**
 * Faz upload de GIF/imagem/vídeo de um exercício próprio para o bucket
 * `exercise-assets` e devolve a URL pública para ser gravada em `exercises`.
 */
export async function uploadExerciseAssetAction(formData: FormData) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return {
      success: false as const,
      message: "Selecione um arquivo para enviar.",
    };
  }
  if (file.size > EXERCISE_ASSET_MAX_BYTES) {
    return {
      success: false as const,
      message: "O arquivo excede o limite de 20MB.",
    };
  }

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (
    !EXERCISE_ASSET_EXTENSIONS.includes(ext) ||
    !EXERCISE_ASSET_MIME_TYPES.includes(file.type)
  ) {
    return {
      success: false as const,
      message: "Formato inválido. Use GIF, PNG, JPG, WEBP ou MP4.",
    };
  }

  try {
    const supabase = await createClientSSR();
    const key = `custom/${adminId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from(EXERCISE_ASSETS_BUCKET)
      .upload(key, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type,
      });
    if (error) {
      return {
        success: false as const,
        message: error.message || "Falha ao enviar arquivo.",
      };
    }

    const { data } = supabase.storage
      .from(EXERCISE_ASSETS_BUCKET)
      .getPublicUrl(key);
    return { success: true as const, url: data?.publicUrl ?? null };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao enviar arquivo.",
    };
  }
}

export async function saveExerciseAction(input: Record<string, any>) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireOwnedPrescription("exercises", input.id);
    const { ExerciseDBService } = await import("@/services/ExerciseDBService");
    const payload: Record<string, any> = { ...input };
    // Exercícios criados pela interface pertencem sempre ao catálogo próprio.
    if (!payload.id) payload.source = "custom";

    const saved = await ExerciseDBService.upsertExercise(
      payload as any,
      adminId,
    );
    if (!saved) {
      return { success: false as const, message: "Falha ao salvar exercício." };
    }
    revalidatePath("/[locale]/admin/treinos", "page");
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const, exercise: saved };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao salvar exercício.",
    };
  }
}

export async function deleteExerciseAction(exerciseId: string) {
  const { userId: adminId } = await requireRole(
    ["admin", "coach"],
    "/dashboard",
  );
  try {
    await requireOwnedPrescription("exercises", exerciseId);
    const { ExerciseDBService } = await import("@/services/ExerciseDBService");
    const ok = await ExerciseDBService.deleteExercise(exerciseId, adminId);
    if (!ok) {
      return {
        success: false as const,
        message: "Falha ao excluir exercício.",
      };
    }
    revalidatePath("/[locale]/admin/treinos", "page");
    revalidatePath("/[locale]/admin/kits/treinos", "page");
    return { success: true as const };
  } catch (e: any) {
    return {
      success: false as const,
      message: e?.message ?? "Falha ao excluir exercício.",
    };
  }
}

export async function scheduleWorkoutKitsAction(input: unknown) {
  try {
    const { workoutScheduleSchema } = await import("@/lib/workout-schedule");
    const parsed = workoutScheduleSchema.safeParse(input);
    if (!parsed.success)
      return {
        success: false as const,
        message: parsed.error.issues[0]?.message || "Confira a sequência.",
      };
    const actor = await requireManagedStudent(parsed.data.student_id);
    const db = await (
      await import("@/lib/supabase/server")
    ).createServiceClientSSR();
    const { error } = await (db.rpc as any)("schedule_student_workout_kits", {
      p_actor: actor.userId,
      p_student: parsed.data.student_id,
      p_entries: parsed.data.entries,
      p_edit: parsed.data.assignment_id ?? null,
    });
    if (error)
      return {
        success: false as const,
        message: ["42883", "PGRST202"].includes(error.code)
          ? "Execute a migração 000065_sequential_workout_schedule.sql no Supabase."
          : error.code === "P0001"
            ? error.message
            : "Não foi possível salvar a sequência. Confira os dados e tente novamente.",
      };
    revalidatePath("/[locale]/admin/alunos/[id]", "page");
    revalidatePath("/[locale]/(student)/treino", "page");
    revalidatePath("/[locale]/(student)/dashboard", "page");
    return { success: true as const };
  } catch {
    return {
      success: false as const,
      message:
        "Não foi possível salvar a sequência. Verifique seu acesso e tente novamente.",
    };
  }
}
