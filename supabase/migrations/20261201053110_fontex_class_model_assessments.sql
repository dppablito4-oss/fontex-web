begin;

alter table fontex_assessments.forms drop constraint forms_kind_check;
alter table fontex_assessments.forms add constraint forms_kind_check check (kind in ('survey', 'pretest', 'posttest'));
alter table fontex_assessments.answers add column duration_ms integer check (duration_ms between 0 and 86400000);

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
     or p_kind is null or p_kind not in ('survey', 'pretest', 'posttest')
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
  if (p_kind = 'posttest' and p_code_count <> 0)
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
    if (item_kind = 'text' and jsonb_array_length(item_options) <> 0)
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

create or replace function fontex_assessments.result_score(p_form uuid, p_code text) returns integer
language sql stable set search_path = '' as $$
  select count(*) filter (where a.answer = q.correct_option)::integer
  from fontex_assessments.questions q
  left join fontex_assessments.answers a on a.form_id = q.form_id and a.position = q.position and a.code = p_code
  where q.form_id = p_form
  having count(q.correct_option) > 0;
$$;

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
          'durations_ms', results.durations_ms
        ) order by c.code), '[]'::jsonb)
        from fontex_assessments.codes c
        left join fontex_assessments.submissions s using (form_id, code)
        left join lateral (
          select count(*) filter (where a.answer = q.correct_option) as correct,
            jsonb_agg(a.duration_ms order by q.position) as durations_ms
          from fontex_assessments.questions q
          left join fontex_assessments.answers a on a.form_id = q.form_id and a.position = q.position and a.code = s.code
          where q.form_id = f.id and s.code is not null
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
    if target.kind = 'survey' or jsonb_typeof(p_durations_ms) is distinct from 'array'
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

-- Old browser clients and surveys retain their submission contract.
create or replace function fontex_assessments.submit_for_browser(
  p_token uuid, p_browser uuid, p_name text, p_question_version integer, p_answers jsonb
) returns text language sql set search_path = '' as $$
  select fontex_assessments.submit_for_browser(p_token, p_browser, p_name, p_question_version, p_answers, null);
$$;

create function public.submit_timed_browser_assessment(
  p_token uuid, p_browser uuid, p_name text, p_question_version integer, p_answers jsonb, p_durations_ms jsonb
) returns text language sql set search_path = '' as $$
  select fontex_assessments.submit_for_browser(p_token, p_browser, p_name, p_question_version, p_answers, coalesce(p_durations_ms, 'null'::jsonb));
$$;

revoke all on function fontex_assessments.submit_for_browser(uuid, uuid, text, integer, jsonb, jsonb),
  public.submit_timed_browser_assessment(uuid, uuid, text, integer, jsonb, jsonb) from public, anon, authenticated;
grant execute on function fontex_assessments.submit_for_browser(uuid, uuid, text, integer, jsonb, jsonb),
  public.submit_timed_browser_assessment(uuid, uuid, text, integer, jsonb, jsonb) to anon, authenticated;

-- The answer keys remain behind the same administrator + MFA check as existing templates.
create function fontex_assessments.class_assessment_template(p_topic text, p_phase text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare topic_title text;
begin
  perform fontex_ai.require_admin();
  topic_title := case p_topic
    when 'cilindro' then 'Volumen y capacidad del cilindro'
    when 'cuadraticas' then 'Raíces de una ecuación cuadrática'
    when 'porcentajes' then 'Porcentajes y descuentos'
    when 'datos' then 'Media, mediana y valores extremos'
  end;
  if topic_title is null or p_phase is null or p_phase not in ('pretest', 'posttest') then
    raise exception 'assessment_invalid_template' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'title', (case p_phase when 'pretest' then 'Pretest' else 'Postest' end) || ' · ' || topic_title,
    'kind', p_phase,
    'description', (case p_phase when 'pretest' then 'Responde antes de la clase.' else 'Responde después de la clase.' end)
      || ' Lee cada situación y elige la mejor alternativa. Puedes hacer tus cálculos en papel.',
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'prompt', prompt, 'kind', 'choice', 'options', options, 'correct_option', options[correct]
      ) order by position)
      from (values
        ('cilindro', 'pretest', 1, 'Una lata tiene diámetro interior de 8 cm. ¿Qué radio debes usar en V = πr²h?', array['8 cm', '4 cm', '16 cm', '2 cm'], 2),
        ('cilindro', 'pretest', 2, 'Un cilindro tiene radio de 3 cm y altura de 5 cm. ¿Cuál es su volumen exacto?', array['15π cm³', '30π cm³', '75π cm³', '45π cm³'], 4),
        ('cilindro', 'pretest', 3, 'La altura queda fija y el radio del cilindro se duplica. ¿Cómo cambia el volumen y por qué?', array['Se cuadruplica porque el radio está al cuadrado.', 'Se duplica porque el radio es una longitud.', 'Se multiplica por ocho porque el sólido es 3D.', 'Queda igual porque la altura no cambia.'], 1),
        ('cilindro', 'pretest', 4, 'Para investigar cómo influye el radio en el volumen, ¿qué comparación elegirías?', array['Cambiar el radio y la altura a la vez.', 'Mantener el radio y cambiar la altura.', 'Mantener la altura y comparar dos radios.', 'Cambiar el zoom y conservar las dimensiones.'], 3),
        ('cilindro', 'pretest', 5, 'Un cilindro ideal de radio 3 cm y altura 7 cm tiene volumen de 63π cm³. Usa π ≈ 3,14. ¿Puede contener 200 mL?', array['Sí, porque 63π cm³ son 200 mL exactos.', 'Sí, porque 63 × 3,14 ≈ 203,82 mL.', 'No, porque 1 cm³ equivale a 10 mL.', 'No, porque 63 × 3,14 ≈ 197,82 mL.'], 4),
        ('cilindro', 'pretest', 6, 'Dos recipientes tienen la misma altura y sus radios miden 2 y 6 cm. ¿Cuántas veces la capacidad del pequeño tiene el grande?', array['Tres', 'Nueve', 'Seis', 'Veintisiete'], 2),
        ('cilindro', 'posttest', 1, 'Un vaso cilíndrico tiene diámetro interior de 10 cm. ¿Qué radio debes usar en V = πr²h?', array['20 cm', '10 cm', '5 cm', '2,5 cm'], 3),
        ('cilindro', 'posttest', 2, 'Un cilindro tiene radio de 4 cm y altura de 3 cm. ¿Cuál es su volumen exacto?', array['48π cm³', '12π cm³', '36π cm³', '24π cm³'], 1),
        ('cilindro', 'posttest', 3, 'La altura queda fija y el radio del cilindro se reduce a la mitad. ¿Cómo cambia el volumen y por qué?', array['Queda la mitad porque el radio es una longitud.', 'Queda la octava parte porque el sólido es 3D.', 'Queda la cuarta parte porque (r/2)² = r²/4.', 'Queda igual porque la altura no cambia.'], 3),
        ('cilindro', 'posttest', 4, 'La clase quiere verificar que una variación de volumen se debe al radio. ¿Qué par de medidas debe probar?', array['r = 2 y h = 5 frente a r = 4 y h = 10', 'r = 3 y h = 5 frente a r = 5 y h = 5', 'r = 3 y h = 5 frente a r = 3 y h = 8', 'r = 4 y h = 4 en ambas pruebas'], 2),
        ('cilindro', 'posttest', 5, 'Un cilindro ideal de radio 4 cm y altura 8 cm tiene volumen de 128π cm³. Usa π ≈ 3,14. ¿Puede contener 400 mL?', array['No, porque 128 cm³ son menos de 400 mL.', 'Sí, porque 128 × 3,14 ≈ 401,92 mL.', 'Sí, porque 128π cm³ son 400 mL exactos.', 'No, porque 128 × 3,14 ≈ 398,08 mL.'], 2),
        ('cilindro', 'posttest', 6, 'Dos recipientes tienen la misma altura y sus radios miden 3 y 12 cm. ¿Cuántas veces la capacidad del pequeño tiene el grande?', array['Cuatro', 'Ocho', 'Doce', 'Dieciséis'], 4),
        ('cuadraticas', 'pretest', 1, '¿Qué significa que x = 2 sea una raíz de f(x)?', array['f(2) = 0', 'f(0) = 2', 'f(2) = 2', 'La pendiente en x = 2 es siempre cero.'], 1),
        ('cuadraticas', 'pretest', 2, '¿Cómo se factoriza x² − 5x + 6?', array['(x + 2)(x + 3)', '(x − 1)(x − 6)', '(x − 2)(x − 3)', '(x + 2)(x − 3)'], 3),
        ('cuadraticas', 'pretest', 3, '¿Cuáles son las raíces de (x − 4)(x + 1) = 0?', array['−4 y 1', '4 y −1', '4 y 1', '−4 y −1'], 2),
        ('cuadraticas', 'pretest', 4, 'Una parábola corta al eje x en (1, 0) y (5, 0). ¿Cuál es el par de raíces?', array['0 y 0', '−1 y −5', '1 y 4', '1 y 5'], 4),
        ('cuadraticas', 'pretest', 5, 'Para verificar que 3 resuelve x² − 6x + 9 = 0, ¿qué cálculo corresponde?', array['3² − 6(3) + 9 = 0', '3² − 6 + 9 = 0', '3² + 6(3) + 9 = 0', '3² − 6(3) = 0'], 1),
        ('cuadraticas', 'pretest', 6, 'Un objeto toca el suelo cuando h(t) = −(t + 1)(t − 4) vale cero. Si t ≥ 0, ¿cuándo toca el suelo?', array['−1 s', '1 s', '4 s', '5 s'], 3),
        ('cuadraticas', 'posttest', 1, 'La función g cumple g(−3) = 0. ¿Qué puedes afirmar?', array['Corta el eje y en −3.', 'Su vértice tiene altura −3.', 'Su pendiente siempre es −3.', '−3 es una raíz.'], 4),
        ('cuadraticas', 'posttest', 2, '¿Cómo se factoriza x² − 7x + 12?', array['(x − 2)(x − 6)', '(x − 3)(x − 4)', '(x + 3)(x + 4)', '(x + 3)(x − 4)'], 2),
        ('cuadraticas', 'posttest', 3, '¿Cuáles son las raíces de (x + 2)(x − 5) = 0?', array['−2 y 5', '2 y −5', '2 y 5', '−2 y −5'], 1),
        ('cuadraticas', 'posttest', 4, 'Una parábola corta al eje x en (−2, 0) y (3, 0). ¿Cuál es el par de raíces?', array['2 y 3', '−2 y −3', '−2 y 3', '0 y 0'], 3),
        ('cuadraticas', 'posttest', 5, 'Para verificar que 4 resuelve x² − 8x + 16 = 0, ¿qué cálculo corresponde?', array['4² − 8 + 16 = 0', '4² − 8(4) + 16 = 0', '4² + 8(4) + 16 = 0', '4² − 8(4) = 0'], 2),
        ('cuadraticas', 'posttest', 6, 'Una pelota toca el suelo cuando h(t) = −(t + 2)(t − 6) vale cero. Si t ≥ 0, ¿cuándo toca el suelo?', array['−2 s', '2 s', '8 s', '6 s'], 4),
        ('porcentajes', 'pretest', 1, '¿Qué fracción equivale al 25 %?', array['1/5', '1/4', '1/2', '3/4'], 2),
        ('porcentajes', 'pretest', 2, 'Un polo cuesta S/ 80 y tiene un 25 % de descuento. ¿Cuánto se descuenta?', array['S/ 25', 'S/ 60', 'S/ 20', 'S/ 55'], 3),
        ('porcentajes', 'pretest', 3, 'Un par de zapatos cuesta S/ 120 y tiene 20 % de descuento. ¿Cuál es el precio final?', array['S/ 24', 'S/ 100', 'S/ 144', 'S/ 96'], 4),
        ('porcentajes', 'pretest', 4, 'Si una tienda anuncia 15 % de descuento, ¿por qué número multiplicas el precio para hallar lo que pagas?', array['0,85', '0,15', '1,15', '0,95'], 1),
        ('porcentajes', 'pretest', 5, 'Un cuaderno baja de S/ 50 a S/ 40. ¿Qué porcentaje del precio original se descontó?', array['10 %', '20 %', '25 %', '80 %'], 2),
        ('porcentajes', 'pretest', 6, 'Un artículo de S/ 100 recibe 20 % de descuento y luego 10 % sobre el nuevo precio. ¿Cuánto pagas?', array['S/ 70', 'S/ 80', 'S/ 72', 'S/ 90'], 3),
        ('porcentajes', 'posttest', 1, '¿Qué fracción equivale al 75 %?', array['3/4', '1/4', '3/5', '1/2'], 1),
        ('porcentajes', 'posttest', 2, 'Una mochila cuesta S/ 150 y tiene un 20 % de descuento. ¿Cuánto se descuenta?', array['S/ 20', 'S/ 130', 'S/ 120', 'S/ 30'], 4),
        ('porcentajes', 'posttest', 3, 'Una casaca cuesta S/ 160 y tiene 25 % de descuento. ¿Cuál es el precio final?', array['S/ 40', 'S/ 120', 'S/ 135', 'S/ 200'], 2),
        ('porcentajes', 'posttest', 4, 'Si una tienda anuncia 35 % de descuento, ¿por qué número multiplicas el precio para hallar lo que pagas?', array['0,35', '1,35', '0,65', '0,75'], 3),
        ('porcentajes', 'posttest', 5, 'Una regla baja de S/ 40 a S/ 30. ¿Qué porcentaje del precio original se descontó?', array['25 %', '10 %', '33,3 %', '75 %'], 1),
        ('porcentajes', 'posttest', 6, 'Un artículo de S/ 200 recibe 10 % de descuento y luego 20 % sobre el nuevo precio. ¿Cuánto pagas?', array['S/ 140', 'S/ 160', 'S/ 180', 'S/ 144'], 4),
        ('datos', 'pretest', 1, '¿Cuál es la media de 1, 2, 2, 4 y 6?', array['2', '2,5', '3', '4'], 3),
        ('datos', 'pretest', 2, '¿Cuál es la mediana de 8, 2, 5, 2 y 4?', array['2', '5', '6', '4'], 4),
        ('datos', 'pretest', 3, '¿Cuál es la moda de 1, 3, 4, 4 y 8?', array['3', '4', '8', 'No hay moda.'], 2),
        ('datos', 'pretest', 4, 'En 1, 2, 2, 4 y 6 cambias el 6 por 11. ¿Cómo cambian la media y la mediana?', array['La media sube de 3 a 4 y la mediana sigue en 2.', 'Las dos suben en 1.', 'La media sigue en 3 y la mediana sube a 4.', 'Las dos siguen igual.'], 1),
        ('datos', 'pretest', 5, 'Hay cinco tiempos de viaje en minutos: 8, 9, 9, 10 y 44. ¿Qué medida representa mejor un tiempo típico y por qué?', array['La media de 16, porque hay cinco datos.', 'El máximo de 44, porque representa la mayor demora.', 'La mediana de 9, porque el viaje de 44 min no la desplaza.', 'El mínimo de 8, porque todos los demás llegan después.'], 3),
        ('datos', 'pretest', 6, '¿Cuál es la mediana de 2, 4, 8 y 10?', array['4', '6', '8', '10'], 2),
        ('datos', 'posttest', 1, '¿Cuál es la media de 2, 3, 3, 5 y 7?', array['5', '3', '3,5', '4'], 4),
        ('datos', 'posttest', 2, '¿Cuál es la mediana de 10, 3, 6, 3 y 5?', array['5', '6', '7', '3'], 1),
        ('datos', 'posttest', 3, '¿Cuál es la moda de 2, 3, 5, 5 y 9?', array['3', 'No hay moda.', '5', '9'], 3),
        ('datos', 'posttest', 4, 'En 2, 3, 3, 5 y 7 cambias el 7 por 12. ¿Cómo cambian la media y la mediana?', array['Las dos suben en 1.', 'La media sube de 4 a 5 y la mediana sigue en 3.', 'La media sigue en 4 y la mediana sube a 5.', 'Las dos siguen igual.'], 2),
        ('datos', 'posttest', 5, 'Se registran cinco esperas en minutos: 10, 11, 11, 12 y 56. ¿Qué medida representa mejor una espera típica y por qué?', array['La mediana de 11, porque el valor extremo no la desplaza.', 'La media de 20, porque hay cinco datos.', 'El máximo de 56, porque abarca todas las esperas.', 'El mínimo de 10, porque ocurrió primero.'], 1),
        ('datos', 'posttest', 6, '¿Cuál es la mediana de 3, 5, 11 y 13?', array['5', '11', '13', '8'], 4)
      ) as items(topic, phase, position, prompt, options, correct)
      where topic = p_topic and phase = p_phase
    )
  );
end;
$$;

create function public.admin_get_class_assessment(p_topic text, p_phase text) returns jsonb
language sql stable set search_path = '' as $$
  select fontex_assessments.class_assessment_template(p_topic, p_phase);
$$;

revoke all on function fontex_assessments.class_assessment_template(text, text),
  public.admin_get_class_assessment(text, text) from public, anon, authenticated;
grant execute on function fontex_assessments.class_assessment_template(text, text),
  public.admin_get_class_assessment(text, text) to authenticated;

-- Allow the public QR flow through PostgREST while retaining the form token
-- and active owner checks inside the assessment RPC.
create or replace function fontex_beta.check_request() returns void
language plpgsql security definer set search_path = '' as $$
declare path text := ltrim(coalesce(current_setting('request.path', true), ''), '/');
begin
  if path in ('rpc/get_public_assessment', 'rpc/submit_public_assessment',
              'rpc/get_browser_assessment', 'rpc/submit_browser_assessment',
              'rpc/submit_timed_browser_assessment') then return; end if;
  perform fontex_beta.check_request_before_assessments();
end;
$$;

notify pgrst, 'reload schema';
commit;
