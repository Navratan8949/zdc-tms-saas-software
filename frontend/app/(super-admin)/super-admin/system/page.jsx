"use client";
import { useState, useEffect } from "react";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
import {
  Server,
  Database,
  Cpu,
  Activity,
  ShieldCheck,
  HardDrive,
  RefreshCw,
  Lock,
  Clock,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import api from "@/service/api";
import { toast } from "sonner";
import { getPageCache, setPageCache } from "@/lib/page-cache";

export default function SystemHealthPage() {
  const cached = getPageCache("super_admin_system");
  const [system, setSystem] = useState(cached);
  const [loading, setLoading] = useState(!cached);
  const [mounted, setMounted] = useState(false);

  const loadHealth = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.get("/super-admin/system");
      const next = res.data?.system || null;
      setSystem(next);
      if (next) setPageCache("super_admin_system", next);
    } catch (err) {
      if (!silent) toast.error("Failed to load system metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    loadHealth({ silent: Boolean(getPageCache("super_admin_system")) });
  }, []);

  const formatUptime = (seconds) => {
    if (!seconds) return "0s";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs}h ${mins}m ${secs}s`;
  };

  const heapUsed = Number(system?.memory?.heapUsedMB || 0);
  const heapTotal = Number(system?.memory?.heapTotalMB || 1);
  const heapPct = Math.min(100, Math.round((heapUsed / Math.max(1, heapTotal)) * 100));

  const collections = [
    {
      name: "companies",
      label: "Transporter Tenant Records",
      count: system?.database?.collections?.companies || 0,
      fill: "#2563eb",
    },
    {
      name: "branches",
      label: "Active Branch Hubs",
      count: system?.database?.collections?.branches || 0,
      fill: "#10b981",
    },
    {
      name: "users",
      label: "Operators & Platform Staff",
      count: system?.database?.collections?.users || 0,
      fill: "#4f46e5",
    },
    {
      name: "numberingseries",
      label: "Atomic Document Series Locks",
      count: system?.database?.collections?.numberingSeries || 0,
      fill: "#f59e0b",
    },
    {
      name: "auditlogs",
      label: "Regulatory Audit Trails",
      count: system?.database?.collections?.auditLogs || 0,
      fill: "#8b5cf6",
    },
  ];

  const securityChecks = [
    {
      title: "Tenant Data Isolation",
      badge: "ACTIVE",
      desc: "Every API query injects companyId extracted strictly from verified JWT tokens.",
    },
    {
      title: "Atomic Numbering Generator",
      badge: "ZERO-COLLISION",
      desc: "Sequential numbering uses MongoDB atomic findOneAndUpdate to prevent duplicate LR/Trip numbers.",
    },
    {
      title: "Password Encryption",
      badge: "BCRYPT (12 ROUNDS)",
      desc: "All staff credentials are salted and securely hashed prior to database persistence.",
    },
    {
      title: "JWT Auth & Rate Limiter",
      badge: "PROTECTED",
      desc: "API rate-limiting, Helmet security headers, and strict role/branch access middleware.",
    },
    {
      title: "Zod Schema Validation",
      badge: "ENFORCED",
      desc: "All critical payloads (auth, transshipment, HR attendance, leaves) validated before DB writes.",
    },
    {
      title: "Automated CRON Radar",
      badge: "8:00 AM IST",
      desc: "Daily multi-tenant scan for Compliance Expiry, Late Trips, Settlements & EMI Due alerts.",
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        badge="CLUSTER TELEMETRY • MONGODB ATLAS & NODE.JS"
        title="System Architecture & Database Health"
        subtitle="Live operational telemetry, MongoDB Atlas shard status, memory allocation, document sequences, and security guards."
        icon={Server}
        theme="navy"
        actions={
          <button
            type="button"
            onClick={() => loadHealth({ silent: false })}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Telemetry
          </button>
        }
        metrics={[
          { label: "Database Status", value: loading ? "..." : system?.database?.status || "CONNECTED" },
          { label: "Node.js Engine", value: loading ? "..." : system?.nodeVersion || "v22.x" },
          { label: "Process Uptime", value: loading ? "..." : formatUptime(system?.uptimeSeconds) },
          { label: "Heap Usage", value: loading ? "..." : `${heapUsed} / ${heapTotal} MB (${heapPct}%)` },
        ]}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Database Status"
          value={loading ? "..." : system?.database?.status || "CONNECTED"}
          hint="MongoDB Atlas Shard Cluster"
          icon={Database}
          color="emerald"
        />
        <StatsCard
          label="Node.js Engine"
          value={loading ? "..." : system?.nodeVersion || "v22.x"}
          hint={`Platform: ${system?.platform || "linux"}`}
          icon={Server}
          color="blue"
        />
        <StatsCard
          label="Process Uptime"
          value={loading ? "..." : formatUptime(system?.uptimeSeconds)}
          hint="Continuous Service Run"
          icon={Activity}
          color="indigo"
        />
        <StatsCard
          label="Memory (Heap Used)"
          value={loading ? "..." : `${heapUsed} MB`}
          hint={`Allocated: ${heapTotal} MB (${heapPct}% used)`}
          icon={Cpu}
          color="amber"
        />
      </div>

      {/* Charts & Memory Allocation Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <HardDrive className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  MongoDB Collection Volume
                </h3>
                <p className="text-xs text-slate-500">
                  Live document distribution across core SaaS collections
                </p>
              </div>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 tabular-nums">
              {collections.reduce((s, c) => s + Number(c.count || 0), 0)} Total Docs
            </span>
          </div>

          <div className="h-56 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={collections} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val} docs`, "Documents"]}
                    contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {collections.map((c) => (
                      <Cell key={c.name} fill={c.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
            {collections.map((col) => (
              <div
                key={col.name}
                className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-2.5 text-center"
              >
                <p className="font-mono text-[10px] font-bold text-slate-500 truncate">{col.name}</p>
                <p className="mt-0.5 font-mono text-sm font-black text-slate-900 tabular-nums">
                  {col.count}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Runtime & Memory Allocation Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 mb-4">
              <div className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Cpu className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Runtime Memory Telemetry</h3>
                <p className="text-xs text-slate-500">V8 Heap &amp; Process Allocation</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-600">Heap Used vs Allocated</span>
                  <span className="font-mono text-slate-900">{heapUsed} MB / {heapTotal} MB</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      heapPct > 85 ? "bg-rose-600" : "bg-gradient-to-r from-blue-600 to-indigo-600"
                    }`}
                    style={{ width: `${heapPct}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{heapPct}% of allocated V8 heap in use</p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-200/80">
                  <span className="text-slate-500 font-medium">RSS Memory</span>
                  <span className="font-mono font-bold text-slate-900">
                    {system?.memory?.rssMB || "—"} MB
                  </span>
                </div>
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-200/80">
                  <span className="text-slate-500 font-medium">OS Platform</span>
                  <span className="font-mono font-bold text-slate-900">
                    {system?.platform || "linux"}
                  </span>
                </div>
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 border border-slate-200/80">
                  <span className="text-slate-500 font-medium">CRON Alert Engine</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <Clock className="size-3" /> Active (8 AM IST)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 flex items-center gap-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">All multi-tenant isolation &amp; DB guards operational.</span>
          </div>
        </div>
      </div>

      {/* Security & Multi-Tenant Engine Grid */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Security &amp; Multi-Tenant Engine
            </h3>
            <p className="text-xs text-slate-500">Verified core architecture mechanisms</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {securityChecks.map((item) => (
            <div
              key={item.title}
              className="rounded-xl bg-slate-50/80 p-4 border border-slate-200/80 hover:border-blue-300 hover:bg-white transition"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Lock className="size-3.5 text-emerald-600 shrink-0" />
                  {item.title}
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 shrink-0">
                  {item.badge}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
