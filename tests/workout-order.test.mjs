import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { testDatabase } from "./database.mjs";
import { loadTs } from "./load-ts.mjs";
const { moveWorkoutItem } = loadTs("src/lib/workout-order.ts");

test("moving an item recomputes positions after the move without mutating the original list", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(moveWorkoutItem(items, 2, 0), [
    { id: "c", order_index: 1 }, { id: "a", order_index: 2 }, { id: "b", order_index: 3 },
  ]);
  assert.deepEqual(moveWorkoutItem(items, 0, 2).map(item => item.id), ["b", "c", "a"]);
  assert.deepEqual(items.map(item => item.id), ["a", "b", "c"]);
  assert.throws(() => moveWorkoutItem(items, 0, 3));
});

test("chosen insertion and later reordering persist in the student's exercise sequence atomically", async () => {
  const db = await testDatabase();
  try {
    const admin = "81ab4bb4-4bdb-4f9c-be3c-7977e2efe58e";
    const exercise = (await db.query("insert into exercises(name_pt,name_en,primary_muscle) values('Teste ordem','Order test','quads') returning id")).rows[0].id;
    const kit = (await db.query("insert into workout_kits(name_pt,name_en,slug,created_by_id) values('Ordem','Order','ordered-workout',$1) returning id", [admin])).rows[0].id;
    for (const order of [0, 5, 5]) {
      await db.query("insert into workout_kit_items(kit_id,exercise_id,day_of_week,order_index) values($1,$2,1,$3)", [kit, exercise, order]);
    }
    const items = async () => (await db.query("select id,order_index from workout_kit_items where kit_id=$1 order by order_index,id", [kit])).rows;
    const revision = async () => (await db.query("select revision from workout_kits where id=$1", [kit])).rows[0].revision;
    const insert = async (position, version, extra = {}, actor = admin) => (
      await db.query("select * from admin_insert_workout_item($1,$2,$3,$4,$5)", [actor, kit, version, position, {
        exercise_id: exercise, day_of_week: 1, sets: 4, reps: "12", drop_sets: 2, ...extra,
      }])
    ).rows[0];
    const initial = await items();
    const initialRevision = await revision();
    const inserted = await insert(2, initialRevision);
    assert.deepEqual((await items()).map(row => row.id), [initial[0].id, inserted.id, initial[1].id, initial[2].id]);
    assert.deepEqual((await items()).map(row => row.order_index), [1, 2, 3, 4]);
    const prescription = (await db.query("select id,sets,reps,drop_sets from workout_exercises where source_kit_item_id=$1", [inserted.id])).rows[0];
    assert.equal(prescription.sets, 4);
    assert.equal(prescription.reps, "12");
    assert.equal(prescription.drop_sets, 2);

    const beforeFailure = await items();
    await assert.rejects(insert(1, initialRevision), /Recarregue/);
    await assert.rejects(insert(99, await revision()), /Posição/);
    await assert.rejects(insert(1, await revision(), { sets: 0 }), /Prescrição/);
    await assert.rejects(insert(1, await revision(), { exercise_id: "00000000-0000-4000-8000-000000000099" }), /foreign key/);
    assert.deepEqual(await items(), beforeFailure, "failed insert rolls back any position shifts");

    const reordered = moveWorkoutItem(await items(), 1, 0);
    await db.query("select admin_mutate_workout_items($1,$2,$3,'reorder',$4)", [admin, kit, await revision(), reordered]);
    assert.deepEqual((await items()).map(row => row.id), reordered.map(row => row.id));
    const studentExercises = (await db.query("select source_kit_item_id from workout_exercises where source_kit_item_id=any($1::uuid[]) order by order_index,id", [reordered.map(row => row.id)])).rows;
    assert.deepEqual(studentExercises.map(row => row.source_kit_item_id), reordered.map(row => row.id));
    assert.deepEqual((await db.query("select id,sets,reps,drop_sets from workout_exercises where source_kit_item_id=$1", [inserted.id])).rows[0], prescription);

    const first = await insert(1, await revision());
    assert.equal((await items())[0].id, first.id);
    const last = await insert((await items()).length + 1, await revision());
    assert.equal((await items()).at(-1).id, last.id);
    const student = "00000000-0000-4000-8000-000000000081";
    await db.query("insert into auth.users(id,email) values($1,'order-student@example.test')", [student]);
    await assert.rejects(insert(1, await revision(), {}, student), /Acesso negado/);
    assert.equal((await db.query("select has_function_privilege('authenticated','public.admin_insert_workout_item(uuid,uuid,integer,integer,jsonb)','EXECUTE') as allowed")).rows[0].allowed, false);
  } finally { await db.close(); }
});

test("the normal creation action passes the selected position and revision to the atomic insert", async () => {
  let received, legacyWrites = 0;
  const id = "00000000-0000-4000-8000-000000000071";
  const { addWorkoutKitItemAction } = loadTs("src/app/actions/workouts.ts", {
    "@/lib/auth/access": { requireRole: async () => ({ userId: "actor" }) },
    "@/lib/auth/platform": { requireOwnedPrescription: async () => ({ userId: "actor" }) },
    "@/services/WorkoutService": { WorkoutService: {} },
    "@/services/AuditLogService": { AuditLogService: {} },
    "@/services/WorkoutKitService": { WorkoutKitService: {
      insertKitItemAtPosition: async (...args) => { received = args; return { id }; },
      upsertKitItem: async () => { legacyWrites++; },
    } },
    "@/lib/supabase/server": {}, "next/cache": { revalidatePath() {} },
  });
  const result = await addWorkoutKitItemAction({ kit_id: id, exercise_id: id, day_of_week: 1, target_sets: 4, target_reps: 12, target_drop_sets: 2, position: 2, revision: 7 });
  assert.equal(result.success, true);
  assert.deepEqual(received.slice(1), ["actor", 7, 2, { sets: 4, reps: "12", drop_sets: 2 }]);
  assert.equal(legacyWrites, 0);
});

test("admin move buttons and position selector send the new numbered order", async () => {
  let task, received;
  const items = ["a", "b", "c"].map((id, index) => ({
    id, order_index: index + 1, exercise: { name_pt: id, name_en: id },
  }));
  const { AdminKitsClient } = loadTs("src/app/[locale]/admin/kits/treinos/AdminKitsClient.tsx", {
    react: { ...React, useState: initial => [initial, () => {}], useMemo: callback => callback() },
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    "next-intl": { useLocale: () => "pt-BR" },
    "next/dynamic": () => () => null,
    "@/hooks/useAsyncTransition": { useAsyncTransition: () => [false, callback => (task = callback())] },
    "@/app/actions/workouts": { reorderWorkoutKitItemsAction: async (...args) => { received = args; return { success: true }; } },
  });
  const tree = AdminKitsClient({
    locale: "pt-BR", userId: "admin", title: "Kits", subtitle: "Treinos",
    kits: [{ id: "kit", name_pt: "Kit", name_en: "Kit", revision: 7, difficulty: "beginner", items }],
    programOptions: [], exerciseOptions: [], difficultyLabels: {},
  });
  const nodes = [];
  function walk(node) {
    if (!node || typeof node !== "object") return;
    nodes.push(node);
    React.Children.toArray(node.props?.children).forEach(walk);
  }
  walk(tree);
  nodes.filter(node => node.props?.title === "Subir")[1].props.onClick();
  await task;
  assert.deepEqual(received, ["kit", [{ id: "b", order_index: 1 }, { id: "a", order_index: 2 }, { id: "c", order_index: 3 }], 7]);
  nodes.find(node => node.props?.["aria-label"] === "Posição de a").props.onChange({ target: { value: "3" } });
  await task;
  assert.deepEqual(received[1].map(row => row.id), ["b", "c", "a"]);
});
