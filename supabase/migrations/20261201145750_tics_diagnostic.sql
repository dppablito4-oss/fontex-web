begin;

alter table fontex_assessments.forms drop constraint forms_kind_check;
alter table fontex_assessments.forms add constraint forms_kind_check
  check (kind in ('survey', 'pretest', 'posttest', 'diagnostic'));

create or replace function fontex_assessments.create_form(
  p_request uuid, p_title text, p_kind text, p_description text, p_questions jsonb, p_code_count integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := fontex_ai.require_admin();
  item jsonb;
  item_position integer;
  item_prompt text;
  item_kind text;
  item_options jsonb;
  normalized_options text[];
  correct_option text;
  keyed_count integer;
begin
  if p_request is null or p_title is null or char_length(btrim(p_title, E' \t\r\n')) not between 1 and 120
     or p_kind is null or p_kind not in ('survey', 'pretest', 'posttest', 'diagnostic')
     or p_description is null or char_length(p_description) > 600
     or p_code_count is null or p_code_count not between 0 and 200
     or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'assessment_invalid_form' using errcode = '22023';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 30 or octet_length(p_questions::text) > 200000 then
    raise exception 'assessment_invalid_form' using errcode = '22023';
  end if;

  select count(*) into keyed_count
  from jsonb_array_elements(p_questions) q(value)
  where q.value ? 'correct_option';
  if (p_kind = 'diagnostic' and (p_code_count <> 0 or keyed_count <> 0))
     or (p_kind = 'posttest' and p_code_count <> 0)
     or (keyed_count > 0 and (p_kind = 'survey' or p_code_count <> 0 or keyed_count <> jsonb_array_length(p_questions))) then
    raise exception 'assessment_invalid_form' using errcode = '22023';
  end if;

  insert into fontex_assessments.forms (id, created_by, title, kind, description)
    values (p_request, actor, btrim(p_title, E' \t\r\n'), p_kind, btrim(p_description, E' \t\r\n'))
    on conflict (id) do nothing;
  if not found then
    if exists (select 1 from fontex_assessments.forms where id = p_request and created_by = actor) then
      return p_request;
    end if;
    raise exception 'assessment_unavailable' using errcode = '42501';
  end if;

  for item, item_position in
    select e.value, e.ordinality::integer from jsonb_array_elements(p_questions) with ordinality e
  loop
    item_prompt := btrim(item->>'prompt', E' \t\r\n');
    item_kind := item->>'kind';
    item_options := item->'options';
    if jsonb_typeof(item->'prompt') is distinct from 'string'
       or char_length(item_prompt) not between 1 and 400
       or item_kind is null or item_kind not in ('text', 'choice', 'multiple')
       or jsonb_typeof(item_options) is distinct from 'array' then
      raise exception 'assessment_invalid_question' using errcode = '22023';
    end if;
    if (p_kind = 'diagnostic' and (item_kind <> 'choice' or jsonb_array_length(item_options) <> 5))
       or (item_kind = 'text' and jsonb_array_length(item_options) <> 0)
       or (item_kind <> 'text' and jsonb_array_length(item_options) not between 2 and 8)
       or exists (select 1 from jsonb_array_elements(item_options) o(value) where jsonb_typeof(o.value) <> 'string') then
      raise exception 'assessment_invalid_question' using errcode = '22023';
    end if;
    normalized_options := array(
      select btrim(o.value, E' \t\r\n')
      from jsonb_array_elements_text(item_options) with ordinality o(value, position)
      order by o.position
    );
    if exists (select 1 from unnest(normalized_options) v(option) where char_length(v.option) not between 1 and 180 or v.option ~ E'[\\r\\n]')
       or cardinality(normalized_options) <> (select count(distinct v.option) from unnest(normalized_options) v(option)) then
      raise exception 'assessment_invalid_question' using errcode = '22023';
    end if;
    correct_option := null;
    if keyed_count > 0 then
      correct_option := btrim(item->>'correct_option', E' \t\r\n');
      if item_kind <> 'choice' or jsonb_typeof(item->'correct_option') is distinct from 'string'
         or not (correct_option = any(normalized_options)) then
        raise exception 'assessment_invalid_question' using errcode = '22023';
      end if;
    end if;
    insert into fontex_assessments.questions (form_id, position, prompt, kind, options, correct_option)
      values (p_request, item_position, item_prompt, item_kind, normalized_options, correct_option);
  end loop;

  insert into fontex_assessments.codes (form_id, code)
  select p_request, upper(left(replace(gen_random_uuid()::text, '-', ''), 12))
  from generate_series(1, p_code_count);

  return p_request;
end;
$$;

-- The five options are stored from least to most familiarity or frequency.
create function fontex_assessments.result_diagnostic_level(p_form uuid, p_code text) returns integer
language sql stable set search_path = '' as $$
  select round(avg(array_position(q.options, a.answer)))::integer
  from fontex_assessments.answers a
  join fontex_assessments.questions q using (form_id, position)
  where a.form_id = p_form and a.code = p_code;
$$;

revoke all on function fontex_assessments.result_diagnostic_level(uuid, text) from public, anon, authenticated;

create or replace function fontex_assessments.form_detail(p_form uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := fontex_ai.require_admin();
  score_max integer;
begin
  if not exists (select 1 from fontex_assessments.forms f where f.id = p_form and f.created_by = actor) then
    return null;
  end if;

  select nullif(count(q.correct_option), 0)::integer into score_max
  from fontex_assessments.questions q where q.form_id = p_form;

  return (
    select jsonb_build_object(
      'id', f.id, 'token', f.token, 'title', f.title, 'description', f.description,
      'kind', f.kind, 'is_open', f.is_open, 'created_at', f.created_at,
      'questions', fontex_assessments.read_questions(f.id),
      'graded', score_max is not null, 'score_max', score_max,
      'question_results', case when score_max is not null then (
        select jsonb_agg(jsonb_build_object('correct', results.correct, 'answered', results.answered) order by results.position)
        from (
          select q.position, count(a.answer) as answered,
            count(*) filter (where a.answer = q.correct_option) as correct
          from fontex_assessments.questions q
          left join fontex_assessments.answers a using (form_id, position)
          where q.form_id = p_form
          group by q.position
        ) results
      ) end,
      'codes', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'code', c.code, 'student_name', s.student_name, 'submitted_at', s.submitted_at,
          'score', case when s.code is not null and score_max is not null then results.correct end,
          'diagnostic_level', case when f.kind = 'diagnostic' and s.code is not null
            then fontex_assessments.result_diagnostic_level(f.id, s.code) end,
          'durations_ms', results.durations_ms
        ) order by c.code), '[]'::jsonb)
        from fontex_assessments.codes c
        left join fontex_assessments.submissions s using (form_id, code)
        left join lateral (
          select count(*) filter (where a.answer = q.correct_option) as correct,
            jsonb_agg(a.duration_ms order by q.position) as durations_ms
          from fontex_assessments.questions q
          left join fontex_assessments.answers a on a.form_id = q.form_id and a.position = q.position and a.code = s.code
          where q.form_id = f.id and s.code is not null and f.kind <> 'diagnostic'
        ) results on true
        where c.form_id = f.id
      )
    )
    from fontex_assessments.forms f where f.id = p_form and f.created_by = actor
  );
end;
$$;

create or replace function fontex_assessments.read_for_browser(p_token uuid, p_browser uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  target fontex_assessments.forms;
  receipt_code text;
begin
  if p_browser is null then return jsonb_build_object('state', 'closed'); end if;
  select f.* into target from fontex_assessments.forms f
  where f.token = p_token and fontex_beta.allowed(f.created_by)
    and exists (select 1 from fontex_ai.admins where user_id = f.created_by);
  if not found then return jsonb_build_object('state', 'closed'); end if;
  select s.code into receipt_code
  from fontex_assessments.submissions s where s.form_id = target.id and s.browser_id = p_browser;
  if found then
    return jsonb_build_object('state', 'submitted', 'title', target.title,
      'diagnostic_level', case when target.kind = 'diagnostic'
        then fontex_assessments.result_diagnostic_level(target.id, receipt_code) end,
      'score', fontex_assessments.result_score(target.id, receipt_code),
      'score_max', (select nullif(count(q.correct_option), 0)
                    from fontex_assessments.questions q where q.form_id = target.id));
  end if;
  if not target.is_open then return jsonb_build_object('state', 'closed', 'title', target.title); end if;
  return jsonb_build_object('state', 'open', 'title', target.title, 'kind', target.kind,
    'description', target.description, 'question_version', target.question_version,
    'timed', target.kind in ('pretest', 'posttest'),
    'graded', exists (select 1 from fontex_assessments.questions q where q.form_id = target.id and q.correct_option is not null),
    'questions', fontex_assessments.read_questions(target.id));
end;
$$;

create or replace function fontex_assessments.submit_for_browser(
  p_token uuid, p_browser uuid, p_name text, p_question_version integer, p_answers jsonb, p_durations_ms jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare
  target fontex_assessments.forms;
  student_name text := btrim(p_name, E' \t\r\n');
  receipt_code text;
  item record;
  stored_answer text;
  selected_options text[];
  response_count integer;
begin
  if p_browser is null or student_name is null or char_length(student_name) not between 1 and 100 then
    raise exception 'assessment_invalid_submission' using errcode = '22023';
  end if;
  -- Serialize with question removal and concurrent submissions for the same evaluation.
  select f.* into target from fontex_assessments.forms f
  where f.token = p_token and fontex_beta.allowed(f.created_by)
    and exists (select 1 from fontex_ai.admins where user_id = f.created_by)
  for update;
  if not found then return 'closed'; end if;
  if exists (select 1 from fontex_assessments.submissions s where s.form_id = target.id and s.browser_id = p_browser) then
    return 'submitted';
  end if;
  if not target.is_open then return 'closed'; end if;
  if target.question_version is distinct from p_question_version then return 'changed'; end if;
  if jsonb_typeof(p_answers) is distinct from 'array' or octet_length(p_answers::text) > 190000 then
    raise exception 'assessment_invalid_answers' using errcode = '22023';
  end if;
  select count(*) into response_count from fontex_assessments.questions where form_id = target.id;
  if jsonb_array_length(p_answers) <> response_count then
    raise exception 'assessment_invalid_answers' using errcode = '22023';
  end if;

  if p_durations_ms is not null then
    if target.kind not in ('pretest', 'posttest') or jsonb_typeof(p_durations_ms) is distinct from 'array'
       or octet_length(p_durations_ms::text) > 400 then
      raise exception 'assessment_invalid_durations' using errcode = '22023';
    end if;
    if jsonb_array_length(p_durations_ms) <> response_count or exists (
      select 1 from jsonb_array_elements(p_durations_ms) d(value)
      where jsonb_typeof(d.value) <> 'number' or d.value::text !~ '^[0-9]{1,8}$'
    ) then
      raise exception 'assessment_invalid_durations' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements_text(p_durations_ms) d(value) where d.value::integer > 86400000) then
      raise exception 'assessment_invalid_durations' using errcode = '22023';
    end if;
  end if;

  -- Retain the existing internal receipt key and answer relations for print and export.
  receipt_code := upper(left(replace(gen_random_uuid()::text, '-', ''), 12));
  insert into fontex_assessments.codes (form_id, code) values (target.id, receipt_code);
  insert into fontex_assessments.submissions (form_id, code, request_id, student_name, browser_id)
    values (target.id, receipt_code, p_browser, student_name, p_browser);

  for item in
    select q.*, p_answers->q.answer_index as value, (p_durations_ms->>q.answer_index)::integer as duration_ms
    from (
      select question.*, (row_number() over (order by question.position))::integer - 1 as answer_index
      from fontex_assessments.questions question where question.form_id = target.id
    ) q order by q.position
  loop
    if item.kind = 'multiple' then
      if jsonb_typeof(item.value) is distinct from 'array' then
        raise exception 'assessment_invalid_answers' using errcode = '22023';
      end if;
      if jsonb_array_length(item.value) not between 1 and cardinality(item.options)
         or exists (select 1 from jsonb_array_elements(item.value) a(v) where jsonb_typeof(a.v) <> 'string') then
        raise exception 'assessment_invalid_answers' using errcode = '22023';
      end if;
      selected_options := array(select jsonb_array_elements_text(item.value));
      if exists (select 1 from unnest(selected_options) s(v) where not (s.v = any(item.options)))
         or cardinality(selected_options) <> (select count(distinct s.v) from unnest(selected_options) s(v)) then
        raise exception 'assessment_invalid_answers' using errcode = '22023';
      end if;
      stored_answer := array_to_string(array(
        select o.v from unnest(item.options) with ordinality o(v, n) where o.v = any(selected_options) order by o.n
      ), E'\n');
    else
      stored_answer := btrim(item.value #>> '{}', E' \t\r\n');
      if jsonb_typeof(item.value) is distinct from 'string' or char_length(stored_answer) not between 1 and 800
         or (item.kind = 'choice' and not (stored_answer = any(item.options))) then
        raise exception 'assessment_invalid_answers' using errcode = '22023';
      end if;
    end if;
    insert into fontex_assessments.answers (form_id, code, position, answer, duration_ms)
      values (target.id, receipt_code, item.position, stored_answer, item.duration_ms);
  end loop;
  return 'submitted';
end;
$$;

create or replace function fontex_assessments.delete_question(p_form uuid, p_position integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := fontex_ai.require_admin();
  form_kind text;
begin
  select f.kind into form_kind from fontex_assessments.forms f where f.id = p_form and f.created_by = actor for update;
  if not found then raise exception 'assessment_unavailable' using errcode = '42501'; end if;
  if not exists (select 1 from fontex_assessments.questions q where q.form_id = p_form and q.position = p_position) then
    return;
  end if;
  if (select count(*) from fontex_assessments.questions q where q.form_id = p_form) <= 1 then
    raise exception 'assessment_last_question' using errcode = '22023';
  end if;
  if form_kind = 'diagnostic'
     or exists (select 1 from fontex_assessments.questions q where q.form_id = p_form and q.correct_option is not null) then
    raise exception 'assessment_fixed_grade' using errcode = '22023';
  end if;
  delete from fontex_assessments.questions q where q.form_id = p_form and q.position = p_position;
  update fontex_assessments.forms f set question_version = question_version + 1 where f.id = p_form;
end;
$$;

commit;
