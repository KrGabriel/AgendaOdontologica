import { describe, expect, it } from "vitest";
import {
  buildWhatsAppUrl,
  isValidPhone,
  normalizePhone,
  toWhatsAppNumber,
} from "@/lib/phone";

describe("phone helpers", () => {
  it("normaliza solo dígitos y limita a 15", () => {
    expect(normalizePhone("+54 9 3743-123456")).toBe("5493743123456");
    expect(normalizePhone("11 2345 6789 ext 99")).toBe("112345678999");
  });

  it("valida largos razonables de teléfono", () => {
    expect(isValidPhone("3743 12-3456")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("")).toBe(false);
    expect(isValidPhone("1234567")).toBe(false);
    expect(isValidPhone("12345678")).toBe(true);
  });

  it("arma números internacionales de Argentina", () => {
    expect(toWhatsAppNumber("3743 123456")).toBe("5493743123456");
    expect(toWhatsAppNumber("03743 123456")).toBe("5493743123456");
    expect(toWhatsAppNumber("5493743123456")).toBe("5493743123456");
    expect(toWhatsAppNumber("")).toBe("");
  });

  it("genera URLs de wa.me escapando el mensaje", () => {
    const url = buildWhatsAppUrl("3743 123456", "Hola, ¿cómo estás?");
    expect(url).toBe(
      "https://wa.me/5493743123456?text=Hola%2C%20%C2%BFc%C3%B3mo%20est%C3%A1s%3F",
    );
  });
});
