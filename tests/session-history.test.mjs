import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./load-ts.mjs";
const { recentHistory, historyDate, historyTotals } = loadTs(
  "src/lib/student/sessionHistory.ts",
);
test("histórico mantém o dia local na virada do ano e inclui apenas 30 dias", () => {
  const dates = [
    "2027-01-02T02:59:00Z",
    "2027-01-01T03:00:00Z",
    "2026-12-03T03:00:00Z",
    "2026-12-03T02:59:00Z",
  ];
  const rows = recentHistory(
    dates.map((completed_at) => ({ completed_at })),
    "America/Sao_Paulo",
    "2027-01-01",
  );
  assert.deepEqual(
    rows.map((r) => r.completedDay),
    ["2027-01-01", "2027-01-01", "2026-12-03"],
  );
  assert.match(historyDate(rows[0].completedDay, "pt-BR"), /1 de jan.*2027/);
});
test("seis sessões no mesmo dia preservam séries e somam repetições e minutos", () => {
  const rows = recentHistory(
    Array.from({ length: 6 }, (_, i) => ({
      duration_min: 10 + i,
      completed_at: "2027-01-01T12:00:00Z",
      sets: [
        ...Array.from({ length: 3 }, (_, id) => ({
          id,
          completed: true,
          reps_done: 10,
        })),
        { completed: false, reps_done: 20 },
      ],
    })),
    "America/Sao_Paulo",
    "2027-01-01",
  );
  assert.deepEqual(historyTotals(rows), { sets: 18, reps: 180, minutes: 75 });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
test("admin exibe volume e detalhes de todas as séries de A a F", () => {
  const { WorkoutSessionList } = loadTs(
    "src/components/shared/WorkoutSessionList.tsx",
  );
  const sessions = Array.from("ABCDEF", (letter, i) => ({
    id: i,
    completedDay: "2027-01-01",
    duration_min: 10 + i,
    notes: "Treino " + letter,
    total_volume_kg: 180 + 150 * i,
    sets: Array.from({ length: 3 }, (_, j) => ({
      id: j,
      set_number: j + 1,
      reps_done: 10,
      weight_kg: 5 * (i + 1) + j,
      exercise: { name_pt: "Exercício " + letter },
    })),
  }));
  const html = renderToStaticMarkup(
    createElement(WorkoutSessionList, {
      sessions,
      locale: "pt-BR",
      completedLabel: "Concluído",
      showPerformance: true,
    }),
  );
  assert.match(html, /3\.330 kg/);
  assert.match(html, /75 min/);
  assert.match(html, />180</);
  const entries = html.split("<details").slice(1);
  assert.equal(entries.length, 6);
  sessions.forEach((session, i) => {
    assert.ok(entries[i].includes(session.notes));
    for (const set of session.sets)
      assert.ok(
        entries[i].includes(
          "Série " +
            set.set_number +
            "</span><span>10 reps × " +
            set.weight_kg +
            " kg",
        ),
      );
  });
});

test("evolução separa exercícios, mantém sessões no mesmo dia, drops, carga zero e sem carga", () => {
  const { exerciseProgress } = loadTs("src/lib/student/exerciseProgress.ts");
  const set = {
    exercise_id: "a",
    exercise: { name_pt: "A" },
    set_number: 1,
    completed: true,
    reps_done: 10,
    weight_kg: 0,
  };
  const row = {
    completedDay: "2027-01-01",
    completed_at: "2027-01-01T12:00:00Z",
    sets: [
      set,
      { ...set, exercise_id: "b", exercise: { name_pt: "B" }, weight_kg: null },
    ],
  };
  const [a, b] = exerciseProgress(
    [
      {
        ...row,
        completed_at: "2027-01-01T13:00:00Z",
        sets: [
          {
            ...set,
            weight_kg: 12.5,
            drop_steps: [{ weight_kg: 8, reps_done: 4 }],
          },
          { ...set, completed: false },
        ],
      },
      row,
    ],
    "pt-BR",
  );
  assert.deepEqual(
    a.sessions.map((p) => [p.session, p.kg, p.reps]),
    [
      [1, 0, 10],
      [2, 12.5, 14],
    ],
  );
  assert.deepEqual(
    a.sets.map((p) => p.kg),
    [0, 12.5, 8],
  );
  assert.equal(b.sessions[0].kg, null);
});
