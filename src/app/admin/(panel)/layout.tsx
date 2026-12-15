import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { AdminNav } from "@/components/admin-nav";
import { LogoutButton } from "@/components/logout-button";
import { requireAdmin } from "@/lib/auth";
import { getUnreadNotificationCount } from "@/server/queries";
import { CLINIC } from "@/lib/constants";

export const metadata = {
  title: {
    default: "Panel",
    template: "%s · Panel",
  },
};

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireAdmin();
  let unreadCount = 0;
  try {
    unreadCount = await getUnreadNotificationCount();
  } catch {
    unreadCount = 0;
  }

  const firstName = profile.full_name.split(" ")[0] ?? profile.full_name;

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <BrandMark className="h-9 w-9" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-900">
              {CLINIC.professional}
            </p>
            <p className="text-xs text-slate-500">Panel interno</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <AdminNav unreadCount={unreadCount} />
        </div>

        <div className="border-t border-slate-100 p-3">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-slate-800">
              {profile.full_name}
            </p>
            <p className="truncate text-xs text-slate-500">{profile.email}</p>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-brand-700"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Ver sitio
            </Link>
            <LogoutButton compact />
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
          <div className="flex h-14 items-center justify-between px-4">
            <Link href="/admin" className="flex items-center gap-2">
              <BrandMark className="h-8 w-8" />
              <span className="text-sm font-semibold text-slate-900">
                Panel · {firstName}
              </span>
            </Link>
            <LogoutButton compact />
          </div>
        </header>

        <div className="sticky top-14 z-20 border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          <AdminNav unreadCount={unreadCount} orientation="horizontal" />
        </div>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
