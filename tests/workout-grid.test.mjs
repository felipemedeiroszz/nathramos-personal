import test from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./load-ts.mjs";
const { workoutGrid } = loadTs("src/lib/student/workoutGrid.ts");
const plan = (n, week = 1) => ({
  day: {
    id: String(n),
    week_number: week,
    day_of_week: n,
    order_index: 0,
    name_pt: "Programa",
    workout_exercises: [{ exercise: { primary_muscle: "chest" } }],
  },
  sessionCompletedToday: n === 2,
});
test("grade A–F mantém a ordem semanal mesmo com o treino de hoje primeiro", () => {
  const plans = [3, 4, 5, 6, 1, 2].map((n) => plan(n));
  const [{ cards }] = workoutGrid(plans, "pt-BR");
  assert.equal(cards.map((c) => c.letter).join(""), "ABCDEF");
  assert.equal(cards[2].id, "3");
  assert.equal(cards[1].done, true);
  assert.equal(cards[0].focus, "Peito");
  assert.equal(plans[0].day.id, "3");
});
test("grade usa apenas os dias vinculados, reinicia por semana e mantém foco definido", () => {
  const p = plan(4);
  p.day.focus_pt = "Glúteos";
  const weeks = workoutGrid([plan(2, 2), p], "pt-BR");
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0].cards[0].focus, "Glúteos");
  assert.deepEqual(
    weeks.map((w) => w.cards.map((c) => c.letter)),
    [["A"], ["A"]],
  );
});
