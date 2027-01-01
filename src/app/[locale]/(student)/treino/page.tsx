import { CardioPanel } from "@/components/student/workout/CardioPanel";
import { CardioService } from "@/services/CardioService";
import Link from "next/link";
import { setRequestLocale } from "next-intl/server";
import { Dumbbell } from "lucide-react";
import { StudentPageHeader as PageHeader } from "@/components/student/StudentPageHeader";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { requireStudentPage } from "@/lib/auth/platform";
import { WorkoutService } from "@/services/WorkoutService";
import { StudentWorkoutExecutionClient } from "@/components/student/workout/StudentWorkoutExecutionClient";
import { StartWorkoutButton } from "@/components/student/workout/StartWorkoutButton";
import { WorkoutTabs } from "@/components/student/workout/WorkoutTabs";
import { workoutGrid } from "@/lib/student/workoutGrid";
import { Check } from "lucide-react";
import { StudentAssignedContentService } from "@/services/StudentAssignedContentService";
export const dynamic = "force-dynamic";
export const metadata = { title: "Treino" };
export default async function Page(props: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ day?: string }>;
}) {
  const params = await props.params;

  const { locale } = params;

  setRequestLocale(locale);
  const userId = await requireStudentPage();
  const en = locale === "en-US";
  const date = await StudentAssignedContentService.today(userId);
  const [cardio, schedule, plans, query] = await Promise.all([
    CardioService.student(userId),
    WorkoutService.getDaySchedule(userId, date),
    WorkoutService.getAvailablePlans(userId, date),
    props.searchParams,
  ]);
  const today = new Set(schedule.plans.map((p) => p.day.id));
  const selectedPlan =
    plans.find((p) => p.day.id === query?.day) ??
    plans.find((p) => today.has(p.day.id)) ??
    plans[0];
  const weeks = workoutGrid(plans, locale);
  const selected = weeks
    .flatMap((w) => w.cards)
    .find((c) => c.id === selectedPlan?.day.id);
  const workoutTitle = (en ? "Workout " : "Treino ") + selected?.letter;
  const cycle =
    selectedPlan &&
    (en
      ? selectedPlan.kit?.name_en || selectedPlan.program.title_en
      : selectedPlan.kit?.name_pt || selectedPlan.program.title_pt);
  const views = await Promise.all(
    (selectedPlan ? [selectedPlan] : []).map(async (plan) => {
      const exercises = await WorkoutService.applyStudentOverrides(
        userId,
        await WorkoutService.listDayExercises(plan.day.id),
      );
      const session = await WorkoutService.getTodaysSession(
        userId,
        plan.day.id,
      );
      if (session && !session.completed_at) {
        const logs = await WorkoutService.sessionLogs(userId, session.id);
        return (
          <section key={session.id} id={`treino-dia-${plan.day.id}`}>
            <h2 className="mb-3 text-xl font-semibold uppercase">
              {workoutTitle}
            </h2>
            <StudentWorkoutExecutionClient
              cardio={cardio}
              program={plan.program}
              day={plan.day}
              sessionId={session.id}
              exercises={exercises}
              initialLogs={logs}
              guidance={plan.assignment.notes}
              locale={locale}
            />
          </section>
        );
      }
      return (
        <Card key={plan.day.id} id={`treino-dia-${plan.day.id}`}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-3 uppercase">
              {workoutTitle}
              {today.has(plan.day.id) && (
                <span className="rounded-full bg-surface-secondary px-2 py-1 text-xs">
                  {en ? "Today" : "Hoje"}
                </span>
              )}
            </CardTitle>
            <p className="text-sm text-text-secondary">
              {selected?.focus} · {exercises.length}{" "}
              {en ? "exercises" : "exercícios"} ·{" "}
              {exercises.reduce((sum, e) => sum + e.sets, 0)}{" "}
              {en ? "sets" : "séries"}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {plan.assignment.workout_time && (
              <p className="text-sm text-text-secondary">
                {locale === "en-US" ? "Suggested time" : "Horário sugerido"}:{" "}
                {plan.assignment.workout_time}
              </p>
            )}
            {plan.assignment.notes && (
              <p className="whitespace-pre-wrap text-sm text-text-secondary">
                {plan.assignment.notes}
              </p>
            )}
            <details
              open={query?.day === plan.day.id}
              className="rounded-xl border border-border p-4"
            >
              <summary className="cursor-pointer font-semibold">
                {locale === "en-US"
                  ? "View exercises"
                  : "Visualizar exercícios"}
              </summary>
              <ul className="mt-3 space-y-3">
                {exercises.map((item) => (
                  <li key={item.id}>
                    {locale === "en-US"
                      ? item.exercise?.name_en
                      : item.exercise?.name_pt}{" "}
                    · {item.sets} × {item.reps || "—"}
                  </li>
                ))}
              </ul>
            </details>
            {session?.completed_at ? (
              <p className="text-primary font-semibold">
                Treino concluído hoje.
              </p>
            ) : exercises.length ? (
              <StartWorkoutButton
                dayId={plan.day.id}
                programId={plan.program.id}
              />
            ) : (
              <p>Nenhum exercício cadastrado neste treino.</p>
            )}
          </CardContent>
        </Card>
      );
    }),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        locale={locale}
        title={cycle || (en ? "My workouts" : "Meus treinos")}
        eyebrow={en ? "My workouts" : "Meus treinos"}
        icon={<Dumbbell size={22} />}
      />
      <WorkoutTabs
        en={en}
        cardio={<CardioPanel data={cardio} locale={locale} />}
      >
        <div className="space-y-4">
          {weeks.map(({ week, cards }) => (
            <section key={week} aria-label={(en ? "Week " : "Semana ") + week}>
              {weeks.length > 1 && (
                <h2 className="mb-2 text-sm font-semibold">
                  {en ? "Week" : "Semana"} {week}
                </h2>
              )}
              <div className="week-grid">
                {cards.map((card) => (
                  <Link
                    key={card.id}
                    href={`?day=${card.id}`}
                    scroll={false}
                    prefetch={false}
                    aria-current={selected?.id === card.id ? "true" : undefined}
                    className="week-tile"
                  >
                    <span className="flex items-center justify-between gap-1">
                      <strong>
                        <span className="sr-only">
                          {en ? "Workout" : "Treino"}{" "}
                        </span>
                        {card.letter}
                      </strong>
                      {card.done ? (
                        <Check
                          aria-label={en ? "Completed" : "Concluído"}
                          size={17}
                        />
                      ) : (
                        <Dumbbell aria-hidden size={16} />
                      )}
                    </span>
                    <span>{card.focus}</span>
                    {today.has(card.id) && <b>{en ? "Today" : "Hoje"}</b>}
                  </Link>
                ))}
              </div>
            </section>
          ))}
          <section id="conteudo-hoje" className="space-y-6">
            {views}
          </section>

          {!plans.length && (
            <Card>
              <CardContent className="p-6 space-y-3">
                <p>
                  {schedule.state === "rest"
                    ? locale === "en-US"
                      ? "Rest scheduled by your coach."
                      : "Descanso programado pelo personal."
                    : locale === "en-US"
                      ? "No workout scheduled for today."
                      : "Nenhum treino programado para hoje."}
                </p>
                {schedule.notes && (
                  <p className="whitespace-pre-wrap text-sm">
                    {schedule.notes}
                  </p>
                )}
                <Link
                  className="text-primary underline"
                  href={`/${locale}/conversas`}
                >
                  Falar com minha treinadora
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </WorkoutTabs>
    </div>
  );
}
