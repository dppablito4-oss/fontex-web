begin;

-- Abort promptly if foreign-key locks cannot be acquired while assessments are active.
set local lock_timeout = '2s';
set local statement_timeout = '15s';

-- Pair existing assessments on demand. Existing forms and deliveries are left in place.
create table fontex_assessments.comparison_pairs (
  posttest_id uuid primary key references fontex_assessments.forms(id) on delete cascade,
  pretest_id uuid not null unique references fontex_assessments.forms(id) on delete cascade,
  check (posttest_id <> pretest_id)
);
alter table fontex_assessments.comparison_pairs enable row level security;
revoke all on table fontex_assessments.comparison_pairs from public, anon, authenticated;

create function fontex_assessments.comparison_pair(p_posttest uuid, p_pretest uuid, p_save boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := fontex_ai.require_admin();
begin
  if not exists (
    select 1 from fontex_assessments.forms f
    where f.id = p_posttest and f.created_by = actor and f.kind = 'posttest'
  ) then
    raise exception 'assessment_unavailable' using errcode = '42501';
  end if;

  if p_save is not true then
    return (select p.pretest_id from fontex_assessments.comparison_pairs p where p.posttest_id = p_posttest);
  end if;

  if p_pretest is null then
    delete from fontex_assessments.comparison_pairs where posttest_id = p_posttest;
    return null;
  end if;

  if not exists (
    select 1 from fontex_assessments.forms f
    where f.id = p_pretest and f.created_by = actor and f.kind = 'pretest'
  ) then
    raise exception 'assessment_unavailable' using errcode = '42501';
  end if;

  insert into fontex_assessments.comparison_pairs as pairs (posttest_id, pretest_id)
    values (p_posttest, p_pretest)
    on conflict (posttest_id) do update set pretest_id = excluded.pretest_id
      where pairs.pretest_id is distinct from excluded.pretest_id;
  return p_pretest;
end;
$$;

create function public.admin_assessment_pair(p_posttest uuid, p_pretest uuid, p_save boolean)
returns uuid language sql security invoker set search_path = '' as $$
  select fontex_assessments.comparison_pair(p_posttest, p_pretest, p_save);
$$;
revoke all on function fontex_assessments.comparison_pair(uuid, uuid, boolean),
  public.admin_assessment_pair(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function fontex_assessments.comparison_pair(uuid, uuid, boolean),
  public.admin_assessment_pair(uuid, uuid, boolean) to authenticated;

-- The required argument keeps the existing, argument-free canvas contract intact.
-- Both forms use the same read-only release endpoint already permitted by the request hook.
create function public.get_release_contract(p_area text)
returns text language sql stable security invoker set search_path = '' as $$
  select case when p_area = 'assessments'
    and pg_catalog.to_regprocedure('fontex_assessments.result_diagnostic_level(uuid,text)') is not null
    and pg_catalog.to_regclass('fontex_assessments.comparison_pairs') is not null
    and pg_catalog.to_regprocedure('public.admin_assessment_pair(uuid,uuid,boolean)') is not null
    and exists (
      select 1 from pg_catalog.pg_constraint c
      join pg_catalog.pg_class t on t.oid = c.conrelid
      join pg_catalog.pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'fontex_assessments' and t.relname = 'forms'
        and c.conname = 'forms_kind_check' and c.convalidated
        and pg_catalog.strpos(pg_catalog.pg_get_constraintdef(c.oid), '''diagnostic''') > 0
    )
  then 'assessments-v1' end;
$$;
revoke all on function public.get_release_contract(text) from public, anon, authenticated;
grant execute on function public.get_release_contract(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
