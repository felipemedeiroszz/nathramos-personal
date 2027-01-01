import type { WorkoutService } from "@/services/WorkoutService";
import { getWorkoutLabels } from "@/lib/workoutLabels";

type Plan = Awaited<
  ReturnType<typeof WorkoutService.getAvailablePlans>
>[number];

function letter(index: number): string {
  return (
    (index >= 26 ? letter(Math.floor(index / 26) - 1) : "") +
    String.fromCharCode(65 + (index % 26))
  );
}

export function workoutGrid(plans: Plan[], locale: string) {
  const weeks = new Map<number, Plan[]>();
  const labels = getWorkoutLabels(locale).muscle;
  for (const plan of plans) {
    const week = plan.day.week_number;
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week)!.push(plan);
  }
  return [...weeks]
    .sort(([a], [b]) => a - b)
    .map(([week, rows]) => ({
      week,
      cards: rows
        .sort(
          (a, b) =>
            a.day.day_of_week - b.day.day_of_week ||
            (a.kitOrder ?? 0) - (b.kitOrder ?? 0) ||
            a.day.order_index - b.day.order_index ||
            a.day.id.localeCompare(b.day.id),
        )
        .map(({ day, sessionCompletedToday }, index) => {
          const en = locale === "en-US";
          const name = en ? day.name_en : day.name_pt;
          const focus = en ? day.focus_en : day.focus_pt;
          const muscles = [
            ...new Set(
              (day.workout_exercises ?? [])
                .map((item) => labels[item.exercise?.primary_muscle ?? ""])
                .filter(Boolean),
            ),
          ];
          const explicit = name?.match(/^(?:treino|workout)\s+([A-Z])\b/i);
          return {
            id: day.id,
            letter: explicit?.[1].toUpperCase() || letter(index),
            focus: focus || muscles.join(" / ") || name,
            done: sessionCompletedToday,
          };
        }),
    }));
}
