"use client";

import { LogOut } from "lucide-react";
import { logoutAdmin } from "@/server/admin-actions";
import { Button } from "./ui";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={logoutAdmin}>
      <Button
        type="submit"
        variant="ghost"
        size={compact ? "icon" : "sm"}
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
      >
        <LogOut className="h-4 w-4" />
        {compact ? null : <span>Cerrar sesión</span>}
      </Button>
    </form>
  );
}
