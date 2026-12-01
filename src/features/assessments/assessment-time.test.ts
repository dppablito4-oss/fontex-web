import { describe, expect, it } from "vitest";
import { gradeOutOfTwenty } from "./assessment-score";
import { summarizeTimes, timeBand, timeBands } from "./assessment-time";

describe("tiempos de evaluación", () => {
  it("usa el máximo particular de cada pregunta y conserva entregas antiguas sin alterar la escala", () => {
    const stats = summarizeTimes([
      { durations_ms: [20_000, 3_000] },
      { durations_ms: [100_000, 12_000] },
      { durations_ms: [null, null] },
    ], 2);
    expect(stats).toEqual([
      { count: 2, maximum: 100_000, median: 60_000 },
      { count: 2, maximum: 12_000, median: 7_500 },
    ]);
    expect(timeBand(20_000, stats[0]!.maximum)).toBe(timeBands[0]);
    expect(timeBand(3_000, stats[1]!.maximum)).toBe(timeBands[1]);
    expect(timeBand(12_000, stats[1]!.maximum)).toBe(timeBands[4]);
    expect(timeBand(null, 12_000)).toBeNull();
  });

  it("incluye el límite superior en cada banda y normaliza las notas sobre veinte", () => {
    expect([20, 40, 60, 80, 100].map((part) => timeBand(part, 100))).toEqual(timeBands);
    expect(gradeOutOfTwenty(5, 6)).toBe(16.67);
    expect(gradeOutOfTwenty(0, 6)).toBe(0);
    expect(gradeOutOfTwenty(6, 6)).toBe(20);
  });
});
