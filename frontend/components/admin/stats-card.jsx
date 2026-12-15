const COLOR_THEMES = {
  blue: {
    icon: "bg-blue-50 text-blue-600 ring-1 ring-blue-200/80",
    bar: "from-blue-500 to-indigo-500",
    glow: "bg-blue-500/5",
  },
  emerald: {
    icon: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80",
    bar: "from-emerald-500 to-teal-500",
    glow: "bg-emerald-500/5",
  },
  amber: {
    icon: "bg-amber-50 text-amber-600 ring-1 ring-amber-200/80",
    bar: "from-amber-500 to-orange-500",
    glow: "bg-amber-500/5",
  },
  rose: {
    icon: "bg-rose-50 text-rose-600 ring-1 ring-rose-200/80",
    bar: "from-rose-500 to-pink-500",
    glow: "bg-rose-500/5",
  },
  indigo: {
    icon: "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80",
    bar: "from-indigo-500 to-violet-500",
    glow: "bg-indigo-500/5",
  },
  purple: {
    icon: "bg-purple-50 text-purple-600 ring-1 ring-purple-200/80",
    bar: "from-purple-500 to-fuchsia-500",
    glow: "bg-purple-500/5",
  },
  slate: {
    icon: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    bar: "from-slate-500 to-slate-700",
    glow: "bg-slate-500/5",
  },
};

function inferThemeFromTone(tone, color) {
  if (color && COLOR_THEMES[color]) return COLOR_THEMES[color];
  if (typeof tone === "string") {
    if (tone.includes("emerald") || tone.includes("green")) return COLOR_THEMES.emerald;
    if (tone.includes("amber") || tone.includes("orange") || tone.includes("yellow")) return COLOR_THEMES.amber;
    if (tone.includes("rose") || tone.includes("red")) return COLOR_THEMES.rose;
    if (tone.includes("indigo")) return COLOR_THEMES.indigo;
    if (tone.includes("purple") || tone.includes("violet")) return COLOR_THEMES.purple;
    if (tone.includes("slate")) return COLOR_THEMES.slate;
  }
  return COLOR_THEMES.blue;
}

export function StatsCard({
  label,
  title,
  value,
  hint,
  subtitle,
  icon: Icon,
  tone,
  color,
}) {
  const displayLabel = label || title || "Metric";
  const displayHint = hint || subtitle;
  const theme = inferThemeFromTone(tone, color);

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.bar} opacity-85`}
      />
      <div
        className={`pointer-events-none absolute -right-6 -top-6 size-24 rounded-full blur-2xl ${theme.glow}`}
      />
      <div className="relative z-10 flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
            {displayLabel}
          </p>
          <p className="mt-1.5 text-2xl sm:text-[28px] font-black tracking-tight text-slate-900 tabular-nums leading-tight">
            {value}
          </p>
          {displayHint && (
            <p className="mt-1.5 text-xs font-medium text-slate-500 truncate">
              {displayHint}
            </p>
          )}
        </div>

        {Icon && (
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${theme.icon}`}
          >
            <Icon className="size-5" />
          </span>
        )}
      </div>
    </div>
  );
}
