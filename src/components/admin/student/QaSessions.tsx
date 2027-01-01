import { requireManagedStudent } from "@/lib/auth/platform";
import { createServiceClientSSR } from "@/lib/supabase/server";
import { WorkoutService } from "@/services/WorkoutService";
import type { HistorySession } from "@/lib/student/sessionHistory";
import { revalidatePath } from "next/cache";

const student = "4d59239d-0942-4ea3-a3c1-862db7f757c5";
const ids = [
  "85542f0b-b30e-41fd-ac65-53e9ce9f1065",
  "adf8aace-bf29-4739-bbb7-ba5ac829071a",
  "3fbfb721-fc9d-489d-a435-cf03e3a752d2",
  "9fec7f72-23b9-42fa-b980-bf885ebb0d56",
  "d551dad1-d152-48c1-b243-3cd34d0b796f",
  "1e5e34dd-3935-4505-abad-5f669d8977fa",
];

async function register() {
  "use server";
  const actor = await requireManagedStudent(student);
  if (actor.role !== "admin") throw Error("Admin required");
  const rows: HistorySession[] = await WorkoutService.userHistory(
    student,
    Infinity,
    true,
  );
  const plans = await WorkoutService.getAvailablePlans(student);
  const db = await createServiceClientSSR();
  const batch = Array.from("ABCDEF", (letter, i) => {
    const row = rows.find(
      (r) => r.notes === "QA • Treino " + letter + " • Simulação",
    );
    if (
      !row?.completed_at ||
      Math.abs(Date.now() - Date.parse(row.completed_at)) > 86400000 ||
      !row.completedDay ||
      row.sets?.length !== 3 ||
      !row.sets.every(
        (s, j) =>
          s.workout_exercise_id &&
          s.set_number === j + 1 &&
          Number(s.weight_kg) === (i + 1) * 5 + j &&
          s.reps_done === 10,
      ) ||
      !plans.some(
        (p) => p.day.id === row.day_id && p.program.id === row.program_id,
      )
    )
      throw Error("Invalid QA source");
    return { row, sets: row.sets, letter, id: ids[i] };
  });
  for (const { row, sets, letter, id } of batch) {
    const notes = "QA • Treino " + letter + " • Simulação 2";
    const table = () => (db as any).from("workout_sessions");
    const current = await table()
      .select("completed_at,notes,day_id")
      .eq("id", id)
      .eq("user_id", student)
      .maybeSingle();
    if (
      current.error ||
      (current.data &&
        (current.data.notes !== notes || current.data.day_id !== row.day_id))
    )
      throw Error("QA conflict");
    if (current.data?.completed_at) continue;
    if (!current.data) {
      const result = await table().insert({
        id,
        notes,
        user_id: student,
        program_id: row.program_id,
        day_id: row.day_id,
        scheduled_date: row.completedDay,
        started_at: new Date().toISOString(),
      });
      if (result.error) throw Error("QA start failed");
    }
    for (const [j, set] of sets.entries()) {
      const saved = await WorkoutService.logSet(student, {
        session_id: id,
        workout_exercise_id: set.workout_exercise_id,
        exercise_id: set.exercise_id,
        set_number: set.set_number,
        reps_done: [12, 11, 9][j],
        weight_kg: Number(set.weight_kg) + 2,
        completed: true,
        failure_at_end: false,
        drop_steps: [],
      });
      if (!saved) throw Error("QA set failed");
    }
    if (
      !(await WorkoutService.completeSession(student, id, {
        notes,
        duration_min: (row.duration_min ?? 10) + 2,
      }))
    )
      throw Error("QA completion failed");
  }
  revalidatePath("/pt-BR/admin/alunos/" + student);
}

export function QaSessions({ id }: { id: string }) {
  if (id !== student) return null;
  return (
    <form action={register}>
      <button type="submit" className="p-3 border rounded-xl">
        Registrar segunda simulação QA de A a F
      </button>
    </form>
  );
}
