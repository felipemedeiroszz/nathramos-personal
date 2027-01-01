import type { HistorySession } from "./sessionHistory";

export type ProgressPoint = {
  day: string;
  session: number;
  set?: number;
  drop?: number;
  kg: number | null;
  reps: number;
};

export type ExerciseProgress = {
  id: string;
  name: string;
  sessions: ProgressPoint[];
  sets: ProgressPoint[];
};

export function exerciseProgress(rows: HistorySession[], locale: string) {
  const exercises = new Map<string, ExerciseProgress>();
  const ordered = rows
    .filter((row) => row.completed_at)
    .sort((a, b) => Date.parse(a.completed_at!) - Date.parse(b.completed_at!));
  for (const row of ordered) {
    const day = row.completedDay ?? row.scheduled_date;
    const summaries = new Map<string, ProgressPoint>();
    for (const set of row.sets ?? []) {
      if (!set.completed) continue;
      const id = set.exercise_id;
      const en = locale === "en-US";
      const name =
        (en && set.exercise?.name_en) ||
        set.exercise?.name_pt ||
        (en ? "Exercise " : "Exercício ") + id.slice(0, 8);
      const item: ExerciseProgress = exercises.get(id) ?? {
        id,
        name,
        sessions: [],
        sets: [],
      };
      exercises.set(id, item);
      let summary = summaries.get(id);
      if (!summary) {
        summary = { day, session: item.sessions.length + 1, kg: null, reps: 0 };
        summaries.set(id, summary);
        item.sessions.push(summary);
      }
      for (const [drop, step] of [set, ...(set.drop_steps ?? [])].entries()) {
        const kg = step.weight_kg == null ? null : Number(step.weight_kg);
        const reps = Number(step.reps_done);
        item.sets.push({
          day,
          session: summary.session,
          set: set.set_number,
          drop,
          kg,
          reps,
        });
        summary.reps += reps;
        if (kg != null) summary.kg = Math.max(summary.kg ?? kg, kg);
      }
    }
  }
  return Array.from(exercises.values()).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}
