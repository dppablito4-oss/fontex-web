begin;
create extension if not exists pgtap with schema extensions;
select extensions.no_plan();

insert into auth.users(id, email, email_confirmed_at) values
  ('ad000000-0000-4000-8000-000000000001', 'model-class-owner@example.invalid', now()),
  ('ad000000-0000-4000-8000-000000000005', 'model-class-other@example.invalid', now());
insert into fontex_ai.admins(user_id) values
  ('ad000000-0000-4000-8000-000000000001'), ('ad000000-0000-4000-8000-000000000005');
select set_config('test.model_form', 'ad000000-0000-4000-8000-000000000002', true);
select set_config('test.model_browser', 'ad000000-0000-4000-8000-000000000003', true);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ad000000-0000-4000-8000-000000000001","aal":"aal1"}', true);
select extensions.throws_ok($$select public.admin_get_class_assessment('cilindro', 'posttest')$$,
  '42501', 'admin_mfa_required', 'class template answer keys require MFA');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ad000000-0000-4000-8000-000000000001","aal":"aal2"}', true);

select extensions.ok(
  (select bool_and(jsonb_array_length(public.admin_get_class_assessment(topic, phase)->'questions') = 6)
   from unnest(array['cilindro','cuadraticas','porcentajes','datos']) as t(topic)
   cross join unnest(array['pretest','posttest']) as p(phase)),
  'four topics have separate pretests and posttests with six questions each');
select set_config('test.model_items', (public.admin_get_class_assessment('cilindro', 'posttest')->'questions')::text, true);
select extensions.is(public.admin_create_assessment(
  current_setting('test.model_form')::uuid, 'Posprueba del cilindro', 'posttest', '',
  current_setting('test.model_items')::jsonb, 0
), current_setting('test.model_form')::uuid, 'admin can publish a graded posttest with six questions');
select set_config('test.model_token', public.admin_get_assessment(current_setting('test.model_form')::uuid)->>'token', true);
select set_config('test.model_answers', (
  select jsonb_agg(item->>'correct_option' order by n)
  from jsonb_array_elements(current_setting('test.model_items')::jsonb) with ordinality q(item,n)
)::text, true);

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.path', '/rpc/submit_timed_browser_assessment', true);
select extensions.lives_ok($$select fontex_beta.check_request()$$, 'anonymous QR submissions pass the pre-request hook');
select extensions.ok(not has_function_privilege('anon', 'public.admin_get_class_assessment(text,text)', 'execute'),
  'anonymous students cannot retrieve the teacher template');
select extensions.ok(not jsonb_path_exists(public.get_browser_assessment(
  current_setting('test.model_token')::uuid, current_setting('test.model_browser')::uuid
), '$.questions[*].correct_option'), 'student payload excludes keys');
select extensions.throws_ok($$select public.submit_timed_browser_assessment(
  current_setting('test.model_token')::uuid, current_setting('test.model_browser')::uuid,
  'Participante de prueba', 1, current_setting('test.model_answers')::jsonb, '[1000,-1,4000,5000,8000,13000]'
)$$, '22023', 'assessment_invalid_durations', 'invalid duration rejects the entire submission');
select extensions.is(public.submit_timed_browser_assessment(
  current_setting('test.model_token')::uuid, current_setting('test.model_browser')::uuid,
  'Participante de prueba', 1, current_setting('test.model_answers')::jsonb, '[1000,2000,4000,5000,8000,13000]'
), 'submitted', 'anonymous browser saves answers and times together');
select extensions.is(public.submit_timed_browser_assessment(
  current_setting('test.model_token')::uuid, current_setting('test.model_browser')::uuid,
  'Participante de prueba', 1, current_setting('test.model_answers')::jsonb, '[2000,2000,4000,5000,8000,13000]'
), 'submitted', 'retry recognizes the existing delivery');
select extensions.is((public.get_browser_assessment(
  current_setting('test.model_token')::uuid, current_setting('test.model_browser')::uuid
)->>'score_max')::integer, 6, 'receipt uses the published denominator');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ad000000-0000-4000-8000-000000000001","aal":"aal2"}', true);
select extensions.is(public.admin_get_assessment(current_setting('test.model_form')::uuid)#>'{codes,0,durations_ms}',
  '[1000,2000,4000,5000,8000,13000]'::jsonb, 'original duration per question persists after retry');
select extensions.is(public.admin_get_assessment(current_setting('test.model_form')::uuid)#>>'{codes,0,score}',
  '6', 'owner sees the correct score');
select extensions.is(public.admin_get_assessment(current_setting('test.model_form')::uuid)#>'{question_results,0}',
  '{"answered":1,"correct":1}'::jsonb, 'owner sees item-level correctness without distributing the key');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"ad000000-0000-4000-8000-000000000005","aal":"aal2"}', true);
select extensions.ok(public.admin_get_assessment(current_setting('test.model_form')::uuid) is null,
  'another administrator cannot access the group times');

select * from extensions.finish();
rollback;
