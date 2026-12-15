import { describe, expect, it } from "vitest";
import { buildMessage } from "@/lib/whatsapp";

const base = {
  patientName: "Ana Pérez",
  dateLabel: "lunes 16 de diciembre",
  timeLabel: "09:30",
  typeName: "Consulta odontológica",
};

describe("whatsapp messages", () => {
  it("incluye el enlace de gestión cuando está presente", () => {
    const message = buildMessage("confirmation", {
      ...base,
      managementUrl: "https://agenda.example/gestion?token=abc",
    });
    expect(message).toContain("Hola, Ana.");
    expect(message).toContain("lunes 16 de diciembre a las 09:30");
    expect(message).toContain("https://agenda.example/gestion?token=abc");
  });

  it("omite el bloque de gestión si no hay enlace", () => {
    const message = buildMessage("rejection", base);
    expect(message).not.toContain("Para cancelar o solicitar un cambio");
    expect(message).toContain("Ana");
  });

  it("expresa las horas del recordatorio", () => {
    const message = buildMessage("reminder", { ...base, hoursAhead: 2 });
    expect(message).toContain("dentro de 2 horas");
  });

  it("indica reprogramación aprobada con el nuevo horario", () => {
    const message = buildMessage("reschedule_approved", base);
    expect(message.toLowerCase()).toContain("reprogramado");
    expect(message).toContain("lunes 16 de diciembre a las 09:30");
  });
});
