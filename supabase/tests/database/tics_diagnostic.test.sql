begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users (id, email, email_confirmed_at) values
  ('af000000-0000-4000-8000-000000000001', 'tics-diagnostic-owner@example.invalid', now());
insert into fontex_ai.admins (user_id) values ('af000000-0000-4000-8000-000000000001');
select set_config('test.diagnostic_form', 'af000000-0000-4000-8000-000000000002', true);
select set_config('test.diagnostic_browser', 'af000000-0000-4000-8000-000000000003', true);
select set_config('test.diagnostic_items', '[
  {"kind":"choice","prompt":"¿Qué tan familiarizado estás?","options":["Nada","Poco","Algo","Bastante","Mucho"]},
  {"kind":"choice","prompt":"¿Con qué frecuencia lo usas?","options":["Nunca","Rara vez","Semanalmente","A menudo","A diario"]}
]', true);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"af000000-0000-4000-8000-000000000001","aal":"aal2"}', true);
select extensions.throws_ok($$select public.admin_create_assessment(
  gen_random_uuid(), 'Inválida', 'diagnostic', '', current_setting('test.diagnostic_items')::jsonb #- '{0,options,4}', 0
)$$, '22023', 'assessment_invalid_question', 'every scale must have exactly five options');
select extensions.throws_ok($$select public.admin_create_assessment(
  gen_random_uuid(), 'Inválida', 'diagnostic', '', jsonb_set(current_setting('test.diagnostic_items')::jsonb, '{0,correct_option}', '"Mucho"'), 0
)$$, '22023', 'assessment_invalid_form', 'diagnostics cannot have correct answers');
select extensions.is(public.admin_create_assessment(
  current_setting('test.diagnostic_form')::uuid, 'Diagnóstico de TIC', 'diagnostic', '',
  current_setting('test.diagnostic_items')::jsonb, 0
), current_setting('test.diagnostic_form')::uuid, 'the administrator can publish an unkeyed diagnostic');
select set_config('test.diagnostic_token', public.admin_get_assessment(current_setting('test.diagnostic_form')::uuid)->>'token', true);
select extensions.throws_ok($$select public.admin_delete_assessment_question(current_setting('test.diagnostic_form')::uuid, 1)$$,
  '22023', 'assessment_fixed_grade', 'published scales are consistent across deliveries');

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select extensions.is(public.get_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, current_setting('test.diagnostic_browser')::uuid
)->>'timed', 'false', 'a diagnostic opens without timing');
select extensions.throws_ok($$select public.submit_timed_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, current_setting('test.diagnostic_browser')::uuid,
  'Participante de prueba', 1, '["Poco","Semanalmente"]', '[1000,2000]'
)$$, '22023', 'assessment_invalid_durations', 'timings are rejected');
select extensions.is(public.submit_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, current_setting('test.diagnostic_browser')::uuid,
  'Participante de prueba', 1, '["Poco","Semanalmente"]'
), 'submitted', 'a browser can send mixed familiarity and frequency responses');
select extensions.is(public.submit_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, current_setting('test.diagnostic_browser')::uuid,
  'Reintento', 1, '["Mucho","A diario"]'
), 'submitted', 'a replay preserves the original delivery');
select extensions.is(public.get_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, current_setting('test.diagnostic_browser')::uuid
)->>'diagnostic_level', '3', 'the browser receipt rounds the mean of 2 and 3 up to level 3');
select extensions.is(public.get_browser_assessment(
  current_setting('test.diagnostic_token')::uuid, gen_random_uuid()
)->>'diagnostic_level', null, 'a different browser sees no diagnostic result');
select extensions.ok(not has_function_privilege('anon', 'fontex_assessments.result_diagnostic_level(uuid,text)', 'execute'),
  'students can only see their result through the browser receipt');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"af000000-0000-4000-8000-000000000001","aal":"aal2"}', true);
select extensions.is(public.admin_get_assessment(current_setting('test.diagnostic_form')::uuid)#>>'{codes,0,diagnostic_level}',
  '3', 'the administrator sees the same level in the report');
select extensions.is(public.admin_get_assessment(current_setting('test.diagnostic_form')::uuid)#>>'{codes,0,score}',
  null, 'the report includes no correctness score');

select * from extensions.finish();
rollback;
