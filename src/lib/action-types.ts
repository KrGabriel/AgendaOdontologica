export interface AvailabilityResponse {
  ok: boolean;
  error?: string;
  slotsByDate?: Record<string, string[]>;
  slots?: string[];
  durationMinutes?: number;
}

export interface BookingResponse {
  ok: boolean;
  error?: string;
  appointmentId?: string;
}

export interface SimpleResponse {
  ok: boolean;
  error?: string;
}

export interface ManageMessageResponse {
  ok: boolean;
  error?: string;
  whatsappUrl?: string;
  message?: string;
  loggedStatus?: "opened" | "prepared";
}

export type AdminActionResponse<T = Record<string, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };
