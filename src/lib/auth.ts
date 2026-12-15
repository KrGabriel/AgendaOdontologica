import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import type { AdminProfile } from "@/lib/types";

export async function getSessionUser() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}

export interface AdminSession {
  user: { id: string; email?: string };
  profile: Pick<AdminProfile, "id" | "email" | "full_name">;
}

/** Verifica sesión + que exista el perfil de administrador. Redirige si no. */
export async function requireAdmin(): Promise<AdminSession> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  const admin = createSupabaseAdminClient();
  const { data: profile, error } = await admin
    .from("admin_profiles")
    .select("id, email, full_name")
    .eq("id", user.id)
    .maybeSingle<Pick<AdminProfile, "id" | "email" | "full_name">>();

  if (error || !profile) redirect("/admin/login?error=no-admin");

  return { user: { id: user.id, email: user.email }, profile };
}
