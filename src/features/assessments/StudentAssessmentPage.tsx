import { Check, CircleX } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { AssessmentDiagnosticLevel, AssessmentScore } from "./AssessmentScore";
import { AssessmentQuestionField } from "./AssessmentQuestionField";
import { TimedAssessment } from "./TimedAssessment";
import { clearAssessmentDraft } from "./timed-assessment-draft";
import { AssessmentTimer } from "./AssessmentTimer";
import { assessmentSections, universityTechnicalCount } from "./assessment-score";
import {
  assessmentKindLabel, type BrowserAssessment, loadBrowserAssessment, type StudentAnswer,
  submitBrowserAssessment, validAssessmentToken,
} from "./service";

async function storedValue(key: string, valid: (value: string) => boolean, create: () => string) {
  function getOrCreate() {
    try {
      const previous = localStorage.getItem(key);
      if (previous && valid(previous)) return previous;
      const value = create();
      localStorage.setItem(key, value);
      return value;
    } catch {
      throw Error("Permite que este navegador guarde datos del sitio para poder responder.");
    }
  }
  // Two tabs must share the same identity and start time.
  return navigator.locks ? navigator.locks.request(key, getOrCreate) : getOrCreate();
}

export function StudentAssessmentPage({ token }: { token: string }) {
  const [form, setForm] = useState<BrowserAssessment | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState("");
  const [answers, setAnswers] = useState<Record<number, StudentAnswer>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const browserId = useRef<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    async function load(): Promise<BrowserAssessment> {
      if (!validAssessmentToken(token)) return { state: "closed" };
      const id = await storedValue(`fontex-assessment-browser-v1:${token}`, validAssessmentToken, () => crypto.randomUUID());
      if (!active) return { state: "closed" };
      browserId.current = id;
      const result = await loadBrowserAssessment(token, id);
      if (active && result.state === "open" && result.kind === "pretest" && !result.timed) {
        const start = await storedValue(`fontex-assessment-start-v1:${token}`,
          (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0,
          () => String(Date.now()));
        if (active) setStartedAt(Number(start));
      }
      return result;
    }
    void load().then((result) => {
      if (active) {
        if (result.state === "submitted") clearAssessmentDraft(token);
        setForm(result);
      }
    }).catch((failure: unknown) => {
      if (active) setLoadError(failure instanceof Error ? failure.message : "No se pudo abrir el formulario.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token, attempt]);

  function reload() {
    setLoadError("");
    setLoading(true);
    setAttempt((current) => current + 1);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form?.state !== "open") return;
    const values = form.questions.map((question) => {
      const value = answers[question.position];
      return typeof value === "string" ? value.trim() : value ?? [];
    });
    const incomplete = values.findIndex((value) => !value.length);
    if (!name.trim() || incomplete !== -1) {
      setError(incomplete === -1 ? "Escribe tu nombre y apellidos." : `Completa la pregunta ${incomplete + 1}.`);
      return;
    }
    void deliver(name.trim(), values);
  }

  async function deliver(student: string, values: StudentAnswer[], durations?: number[]) {
    if (form?.state !== "open" || !browserId.current || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const id = browserId.current;
      const state = await submitBrowserAssessment(token, id, student, form.question_version, values, durations);
      setAnswers({});
      clearAssessmentDraft(token);
      if (state === "changed") {
        setError("Las preguntas se actualizaron. Revisa el formulario y responde la versión nueva.");
        reload();
      } else {
        setForm({ state, title: form.title });
        setName("");
        if (state === "submitted" && form.kind === "diagnostic") {
          reload();
        } else if (state === "submitted" && form.graded) {
          // The receipt is already confirmed. A failed score lookup can be retried by reopening the link.
          void loadBrowserAssessment(token, id).then((receipt) => {
            if (receipt.state === "submitted") setForm(receipt);
          }).catch(() => {});
        }
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo confirmar el envío.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const open = !loading && !loadError && form?.state === "open";
  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2">
        <p className="eyebrow">Fontex {form?.state === "open" ? `· ${assessmentKindLabel[form.kind]}` : ""}</p>
        <h1 className="break-words text-3xl font-semibold">{form?.title ?? "Evaluación"}</h1>
        {open && form.description && <p className="whitespace-pre-wrap text-muted-foreground">{form.description}</p>}
      </header>
      {loading && <p role="status">Cargando evaluación…</p>}
      {loadError && <Card className="space-y-3 p-5">
        <p role="alert">{loadError}</p>
        <Button variant="secondary" onClick={reload}>Reintentar</Button>
      </Card>}
      {!loading && !loadError && form && form.state !== "open" && (
        <Card className="space-y-3 p-6 sm:p-8" role="status">
          {form.state === "submitted" ? <Check className="size-7 text-success" aria-hidden /> : <CircleX className="size-7 text-muted-foreground" aria-hidden />}
          <h2 className="text-xl font-semibold">
            {form.state === "submitted" ? "Gracias por tu participación" : "Gracias por entrar"}
          </h2>
          <p className="text-muted-foreground">
            {form.state === "submitted" ? "Tus respuestas ya están registradas." : "La evaluación cerró o el enlace ya venció."}
          </p>
          {form.state === "submitted" && form.score != null && <AssessmentScore score={form.score} total={form.score_max ?? undefined} />}
          {form.state === "submitted" && form.diagnostic_level != null && <div className="space-y-2">
            <p className="font-semibold">Familiaridad y uso de las TIC</p>
            <AssessmentDiagnosticLevel level={form.diagnostic_level} />
          </div>}
        </Card>
      )}
      {open && form.timed && <>
        {error.startsWith("Las preguntas se actualizaron") && <p role="status" className="text-muted-foreground">{error}</p>}
        <TimedAssessment key={`${token}:${form.question_version}`} token={token} version={form.question_version}
          questions={form.questions} pending={pending} error={error.startsWith("Las preguntas se actualizaron") ? "" : error}
          onSubmit={(student, values, durations) => void deliver(student, values, durations)} />
      </>}
      {open && !form.timed && <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <Card className="space-y-3 p-5">
          <label className="form-field">
            <span>Nombres y apellidos</span>
            <input maxLength={100} autoComplete="name" required disabled={pending} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          {startedAt !== null && <AssessmentTimer startedAt={startedAt} />}
          <p className="text-sm text-muted-foreground">Puedes enviar una sola vez desde este navegador.</p>
        </Card>
        {error && <p className="text-error" role="alert">{error}</p>}
        {form.questions.map((question, index) => <div className="space-y-3" key={question.position}>
          {form.graded && (index === 0 || index === universityTechnicalCount) && <h2 className="text-lg font-semibold">
            {assessmentSections[index === 0 ? 0 : 1]}
          </h2>}
          <AssessmentQuestionField question={question} index={index} answer={answers[question.position]} disabled={pending}
            onAnswer={(value) => setAnswers((current) => ({ ...current, [question.position]: value }))} />
        </div>)}
        <Button disabled={pending} type="submit">{pending ? "Enviando…" : "Enviar respuestas"}</Button>
      </form>}
    </main>
  );
}
