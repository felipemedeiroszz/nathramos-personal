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

import { WorkoutSessionList } from "@/components/shared/WorkoutSessionList";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Calendar, Dumbbell } from "lucide-react";
import { useTranslations } from "next-intl";
import { type HistorySession } from "@/lib/student/sessionHistory";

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

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("workoutHistory")}</CardTitle>
        <CardDescription>{tCommon("last30Days")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <WorkoutSessionList
          sessions={sessions}
          locale={locale}
          completedLabel={t("completed")}
        />
      </CardContent>
    </Card>
  );
}
