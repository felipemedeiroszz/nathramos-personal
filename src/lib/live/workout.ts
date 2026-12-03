import type { WorkoutExerciseRow, ExerciseSetLogRow } from "@/types";

export interface LiveWorkoutSet {
  failure_at_end?: boolean;
  drop_steps?: { reps_done: string; weight_kg: string }[];
  reps_done: string;
  weight_kg: string;
  logged: boolean;
  logKey: string;
}

export function buildWorkoutSets(
  exercises: Pick<WorkoutExerciseRow, "id" | "sets" | "drop_sets">[],
  logs: ExerciseSetLogRow[],
): Record<string, LiveWorkoutSet[]> {
  return Object.fromEntries(exercises.map(exercise => {
    const savedSets = logs.filter(log => log.workout_exercise_id === exercise.id);
    // A prescription change must not hide sets already recorded in this session.
    const count = Math.max(1, exercise.sets || 0, ...savedSets.map(log => log.set_number));
    const sets = Array.from({ length: count }, (_, index) => {
      const number = index + 1;
      const saved = savedSets.find(log => log.set_number === number);
      const drops = saved
        ? (saved.drop_steps || []).map(drop => ({
            reps_done: String(drop.reps_done), weight_kg: String(drop.weight_kg),
          }))
        : Array.from({ length: Math.min(10, Math.max(0, exercise.drop_sets || 0)) }, () => ({
            reps_done: "", weight_kg: "",
          }));
      return {
        failure_at_end: saved?.failure_at_end || false,
        drop_steps: drops,
        reps_done: saved ? String(saved.reps_done) : "",
        weight_kg: saved?.weight_kg == null ? "" : String(saved.weight_kg),
        logged: saved?.completed || false,
        logKey: `${exercise.id}:${number}`,
      };
    });
    return [exercise.id, sets];
  }));
}
export function mergeWorkoutSets<T extends LiveWorkoutSet>(
  local: Record<string, T[]>,
  baseline: Record<string, T[]>,
  remote: Record<string, T[]>,
): Record<string, T[]> {
  return Object.fromEntries(
    Object.entries(remote).map(([id, sets]) => [
      id,
      sets.map((set, index) => {
        const draft = local[id]?.[index],
          before = baseline[id]?.[index];
        if (!draft || !before || set.logged) return set;
        return {
          ...set,
          drop_steps:
            JSON.stringify(draft.drop_steps) !==
            JSON.stringify(before.drop_steps)
              ? draft.drop_steps
              : set.drop_steps,
          failure_at_end:
            draft.failure_at_end !== before.failure_at_end
              ? draft.failure_at_end
              : set.failure_at_end,
          reps_done:
            draft.reps_done !== before.reps_done
              ? draft.reps_done
              : set.reps_done,
          weight_kg:
            draft.weight_kg !== before.weight_kg
              ? draft.weight_kg
              : set.weight_kg,
          logged: draft.logged && !before.logged ? true : set.logged,
        };
      }),
    ]),
  );
}
