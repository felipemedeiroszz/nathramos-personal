"use client";

import { useCallback } from "react";
import { useLiveResource } from "@/hooks/useLiveResource";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/Card";

import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Calendar, Dumbbell, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  historyDate,
  historyTotals,
  type HistorySession,
} from "@/lib/student/sessionHistory";

interface WorkoutHistoryProps {
  locale: string;
  userId: string;
}

export function WorkoutHistory({ locale, userId }: WorkoutHistoryProps) {
  const t = useTranslations("workout");
  const tCommon = useTranslations("common");

  const load = useCallback(
    async (signal: AbortSignal): Promise<HistorySession[]> => {
      const response = await fetch(
        `/api/workout/history?userId=${encodeURIComponent(userId)}`,
        { cache: "no-store", signal },
      );
      if (!response.ok) throw new Error("History unavailable");
      const data = await response.json();
      return data.sessions || [];
    },
    [userId],
  );
  const {
    data: snapshot,
    loading,
    error,
  } = useLiveResource(`${locale}:${userId}`, load);
  const sessions = snapshot || [];

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("workoutHistory")}</CardTitle>
          <CardDescription>{tCommon("last30Days")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (error && !snapshot) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("workoutHistory")}</CardTitle>
          <CardDescription>{tCommon("last30Days")}</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Calendar size={32} className="text-text-secondary" />}
            title={tCommon("error")}
            description={tCommon("tryAgain")}
          />
        </CardContent>
      </Card>
    );
  }

  if (sessions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("workoutHistory")}</CardTitle>
          <CardDescription>{tCommon("last30Days")}</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<Dumbbell size={32} className="text-text-secondary" />}
            title={t("noWorkoutToday")}
            description={t("emptyDesc")}
          />
        </CardContent>
      </Card>
    );
  }

  const en = locale === "en-US";
  const totals = historyTotals(sessions);
  const number = new Intl.NumberFormat(locale);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("workoutHistory")}</CardTitle>
        <CardDescription>{tCommon("last30Days")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm font-medium text-text-secondary">
          {totals.sets} {en ? "sets" : "séries"} · {totals.reps}{" "}
          {en ? "reps" : "repetições"} · {totals.minutes} min
        </p>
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
                  <Badge variant="success">{t("completed")}</Badge>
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
      </CardContent>
    </Card>
  );
}
