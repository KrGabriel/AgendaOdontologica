"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Loader2, Plus, X } from "lucide-react";
import {
  createManualAppointment,
  getAdminDaySlots,
} from "@/server/admin-actions";
import type { AppointmentType } from "@/lib/types";
import { toLocalDateKey } from "@/lib/datetime";
import { Alert, Button, Input, Label, Select, Textarea } from "@/components/ui";
import { toast } from "@/components/toast";

export function NewAppointmentButton({
  types,
  defaultOpen = false,
  initialDate = "",
}: {
  types: AppointmentType[];
  defaultOpen?: boolean;
  initialDate?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState("");
  const [description, setDescription] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [status, setStatus] = useState<"confirmed" | "pending">("confirmed");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !date || !typeId) return;
    let cancelled = false;
    setSlotsLoading(true);
    setSlots(null);
    setTime("");
    getAdminDaySlots({ date, typeId })
      .then((response) => {
        if (cancelled) return;
        if (response.ok) setSlots(response.slots);
        else {
          setSlots([]);
          setError(response.error ?? "No se pudo cargar la disponibilidad.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSlots([]);
          setError("No se pudo cargar la disponibilidad.");
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, date, typeId]);

  function close() {
    setOpen(false);
    setError(null);
    if (defaultOpen) router.replace("/admin/appointments");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await createManualAppointment({
        name,
        phone,
        typeId,
        date,
        time,
        description,
        adminNotes,
        status,
      });
      if (!response.ok) {
        setError(response.error ?? "No se pudo crear el turno.");
        return;
      }
      setName("");
      setPhone("");
      setDate("");
      setTime("");
      setDescription("");
      setAdminNotes("");
      setOpen(false);
      router.refresh();
      toast("Turno creado correctamente.");
    } catch {
      setError("No se pudo crear el turno.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Nuevo turno
      </Button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={close}
            aria-hidden
          />
          <div className="relative my-4 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <CalendarPlus className="h-5 w-5 text-brand-600" /> Nuevo turno
                </h3>
                <p className="mt-0.5 text-sm text-slate-500">
                  Creá un turno manual para un paciente.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {error ? <Alert variant="error">{error}</Alert> : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="na-name" required>
                    Nombre y apellido
                  </Label>
                  <Input
                    id="na-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    placeholder="Nombre del paciente"
                  />
                </div>
                <div>
                  <Label htmlFor="na-phone" required>
                    WhatsApp
                  </Label>
                  <Input
                    id="na-phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    required
                    placeholder="+54 9 3743 ..."
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="na-type" required>
                  Tipo de consulta
                </Label>
                <Select
                  id="na-type"
                  value={typeId}
                  onChange={(event) => setTypeId(event.target.value)}
                  required
                >
                  {types.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name} ({type.duration_minutes} min)
                    </option>
                  ))}
                </Select>
                {types.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-600">
                    Creá primero un tipo de consulta activo.
                  </p>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="na-date" required>
                    Fecha
                  </Label>
                  <Input
                    id="na-date"
                    type="date"
                    value={date}
                    min={toLocalDateKey(new Date())}
                    onChange={(event) => setDate(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label required>Horario disponible</Label>
                  <div className="rounded-xl border border-slate-200 p-2">
                    {slotsLoading ? (
                      <p className="flex items-center justify-center gap-1.5 py-1 text-xs text-slate-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Cargando…
                      </p>
                    ) : !date ? (
                      <p className="py-1 text-xs text-slate-400">
                        Elegí una fecha.
                      </p>
                    ) : slots && slots.length === 0 ? (
                      <p className="py-1 text-xs text-rose-600">
                        Sin horarios disponibles.
                      </p>
                    ) : (
                      <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                        {(slots ?? []).map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setTime(slot)}
                            className={
                              time === slot
                                ? "rounded-lg bg-brand-600 px-2 py-1 text-xs font-medium text-white"
                                : "rounded-lg bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-brand-50"
                            }
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="na-status">Estado inicial</Label>
                  <Select
                    id="na-status"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as "confirmed" | "pending")
                    }
                  >
                    <option value="confirmed">Confirmado</option>
                    <option value="pending">Pendiente</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="na-notes">Nota interna</Label>
                  <Input
                    id="na-notes"
                    value={adminNotes}
                    onChange={(event) => setAdminNotes(event.target.value)}
                    placeholder="Solo visible en el panel"
                    maxLength={500}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="na-desc">Motivo (opcional)</Label>
                <Textarea
                  id="na-desc"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="secondary" onClick={close}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  loading={busy}
                  disabled={!typeId || !date || !time || types.length === 0}
                >
                  Crear turno
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
