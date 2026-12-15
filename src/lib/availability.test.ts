import { describe, expect, it } from "vitest";
import {
  getAvailableSlotTimes,
  getMonthAvailability,
  getOpenIntervals,
  type AvailabilityContext,
} from "@/lib/availability";
import { localDateTimeToDate } from "@/lib/datetime";
import type {
  ScheduleException,
  WeeklySchedule,
} from "@/lib/types";

function weekly(
  weekday: number,
  start: string,
  end: string,
  isActive = true,
): WeeklySchedule {
  return {
    id: `w-${weekday}-${start}`,
    weekday,
    start_time: `${start}:00`,
    end_time: `${end}:00`,
    is_active: isActive,
    created_at: "",
    updated_at: "",
  };
}

function exception(
  date: string,
  isClosed: boolean,
  start: string | null = null,
  end: string | null = null,
): ScheduleException {
  return {
    id: `e-${date}`,
    date,
    is_closed: isClosed,
    start_time: start ? `${start}:00` : null,
    end_time: end ? `${end}:00` : null,
    note: null,
    created_at: "",
    updated_at: "",
  };
}

function ctx(overrides: Partial<AvailabilityContext> = {}): AvailabilityContext {
  return {
    weekly: [weekly(1, "08:00", "11:30")],
    exceptions: [],
    busy: [],
    ...overrides,
  };
}

const NOW = localDateTimeToDate("2026-12-14", "07:00");

describe("getOpenIntervals", () => {
  it("usa el horario semanal cuando no hay excepciones", () => {
    const intervals = getOpenIntervals("2026-12-14", ctx());
    expect(intervals).toEqual([{ start: 8 * 60, end: 11 * 60 + 30 }]);
  });

  it("una excepción de cierre elimina la disponibilidad", () => {
    const intervals = getOpenIntervals(
      "2026-12-14",
      ctx({ exceptions: [exception("2026-12-14", true)] }),
    );
    expect(intervals).toEqual([]);
  });

  it("una excepción de horario especial reemplaza el semanal", () => {
    const intervals = getOpenIntervals(
      "2026-12-14",
      ctx({
        exceptions: [exception("2026-12-14", false, "16:00", "18:00")],
      }),
    );
    expect(intervals).toEqual([{ start: 16 * 60, end: 18 * 60 }]);
  });

  it("ignora horarios inactivos", () => {
    const intervals = getOpenIntervals(
      "2026-12-14",
      ctx({ weekly: [weekly(1, "08:00", "11:30", false)] }),
    );
    expect(intervals).toEqual([]);
  });
});

describe("getAvailableSlotTimes", () => {
  it("genera turnos de 30 minutos dentro del tramo", () => {
    const slots = getAvailableSlotTimes({
      dateKey: "2026-12-14",
      durationMinutes: 30,
      ctx: ctx(),
      now: NOW,
      minLeadMinutes: 30,
      granularityMinutes: 30,
    });
    expect(slots).toEqual([
      "08:00",
      "08:30",
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
    ]);
  });

  it("respeta el horario de apertura", () => {
    const slots = getAvailableSlotTimes({
      dateKey: "2026-12-14",
      durationMinutes: 30,
      ctx: ctx(),
      now: localDateTimeToDate("2026-12-14", "09:10"),
      minLeadMinutes: 30,
    });
    expect(slots[0]).toBe("09:40");
    expect(slots).not.toContain("09:10");
  });

  it("excluye turnos que se superponen con intervalos ocupados", () => {
    const slots = getAvailableSlotTimes({
      dateKey: "2026-12-14",
      durationMinutes: 30,
      ctx: ctx({
        busy: [
          {
            id: "a1",
            starts_at: localDateTimeToDate("2026-12-14", "09:00").toISOString(),
            ends_at: localDateTimeToDate("2026-12-14", "09:30").toISOString(),
          },
        ],
      }),
      now: NOW,
      minLeadMinutes: 30,
      granularityMinutes: 30,
    });
    expect(slots).not.toContain("09:00");
    expect(slots).toContain("08:30");
    expect(slots).toContain("10:00");
  });

  it("ignora el turno que se está reprogramando", () => {
    const busy = [
      {
        id: "self",
        starts_at: localDateTimeToDate("2026-12-14", "09:00").toISOString(),
        ends_at: localDateTimeToDate("2026-12-14", "09:30").toISOString(),
      },
    ];
    const slots = getAvailableSlotTimes({
      dateKey: "2026-12-14",
      durationMinutes: 30,
      ctx: ctx({ busy }),
      now: NOW,
      minLeadMinutes: 30,
      ignoreIds: ["self"],
    });
    expect(slots).toContain("09:00");
  });

  it("no devuelve horarios en fechas pasadas", () => {
    const slots = getAvailableSlotTimes({
      dateKey: "2026-12-13",
      durationMinutes: 30,
      ctx: ctx(),
      now: NOW,
      minLeadMinutes: 30,
    });
    expect(slots).toEqual([]);
  });

  it("no devuelve horarios fuera del rango máximo", () => {
    const slots = getAvailableSlotTimes({
      dateKey: "2027-06-14",
      durationMinutes: 30,
      ctx: ctx(),
      now: NOW,
      minLeadMinutes: 30,
      maxDaysAhead: 30,
    });
    expect(slots).toEqual([]);
  });
});

describe("getMonthAvailability", () => {
  it("devuelve sólo las fechas con horarios (lunes del mes)", () => {
    const result = getMonthAvailability({
      monthKey: "2026-12",
      durationMinutes: 30,
      ctx: ctx(),
      now: NOW,
    });
    expect(Object.keys(result).sort()).toEqual([
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
  });
});
