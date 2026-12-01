begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users(id, email, email_confirmed_at) values
  ('ae000000-0000-4000-8000-000000000001', 'comparison-owner@example.invalid', now()),
  ('ae000000-0000-4000-8000-000000000002', 'comparison-other@example.invalid', now());
insert into fontex_ai.admins(user_id) values
  ('ae000000-0000-4000-8000-000000000001'), ('ae000000-0000-4000-8000-000000000002');
insert into fontex_assessments.forms(id, created_by, title, kind, description) values
  ('ae000000-0000-4000-8000-000000000010', 'ae000000-0000-4000-8000-000000000001', 'Grupo A pre', 'pretest', ''),
  ('ae000000-0000-4000-8000-000000000011', 'ae000000-0000-4000-8000-000000000001', 'Grupo A post', 'posttest', ''),
  ('ae000000-0000-4000-8000-000000000012', 'ae000000-0000-4000-8000-000000000001', 'Grupo B post', 'posttest', ''),
  ('ae000000-0000-4000-8000-000000000013', 'ae000000-0000-4000-8000-000000000002', 'Otro pre', 'pretest', '');

set local role anon;
select extensions.is(public.get_release_contract(), 'closed-beta-v4', 'old canvas contract remains available');
select extensions.is(public.get_release_contract('assessments'), 'assessments-v1', 'anonymous release probe sees both capabilities');
select extensions.is(public.get_release_contract('unknown'), null, 'unknown contract has no version');
select extensions.ok(not has_function_privilege('anon', 'public.admin_assessment_pair(uuid,uuid,boolean)', 'execute'),
  'anonymous callers cannot access pairing');
select extensions.ok(not has_table_privilege('authenticated', 'fontex_assessments.comparison_pairs', 'select'),
  'authenticated callers cannot read the private table directly');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ae000000-0000-4000-8000-000000000001","aal":"aal1"}', true);
select extensions.throws_ok($$select public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', null, false)$$,
  '42501', 'admin_mfa_required', 'pairing reads require MFA');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ae000000-0000-4000-8000-000000000001","aal":"aal2"}', true);
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', null, false), null,
  'existing posttests start without an inferred pair');
select extensions.throws_ok($$select public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', 'ae000000-0000-4000-8000-000000000013', true)$$,
  '42501', 'assessment_unavailable', 'another administrator’s pretest cannot be linked');
select extensions.throws_ok($$select public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', 'ae000000-0000-4000-8000-000000000012', true)$$,
  '42501', 'assessment_unavailable', 'only a pretest can be the baseline');
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', 'ae000000-0000-4000-8000-000000000010', true),
  'ae000000-0000-4000-8000-000000000010'::uuid, 'administrator can link owned pretest and posttest');
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', 'ae000000-0000-4000-8000-000000000010', true),
  'ae000000-0000-4000-8000-000000000010'::uuid, 'saving the same pair is idempotent');
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', null, false),
  'ae000000-0000-4000-8000-000000000010'::uuid, 'saved link is returned on reopening');
select extensions.throws_ok($$select public.admin_assessment_pair('ae000000-0000-4000-8000-000000000012', 'ae000000-0000-4000-8000-000000000010', true)$$,
  '23505', null, 'one pretest cannot be reused across posttests');
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', null, true), null, 'administrator can remove only the link');
select extensions.is(public.admin_assessment_pair('ae000000-0000-4000-8000-000000000011', null, false), null, 'posttest remains available after unlinking');

select * from extensions.finish();
rollback;
