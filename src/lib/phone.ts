/** Deja solo dígitos. Se usa como identificador único del paciente. */
export function normalizePhone(input: string): string {
  return input.replace(/\D/g, "").slice(0, 15);
}

export function isValidPhone(input: string): boolean {
  const digits = normalizePhone(input);
  return digits.length >= 8 && digits.length <= 15;
}

/**
 * Intenta armar un número en formato internacional para wa.me.
 * Es "best effort": si el paciente cargó el número de forma incompleta,
 * el administrador puede corregirlo/contactarlo manualmente.
 */
export function toWhatsAppNumber(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("54")) return digits;
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10 || digits.length === 11) return `549${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const number = toWhatsAppNumber(phone);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
