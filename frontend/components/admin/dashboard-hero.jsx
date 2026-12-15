"use client";

const THEME_GRADIENTS = {
  navy: "from-[#0b1633] via-[#132554] to-[#1d3b8b]",
  emerald: "from-[#06241f] via-[#0c3b32] to-[#0f5143]",
  indigo: "from-[#111538] via-[#1e2666] to-[#312e81]",
  amber: "from-[#1c1610] via-[#382714] to-[#78350f]",
  purple: "from-[#1a1033] via-[#2c1a59] to-[#4c1d95]",
};

const DOT_COLORS = {
  navy: "bg-blue-400",
  emerald: "bg-emerald-400",
  indigo: "bg-indigo-400",
  amber: "bg-amber-400",
  purple: "bg-purple-400",
};

export function DashboardHero({
  badge = "LIVE CONTROL TOWER",
  title,
  subtitle,
  icon: Icon,
  theme = "navy",
  actions,
  metrics = [],
}) {
  const gradient = THEME_GRADIENTS[theme] || THEME_GRADIENTS.navy;
  const dot = DOT_COLORS[theme] || DOT_COLORS.navy;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} p-5 sm:p-6 text-white shadow-lg border border-white/10`}
    >
      {/* Subtle decorative radial glow */}
      <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-12 -bottom-16 size-48 rounded-full bg-blue-400/10 blur-3xl" />

      <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2 min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white/90 ring-1 ring-white/15 backdrop-blur-xs">
            <span className={`size-2 rounded-full ${dot} animate-pulse`} />
            {Icon && <Icon className="size-3.5 text-white/90" />}
            <span>{badge}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white leading-snug">
            {title}
          </h1>

          {subtitle && (
            <p className="text-xs sm:text-[13px] text-white/75 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>

      {metrics.length > 0 && (
        <div className="relative z-10 mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-white/10">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-xl bg-white/8 px-3.5 py-2.5 ring-1 ring-white/10 backdrop-blur-xs"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/65 truncate">
                {m.label}
              </p>
              <p className="mt-0.5 text-sm sm:text-base font-black text-white tabular-nums truncate">
                {m.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

