"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarOff,
  CalendarRange,
  Clock4,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  deleteBlockedPeriod,
  deleteScheduleException,
  deleteWeeklySchedule,
  saveBlockedPeriod,
  saveScheduleException,
  saveWeeklySchedule,
} from "@/server/admin-actions";
import { WEEKDAY_LABELS } from "@/lib/constants";
import type {
  BlockedPeriod,
  ScheduleException,
  WeeklySchedule,
} from "@/lib/types";
import {
  formatDateLong,
  formatTime,
  normalizeTimeString,
  toLocalDateKey,
} from "@/lib/datetime";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  SectionTitle,
  Select,
} from "@/components/ui";
import { toast } from "@/components/toast";

function useActionState() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(
    key: string,
    action: () => Promise<{ ok: boolean; error?: string }>,
    successMessage = "Cambios guardados.",
  ): Promise<boolean> {
    setBusy(key);
    setError(null);
    try {
      const response = await action();
      if (!response.ok) {
        if (response.error) {
          setError(response.error);
        }
        return false;
      }
      toast(successMessage);
      router.refresh();
      return true;
    } catch {
      setError("No se pudo completar la acción.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, run, setError, router };
}

function WeeklySection({ weekly }: { weekly: WeeklySchedule[] }) {
  const { busy, error, run } = useActionState();
  const [weekday, setWeekday] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");

  const grouped = WEEKDAY_LABELS.map((label, index) => ({
    label,
    index,
    rows: weekly
      .filter((row) => row.weekday === index)
      .sort((a, b) => a.start_time.localeCompare(b.start_time)),
  })).filter((group) => group.rows.length > 0);

  return (
    <Card className="p-5">
      <SectionTitle
        title="Horarios recurrentes"
        description="Tramos semanales en los que se pueden ofrecer turnos."
      />

      <form
        className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]"
        onSubmit={async (event) => {
          event.preventDefault();
          const success = await run(
            "weekly",
            () =>
              saveWeeklySchedule({
                weekday,
                startTime,
                endTime,
                isActive: true,
              }),
            "Horario semanal agregado.",
          );
          if (success) setStartTime(endTime);
        }}
      >
        <div>
          <Label htmlFor="w-weekday">Día</Label>
          <Select
            id="w-weekday"
            value={weekday}
            onChange={(event) => setWeekday(event.target.value)}
          >
            {WEEKDAY_LABELS.map((label, index) => (
              <option key={label} value={index}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="w-start">Desde</Label>
          <Input
            id="w-start"
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="w-end">Hasta</Label>
          <Input
            id="w-end"
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            required
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" loading={busy === "weekly"} className="w-full">
            <Plus className="h-4 w-4" /> Agregar
          </Button>
        </div>
      </form>

      {error ? <Alert variant="error" className="mt-3">{error}</Alert> : null}

      <div className="mt-4 space-y-3">
        {grouped.length === 0 ? (
          <EmptyState
            title="Sin horarios configurados"
            description="Agregá al menos un tramo semanal para habilitar turnos."
            icon={<Clock4 className="h-6 w-6" />}
          />
        ) : (
          grouped.map((group) => (
            <div key={group.index}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {group.label}
              </p>
              <ul className="mt-1.5 space-y-1.5">
                {group.rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2 text-slate-700">
                      <Clock4 className="h-4 w-4 text-brand-500" />
                      {normalizeTimeString(row.start_time)} –{" "}
                      {normalizeTimeString(row.end_time)}
                      {!row.is_active ? (
                        <span className="rounded bg-slate-100 px-1.5 text-[10px] text-slate-500">
                          inactivo
                        </span>
                      ) : null}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Eliminar horario"
                      onClick={() =>
                        run(
                          `del-weekly-${row.id}`,
                          () => deleteWeeklySchedule(row.id),
                          "Horario semanal eliminado.",
                        )
                      }
                      loading={busy === `del-weekly-${row.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

function ExceptionsSection({
  exceptions,
}: {
  exceptions: ScheduleException[];
}) {
  const { busy, error, run } = useActionState();
  const [date, setDate] = useState("");
  const [isClosed, setIsClosed] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [note, setNote] = useState("");

  return (
    <Card className="p-5">
      <SectionTitle
        title="Excepciones por fecha"
        description="Feriados, días cerrados o cambios puntuales de horario."
      />

      <form
        className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const success = await run(
            "exception",
            () =>
              saveScheduleException({
                date,
                isClosed,
                startTime: isClosed ? undefined : startTime,
                endTime: isClosed ? undefined : endTime,
                note,
              }),
            "Excepción guardada.",
          );
          if (success) {
            setDate("");
            setNote("");
          }
        }}
      >
        <div>
          <Label htmlFor="e-date" required>
            Fecha
          </Label>
          <Input
            id="e-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="e-closed">Tipo</Label>
          <Select
            id="e-closed"
            value={isClosed ? "closed" : "custom"}
            onChange={(event) => setIsClosed(event.target.value === "closed")}
          >
            <option value="closed">Cerrado</option>
            <option value="custom">Horario especial</option>
          </Select>
        </div>
        {isClosed ? (
          <>
            <div>
              <Label htmlFor="e-start">Desde (opcional)</Label>
              <Input id="e-start" type="time" disabled value="" />
            </div>
            <div>
              <Label htmlFor="e-end">Hasta (opcional)</Label>
              <Input id="e-end" type="time" disabled value="" />
            </div>
          </>
        ) : (
          <>
            <div>
              <Label htmlFor="e-start" required>
                Desde
              </Label>
              <Input
                id="e-start"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="e-end" required>
                Hasta
              </Label>
              <Input
                id="e-end"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                required
              />
            </div>
          </>
        )}
        <div className="sm:col-span-2 lg:col-span-3">
          <Label htmlFor="e-note">Nota</Label>
          <Input
            id="e-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={200}
            placeholder="Ej: feriado nacional"
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" loading={busy === "exception"} className="w-full">
            <Plus className="h-4 w-4" /> Guardar
          </Button>
        </div>
      </form>

      {error ? <Alert variant="error" className="mt-3">{error}</Alert> : null}

      <div className="mt-4">
        {exceptions.length === 0 ? (
          <EmptyState
            title="Sin excepciones registradas"
            icon={<CalendarOff className="h-6 w-6" />}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {exceptions.map((exception) => (
              <li
                key={exception.id}
                className="flex items-center justify-between gap-2 px-1 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {formatDateLong(exception.date)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {exception.is_closed
                      ? "Cerrado"
                      : `${exception.start_time ? normalizeTimeString(exception.start_time) : "—"} – ${
                          exception.end_time ? normalizeTimeString(exception.end_time) : "—"
                        }`}
                    {exception.note ? ` · ${exception.note}` : ""}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Eliminar excepción"
                  loading={busy === `del-exc-${exception.id}`}
                  onClick={() =>
                    run(
                      `del-exc-${exception.id}`,
                      () => deleteScheduleException(exception.id),
                      "Excepción eliminada.",
                    )
                  }
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function BlockedSection({ blocked }: { blocked: BlockedPeriod[] }) {
  const { busy, error, run } = useActionState();
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [reason, setReason] = useState("");
  const [forcePrompt, setForcePrompt] = useState<string | null>(null);

  const todayKey = toLocalDateKey(new Date());

  async function submit(force: boolean) {
    setForcePrompt(null);
    const success = await run("block", async () => {
      const response = await saveBlockedPeriod(
        { date, startTime, endTime, reason },
        force,
      );
      if (!response.ok && "requiresConfirmation" in response && response.requiresConfirmation) {
        setForcePrompt(response.error ?? "Hay turnos en ese rango.");
        return { ok: false, error: "" };
      }
      return response;
    }, force ? "Bloqueo forzado creado." : "Bloqueo creado.");
    if (success) {
      setDate("");
      setReason("");
    }
  }

  return (
    <Card className="p-5">
      <SectionTitle
        title="Bloqueos puntuales"
        description="Reservá un rango para uso personal o imprevistos."
      />

      <form
        className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(false);
        }}
      >
        <div>
          <Label htmlFor="b-date" required>
            Fecha
          </Label>
          <Input
            id="b-date"
            type="date"
            value={date}
            min={todayKey}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="b-start" required>
            Desde
          </Label>
          <Input
            id="b-start"
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="b-end" required>
            Hasta
          </Label>
          <Input
            id="b-end"
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="b-reason">Motivo</Label>
          <Input
            id="b-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej: trámite personal"
            maxLength={200}
          />
        </div>
        <div className="flex items-end sm:col-span-2 lg:col-span-4 lg:justify-end">
          <Button type="submit" loading={busy === "block"}>
            <Plus className="h-4 w-4" /> Crear bloqueo
          </Button>
        </div>
      </form>

      {error ? <Alert variant="error" className="mt-3">{error}</Alert> : null}

      {forcePrompt ? (
        <div className="mt-3 rounded-xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
            <ShieldAlert className="h-4 w-4" /> {forcePrompt}
          </p>
          <p className="mt-1 text-xs text-amber-700">
            Podés forzar el bloqueo; los turnos existentes no se cancelan pero el
            rango quedará marcado como no disponible.
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="danger" onClick={() => void submit(true)}>
              Forzar bloqueo
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setForcePrompt(null)}>
              Volver
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        {blocked.length === 0 ? (
          <EmptyState
            title="Sin bloqueos"
            icon={<CalendarRange className="h-6 w-6" />}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {blocked.map((block) => (
              <li
                key={block.id}
                className="flex items-center justify-between gap-2 px-1 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {formatDateLong(toLocalDateKey(block.starts_at))}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatTime(block.starts_at)} – {formatTime(block.ends_at)}
                    {block.reason ? ` · ${block.reason}` : ""}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Eliminar bloqueo"
                  loading={busy === `del-block-${block.id}`}
                  onClick={() =>
                    run(
                      `del-block-${block.id}`,
                      () => deleteBlockedPeriod(block.id),
                      "Bloqueo eliminado.",
                    )
                  }
                >
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export function AvailabilityManager({
  weekly,
  exceptions,
  blocked,
}: {
  weekly: WeeklySchedule[];
  exceptions: ScheduleException[];
  blocked: BlockedPeriod[];
}) {
  return (
    <div className="space-y-6">
      <WeeklySection weekly={weekly} />
      <div className="grid gap-6 xl:grid-cols-2">
        <ExceptionsSection exceptions={exceptions} />
        <BlockedSection blocked={blocked} />
      </div>
    </div>
  );
}
