import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentAssessmentPage } from "./StudentAssessmentPage";
import { type BrowserAssessment, loadBrowserAssessment, submitBrowserAssessment } from "./service";

vi.mock("./service", async (importOriginal) => ({
  ...await importOriginal<typeof import("./service")>(),
  loadBrowserAssessment: vi.fn(),
  submitBrowserAssessment: vi.fn(),
}));

const token = "00000000-0000-4000-8000-000000000001";
const startKey = `fontex-assessment-start-v1:${token}`;
const form: BrowserAssessment = {
  state: "open", title: "Pretest universitario de Fontex", kind: "pretest", description: "", question_version: 1, graded: true,
  questions: Array.from({ length: 10 }, (_, index) => ({
    position: index + 1, prompt: `Caso ${index + 1}`, kind: "choice", options: ["Alternativa A", "Alternativa B"],
  })),
};

describe("pretest desde el navegador", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.mocked(loadBrowserAssessment).mockResolvedValue(form);
  });

  it("conserva el identificador y el inicio del cronómetro al recargar", async () => {
    const initial = render(<StudentAssessmentPage token={token} />);
    expect(await screen.findByText("Tiempo transcurrido")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Análisis de situaciones" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Uso educativo" })).toBeInTheDocument();
    const [seenToken, browser] = vi.mocked(loadBrowserAssessment).mock.calls[0]!;
    expect(seenToken).toBe(token);
    expect(localStorage.getItem(startKey)).not.toBeNull();
    // Simula que han pasado al menos dos minutos entre abrir y recargar.
    const started = String(Date.now() - 120_000);
    localStorage.setItem(startKey, started);
    initial.unmount();

    render(<StudentAssessmentPage token={token} />);
    const time = await screen.findByText("2:00");
    expect(time).toHaveAttribute("dateTime", "PT120S");
    expect(localStorage.getItem(startKey)).toBe(started);
    expect(loadBrowserAssessment).toHaveBeenLastCalledWith(token, browser);
  });

  it("registra tiempo por pregunta y recupera el avance del postest", async () => {
    let clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    const posttest = { ...form, kind: "posttest" as const, timed: true, questions: form.questions.slice(0, 2) };
    vi.mocked(loadBrowserAssessment).mockResolvedValue(posttest);
    vi.mocked(submitBrowserAssessment).mockResolvedValue("submitted");

    const first = render(<StudentAssessmentPage token={token} />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Nombres y apellidos" }), { target: { value: "Ana Pérez" } });
    fireEvent.click(screen.getByRole("button", { name: "Empezar evaluación" }));
    expect(screen.getByRole("heading", { name: "Pregunta 1 de 2" })).toBeInTheDocument();
    expect(screen.queryByText("2. Caso 2")).not.toBeInTheDocument();
    clock = 7_000;
    fireEvent.click(screen.getByRole("radio", { name: "Alternativa A" }));
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    clock = 10_000;
    first.unmount();

    clock = 70_000;
    render(<StudentAssessmentPage token={token} />);
    expect(await screen.findByRole("heading", { name: "Pregunta 2 de 2" })).toBeInTheDocument();
    clock = 74_000;
    fireEvent.click(screen.getByRole("radio", { name: "Alternativa B" }));
    vi.mocked(loadBrowserAssessment).mockResolvedValue({ state: "submitted", score: 1, score_max: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Enviar respuestas" }));
    await waitFor(() => expect(submitBrowserAssessment).toHaveBeenCalledWith(
      token, expect.any(String), "Ana Pérez", 1, ["Alternativa A", "Alternativa B"], [7_000, 7_000],
    ));
    expect(await screen.findByText("10/20")).toBeInTheDocument();
  });

  it.each([
    [0, "Inicial", "red"], [3, "Básico", "orange"], [5, "En desarrollo", "yellow"],
    [8, "Competente", "blue"], [10, "Avanzado", "green"],
  ])("muestra el resultado %i y no vuelve a abrir el intento", async (score, level, tone) => {
    vi.mocked(loadBrowserAssessment).mockResolvedValue({ state: "submitted", title: form.title, score });
    render(<StudentAssessmentPage token={token} />);
    await screen.findByText("Tus respuestas ya están registradas.");
    const receipt = screen.getByRole("status");
    expect(within(receipt).getByText(level, { exact: false })).toHaveAttribute("data-tone", tone);
    expect(within(receipt).getByText(`${score * 2}/20`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar respuestas" })).not.toBeInTheDocument();
  });

  it("envía el diagnóstico sin cronómetro y vuelve a mostrar el mismo nivel al recargar", async () => {
    vi.mocked(loadBrowserAssessment).mockResolvedValue({
      ...form, kind: "diagnostic", graded: false, timed: false,
      questions: [{ position: 1, prompt: "¿Con qué frecuencia usas un aula virtual?", kind: "choice",
        options: ["Nunca", "Casi nunca", "A veces", "Con frecuencia", "A diario"] }],
    });
    vi.mocked(submitBrowserAssessment).mockResolvedValue("submitted");
    const first = render(<StudentAssessmentPage token={token} />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Nombres y apellidos" }), { target: { value: "Ana Pérez" } });
    expect(screen.queryByText("Tiempo transcurrido")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Con frecuencia" }));
    vi.mocked(loadBrowserAssessment).mockResolvedValue({ state: "submitted", diagnostic_level: 4 });
    fireEvent.click(screen.getByRole("button", { name: "Enviar respuestas" }));
    expect(await screen.findByText("Nivel 4/5")).toBeInTheDocument();
    expect(submitBrowserAssessment).toHaveBeenCalledWith(token, expect.any(String), "Ana Pérez", 1, ["Con frecuencia"], undefined);
    first.unmount();
    render(<StudentAssessmentPage token={token} />);
    expect(await screen.findByText("Alto", { exact: false })).toHaveAttribute("data-tone", "blue");
    expect(screen.queryByText(/\/20/)).not.toBeInTheDocument();
  });
});
