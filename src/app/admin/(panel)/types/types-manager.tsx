"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock4, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  deleteAppointmentType,
  saveAppointmentType,
  setAppointmentTypeActive,
} from "@/server/admin-actions";
import { DURATION_PRESETS } from "@/lib/constants";
import type { AppointmentType } from "@/lib/types";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  SectionTitle,
  Select,
  Textarea,
} from "@/components/ui";
import { toast } from "@/components/toast";

const emptyForm = {
  name: "",
  description: "",
  durationMinutes: "30",
  isPublic: true,
  isActive: true,
};

export function TypesManager({ types }: { types: AppointmentType[] }) {
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  function reset() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function run(
    key: string,
    action: () => Promise<{ ok: boolean; error?: string }>,
    successMessage: string,
  ) {
    setBusy(key);
    setError(null);
    try {
      const response = await action();
      if (!response.ok) {
        setError(response.error ?? "No se pudo completar la acción.");
        return false;
      }
      router.refresh();
      toast(successMessage);
      return true;
    } catch {
      setError("No se pudo completar la acción.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <SectionTitle
          title={editingId ? "Editar tipo de consulta" : "Nuevo tipo de consulta"}
          description="Definí la duración y si puede solicitarse desde la web."
          action={
            editingId ? (
              <Button size="sm" variant="ghost" onClick={reset}>
                <X className="h-4 w-4" /> Cancelar edición
              </Button>
            ) : null
          }
        />

        <form
          className="mt-4 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const success = await run(
              "save",
              () =>
                saveAppointmentType({
                  id: editingId ?? undefined,
                  name: form.name,
                  description: form.description,
                  durationMinutes: form.durationMinutes,
                  isPublic: form.isPublic,
                  isActive: form.isActive,
                }),
              editingId ? "Tipo de consulta actualizado." : "Tipo de consulta creado.",
            );
            if (success) reset();
          }}
        >
          {error ? <Alert variant="error">{error}</Alert> : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="t-name" required>
                Nombre
              </Label>
              <Input
                id="t-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Ej: Consulta odontológica"
                required
                maxLength={80}
              />
            </div>
            <div>
              <Label htmlFor="t-duration" required>
                Duración
              </Label>
              <Select
                id="t-duration"
                value={form.durationMinutes}
                onChange={(event) =>
                  setForm({ ...form, durationMinutes: event.target.value })
                }
              >
                {DURATION_PRESETS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutos
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="t-desc">Descripción</Label>
            <Textarea
              id="t-desc"
              rows={2}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              maxLength={300}
              placeholder="Breve detalle que verá el paciente"
            />
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300"
                checked={form.isPublic}
                onChange={(event) =>
                  setForm({ ...form, isPublic: event.target.checked })
                }
              />
              Visible en la web pública
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300"
                checked={form.isActive}
                onChange={(event) =>
                  setForm({ ...form, isActive: event.target.checked })
                }
              />
              Activo
            </label>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={busy === "save"}>
              <Plus className="h-4 w-4" />{" "}
              {editingId ? "Guardar cambios" : "Crear tipo"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <SectionTitle title="Tipos existentes" />
        <div className="mt-4">
          {types.length === 0 ? (
            <EmptyState
              title="Sin tipos de consulta"
              description="Creá el primero para habilitar reservas."
              icon={<Clock4 className="h-6 w-6" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {types.map((type) => (
                <li
                  key={type.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {type.name}
                      </p>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {type.duration_minutes} min
                      </span>
                      {type.is_public ? (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                          Público
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          Solo interno
                        </span>
                      )}
                      {!type.is_active ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                          Inactivo
                        </span>
                      ) : null}
                    </div>
                    {type.description ? (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {type.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingId(type.id);
                        setForm({
                          name: type.name,
                          description: type.description ?? "",
                          durationMinutes: String(type.duration_minutes),
                          isPublic: type.is_public,
                          isActive: type.is_active,
                        });
                        setError(null);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={busy === `toggle-${type.id}`}
                      onClick={() =>
                        run(
                          `toggle-${type.id}`,
                          () =>
                            setAppointmentTypeActive(type.id, !type.is_active),
                          type.is_active
                            ? "Tipo desactivado. Ya no se ofrece."
                            : "Tipo activado nuevamente.",
                        )
                      }
                    >
                      {type.is_active ? "Desactivar" : "Activar"}
                    </Button>

                    {confirmDelete === type.id ? (
                      <span className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="danger"
                          loading={busy === `delete-${type.id}`}
                          onClick={async () => {
                            const success = await run(
                              `delete-${type.id}`,
                              () => deleteAppointmentType(type.id),
                              "Tipo de consulta eliminado.",
                            );
                            if (success) setConfirmDelete(null);
                          }}
                        >
                          Confirmar
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setConfirmDelete(null)}
                        >
                          No
                        </Button>
                      </span>
                    ) : (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Eliminar tipo"
                        onClick={() => setConfirmDelete(type.id)}
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
