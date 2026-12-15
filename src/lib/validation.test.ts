import { describe, expect, it } from "vitest";
import {
  bookingSchema,
  firstIssue,
  pushSubscriptionSchema,
  updatePatientSchema,
} from "@/lib/validation";

const validUuid = "123e4567-e89b-12d3-a456-426614174000";

describe("validation schemas", () => {
  it("acepta una reserva válida", () => {
    const result = bookingSchema.safeParse({
      typeId: validUuid,
      date: "2026-12-20",
      time: "09:30",
      name: "Ana Pérez",
      phone: "3743 123456",
    });
    expect(result.success).toBe(true);
  });

  it("rechaza fecha u hora con formato inválido", () => {
    const result = bookingSchema.safeParse({
      typeId: validUuid,
      date: "20-12-2026",
      time: "9:30",
      name: "Ana Pérez",
      phone: "3743 123456",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(firstIssue(result.error).length).toBeGreaterThan(0);
    }
  });

  it("valida la edición de paciente y normaliza notas vacías", () => {
    const result = updatePatientSchema.safeParse({
      patientId: validUuid,
      fullName: "Ana Pérez",
      phone: "3743 123456",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.notes).toBe("");
  });

  it("valida suscripciones push", () => {
    const result = pushSubscriptionSchema.safeParse({
      endpoint: "https://push.example.com/abc",
      keys: { p256dh: "BPublicKeyExample", auth: "secret-auth" },
    });
    expect(result.success).toBe(true);

    const invalid = pushSubscriptionSchema.safeParse({
      endpoint: "no-es-url",
      keys: { p256dh: "short", auth: "x" },
    });
    expect(invalid.success).toBe(false);
  });
});
