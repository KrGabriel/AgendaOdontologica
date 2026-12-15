"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, RefreshCw } from "lucide-react";
import { processRemindersNow } from "@/server/admin-actions";
import { Alert, Button } from "@/components/ui";
import { toast } from "@/components/toast";

export function ProcessRemindersButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const response = await processRemindersNow();
      if (response.ok) {
        const processed = "processed" in response ? response.processed : 0;
        const failed = "failed" in response ? response.failed : 0;
        setMessage(
          `Procesados: ${processed}. Fallidos: ${failed}. Los recordatorios se registran como avisos internos.`,
        );
        router.refresh();
        toast(`Recordatorios procesados: ${processed} (${failed} fallidos).`);
      } else {
        setError(response.error ?? "No se pudieron procesar los recordatorios.");
      }
    } catch {
      setError("No se pudieron procesar los recordatorios.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button onClick={run} loading={busy}>
        {busy ? <RefreshCw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        Procesar vencidos ahora
      </Button>
      {message ? <Alert variant="success">{message}</Alert> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}
    </div>
  );
}
