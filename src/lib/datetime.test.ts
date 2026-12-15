import { describe, expect, it } from "vitest";
import {
  formatDateLong,
  formatTime,
  localDateTimeToDate,
  minutesToTimeLabel,
  normalizeTimeString,
  toLocalDateKey,
} from "@/lib/datetime";

describe("datetime", () => {
  it("convierte fecha y hora local a UTC y de vuelta", () => {
    const date = localDateTimeToDate("2026-12-14", "09:30");
    expect(date.toISOString()).toBe("2026-12-14T12:30:00.000Z");
    expect(formatTime(date)).toBe("09:30");
    expect(toLocalDateKey(date)).toBe("2026-12-14");
  });

  it("formatea fechas largas en español", () => {
    expect(formatDateLong("2026-12-14")).toContain("lunes");
    expect(formatDateLong("2026-12-14")).toContain("diciembre");
  });

  it("normaliza horas de Postgres", () => {
    expect(normalizeTimeString("09:30:00")).toBe("09:30");
  });

  it("convierte minutos a etiqueta horaria", () => {
    expect(minutesToTimeLabel(570)).toBe("09:30");
    expect(minutesToTimeLabel(90)).toBe("01:30");
  });
});
