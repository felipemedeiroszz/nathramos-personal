import { test } from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./load-ts.mjs";
import { testDatabase } from "./database.mjs";

const itemId = "00000000-0000-4000-8000-000000000071";
const prescription = { sets: 4, reps: "10-12", drop_sets: 2 };
const { workoutPrescriptionSchema } = loadTs("src/schemas/workouts.ts");

test("prescription accepts repetition ranges and validates counts of sets and drops", () => {
  assert.deepEqual(workoutPrescriptionSchema.parse(prescription), prescription);
  for (const patch of [{ sets: 0 }, { sets: 21 }, { sets: 2.5 }, { reps: " " }, { drop_sets: -1 }, { drop_sets: 11 }, { drop_sets: 1.5 }]) {
    assert.equal(workoutPrescriptionSchema.safeParse({ ...prescription, ...patch }).success, false);
  }
});

test("student receives prescribed sets and blank drop stages; logged sets survive prescription changes", () => {
  const { buildWorkoutSets, mergeWorkoutSets } = loadTs("src/lib/live/workout.ts");
  const exercises = [{ id: itemId, ...prescription }];
  const initial = buildWorkoutSets(exercises, []);
  assert.equal(initial[itemId].length, 4);
  assert.deepEqual(initial[itemId][0].drop_steps, [
    { reps_done: "", weight_kg: "" }, { reps_done: "", weight_kg: "" },
  ]);
  const draft = structuredClone(initial);
  draft[itemId][0].drop_steps[0] = { reps_done: "8", weight_kg: "10" };
  assert.deepEqual(mergeWorkoutSets(draft, initial, buildWorkoutSets(exercises, []))[itemId][0].drop_steps, draft[itemId][0].drop_steps);
  const saved = { workout_exercise_id: itemId, set_number: 4, reps_done: 12, weight_kg: 20, completed: true, drop_steps: [{ reps_done: 8, weight_kg: 15 }] };
  const changed = buildWorkoutSets([{ id: itemId, sets: 2, drop_sets: 0 }], [saved]);
  assert.equal(changed[itemId].length, 4);
  assert.equal(changed[itemId][3].logged, true);
  assert.deepEqual(changed[itemId][3].drop_steps, [{ reps_done: "8", weight_kg: "15" }]);
  assert.deepEqual(buildWorkoutSets(exercises, [{ ...saved, set_number: 1, drop_steps: [] }])[itemId][0].drop_steps, []);
});

test("prescription actions authorize before writes, validate creation, and preserve retry IDs", async () => {
  let writes = 0, creates = 0, fail = false, allowed = true;
  const module = loadTs("src/app/actions/workouts.ts", {
    "@/lib/auth/access": { requireRole: async () => ({ userId: "coach" }) },
    "@/lib/auth/platform": {
      requireOwnedKitItem: async () => { if (!allowed) throw Error("Acesso negado"); return { userId: "coach" }; },
      requireOwnedPrescription: async () => ({ userId: "coach" }),
    },
    "@/services/WorkoutService": { WorkoutService: {} },
    "@/services/WorkoutKitService": { WorkoutKitService: {
      setItemPrescription: async (id, input) => { if (fail) throw Error("Falha"); writes++; assert.equal(input.drop_sets, 2); },
      upsertKitItem: async () => { creates++; return { id: itemId }; },
    } },
    "@/services/AuditLogService": { AuditLogService: { log: async () => true } },
    "@/lib/supabase/server": {}, "next/cache": { revalidatePath() {} },
  });
  allowed = false;
  assert.equal((await module.saveKitItemPrescriptionAction(itemId, prescription)).success, false);
  assert.equal(writes, 0);
  allowed = true;
  assert.equal((await module.saveKitItemPrescriptionAction(itemId, prescription)).success, true);
  const input = { kit_id: itemId, exercise_id: itemId, day_of_week: 1, target_reps: 12, target_sets: 4, target_drop_sets: 2 };
  assert.equal((await module.addWorkoutKitItemAction({ ...input, target_sets: 0 })).success, false);
  assert.equal(creates, 0);
  fail = true;
  const partial = await module.addWorkoutKitItemAction(input);
  assert.equal(partial.success, false);
  assert.equal(partial.createdItemId, itemId);
  fail = false;
  assert.equal((await module.saveKitItemPrescriptionAction(partial.createdItemId, prescription)).success, true);
  assert.equal(creates, 1, "retry changes the created item without creating a duplicate");
});

test("canonical prescription saves atomically, survives materialization, and rejects stale edits", async () => {
  const db = await testDatabase();
  try {
    const admin = "81ab4bb4-4bdb-4f9c-be3c-7977e2efe58e";
    const exercise = (await db.query("insert into exercises(name_pt,name_en,primary_muscle,created_by_id) values('Teste','Test','quads',$1) returning id", [admin])).rows[0].id;
    const kit = (await db.query("insert into workout_kits(name_pt,name_en,slug,created_by_id) values('Prescrição','Prescription','full-prescription',$1) returning id", [admin])).rows[0].id;
    const item = (await db.query("insert into workout_kit_items(kit_id,exercise_id,day_of_week,order_index) values($1,$2,1,0) returning id", [kit, exercise])).rows[0].id;
    const initial = (await db.query("select sets,reps,drop_sets from workout_exercises where source_kit_item_id=$1", [item])).rows[0];
    const adapter = { from() {
      let patch;
      const predicates = [];
      const query = {
        update(value) { patch = value; return query; },
        eq(key, value) { predicates.push([key, value]); return query; },
        is(key, value) { predicates.push([key, value]); return query; },
        select() { return query; },
        async maybeSingle() {
          const params = [patch.sets, patch.reps, patch.drop_sets];
          const where = predicates.map(([key, value]) => {
            assert(["source_kit_item_id", "sets", "reps", "drop_sets"].includes(key));
            params.push(value);
            return `${key} is not distinct from $${params.length}`;
          });
          const result = await db.query(`update workout_exercises set sets=$1,reps=$2,drop_sets=$3 where ${where.join(" and ")} returning id,sets,reps,drop_sets`, params);
          return { data: result.rows[0] || null, error: null };
        },
      };
      return query;
    } };
    const { WorkoutKitService: service } = loadTs("src/services/WorkoutKitService.ts", {
      "../lib/supabase/server": { createServiceClientSSR: async () => adapter },
      "./AuditLogService": {}, "./NotificationService": {},
    });
    const saved = await service.setItemPrescription(item, prescription, initial);
    await db.query("update workout_kit_items set order_index=2 where id=$1", [item]);
    const after = (await db.query("select id,sets,reps,drop_sets from workout_exercises where source_kit_item_id=$1", [item])).rows[0];
    assert.deepEqual(after, saved);
    await assert.rejects(service.setItemPrescription(item, { ...prescription, sets: 5 }, initial), /mudou/);
    assert.deepEqual((await db.query("select sets,reps,drop_sets from workout_exercises where source_kit_item_id=$1", [item])).rows[0], prescription);
  } finally { await db.close(); }
});
