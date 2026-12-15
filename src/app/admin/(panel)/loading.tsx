export default function AdminPanelLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando panel">
      <div className="space-y-2">
        <div className="skeleton h-7 w-56 rounded-lg" />
        <div className="skeleton h-4 w-40 rounded" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-slate-200/80 bg-white p-4"
          >
            <div className="skeleton h-3 w-20 rounded" />
            <div className="skeleton mt-2 h-8 w-14 rounded-lg" />
            <div className="skeleton mt-2 h-3 w-28 rounded" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-slate-200/80 bg-white p-5"
          >
            <div className="skeleton h-5 w-44 rounded" />
            <div className="skeleton mt-1.5 h-3.5 w-60 rounded" />
            <div className="mt-5 space-y-2.5">
              {Array.from({ length: 4 }).map((__, row) => (
                <div
                  key={row}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
                >
                  <div className="space-y-1.5">
                    <div className="skeleton h-4 w-36 rounded" />
                    <div className="skeleton h-3 w-48 rounded" />
                  </div>
                  <div className="skeleton h-8 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
