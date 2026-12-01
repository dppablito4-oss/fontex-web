import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AssessmentComparison } from "./AssessmentComparison";
import { type AssessmentDetail, assessmentPair, getAssessment, listAssessments } from "./service";

vi.mock("./service", async (importOriginal) => ({
  ...await importOriginal<typeof import("./service")>(),
  assessmentPair: vi.fn(),
  getAssessment: vi.fn(),
  listAssessments: vi.fn(),
}));

const date = "2026-12-01T16:00:00Z";
const post: AssessmentDetail = {
  id: "post", token: "token", kind: "posttest", title: "Cilindro · Grupo A · Postest",
  is_open: false, description: "", created_at: date, questions: [], graded: true, score_max: 6,
  codes: [{ code: "1", student_name: "Ana Ramos", submitted_at: date, score: 6 },
    { code: "2", student_name: "José Paz", submitted_at: date, score: 5 }],
};
const pre: AssessmentDetail = {
  ...post, id: "pre", title: "Cilindro · Grupo A · Pretest", kind: "pretest",
  codes: [{ code: "3", student_name: "Ana Ramos", submitted_at: date, score: 3 },
    { code: "4", student_name: "José Paz", submitted_at: date, score: 3 },
    { code: "5", student_name: "JOSÉ PAZ", submitted_at: date, score: 2 }],
};

it("requires a saved same-group link and excludes ambiguous names from the report", async () => {
  vi.mocked(assessmentPair).mockResolvedValueOnce(null).mockResolvedValueOnce("pre").mockResolvedValueOnce(null);
  vi.mocked(getAssessment).mockResolvedValue(pre);
  vi.mocked(listAssessments).mockResolvedValue({
    forms: [pre, { ...pre, id: "other", title: "Cilindro · Grupo B · Pretest" }],
    hasMore: false,
  });

  render(<AssessmentComparison posttest={post} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir comparación" }));
  const selection = await screen.findByRole("combobox", { name: "Pretest del mismo grupo y tema" });
  fireEvent.change(selection, { target: { value: "other" } });
  expect(screen.getByRole("button", { name: "Vincular y comparar" })).toBeDisabled();
  expect(getAssessment).not.toHaveBeenCalled();
  fireEvent.change(selection, { target: { value: "pre" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Vincular y comparar" }));

  expect(await screen.findByText("1 participante con entrega en ambas pruebas")).toBeVisible();
  expect(screen.getByText(/2 del pretest y 1 del postest/)).toBeVisible();
  expect(assessmentPair).toHaveBeenNthCalledWith(2, "post", { pretest: "pre" });
  fireEvent.click(screen.getByRole("button", { name: "Quitar vínculo" }));
  expect(await screen.findByRole("button", { name: "Abrir comparación" })).toBeVisible();
  expect(screen.queryByText(/Nota promedio/)).not.toBeInTheDocument();
});
