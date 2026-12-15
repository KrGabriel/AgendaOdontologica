import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServiceRoleKey, getSupabaseUrl } from "@/lib/env";

/**
 * Cliente con service_role. Usa SIEMPRE en el servidor, nunca en el navegador.
 * Evita RLS para operaciones administrativas y reservas públicas validadas.
 */
export function createSupabaseAdminClient() {
  return createClient(getSupabaseUrl(), getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
