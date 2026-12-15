"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { updatePatientAction } from "@/server/admin-actions";
import type { Patient } from "@/lib/types";
import { Alert, Button, Input, Label, Textarea } from "@/components/ui";
import { toast } from "@/components/toast";

export function PatientEditor({ patient }: { patient: Patient }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(patient.full_name);
  const [phone, setPhone] = useState(patient.phone_raw || patient.phone || "");
  const [notes, setNotes] = useState(patient.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const response = await updatePatientAction({
        patientId: patient.id,
        fullName,
        phone,
        notes,
      });
      if (!response.ok) {
        setError(response.error ?? "No se pudieron guardar los datos.");
        return;
      }
      router.refresh();
      toast("Datos del paciente guardados.");
    } catch {
      setError("No se pudieron guardar los datos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="patient-name" required>
            Nombre y apellido
          </Label>
          <Input
            id="patient-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="patient-phone" required>
            WhatsApp
          </Label>
          <Input
            id="patient-phone"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="Ej.: 11 2345-6789"
            required
          />
        </div>
      </div>
      <div>
        <Label htmlFor="patient-notes">Notas internas</Label>
        <Textarea
          id="patient-notes"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Obra social, preferencias, antecedentes…"
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={busy}>
          <Save className="h-4 w-4" /> Guardar datos
        </Button>
      </div>
    </form>
  );
}
