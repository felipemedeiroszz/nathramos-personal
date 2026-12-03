begin;

-- Insert at a chosen position under the same kit lock used for reordering.
-- Shifting existing items and creating the prescription commit together.
create function public.admin_insert_workout_item(
  p_actor uuid, p_kit uuid, p_revision int, p_position int, p_input jsonb
) returns public.workout_kit_items
language plpgsql security definer set search_path=public as $$
declare
  kit public.workout_kits;
  inserted public.workout_kit_items;
  item_count int;
  program uuid := nullif(p_input->>'program_id','')::uuid;
  exercise uuid := nullif(p_input->>'exercise_id','')::uuid;
begin
  select * into kit from workout_kits where id=p_kit and not is_deleted for update;
  if not found or not exists (
    select 1 from profiles where id=p_actor and not is_deleted
    and (role='admin' or (role='coach' and kit.created_by_id=p_actor))
  ) then raise exception 'Acesso negado'; end if;
  if p_revision is null or p_revision<>kit.revision then
    raise exception 'Kit alterado. Recarregue antes de salvar.';
  end if;
  select count(*) into item_count from workout_kit_items where kit_id=p_kit;
  if p_position is null or p_position<1 or p_position>item_count+1 then
    raise exception 'Posição inválida';
  end if;
  if (program is null) = (exercise is null) then
    raise exception 'Selecione um programa ou exercício';
  end if;
  if program is not null and not exists (
    select 1 from workout_programs p where p.id=program and
    (p.owner_id=p_actor or exists(select 1 from profiles where id=p_actor and role='admin' and not is_deleted))
  ) then raise exception 'Programa indisponível'; end if;
  if exercise is not null and (
    coalesce((p_input->>'sets')::int,0) not between 1 and 20
    or nullif(trim(p_input->>'reps'),'') is null
    or length(p_input->>'reps')>100
    or coalesce((p_input->>'drop_sets')::int,-1) not between 0 and 10
    or coalesce((p_input->>'day_of_week')::int,0) not between 1 and 7
  ) then raise exception 'Prescrição inválida'; end if;
  perform set_config('app.prescription_actor',p_actor::text,true);
  -- Normalize older zero-based, sparse or duplicate positions as well.
  with ranked as (
    select id,row_number() over(order by order_index,id)::int as position
    from workout_kit_items where kit_id=p_kit
  )
  update workout_kit_items target
  set order_index=ranked.position + case when ranked.position>=p_position then 1 else 0 end
  from ranked where target.id=ranked.id;

  insert into workout_kit_items(kit_id,program_id,exercise_id,category_label,day_of_week,order_index)
  values(p_kit,program,exercise,nullif(p_input->>'category_label',''),
    case when program is null then (p_input->>'day_of_week')::int else null end,p_position)
  returning * into inserted;
  if exercise is not null then
    update workout_exercises set sets=(p_input->>'sets')::int,
      reps=p_input->>'reps',drop_sets=(p_input->>'drop_sets')::int
    where source_kit_item_id=inserted.id;
    if not found then raise exception 'Prescrição indisponível'; end if;
  end if;
  return inserted;
end $$;
revoke all on function public.admin_insert_workout_item(uuid,uuid,int,int,jsonb) from public,anon,authenticated;
grant execute on function public.admin_insert_workout_item(uuid,uuid,int,int,jsonb) to service_role;

commit;
