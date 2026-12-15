export function AdminPageHeader({
  title,
  description,
  action,
  actions,
  children,
  className,
}) {
  const actionContent = actions || action || children;
  return (
    <div
      className={`relative mb-6 overflow-hidden rounded-2xl border border-slate-200/90 border-l-4 border-l-blue-600 bg-white px-5 py-4 sm:px-6 sm:py-5 shadow-xs ${className || ""}`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full bg-blue-500/5 blur-2xl" />
      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 break-words">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-xs sm:text-sm font-medium text-slate-500">
              {description}
            </p>
          )}
        </div>
        {actionContent && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actionContent}
          </div>
        )}
      </div>
    </div>
  );
}
