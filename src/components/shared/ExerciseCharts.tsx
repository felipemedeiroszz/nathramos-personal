"use client";

import { useState } from "react";
import type { ExerciseProgress } from "@/lib/student/exerciseProgress";

export function ExerciseCharts({
  items,
  locale,
}: {
  items: ExerciseProgress[];
  locale: string;
}) {
  const [id, setId] = useState("");
  const [mode, setMode] = useState<"sessions" | "sets" | null>(null);
  const [page, setPage] = useState(0);
  const exercise = items.find((item) => item.id === id) ?? items[0];
  if (!exercise) return null;
  const en = locale === "en-US";
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
  const bySet = mode ? mode === "sets" : exercise.sessions.length === 1;
  const points = bySet ? exercise.sets : exercise.sessions;
  const size = 4;
  const end =
    points.length -
    Math.min(page, Math.floor((points.length - 1) / size)) * size;
  const start = Math.max(0, end - size);
  const visible = points.slice(start, end);
  const title = en ? "Exercise progress" : "Evolução por exercício";
  return (
    <section
      aria-label={title}
      className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-3 sm:p-5"
    >
      <h3 className="font-semibold">{title}</h3>
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row">
        <select
          aria-label={en ? "Exercise" : "Exercício"}
          className="min-h-11 w-full min-w-0 truncate rounded-xl border border-border bg-surface px-3 text-sm font-medium text-text lg:flex-1"
          value={exercise.id}
          onChange={(e) => {
            setId(e.target.value);
            setPage(0);
          }}
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border p-1">
          {(["sessions", "sets"] as const).map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={bySet === (key === "sets")}
              onClick={() => {
                setMode(key);
                setPage(0);
              }}
              className="min-h-10 rounded-lg px-2 text-xs font-semibold aria-pressed:bg-text aria-pressed:text-background"
            >
              {key === "sets"
                ? en
                  ? "By set"
                  : "Por série"
                : en
                  ? "By session"
                  : "Por sessão"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {(["kg", "reps"] as const).map((key) => {
          const weight = key === "kg";
          const label = weight
            ? bySet
              ? en
                ? "Weight"
                : "Carga"
              : en
                ? "Peak weight"
                : "Carga máxima"
            : bySet
              ? en
                ? "Reps"
                : "Repetições"
              : en
                ? "Total reps"
                : "Repetições totais";
          const max = points.reduce((m, p) => Math.max(m, p[key] ?? 0), 0);
          return (
            <figure key={key} className="min-w-0">
              <figcaption className="mb-2 text-sm font-semibold">
                {label}
                {weight ? " (kg)" : ""}
              </figcaption>
              <ol className="flex justify-evenly gap-1 rounded-xl bg-background px-1 py-3">
                {visible.map((point, i) => {
                  const value = point[key];
                  return (
                    <li
                      key={start + i}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center text-xs tabular-nums"
                    >
                      <div className="flex h-28 w-full flex-col items-center justify-end gap-1 border-b border-border">
                        <strong>
                          {value === null ? "—" : number.format(value)}
                        </strong>
                        <span
                          aria-hidden="true"
                          className={
                            weight
                              ? "w-1/2 max-w-10 rounded-t-md bg-text"
                              : "w-1/2 max-w-10 rounded-t-md bg-sky-600"
                          }
                          style={{
                            height:
                              max && value
                                ? Math.max(2, (value / max) * 88)
                                : 0,
                          }}
                        />
                      </div>
                      <span>
                        {date.format(new Date(point.day + "T12:00:00Z"))}
                      </span>
                      <span className="text-[11px] text-text-secondary">
                        #{point.session}
                        {bySet && " · S" + point.set}
                        {point.drop ? " D" + point.drop : ""}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </figure>
          );
        })}
      </div>
      {points.length > size && (
        <div className="flex items-center justify-between gap-1 text-xs">
          <button
            type="button"
            className="min-h-10 font-semibold disabled:opacity-50"
            disabled={!start}
            onClick={() => setPage(page + 1)}
          >
            {en ? "Earlier" : "Anteriores"}
          </button>
          <span>
            {start + 1}–{end} / {points.length}
          </span>
          <button
            type="button"
            className="min-h-10 font-semibold disabled:opacity-50"
            disabled={end === points.length}
            onClick={() => setPage(page - 1)}
          >
            {en ? "Later" : "Próximos"}
          </button>
        </div>
      )}
      <p className="text-xs leading-relaxed text-text-secondary">
        {en ? "Last 30 days · # session" : "Últimos 30 dias · # sessão"}
        {bySet
          ? en
            ? " · S set · D drop"
            : " · S série · D drop"
          : en
            ? " · Includes drop sets"
            : " · Inclui drops"}
        {points.some((p) => p.kg === null) &&
          (en ? " · — no weight logged" : " · — carga não registrada")}
      </p>
    </section>
  );
}
