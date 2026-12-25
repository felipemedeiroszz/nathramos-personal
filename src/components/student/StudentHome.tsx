import { nextPending } from "@/lib/student/schedule";
import Link from "next/link";
import {
  ArrowRight,
  Flame,
  ChevronRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  Droplets,
  MessageCircle,
  Pill,
} from "lucide-react";
import type {
  RoutineData,
  RoutineItem,
} from "@/services/StudentRoutineService";
import { RoutineSummary } from "./RoutineSummary";
import { TodayWorkoutCard } from "./workout/TodayWorkoutCard";
export function StudentHome({
  locale,
  userId,
  data,
  notices,
  upcoming,
  unread,
}: {
  locale: string;
  userId: string;
  data: RoutineData;
  notices: {
    id: string;
    title: string;
    body: string;
    read_at: string | null;
  }[];
  upcoming: {
    id: string;
    title_pt: string;
    title_en: string;
    start_at: string;
  }[];
  unread: number;
}) {
  const en = locale === "en-US",
    t = (pt: string, eng: string) => (en ? eng : pt);
  const nextMeal = nextPending(data.diet);
  const nextSupp = nextPending(data.supplements);
  const date = new Date(`${data.date}T12:00:00Z`).toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${data.date}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    return {
      key,
      label: d
        .toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })
        .replace(".", ""),
      day: d.getUTCDate(),
      count: data.logs.filter((l) => l.logged_date === key).length,
    };
  });
  const nutrition = data.plannedNutrition;
  const slots = new Map<string, RoutineItem[]>();
  for (const item of data.diet) {
    const key = item.slot + "-" + item.mealType;
    const group = slots.get(key) ?? [];
    group.push(item);
    slots.set(key, group);
  }
  const meals = Array.from(slots.values());
  const completed = data.supplements.filter((i) => i.done).length;
  return (
    <div className="student-home">
      <header className="student-home-welcome">
        <div>
          <h1>{t("VÁ E VENÇA", "GO AND WIN")}</h1>
          <p>
            {t("Olá", "Hello")} {data.firstName}
          </p>
          <time dateTime={data.date}>{date}</time>
        </div>
        <div className="day-facts">
          <Link href={`/${locale}/dieta`}>
            {t("Refeições", "Meals")}
            <b>
              {meals.length
                ? meals.filter((group) => group.every((i) => i.done)).length +
                  " / " +
                  meals.length
                : "—"}
            </b>
          </Link>
          <Link href={`/${locale}/hidratacao`}>
            {t("Hidratação", "Hydration")}
            <b>
              {data.waterTotal}
              {data.waterGoal ? " / " + data.waterGoal : ""} ml
            </b>
          </Link>
          <Link href={`/${locale}/dieta`}>
            {t("Próxima refeição", "Next meal")}
            <b>{nextMeal?.slot || "—"}</b>
          </Link>
        </div>
      </header>
      <section className="day-tiles">
        <TodayWorkoutCard locale={locale} userId={userId} />
        <Link className="daily-tile" href={`/${locale}/dieta`}>
          <Flame />
          <span>{t("Calorias do Dia", "Daily calories")}</span>
          <strong>
            {nutrition.calories_kcal
              ? Math.round(nutrition.calories_kcal).toLocaleString(locale)
              : "—"}{" "}
            <em>kcal</em>
          </strong>
          <small>
            {nutrition.calories_kcal
              ? `P ${Math.round(nutrition.protein_g)} | C ${Math.round(nutrition.carbs_g)} | ${en ? "F" : "G"} ${Math.round(nutrition.fats_g)}`
              : t("Ver dieta", "View diet")}
          </small>
        </Link>
        <Link className="daily-tile" href={`/${locale}/suplementos`}>
          <Pill />
          <span>{t("Protocolo do Dia", "Daily protocol")}</span>
          <strong>
            {data.supplements.length
              ? completed + " / " + data.supplements.length
              : "—"}
          </strong>
          <small>
            {nextSupp
              ? nextSupp.slot + " " + nextSupp.name
              : t("Ver suplementos", "View supplements")}
          </small>
        </Link>
      </section>
      <section className="grid gap-4 lg:grid-cols-[1.42fr_1fr]">
        <article className="day-list">
          <div className="flex items-center justify-between gap-2">
            <h2>{t("Rotina do Dia", "Daily routine")}</h2>
            <Link
              href={`/${locale}/dieta`}
              className="flex items-center text-xs text-zinc-300"
            >
              {t("Ver completa", "View all")}
              <ChevronRight size={14} />
            </Link>
          </div>
          {meals.map((group, index) => (
            <Link
              key={group[0].key}
              href={`/${locale}/dieta`}
              className="day-row"
            >
              <span
                aria-label={
                  group.every((i) => i.done)
                    ? t("Concluída", "Completed")
                    : t("Pendente", "Pending")
                }
              >
                {group.every((i) => i.done) && <Check size={16} />}
              </span>
              {t("Ref.", "Meal")} {index + 1} – {group[0].slot}
              <small>{group.map((i) => i.name).join(", ")}</small>
            </Link>
          ))}
          {!meals.length && (
            <Link className="day-row" href={`/${locale}/dieta`}>
              {data.dietGuidance?.[0]?.kit ||
                t("Consultar plano alimentar", "View meal plan")}
              <ChevronRight size={16} />
            </Link>
          )}
          <Link className="day-row" href={`/${locale}/hidratacao`}>
            <Droplets size={20} />
            {t("Registrar água", "Log water")}
            <small>{data.waterTotal} ml</small>
          </Link>
        </article>
        <article className="day-community">
          <MessageCircle size={22} />
          <div>
            <h2>{t("Comunidade Nath Ramos", "Nath Ramos Community")}</h2>
            <p>
              {t(
                "Compartilhe conquistas e acompanhe as novidades da turma.",
                "Share your progress and see what’s new in the group.",
              )}
            </p>
          </div>
          <Link href={`/${locale}/comunidade`}>
            {t("Abrir comunidade", "Open community")}
            <ChevronRight size={16} />
          </Link>
        </article>
      </section>
      <RoutineSummary data={{ ...data, locale }} />
      <section className="grid gap-5 lg:grid-cols-2">
        <article className="min-w-0 rounded-[20px] border border-white/[0.07] bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {t("Sua semana de registros", "Your week of logs")}
            </h2>
            <Link
              href={`/${locale}/progresso`}
              aria-label={t("Abrir evolução", "Open progress")}
              className="text-zinc-500 hover:text-yellow-300"
            >
              <ArrowUpRight size={16} />
            </Link>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {t(
              "Alimentação e suplementos · últimos 7 dias",
              "Nutrition and supplements · last 7 days",
            )}
          </p>
          <div className="my-5 grid grid-cols-7 gap-1.5">
            {days.map((day) => (
              <div key={day.key} className="min-w-0 text-center">
                <p className="mb-2 text-[9px] capitalize text-zinc-500">
                  {day.label}
                </p>
                <div
                  title={`${day.count} ${t("registros", "logs")}`}
                  className={`flex aspect-square items-center justify-center rounded-xl border text-xs ${day.count ? "border-yellow-400/20 bg-yellow-400/10 text-yellow-300" : "border-white/[0.06] bg-white/[0.015] text-zinc-500"}`}
                >
                  {day.count ? <Check size={15} /> : day.day}
                </div>
                <p className="mt-2 text-[9px] text-zinc-600">{day.count}</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] leading-relaxed text-zinc-500">
            {t(
              "Cada marca representa um dia com pelo menos um registro. Os números indicam a quantidade de itens registrados.",
              "Each check marks a day with at least one log. Numbers show the amount of logged items.",
            )}
          </p>
        </article>
        <article className="min-w-0 rounded-[20px] border border-white/[0.07] bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {t("Acompanhamento de perto", "Coaching that stays close")}
            </h2>
            <MessageCircle size={17} className="text-zinc-500" />
          </div>
          <p className="mb-5 mt-1 text-xs text-zinc-500">
            {t(
              "Orientação para seguir em frente.",
              "Guidance to keep you moving forward.",
            )}
          </p>
          <Link
            href={`/${locale}/conversas`}
            className="flex items-center justify-between rounded-xl border border-white/[0.07] p-4"
          >
            <div>
              <p className="text-sm font-medium">
                {t("Falar com minha treinadora", "Talk with my coach")}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                {unread
                  ? `${unread} ${t("mensagens não lidas", "unread messages")}`
                  : t(
                      "Seu canal de orientação e dúvidas",
                      "Your channel for guidance and questions",
                    )}
              </p>
            </div>
            <ArrowUpRight size={16} className="text-yellow-300" />
          </Link>
          <div className="mt-4 space-y-3">
            {upcoming.length ? (
              upcoming.map((m) => (
                <Link
                  key={m.id}
                  href={`/${locale}/reunioes`}
                  className="flex items-center gap-3 text-xs"
                >
                  <CalendarDays size={15} className="shrink-0 text-zinc-500" />
                  <div className="min-w-0">
                    <p className="truncate text-zinc-300">
                      {en ? m.title_en : m.title_pt}
                    </p>
                    <p className="mt-1 text-[10px] text-zinc-500">
                      {new Date(m.start_at).toLocaleString(locale, {
                        timeZone: data.timezone,
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </Link>
              ))
            ) : (
              <p className="flex items-center gap-2 text-[11px] text-zinc-500">
                <CalendarDays size={14} />
                {t(
                  "Nenhum encontro agendado no momento.",
                  "No upcoming meetings right now.",
                )}
              </p>
            )}
          </div>
        </article>
      </section>
      <article className="rounded-[20px] border border-white/[0.07] bg-surface p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bell size={15} className="text-zinc-500" />
            {t("Novidades para você", "Updates for you")}
          </h2>
          <Link
            href={`/${locale}/notificacoes`}
            className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-yellow-300"
          >
            {t("Ver todas", "View all")}
            <ArrowRight size={13} />
          </Link>
        </div>
        {notices.length ? (
          <div className="divide-y divide-white/[0.06]">
            {notices.map((n) => (
              <div
                key={n.id}
                className="flex items-start gap-3 py-3 first:pt-0"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read_at ? "bg-zinc-700" : "bg-yellow-400"}`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-200">{n.title}</p>
                  <p className="mt-1 break-words text-xs leading-relaxed text-zinc-500">
                    {n.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-3 text-xs text-zinc-500">
            {t(
              "Tudo em dia. Suas próximas atualizações aparecerão aqui.",
              "All caught up. Your next updates will appear here.",
            )}
          </p>
        )}
      </article>
    </div>
  );
}
