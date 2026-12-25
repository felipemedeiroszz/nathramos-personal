"use client";
import { useCallback } from "react";
import { useLiveResource } from "@/hooks/useLiveResource";
import Link from "next/link";
import { Dumbbell, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import type { WorkoutProgramRow, WorkoutDayRow } from "@/types";
interface TodayWorkoutData {
  program: WorkoutProgramRow | null;
  day: WorkoutDayRow | null;
  exerciseCount: number;
  estimatedMinutes: number;
  available: boolean;
  reason?: string;
  notes?: string;
  completedToday?: boolean;
}
export function TodayWorkoutCard({
  locale,
  userId,
}: {
  locale: string;
  userId: string;
}) {
  const en = locale === "en-US",
    t = (pt: string, eng: string) => (en ? eng : pt);
  const load = useCallback(
    async (signal: AbortSignal): Promise<TodayWorkoutData> => {
      const response = await fetch("/api/workout/today", {
        cache: "no-store",
        signal,
      });
      if (!response.ok) throw new Error("Workout unavailable");
      return response.json();
    },
    [],
  );
  const { data, loading, reload } = useLiveResource(
    `${locale}:${userId}`,
    load,
  );
  const title = data?.completedToday
    ? t("Concluído", "Completed")
    : data?.available && data.day
      ? en
        ? data.day.name_en
        : data.day.name_pt
      : data?.reason === "rest"
        ? t("Descanso", "Rest")
        : "—";
  if (!loading && !data)
    return (
      <button className="daily-tile" onClick={reload}>
        <RefreshCw />
        <span>{t("Treino indisponível", "Workout unavailable")}</span>
        <strong>{t("Tentar novamente", "Retry")}</strong>
      </button>
    );
  return (
    <Link
      className="daily-tile"
      href={`/${locale}/${data?.completedToday ? "progresso" : "treino"}`}
    >
      <Dumbbell />
      <span>{t("Treino Hoje", "Today's workout")}</span>
      {loading ? <Skeleton className="h-6 w-3/4" /> : <strong>{title}</strong>}
      <small>
        {data?.available && !data.completedToday
          ? `${data.exerciseCount} ${t("exercícios", "exercises")} · ${data.estimatedMinutes} min`
          : data?.notes || t("Ver programação", "View schedule")}
      </small>
    </Link>
  );
}
