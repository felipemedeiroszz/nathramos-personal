import type { ExerciseSetLogRow, WorkoutSessionRow } from "@/types";
import { getZonedParts, shiftDateKey } from "@/lib/notifications/time";

export type SessionSet = Pick<
  ExerciseSetLogRow,
  | "set_number"
  | "reps_done"
  | "weight_kg"
  | "drop_steps"
  | "completed"
  | "workout_exercise_id"
  | "exercise_id"
  | "id"
> & { exercise?: { name_pt: string; name_en: string } | null };
export type HistorySession = WorkoutSessionRow & {
  day?: { name_pt: string; name_en: string } | null;
  sets?: SessionSet[];
  completedDay?: string;
};

export function recentHistory(
  rows: HistorySession[],
  zone: string,
  today: string,
) {
  const start = shiftDateKey(today, -29);
  return rows
    .map((row) => ({
      ...row,
      completedDay: getZonedParts(new Date(row.completed_at!), zone).dateKey,
      sets: (row.sets ?? [])
        .filter((s) => s.completed)
        .sort((a, b) => a.id - b.id),
    }))
    .filter((row) => row.completedDay >= start && row.completedDay <= today);
}

export function historyDate(day: string, locale: string) {
  return new Date(day + "T12:00:00Z").toLocaleDateString(locale, {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function historyTotals(rows: HistorySession[]) {
  const sets = rows.flatMap((row) => row.sets ?? []);
  return {
    sets: sets.length,
    reps: sets.reduce(
      (n, s) =>
        n +
        s.reps_done +
        (s.drop_steps ?? []).reduce((m, d) => m + Number(d.reps_done), 0),
      0,
    ),
    minutes: rows.reduce((n, s) => n + (s.duration_min ?? 0), 0),
  };
}
