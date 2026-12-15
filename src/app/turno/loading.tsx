import { BrandMark } from "@/components/brand";

export default function TurnoLoading() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas" aria-busy="true">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 flex flex-col items-center">
          <div className="skeleton h-7 w-36 rounded-full" />
          <div className="skeleton mt-4 h-8 w-64 rounded-lg" />
          <div className="skeleton mt-3 h-4 w-80 max-w-full rounded" />
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="skeleton h-9 flex-1 rounded-xl" />
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <div className="skeleton h-9 w-9 rounded-xl" />
            <div className="skeleton h-5 w-40 rounded" />
            <div className="skeleton h-9 w-9 rounded-xl" />
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }).map((_, index) => (
              <div key={index} className="skeleton h-11 rounded-lg" />
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <div className="skeleton h-11 w-36 rounded-xl" />
          </div>
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500">
          <BrandMark className="h-5 w-5" />
          Cargando disponibilidad…
        </p>
      </div>
    </div>
  );
}
