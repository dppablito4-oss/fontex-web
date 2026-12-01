import { useState } from "react";
import { Button } from "../../components/ui/button";
import { gradeOutOfTwenty, universityQuestionCount } from "./assessment-score";
import { formatDuration, medianDuration, totalDuration } from "./assessment-time";
import { type AssessmentCode, type AssessmentDetail, type AssessmentSummary, assessmentPageSize, assessmentPair, deliveryDate, getAssessment, listAssessments } from "./service";

function byName(form: AssessmentDetail) {
  const records = new Map<string, AssessmentCode | null>();
  for (const entry of form.codes) {
    if (!entry.submitted_at || !entry.student_name) continue;
    const name = entry.student_name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("es-PE");
    records.set(name, records.has(name) ? null : entry);
  }
  return records;
}

function compare(pre: AssessmentDetail, post: AssessmentDetail) {
  const baseline = byName(pre);
  const followUp = byName(post);
  const scores: { before: number; after: number }[] = [];
  const times: { before: number; after: number }[] = [];
  let matched = 0;
  for (const [name, after] of followUp) {
    const before = baseline.get(name);
    if (!before || !after) continue;
    matched++;
    if (before.score != null && after.score != null) {
      scores.push({
        before: gradeOutOfTwenty(before.score, pre.score_max ?? universityQuestionCount),
        after: gradeOutOfTwenty(after.score, post.score_max ?? universityQuestionCount),
      });
    }
    const first = totalDuration(before.durations_ms);
    const second = totalDuration(after.durations_ms);
    if (first !== null && second !== null) times.push({ before: first, after: second });
  }
  return {
    matched, scores, times,
    preExcluded: pre.codes.filter((entry) => entry.submitted_at).length - matched,
    postExcluded: post.codes.filter((entry) => entry.submitted_at).length - matched,
  };
}

function average(scores: number[]) {
  return (scores.reduce((sum, score) => sum + score, 0) / scores.length).toLocaleString("es-PE", { maximumFractionDigits: 2 }) + "/20";
}

function timeMedian(times: number[]) {
  const median = medianDuration(times.sort((first, second) => first - second));
  return median === null ? "—" : formatDuration(median);
}

export function AssessmentComparison({ posttest }: { posttest: AssessmentDetail }) {
  const [options, setOptions] = useState<AssessmentSummary[] | null>(null);
  const [selected, setSelected] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pretest, setPretest] = useState<AssessmentDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const result = pretest && compare(pretest, posttest);

  async function loadOptions() {
    const choices: AssessmentSummary[] = [];
    for (let offset = 0;; offset += assessmentPageSize) {
      const page = await listAssessments(offset);
      choices.push(...page.forms.filter((form) => form.kind === "pretest"));
      if (!page.hasMore) break;
    }
    setSelected(pretest?.id ?? "");
    setConfirmed(false);
    setOptions(choices);
  }

  async function run(action: () => Promise<void>) {
    setLoading(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo abrir la comparación. Vuelve a intentar.");
    } finally {
      setLoading(false);
    }
  }

  async function openComparison() {
    const id = await assessmentPair(posttest.id);
    if (id) setPretest(await getAssessment(id));
    else await loadOptions();
  }

  async function link() {
    const id = await assessmentPair(posttest.id, { pretest: selected });
    setPretest(null);
    setOptions(null);
    if (id) setPretest(await getAssessment(id));
  }

  async function unlink() {
    await assessmentPair(posttest.id, { pretest: null });
    setPretest(null);
    setOptions(null);
  }

  return <section className="space-y-3 rounded-xl border border-border p-4">
    <h4 className="font-semibold">Comparar antes y después</h4>
    {options === null && (pretest ? <div className="flex flex-wrap items-center gap-2">
      <span>Pretest vinculado: <strong>{pretest.title}</strong></span>
      <Button variant="secondary" size="sm" disabled={loading} onClick={() => void run(loadOptions)}>Cambiar vínculo</Button>
      <Button variant="ghost" size="sm" disabled={loading} onClick={() => void run(unlink)}>Quitar vínculo</Button>
    </div> : <Button variant="secondary" size="sm" disabled={loading} onClick={() => void run(openComparison)}>
      {loading ? "Cargando…" : "Abrir comparación"}
    </Button>)}
    {options !== null && (options.length ? <>
      <label className="form-field"><span>Pretest del mismo grupo y tema</span>
        <select disabled={loading} value={selected} onChange={(event) => {
          setSelected(event.target.value);
          setConfirmed(false);
          setError("");
        }}>
          <option value="">Selecciona un pretest</option>
          {options.map(({ id, title, created_at }) => <option key={id} value={id}>{title} · {deliveryDate(created_at)}</option>)}
        </select>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={confirmed} disabled={!selected || loading} onChange={(event) => setConfirmed(event.target.checked)} />
        Confirmo que ambas pruebas corresponden al mismo grupo y tema.
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" disabled={loading || !selected || !confirmed} onClick={() => void run(link)}>Vincular y comparar</Button>
        <Button variant="ghost" size="sm" disabled={loading} onClick={() => { setOptions(null); setError(""); }}>Cancelar</Button>
      </div>
    </> : <>
      <p className="text-sm text-muted-foreground">Todavía no hay pretest publicados en tu cuenta.</p>
      <Button variant="ghost" size="sm" onClick={() => setOptions(null)}>Volver</Button>
    </>)}
    {error && <p role="alert" className="text-error">{error}</p>}
    {result && options === null && <div className="space-y-2" aria-live="polite">
      <p className="text-sm font-medium">{result.matched === 1 ? "1 participante con entrega en ambas pruebas" : result.matched ? `${result.matched} participantes con entrega en ambas pruebas` : "No se encontraron participantes con entregas en ambas pruebas."}</p>
      <p className="text-sm text-muted-foreground">Coincidencias por nombre completo único. Entregas excluidas por nombre repetido o sin pareja: {result.preExcluded} del pretest y {result.postExcluded} del postest.</p>
      {!!result.scores.length && <p className="text-sm">Nota promedio (n={result.scores.length}) <strong>{average(result.scores.map((score) => score.before))} → {average(result.scores.map((score) => score.after))}</strong></p>}
      {!!result.times.length && <p className="text-sm">Mediana del tiempo total (n={result.times.length}) <strong>{timeMedian(result.times.map((time) => time.before))} → {timeMedian(result.times.map((time) => time.after))}</strong></p>}
    </div>}
  </section>;
}
