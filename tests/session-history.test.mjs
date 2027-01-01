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
