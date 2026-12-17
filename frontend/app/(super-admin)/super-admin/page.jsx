"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Building2,
  MapPin,
  Users,
  CreditCard,
  ShieldCheck,
  Clock,
  ArrowUpRight,
  IndianRupee,
  Activity,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import api from "@/service/api";
import { getPageCache, setPageCache } from "@/lib/page-cache";

const PLAN_PRICES = {
  "12_MONTHS": 2417,
  "6_MONTHS": 2667,
  "3_MONTHS": 3000,
  ENTERPRISE: 14999,
  PROFESSIONAL: 6999,
  BASIC: 2999,
  TRIAL: 0,
};

const PLAN_META = [
  { plan: "12_MONTHS", label: "12 Months (1 Year)", price: "₹28,999/yr", color: "#9333ea", badge: "bg-purple-50 text-purple-700 border-purple-200" },
  { plan: "6_MONTHS", label: "6 Months", price: "₹15,999/6m", color: "#2563eb", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  { plan: "3_MONTHS", label: "3 Months", price: "₹8,999/3m", color: "#4f46e5", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { plan: "TRIAL", label: "Trial", price: "Free (14d)", color: "#f59e0b", badge: "bg-amber-50 text-amber-700 border-amber-200" },
];

const STATUS_BADGE = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  TRIAL: "bg-amber-50 text-amber-700 border-amber-200",
  SUSPENDED: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatUptime(seconds) {
  const s = Number(seconds || 0);
  if (s < 60) return `${Math.floor(s)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}

export default function SuperAdminDashboardPage() {
  const cachedStats = getPageCache("super_admin_stats");
  const [stats, setStats] = useState(cachedStats);
  const [loading, setLoading] = useState(!cachedStats);
  const [mounted, setMounted] = useState(false);
  const [broadcast, setBroadcast] = useState({ title: "", message: "", severity: "INFO" });
  const [broadcasting, setBroadcasting] = useState(false);

  async function loadStats({ silent = false } = {}) {
    try {
      if (!silent) setLoading(true);
      const res = await api.get("/super-admin/stats");
      const next = res.data?.data || null;
      setStats(next);
      if (next) setPageCache("super_admin_stats", next);
    } catch (err) {
      console.error("Super Admin stats error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMounted(true);
    loadStats({ silent: Boolean(getPageCache("super_admin_stats")) });
  }, []);

  const totalTenants = stats?.tenants?.total || 0;
  const activeTenants = stats?.tenants?.active || 0;
  const trialTenants = stats?.tenants?.trial || 0;
  const suspendedTenants = stats?.tenants?.suspended || 0;

  const estimatedMrr = Object.entries(stats?.plans || {}).reduce(
    (sum, [plan, count]) => sum + (PLAN_PRICES[plan] || 0) * Number(count || 0),
    0
  );

  const planChartData = PLAN_META.map((p) => {
    const tenants = Number(stats?.plans?.[p.plan] || 0);
    return {
      name: p.label,
      tenants,
      mrr: tenants * (PLAN_PRICES[p.plan] || 0),
      color: p.color,
    };
  });

  const statusChartData = [
    { name: "Active", value: activeTenants, color: "#10b981" },
    { name: "Trial", value: trialTenants, color: "#f59e0b" },
    { name: "Suspended", value: suspendedTenants, color: "#f43f5e" },
  ].filter((d) => d.value > 0);

  const recentTenants = stats?.recentTenants || [];
  const recentActivity = stats?.recentActivity || [];

  return (
    <div className="space-y-6">
      <DashboardHero
        badge="PLATFORM SUPER ADMIN • MULTI-TENANT CLOUD"
        title="Platform Super Admin Control Tower"
        subtitle="Live multi-tenant SaaS health, subscription revenue charts, tenant directory, and global audit trail."
        icon={ShieldCheck}
        theme="purple"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/super-admin/tenants"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
            >
              + Onboard Tenant
            </Link>
            <Link
              href="/super-admin/plans"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
            >
              <CreditCard className="size-3.5" /> Manage Plans
            </Link>
            <button
              type="button"
              onClick={() => loadStats({ silent: false })}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        }
        metrics={[
          { label: "Total Tenants", value: loading ? "..." : `${totalTenants} Companies` },
          { label: "Active MRR", value: loading ? "..." : `₹${estimatedMrr.toLocaleString("en-IN")}` },
          { label: "Branches & Users", value: loading ? "..." : `${stats?.platform?.totalBranches || 0} / ${stats?.platform?.totalUsers || 0}` },
          { label: "Cluster Uptime", value: loading ? "..." : formatUptime(stats?.platform?.uptime) },
        ]}
      />

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Total Transport Tenants"
          value={loading ? "..." : totalTenants}
          hint={`${activeTenants} Active • ${trialTenants} Trial • ${suspendedTenants} Suspended`}
          icon={Building2}
          tone="bg-blue-600 text-white"
        />
        <StatsCard
          label="Estimated Platform MRR"
          value={loading ? "..." : `₹${estimatedMrr.toLocaleString("en-IN")}`}
          hint="Monthly recurring SaaS revenue"
          icon={IndianRupee}
          tone="bg-emerald-600 text-white"
        />
        <StatsCard
          label="Branches & Staff Users"
          value={loading ? "..." : `${stats?.platform?.totalBranches || 0} / ${stats?.platform?.totalUsers || 0}`}
          hint="City Hubs / Operators across tenants"
          icon={Users}
          tone="bg-indigo-600 text-white"
        />
        <StatsCard
          label="Cluster Health & Uptime"
          value={loading ? "..." : "Operational"}
          hint={`DB: ${stats?.platform?.dbStatus || "CONNECTED"} • Up ${formatUptime(stats?.platform?.uptime)}`}
          icon={Activity}
          tone="bg-purple-600 text-white"
        />
      </div>

      {/* Platform Quick Control Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Super Admin Quick Modules
          </span>
          <span className="text-[11px] font-semibold text-slate-400">
            Platform Governance
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { href: "/super-admin/tenants", label: "Manage Tenants", icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200/80" },
            { href: "/super-admin/plans", label: "Plans & Feature Matrix", icon: CreditCard, tone: "bg-purple-50 text-purple-700 border-purple-200/80" },
            { href: "/super-admin/subscriptions", label: "Subscriptions & Revenue", icon: IndianRupee, tone: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
            { href: "/super-admin/branches", label: "All Tenant Branches", icon: MapPin, tone: "bg-indigo-50 text-indigo-700 border-indigo-200/80" },
            { href: "/super-admin/users", label: "Platform Users", icon: Users, tone: "bg-amber-50 text-amber-700 border-amber-200/80" },
            { href: "/super-admin/audit-logs", label: "Global Audit Logs", icon: Clock, tone: "bg-slate-100 text-slate-700 border-slate-200" },
            { href: "/super-admin/system", label: "System Health", icon: Activity, tone: "bg-cyan-50 text-cyan-700 border-cyan-200/80" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition hover:-translate-y-0.5 hover:shadow-xs ${item.tone}`}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Charts Row: Plan Revenue BarChart (2 cols) + Tenant Status Donut (1 col) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Subscription Tier &amp; MRR Distribution
              </h3>
              <p className="text-xs text-slate-500">
                Active tenants and monthly revenue contribution by SaaS plan
              </p>
            </div>
            <Link href="/super-admin/plans" className="text-xs font-bold text-blue-600 hover:underline">
              Manage Plans →
            </Link>
          </div>

          <div className="h-64 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={planChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value, name) =>
                      name === "mrr"
                        ? [`₹${Number(value).toLocaleString("en-IN")}`, "Monthly Revenue"]
                        : [value, "Tenants"]
                    }
                    contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }}
                  />
                  <Bar yAxisId="left" dataKey="tenants" name="tenants" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar yAxisId="right" dataKey="mrr" name="mrr" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
          <div className="border-b border-slate-100 pb-3 mb-2">
            <h3 className="text-base font-bold text-slate-900">Tenant Lifecycle Mix</h3>
            <p className="text-xs text-slate-500">Active vs Trial vs Suspended split</p>
          </div>

          <div className="h-48 w-full">
            {mounted && statusChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={74}
                    paddingAngle={4}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                {loading ? "Loading chart..." : "No tenant status data"}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-2">
            <div className="rounded-xl bg-emerald-50 p-2 border border-emerald-100">
              <p className="text-base font-black text-emerald-700">{activeTenants}</p>
              <p className="text-[10px] font-bold text-emerald-800">Active</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-2 border border-amber-100">
              <p className="text-base font-black text-amber-700">{trialTenants}</p>
              <p className="text-[10px] font-bold text-amber-800">Trial</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-2 border border-rose-100">
              <p className="text-base font-black text-rose-700">{suspendedTenants}</p>
              <p className="text-[10px] font-bold text-rose-800">Suspended</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Tenants Table & Activity Stream */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Transport Tenants</h3>
              <p className="text-xs text-slate-500">Latest onboarded transporter companies and plan status</p>
            </div>
            <Link
              href="/super-admin/tenants"
              className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              All Tenants <ArrowUpRight className="size-3.5" />
            </Link>
          </div>

          {recentTenants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
              {loading ? "Loading tenant overview..." : "No tenants onboarded yet."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-xs">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#0f1d40] text-slate-200 text-[11px] font-bold uppercase tracking-wider">
                    <th className="px-4 py-3 border-r border-white/10">Company</th>
                    <th className="px-4 py-3 border-r border-white/10">Plan</th>
                    <th className="px-4 py-3 border-r border-white/10">Status</th>
                    <th className="px-4 py-3 border-r border-white/10">Onboarded</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {recentTenants.map((t) => {
                    const planStyle =
                      PLAN_META.find((p) => p.plan === t.plan)?.badge ||
                      "bg-slate-100 text-slate-700 border-slate-200";
                    return (
                      <tr key={t._id} className="bg-white even:bg-slate-50/70 hover:bg-blue-50/60 transition-colors">
                        <td className="px-4 py-3 border-r border-slate-100">
                          <p className="font-bold text-slate-900">{t.name}</p>
                          <p className="text-[11px] text-slate-500">{t.email || t.phone || "—"}</p>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-100">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${planStyle}`}>
                            {t.plan || "BASIC"}
                          </span>
                        </td>
                        <td className="px-4 py-3 border-r border-slate-100">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              STATUS_BADGE[t.status] || STATUS_BADGE.ACTIVE
                            }`}
                          >
                            {t.status || "ACTIVE"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 border-r border-slate-100">
                          {t.createdAt
                            ? new Date(t.createdAt).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href="/super-admin/tenants"
                            className="inline-flex items-center rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
                          >
                            Manage →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Platform Activity Stream + Shortcuts */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900">Platform Activity Stream</h3>
              <Link
                href="/super-admin/audit-logs"
                className="text-xs font-bold text-blue-600 hover:text-blue-700"
              >
                Audit Trail →
              </Link>
            </div>

            <div className="space-y-2">
              {recentActivity.length > 0 ? (
                recentActivity.slice(0, 5).map((log) => (
                  <div
                    key={log._id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 border border-slate-200/80 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-slate-900 truncate">
                        [{log.module}] {log.action}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {log.companyId?.name || log.userName || "System"}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-400 font-mono flex items-center gap-1">
                      <Clock className="size-3" />
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-xs text-slate-400">
                  No recent activity recorded.
                </div>
              )}
            </div>
          </div>

          {/* Global Platform Broadcast */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">Global Tenant Broadcast</h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.delete("/super-admin/announcements");
                    toast.success("Active announcement cleared");
                  } catch {
                    toast.error("Failed to clear");
                  }
                }}
                className="text-[11px] font-bold text-rose-600 hover:underline"
              >
                Clear Banner
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBroadcasting(true);
                try {
                  await api.post("/super-admin/announcements", broadcast);
                  toast.success("Announcement published to all tenants!");
                  setBroadcast({ title: "", message: "", severity: "INFO" });
                } catch (err) {
                  toast.error(err?.response?.data?.message || "Failed to publish");
                } finally {
                  setBroadcasting(false);
                }
              }}
              className="space-y-2.5"
            >
              <Input
                required
                placeholder="Notice title (e.g. GSTR-1 Update Live)"
                value={broadcast.title}
                onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
                className="h-9 text-xs"
              />
              <Input
                required
                placeholder="Message for all transport companies..."
                value={broadcast.message}
                onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
                className="h-9 text-xs"
              />
              <div className="flex items-center gap-2">
                <select
                  value={broadcast.severity}
                  onChange={(e) => setBroadcast({ ...broadcast, severity: e.target.value })}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                >
                  <option value="INFO">Info (Blue)</option>
                  <option value="SUCCESS">Success (Green)</option>
                  <option value="WARNING">Warning (Amber)</option>
                </select>
                <Button
                  type="submit"
                  size="sm"
                  disabled={broadcasting}
                  className="flex-1 h-9 bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
                >
                  {broadcasting ? "Publishing..." : "Publish Banner"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
