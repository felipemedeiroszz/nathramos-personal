import { ExerciseCharts } from "@/components/shared/ExerciseCharts";
import { exerciseProgress } from "@/lib/student/exerciseProgress";
import { Badge } from "@/components/ui/Badge";
import { ChevronRight } from "lucide-react";
import {
  historyDate,
  historyTotals,
  type HistorySession,
} from "@/lib/student/sessionHistory";

export function WorkoutSessionList({
  sessions,
  locale,
  completedLabel,
  showPerformance = false,
}: {
  sessions: HistorySession[];
  locale: string;
  completedLabel: string;
  showPerformance?: boolean;
}) {
  const en = locale === "en-US";
  const totals = historyTotals(sessions);
  const number = new Intl.NumberFormat(locale);

  const volume = sessions.reduce(
    (sum, row) => sum + Number(row.total_volume_kg ?? 0),
    0,
  );
  return (
    <div className="min-w-0 space-y-3 text-text">
      {showPerformance ? (
        <dl className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {[
            [en ? "Workouts" : "Treinos", sessions.length],
            [en ? "Sets" : "Séries", totals.sets],
            [en ? "Reps" : "Repetições", totals.reps],
            [en ? "Duration" : "Duração", totals.minutes + " min"],
            [en ? "Volume" : "Volume", number.format(volume) + " kg"],
          ].map(([label, value]) => (
            <div
              key={label}
              className="min-w-0 rounded-2xl border border-border bg-surface p-3 last:col-span-2 lg:last:col-span-1"
            >
              <dt className="text-xs text-text-secondary">{label}</dt>
              <dd className="mt-1 break-words text-lg font-semibold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm font-medium text-text-secondary">
          {totals.sets} {en ? "sets" : "séries"} · {totals.reps}{" "}
          {en ? "reps" : "repetições"} · {totals.minutes} min
        </p>
      )}
      <ExerciseCharts
        items={exerciseProgress(sessions, locale)}
        locale={locale}
      />
      {sessions.map((session) => {
        const sets = session.sets ?? [];
        const title = en ? session.day?.name_en : session.day?.name_pt;
        const duration =
          session.duration_min ??
          (session.completed_at && session.started_at
            ? Math.round(
                (Date.parse(session.completed_at) -
                  Date.parse(session.started_at)) /
                  60000,
              )
            : null);
        return (
          <details
            key={session.id}
            className="group rounded-2xl border border-border p-4"
          >
            <summary className="cursor-pointer list-none space-y-2">
              <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                {historyDate(
                  session.completedDay ?? session.scheduled_date,
                  locale,
                )}
                <Badge variant="success">{completedLabel}</Badge>
              </span>
              <span className="block break-words font-semibold text-text">
                {title || (en ? "Workout" : "Treino")}
              </span>
              {session.notes && (
                <span className="block break-words text-sm text-text-secondary">
                  {session.notes}
                </span>
              )}
              <span className="flex items-center justify-between gap-1 text-sm">
                <span>
                  {duration != null && duration + " min · "}
                  {sets.length} {en ? "sets" : "séries"} ·{" "}
                  {number.format(session.total_volume_kg ?? 0)} kg
                </span>
                <ChevronRight
                  size={16}
                  className="shrink-0 group-open:rotate-90"
                />
              </span>
            </summary>
            <div className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
              {sets.map((set, i) => (
                <div key={set.id}>
                  {(!i ||
                    (set.workout_exercise_id ?? set.exercise_id) !==
                      (sets[i - 1].workout_exercise_id ??
                        sets[i - 1].exercise_id)) && (
                    <p className="mb-2 break-words font-semibold">
                      {en ? set.exercise?.name_en : set.exercise?.name_pt}
                    </p>
                  )}
                  <p className="flex flex-wrap justify-between gap-1 text-text-secondary">
                    <span>
                      {en ? "Set" : "Série"} {set.set_number}
                    </span>
                    <span>
                      {set.reps_done} reps
                      {set.weight_kg != null &&
                        " × " + number.format(set.weight_kg) + " kg"}
                    </span>
                  </p>
                  {set.drop_steps?.map((step, j) => (
                    <p key={j} className="text-right text-xs">
                      Drop {j + 1} · {step.reps_done} reps ×{" "}
                      {number.format(step.weight_kg)} kg
                    </p>
                  ))}
                </div>
              ))}
              {!sets.length && (
                <p>{en ? "No sets logged." : "Nenhuma série registrada."}</p>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
