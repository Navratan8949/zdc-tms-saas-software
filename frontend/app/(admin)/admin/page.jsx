"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Building2,
  Package,
  FileText,
  Truck,
  Receipt,
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  Bell,
  ArrowUpRight,
  Clock,
  RefreshCw,
  IndianRupee,
  BarChart3,
  WalletCards,
  Sparkles,
  X,
  Trash2,
  Plus,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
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
import { toast } from "sonner";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import api from "@/service/api";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const STATUS_PILL = {
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DELIVERED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  IN_TRANSIT: "bg-blue-50 text-blue-700 border-blue-200",
  DISPATCHED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  LOADED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PARTIAL: "bg-amber-50 text-amber-700 border-amber-200",
  UNPAID: "bg-rose-50 text-rose-700 border-rose-200",
  CREATED: "bg-slate-100 text-slate-700 border-slate-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function AdminDashboardPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const {
    hasBooking,
    hasLR,
    hasQuotation,
    hasTrips,
    hasBilling,
    hasFleet,
    hasExpenses,
    hasLoans,
    hasReports,
    hasPayroll,
    hasPayrollHR,
  } = useCompanyModules();

  const [mounted, setMounted] = useState(false);
  const [tenantCount, setTenantCount] = useState(0);
  const [bookingCount, setBookingCount] = useState(0);
  const [lrCount, setLrCount] = useState(0);
  const [tripStats, setTripStats] = useState({ total: 0, inTransit: 0, completed: 0 });
  const [invoiceStats, setInvoiceStats] = useState({
    total: 0,
    billed: 0,
    collected: 0,
    outstanding: 0,
  });
  const [officeExpenseTotal, setOfficeExpenseTotal] = useState(0);
  const [fleetStats, setFleetStats] = useState({ total: 0, available: 0, onTrip: 0, maintenance: 0 });
  const [loanStats, setLoanStats] = useState({ active: 0, monthlyEmi: 0, overdue: 0 });
  const [hrStats, setHrStats] = useState({ totalStaff: 0, pendingLeaves: 0 });
  const [quotationStats, setQuotationStats] = useState({ total: 0, open: 0 });

  const [recentTrips, setRecentTrips] = useState([]);
  const [recentBookings, setRecentBookings] = useState([]);
  const [recentInvoices, setRecentInvoices] = useState([]);
  const [overviewTab, setOverviewTab] = useState("trips");

  const [alerts, setAlerts] = useState([]);
  const [alertSummary, setAlertSummary] = useState({ critical: 0, warning: 0, unread: 0 });
  const [loading, setLoading] = useState(true);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(false);
  const [onboardingStatus, setOnboardingStatus] = useState({
    hasBranding: false,
    partiesCount: 0,
    vehiclesCount: 0,
    driversCount: 0,
    lrsCount: 0,
    tripsCount: 0,
    hasDemoData: false,
  });

  const handleClearDemoData = async () => {
    setClearingDemo(true);
    try {
      const res = await api.delete("/tenants/seed-demo");
      toast.success(res.data?.message || "Sample demo data removed!");
      await fetchDashboardStats();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not remove demo data");
    } finally {
      setClearingDemo(false);
    }
  };

  const allowBooking = hasBooking && canAccessAdminPath("/admin/bookings", user);
  const allowLR = hasLR && canAccessAdminPath("/admin/lrs", user);
  const allowQuotation = hasQuotation && canAccessAdminPath("/admin/quotations", user);
  const allowTrips = hasTrips && canAccessAdminPath("/admin/trips", user);
  const allowBilling = hasBilling && canAccessAdminPath("/admin/accounts", user);
  const allowFleet = hasFleet && canAccessAdminPath("/admin/fleet", user);
  const allowExpenses = hasExpenses && canAccessAdminPath("/admin/expenses", user);
  const allowLoans = hasLoans && canAccessAdminPath("/admin/expenses/loans", user);
  const allowReports = hasReports && canAccessAdminPath("/admin/reports", user);
  const allowPayroll = (hasPayrollHR || hasPayroll) && canAccessAdminPath("/admin/hr", user);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined" && user?.companyId?._id) {
      setChecklistDismissed(
        localStorage.getItem(`tms_onboarding_dismissed_${user.companyId._id}`) === "1"
      );
    }
  }, [user?.companyId?._id]);

  const fetchDashboardStats = useCallback(async () => {
    try {
      setLoading(true);
      if (isSuperAdmin) {
        const resTenants = await api.get("/tenants");
        setTenantCount(
          resTenants.data?.total || resTenants.data?.companies?.length || 0
        );
        return;
      }

      const bQuery = activeBranch?._id ? `&branchId=${activeBranch._id}` : "";
      const jobs = [];

      if (allowBooking) {
        jobs.push(
          api.get(`/bookings?limit=6${bQuery}`).then((r) => {
            setBookingCount(r.data?.total ?? r.data?.count ?? r.data?.bookings?.length ?? 0);
            setRecentBookings(r.data?.bookings || r.data?.data || []);
          })
        );
      }
      if (allowLR) {
        jobs.push(
          api.get(`/lrs?limit=1${bQuery}`).then((r) => {
            setLrCount(r.data?.total ?? r.data?.count ?? r.data?.lrs?.length ?? 0);
          })
        );
      }
      if (allowTrips) {
        jobs.push(
          api.get(`/trips?limit=6${bQuery}`).then((r) => {
            const s = r.data?.stats;
            setTripStats({
              total: r.data?.total ?? r.data?.count ?? s?.total ?? 0,
              inTransit: s?.dispatched || s?.inTransit || 0,
              completed: s?.completed || 0,
            });
            setRecentTrips(r.data?.trips || r.data?.data || []);
          })
        );
      }
      if (allowBilling) {
        jobs.push(
          api.get(`/invoices?limit=6${bQuery}`).then((r) => {
            const summary = r.data?.stats || r.data?.summary || {};
            const invList = r.data?.data || r.data?.invoices || [];
            setRecentInvoices(invList);
            setInvoiceStats({
              total: r.data?.pagination?.totalCount ?? r.data?.total ?? invList.length,
              billed: Number(summary.totalInvoiced ?? summary.totalBilled ?? 0),
              collected: Number(summary.totalCollected ?? 0),
              outstanding: Number(summary.totalOutstanding ?? 0),
            });
          })
        );
      }
      if (allowExpenses) {
        jobs.push(
          api.get(`/expenses/office?limit=50`).then((r) => {
            const list = r.data?.data || r.data?.expenses || [];
            const sum = list
              .filter((e) => e.status !== "CANCELLED")
              .reduce((acc, e) => acc + Number(e.amount || 0), 0);
            setOfficeExpenseTotal(sum);
          })
        );
      }
      if (allowFleet) {
        jobs.push(
          api.get(`/vehicles?limit=50`).then((r) => {
            const list = r.data?.vehicles || r.data?.data || [];
            const onTrip = list.filter((v) => v.status === "ON_TRIP" || v.status === "IN_TRANSIT").length;
            const maintenance = list.filter((v) => v.status === "MAINTENANCE").length;
            const total = r.data?.total ?? list.length;
            setFleetStats({
              total,
              onTrip,
              maintenance,
              available: Math.max(0, total - onTrip - maintenance),
            });
          })
        );
      }
      if (allowLoans) {
        jobs.push(
          api
            .get(`/loans?limit=25`)
            .then((r) => {
              const summary = r.data?.summary || {};
              const list = r.data?.data || [];
              setLoanStats({
                active: summary.activeLoansCount ?? list.filter((l) => l.status === "ACTIVE").length,
                monthlyEmi: Number(summary.totalMonthlyEmi || 0),
                overdue: Number(summary.overdueEmisCount || 0),
              });
            })
            .catch(() => {})
        );
      }
      if (allowPayroll) {
        jobs.push(
          Promise.all([
            api.get(`/staff-hr/staff`).catch(() => ({ data: {} })),
            api.get(`/staff-hr/leaves?status=PENDING`).catch(() => ({ data: {} })),
          ]).then(([sRes, lRes]) => {
            const staffList = sRes.data?.data || [];
            const leaveList = lRes.data?.data || [];
            setHrStats({
              totalStaff: staffList.length,
              pendingLeaves: leaveList.length,
            });
          })
        );
      }
      if (allowQuotation) {
        jobs.push(
          api
            .get(`/quotations?limit=25`)
            .then((r) => {
              const list = r.data?.data || [];
              const kpis = r.data?.kpis || {};
              setQuotationStats({
                total: kpis.total ?? list.length,
                open:
                  kpis.pending ??
                  list.filter((q) => ["DRAFT", "SENT", "NEGOTIATION"].includes(q.status)).length,
              });
            })
            .catch(() => {})
        );
      }

      if (user?.role === "COMPANY_ADMIN") {
        jobs.push(
          api.get("/tenants/onboarding-status").then((r) => {
            if (r.data?.success && r.data?.data) {
              setOnboardingStatus(r.data.data);
            }
          })
        );
      }

      jobs.push(
        api.get("/notifications/in-app-alerts").then((r) => {
          if (r.data?.success) {
            setAlerts((r.data.data?.alerts || []).slice(0, 5));
            setAlertSummary(
              r.data.data?.summary || { critical: 0, warning: 0, unread: 0 }
            );
          }
        })
      );

      await Promise.allSettled(jobs);
    } catch (err) {
      console.error("Dashboard stats fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [
    isSuperAdmin,
    activeBranch,
    allowBooking,
    allowLR,
    allowQuotation,
    allowTrips,
    allowBilling,
    allowExpenses,
    allowLoans,
    allowPayroll,
    allowFleet,
  ]);

  useEffect(() => {
    if (user) {
      fetchDashboardStats();
    }
  }, [user, fetchDashboardStats]);

  useEffect(() => {
    if (allowTrips) setOverviewTab("trips");
    else if (allowBooking) setOverviewTab("bookings");
    else if (allowBilling) setOverviewTab("invoices");
  }, [allowTrips, allowBooking, allowBilling]);

  // Permission-gated chart datasets
  const opsChartData = [
    allowBooking && { stage: "Bookings", count: bookingCount, fill: "#2563eb" },
    allowLR && { stage: "LRs Issued", count: lrCount, fill: "#10b981" },
    allowTrips && { stage: "Live Trips", count: tripStats.inTransit, fill: "#4f46e5" },
    allowTrips && { stage: "Completed", count: tripStats.completed, fill: "#0d9488" },
  ].filter(Boolean);

  const financeChartData = [
    allowBilling && { name: "Billed", amount: invoiceStats.billed, fill: "#2563eb" },
    allowBilling && { name: "Collected", amount: invoiceStats.collected, fill: "#10b981" },
    allowBilling && { name: "Outstanding", amount: invoiceStats.outstanding, fill: "#f43f5e" },
    allowExpenses && { name: "Petty Cash", amount: officeExpenseTotal, fill: "#f59e0b" },
  ].filter(Boolean);

  const fleetPieData = allowFleet
    ? [
        { name: "Available", value: fleetStats.available, color: "#10b981" },
        { name: "On Highway", value: fleetStats.onTrip, color: "#2563eb" },
        { name: "Workshop", value: fleetStats.maintenance, color: "#f59e0b" },
      ].filter((d) => d.value > 0)
    : [];

  const showOpsChart = opsChartData.length > 0;
  const showFinanceChart = financeChartData.length > 0;
  const showTables = allowTrips || allowBooking || allowBilling;

  const quickShortcuts = [
    allowBooking && { href: "/admin/bookings", label: "Bookings", icon: Package, tone: "bg-blue-50 text-blue-700 border-blue-200/80" },
    allowQuotation && { href: "/admin/quotations", label: "Quotations", icon: Sparkles, tone: "bg-violet-50 text-violet-700 border-violet-200/80" },
    allowLR && { href: "/admin/lrs", label: "LR / Bilty", icon: FileText, tone: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
    allowTrips && { href: "/admin/trips", label: "Trips & Dispatch", icon: Truck, tone: "bg-indigo-50 text-indigo-700 border-indigo-200/80" },
    allowBilling && { href: "/admin/accounts", label: "GST Billing", icon: Receipt, tone: "bg-cyan-50 text-cyan-700 border-cyan-200/80" },
    allowExpenses && { href: "/admin/expenses", label: "Petty Cash", icon: WalletCards, tone: "bg-amber-50 text-amber-700 border-amber-200/80" },
    allowLoans && { href: "/admin/expenses/loans", label: "Loans & EMI", icon: IndianRupee, tone: "bg-rose-50 text-rose-700 border-rose-200/80" },
    allowFleet && { href: "/admin/fleet", label: "Fleet & P&L", icon: ShieldCheck, tone: "bg-teal-50 text-teal-700 border-teal-200/80" },
    allowReports && { href: "/admin/reports", label: "Tax & P&L Reports", icon: BarChart3, tone: "bg-slate-100 text-slate-700 border-slate-200" },
    allowPayroll && { href: "/admin/hr", label: "Staff HR & Payroll", icon: Clock, tone: "bg-sky-50 text-sky-700 border-sky-200/80" },
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Executive Command Hero */}
      <DashboardHero
        badge={
          isSuperAdmin
            ? "PLATFORM SUPER ADMIN"
            : `${user?.companyId?.plan || "TRIAL"} CLOUD • ${activeBranch?.branchCode || "HO"} HUB`
        }
        title={
          isSuperAdmin
            ? "Platform Super Admin Dashboard"
            : `${user?.companyId?.name || "Transport"} Control Tower`
        }
        subtitle={
          isSuperAdmin
            ? "Manage SaaS tenants, company onboarding, subscription limits, and platform health."
            : `Signed in as ${user?.fullName || "User"} (${(user?.role || "").replace(/_/g, " ")}) • Branch: ${activeBranch?.name || "Head Office"}`
        }
        icon={Activity}
        theme="navy"
        actions={
          !isSuperAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              {allowBooking && (
                <Link
                  href="/admin/bookings"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
                >
                  <Plus className="size-3.5" /> New Booking
                </Link>
              )}
              {allowLR && (
                <Link
                  href="/admin/lrs"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
                >
                  <FileText className="size-3.5" /> Issue LR
                </Link>
              )}
              {allowTrips && (
                <Link
                  href="/admin/trips"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
                >
                  <Truck className="size-3.5" /> Dispatch Trip
                </Link>
              )}
              {user?.role === "COMPANY_ADMIN" && onboardingStatus.hasDemoData && (
                <button
                  type="button"
                  onClick={handleClearDemoData}
                  disabled={clearingDemo || loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 px-3 py-2 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30 transition"
                >
                  <Trash2 className="size-3.5" />
                  {clearingDemo ? "Removing..." : "Clear Demo"}
                </button>
              )}
              <button
                type="button"
                onClick={fetchDashboardStats}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
              >
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          )
        }
        metrics={
          !isSuperAdmin
            ? [
                {
                  label: "Live on Highway",
                  value: loading ? "..." : `${tripStats.inTransit} Trips`,
                },
                {
                  label: "Bilties Issued",
                  value: loading ? "..." : `${lrCount} LRs`,
                },
                {
                  label: "Available Fleet",
                  value: loading ? "..." : `${fleetStats.available} / ${fleetStats.total} Trucks`,
                },
                {
                  label: "Open Radar Alerts",
                  value: loading ? "..." : `${alertSummary.unread || 0} Action Items`,
                },
              ]
            : []
        }
      />

      {/* SaaS Getting Started Checklist (shown to Company Admin until 5-step setup is done or dismissed) */}
      {!isSuperAdmin &&
        !loading &&
        !checklistDismissed &&
        user?.role === "COMPANY_ADMIN" && (() => {
          const setupSteps = [
            {
              label: "1. Company Branding & Logo",
              done: onboardingStatus.hasBranding,
              href: "/admin/profile",
            },
            {
              label: "2. Add First Party",
              done: onboardingStatus.partiesCount > 0,
              href: "/admin/masters/parties",
            },
            allowFleet && {
              label: "3. Add First Truck",
              done: (onboardingStatus.vehiclesCount || fleetStats.total) > 0,
              href: "/admin/fleet/vehicles",
            },
            allowFleet && {
              label: "4. Onboard First Driver",
              done: onboardingStatus.driversCount > 0,
              href: "/admin/fleet/drivers",
            },
            allowLR && {
              label: "5. Issue First LR / Bilty",
              done: (onboardingStatus.lrsCount || lrCount) > 0,
              href: "/admin/lrs",
            },
          ].filter(Boolean);

          const completedCount = setupSteps.filter((s) => s.done).length;
          const pct = setupSteps.length > 0 ? Math.round((completedCount / setupSteps.length) * 100) : 100;
          if (completedCount === setupSteps.length) return null;

          return (
            <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/80 via-white to-indigo-50/60 p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-blue-600" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Quick SaaS Setup Checklist ({completedCount}/{setupSteps.length} Complete • {pct}%)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Complete these 5 quick steps to launch live transport operations on your {user?.companyId?.plan || "TRIAL"} plan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onboardingStatus.hasDemoData ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={clearingDemo}
                      onClick={handleClearDemoData}
                      className="h-8 rounded-xl border-rose-300 bg-white text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="size-3.5 mr-1.5" />
                      {clearingDemo ? "Removing Sample Data..." : "Remove Sample Data"}
                    </Button>
                  ) : (
                    lrCount === 0 &&
                    tripStats.total === 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={seedingDemo}
                        onClick={async () => {
                          setSeedingDemo(true);
                          try {
                            const res = await api.post("/tenants/seed-demo");
                            toast.success(res.data?.message || "Sample demo data loaded!");
                            await fetchDashboardStats();
                          } catch (err) {
                            toast.error(err?.response?.data?.message || "Could not load demo data");
                          } finally {
                            setSeedingDemo(false);
                          }
                        }}
                        className="h-8 rounded-xl border-blue-300 bg-white text-xs font-bold text-blue-700 hover:bg-blue-50"
                      >
                        {seedingDemo ? "Loading Sample Data..." : "1-Click Load Sample Demo Data"}
                      </Button>
                    )
                  )}
                  <Link
                    href="/admin/subscription"
                    className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-500 transition"
                  >
                    View Plan &amp; Quotas →
                  </Link>
                  <button
                    type="button"
                    title="Dismiss checklist"
                    onClick={() => {
                      setChecklistDismissed(true);
                      if (typeof window !== "undefined" && user?.companyId?._id) {
                        localStorage.setItem(`tms_onboarding_dismissed_${user.companyId._id}`, "1");
                      }
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {setupSteps.map((step) => (
                  <Link
                    key={step.label}
                    href={step.href}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                      step.done
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-800 hover:border-blue-400"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CheckCircle2
                        className={`size-4 shrink-0 ${
                          step.done ? "text-emerald-600" : "text-slate-300"
                        }`}
                      />
                      {step.label}
                    </span>
                    <ArrowUpRight className="size-3.5 text-slate-400 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          );
        })()}

      {/* Top Permission-Gated KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isSuperAdmin ? (
          <>
            <StatsCard
              label="Active Tenants"
              value={loading ? "..." : tenantCount}
              hint="Transport Companies"
              icon={Building2}
              tone="bg-blue-600 text-white"
            />
            <StatsCard
              label="System Status"
              value="Operational"
              hint="All Services Online"
              icon={CheckCircle2}
              tone="bg-emerald-600 text-white"
            />
            <StatsCard
              label="Tenant Isolation"
              value="Active"
              hint="Strict Server Guards"
              icon={ShieldCheck}
              tone="bg-amber-600 text-white"
            />
            <StatsCard
              label="Console"
              value="Ready"
              hint="Manage in /super-admin"
              icon={TrendingUp}
              tone="bg-indigo-600 text-white"
            />
          </>
        ) : (
          <>
            {allowBooking && (
              <StatsCard
                label="Consignment Bookings"
                value={loading ? "..." : bookingCount}
                hint="Total Booked Consignments"
                icon={Package}
                tone="bg-blue-600 text-white"
              />
            )}
            {allowLR && (
              <StatsCard
                label="Lorry Receipts (LRs)"
                value={loading ? "..." : lrCount}
                hint="Atomic Bilties Issued"
                icon={FileText}
                tone="bg-emerald-600 text-white"
              />
            )}
            {allowTrips && (
              <StatsCard
                label="Trips & Active Highway"
                value={loading ? "..." : `${tripStats.total} (${tripStats.inTransit} Live)`}
                hint={`${tripStats.completed} Completed Manifests`}
                icon={Truck}
                tone="bg-indigo-600 text-white"
              />
            )}
            {allowBilling && (
              <StatsCard
                label="Pending Receivables"
                value={loading ? "..." : formatINR(invoiceStats.outstanding)}
                hint={`${invoiceStats.total} Total GST Invoices`}
                icon={IndianRupee}
                tone="bg-amber-600 text-white"
              />
            )}
            {allowExpenses && !allowBilling && (
              <StatsCard
                label="Office & Petty Cash"
                value={loading ? "..." : formatINR(officeExpenseTotal)}
                hint="Recorded branch expenses"
                icon={WalletCards}
                tone="bg-amber-600 text-white"
              />
            )}
            {allowFleet && !allowBooking && (
              <StatsCard
                label="Fleet Trucks"
                value={loading ? "..." : fleetStats.total}
                hint={`${fleetStats.onTrip} On Highway • ${fleetStats.maintenance} Workshop`}
                icon={Truck}
                tone="bg-blue-600 text-white"
              />
            )}
          </>
        )}
      </div>

      {/* Permission-Gated Quick Module Launchpad & Secondary Pulse */}
      {!isSuperAdmin && quickShortcuts.length > 0 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Your Permitted Modules &amp; Quick Shortcuts
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {quickShortcuts.length} Modules Unlocked
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {quickShortcuts.map((item) => {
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

          {(allowQuotation || allowLoans || allowPayroll || allowReports) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {allowQuotation && (
                <Link href="/admin/quotations" className="block">
                  <StatsCard
                    label="Quotations & Tenders"
                    value={loading ? "..." : quotationStats.total}
                    hint={`${quotationStats.open} Open / Under Negotiation`}
                    icon={Sparkles}
                    color="purple"
                  />
                </Link>
              )}
              {allowLoans && (
                <Link href="/admin/expenses/loans" className="block">
                  <StatsCard
                    label="Vehicle Loans & EMI"
                    value={loading ? "..." : `${loanStats.active} Active`}
                    hint={`EMI: ${formatINR(loanStats.monthlyEmi)}/mo${loanStats.overdue > 0 ? ` • ${loanStats.overdue} Overdue` : ""}`}
                    icon={IndianRupee}
                    color={loanStats.overdue > 0 ? "rose" : "indigo"}
                  />
                </Link>
              )}
              {allowPayroll && (
                <Link href="/admin/hr" className="block">
                  <StatsCard
                    label="Office Staff & HR"
                    value={loading ? "..." : `${hrStats.totalStaff} Staff`}
                    hint={`${hrStats.pendingLeaves} Pending Leave Requests`}
                    icon={Clock}
                    color={hrStats.pendingLeaves > 0 ? "amber" : "blue"}
                  />
                </Link>
              )}
              {allowReports && (
                <Link href="/admin/reports" className="block">
                  <StatsCard
                    label="GSTR-1 & P&L Suite"
                    value={loading ? "..." : formatINR(invoiceStats.collected)}
                    hint="Collections, TDS 194C & Truck P&L"
                    icon={BarChart3}
                    color="emerald"
                  />
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* Permission-Gated Visual Charts Row */}
      {!isSuperAdmin && (showOpsChart || showFinanceChart || allowFleet) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {showOpsChart && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Operations Pipeline</h3>
                  <p className="text-xs text-slate-500">Smooth volume flow across permitted stages</p>
                </div>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-extrabold text-blue-700">
                  {opsChartData.reduce((s, d) => s + Number(d.count || 0), 0)} Total
                </span>
              </div>
              <div className="h-56 w-full">
                {mounted ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={opsChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="opsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px", boxShadow: "0 10px 25px -5px rgba(15,23,42,0.1)" }} />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke="#2563eb"
                        strokeWidth={3}
                        fill="url(#opsAreaGrad)"
                        dot={{ r: 4, fill: "#2563eb", strokeWidth: 2, stroke: "#fff" }}
                        activeDot={{ r: 6 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : null}
              </div>
            </div>
          )}

          {showFinanceChart && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Financial Summary (₹)</h3>
                  <p className="text-xs text-slate-500">Billing, collections &amp; expenses</p>
                </div>
                {allowBilling && (
                  <Link href="/admin/accounts" className="text-xs font-bold text-blue-600 hover:underline">
                    Accounts →
                  </Link>
                )}
              </div>
              <div className="h-56 w-full">
                {mounted && financeChartData.some((d) => Number(d.amount || 0) > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={financeChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                      />
                      <Tooltip
                        formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Amount"]}
                        contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }}
                      />
                      <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                        {financeChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full rounded-xl border border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-center p-4 space-y-2">
                    <div className="size-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center ring-1 ring-amber-200/80">
                      <IndianRupee className="size-5" />
                    </div>
                    <p className="text-xs font-bold text-slate-800">No Billing / Expense Totals Yet</p>
                    <p className="text-[11px] text-slate-500 max-w-[220px]">
                      Generate GST invoices or record petty cash to see live revenue bars here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {allowFleet && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Fleet Utilization</h3>
                  <p className="text-xs text-slate-500">{fleetStats.total} registered trucks</p>
                </div>
                <Link href="/admin/fleet" className="text-xs font-bold text-blue-600 hover:underline">
                  Fleet →
                </Link>
              </div>
              <div className="h-44 w-full">
                {mounted && fleetPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={fleetPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={42}
                        outerRadius={66}
                        paddingAngle={4}
                      >
                        {fleetPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    {loading ? "Loading fleet chart..." : "No vehicles registered yet"}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-emerald-50 p-2 border border-emerald-100">
                  <p className="text-sm font-black text-emerald-700">{fleetStats.available}</p>
                  <p className="text-[10px] font-bold text-emerald-800">Available</p>
                </div>
                <div className="rounded-xl bg-blue-50 p-2 border border-blue-100">
                  <p className="text-sm font-black text-blue-700">{fleetStats.onTrip}</p>
                  <p className="text-[10px] font-bold text-blue-800">On Trip</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-2 border border-amber-100">
                  <p className="text-sm font-black text-amber-700">{fleetStats.maintenance}</p>
                  <p className="text-[10px] font-bold text-amber-800">Workshop</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Executive Overview Grid: Live Tables + Operations Radar */}
      {!isSuperAdmin ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {showTables && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
                  {allowTrips && (
                    <button
                      type="button"
                      onClick={() => setOverviewTab("trips")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        overviewTab === "trips"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Recent Trips ({recentTrips.length})
                    </button>
                  )}
                  {allowBooking && (
                    <button
                      type="button"
                      onClick={() => setOverviewTab("bookings")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        overviewTab === "bookings"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Recent Bookings ({recentBookings.length})
                    </button>
                  )}
                  {allowBilling && (
                    <button
                      type="button"
                      onClick={() => setOverviewTab("invoices")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        overviewTab === "invoices"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Recent Invoices ({recentInvoices.length})
                    </button>
                  )}
                </div>

                <Link
                  href={
                    overviewTab === "trips"
                      ? "/admin/trips"
                      : overviewTab === "bookings"
                      ? "/admin/bookings"
                      : "/admin/accounts"
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
                >
                  View All <ArrowUpRight className="size-3.5" />
                </Link>
              </div>

              {overviewTab === "trips" && allowTrips && (
                recentTrips.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                    {loading ? "Loading recent trips..." : "Abhi koi trip manifest create nahi hua hai."}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-xs">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#0f1d40] text-slate-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="px-4 py-3 border-r border-white/10">Trip #</th>
                          <th className="px-4 py-3 border-r border-white/10">Vehicle</th>
                          <th className="px-4 py-3 border-r border-white/10">Route</th>
                          <th className="px-4 py-3 border-r border-white/10">Status</th>
                          <th className="px-4 py-3 text-right">Driver</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {recentTrips.map((t) => (
                          <tr key={t._id} className="bg-white even:bg-slate-50/70 hover:bg-blue-50/60 transition-colors">
                            <td className="px-4 py-3 font-bold text-slate-900 font-mono text-xs border-r border-slate-100">{t.tripNumber}</td>
                            <td className="px-4 py-3 border-r border-slate-100">
                              <span className="inline-flex rounded-md bg-slate-100 border border-slate-200/80 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                                {t.vehicleNumber || "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 font-medium border-r border-slate-100">
                              {t.originCity || "Origin"} → {t.destinationCity || "Dest"}
                            </td>
                            <td className="px-4 py-3 border-r border-slate-100">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                  STATUS_PILL[t.status] || STATUS_PILL.CREATED
                                }`}
                              >
                                {t.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-xs font-medium text-slate-700">
                              {t.driver?.name || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}

              {overviewTab === "bookings" && allowBooking && (
                recentBookings.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                    {loading ? "Loading bookings..." : "Abhi koi booking nahi hai."}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-xs">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#0f1d40] text-slate-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="px-4 py-3 border-r border-white/10">Booking #</th>
                          <th className="px-4 py-3 border-r border-white/10">Party</th>
                          <th className="px-4 py-3 border-r border-white/10">Route</th>
                          <th className="px-4 py-3 border-r border-white/10">Status</th>
                          <th className="px-4 py-3 text-right">Freight</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {recentBookings.map((b) => (
                          <tr key={b._id} className="bg-white even:bg-slate-50/70 hover:bg-blue-50/60 transition-colors">
                            <td className="px-4 py-3 font-bold text-slate-900 font-mono text-xs border-r border-slate-100">{b.bookingNumber}</td>
                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 border-r border-slate-100">
                              {b.consignor?.name || b.customerName || "—"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 border-r border-slate-100">
                              {b.originCity || "—"} → {b.destinationCity || "—"}
                            </td>
                            <td className="px-4 py-3 border-r border-slate-100">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                  STATUS_PILL[b.status] || STATUS_PILL.CREATED
                                }`}
                              >
                                {b.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                              {formatINR(b.freightAmount || b.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}

              {overviewTab === "invoices" && allowBilling && (
                recentInvoices.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                    {loading ? "Loading invoices..." : "Abhi koi GST invoice nahi hai."}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-xs">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#0f1d40] text-slate-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="px-4 py-3 border-r border-white/10">Invoice #</th>
                          <th className="px-4 py-3 border-r border-white/10">Party</th>
                          <th className="px-4 py-3 border-r border-white/10">Status</th>
                          <th className="px-4 py-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {recentInvoices.map((inv) => (
                          <tr key={inv._id} className="bg-white even:bg-slate-50/70 hover:bg-blue-50/60 transition-colors">
                            <td className="px-4 py-3 font-bold text-slate-900 font-mono text-xs border-r border-slate-100">
                              {inv.invoiceNumber}
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 border-r border-slate-100">
                              {inv.customerName || inv.customerId?.name || "—"}
                            </td>
                            <td className="px-4 py-3 border-r border-slate-100">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                  STATUS_PILL[inv.status] || STATUS_PILL.UNPAID
                                }`}
                              >
                                {inv.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                              {formatINR(inv.netInvoiceAmount ?? inv.grandTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
            </div>
          )}

          {/* Live Operations & Compliance Radar */}
          <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col ${showTables ? "" : "lg:col-span-3"}`}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="size-4 text-rose-600" />
                Live Operations Radar
              </h3>
              {alertSummary.unread > 0 && (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                  {alertSummary.unread} Action
                </span>
              )}
            </div>

            {alerts.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center space-y-1.5">
                <CheckCircle2 className="size-6 text-emerald-600" />
                <p className="text-xs font-bold text-slate-800">All Operations Healthy</p>
                <p className="text-[11px] text-slate-500">
                  No expired documents or critical alerts today.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {alerts.slice(0, 5).map((alert) => {
                  const isCritical = alert.severity === "CRITICAL";
                  const isWarn = alert.severity === "WARNING";
                  return (
                    <Link
                      key={alert._id}
                      href={alert.link || "/admin"}
                      className={`block rounded-xl border border-slate-200/80 border-l-4 ${
                        isCritical
                          ? "border-l-rose-500 bg-rose-50/40"
                          : isWarn
                          ? "border-l-amber-500 bg-amber-50/40"
                          : "border-l-blue-500 bg-slate-50/70"
                      } p-3 hover:border-slate-300 hover:bg-white hover:shadow-xs transition`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            isCritical
                              ? "bg-rose-100 text-rose-700"
                              : isWarn
                              ? "bg-amber-100 text-amber-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          <AlertTriangle className="size-3 shrink-0" />
                          {alert.severity}
                        </span>
                        <ArrowUpRight className="size-3.5 text-slate-400" />
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-slate-900 line-clamp-1">
                        {alert.title}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Super Admin Console</h3>
            <p className="text-xs text-slate-500 mt-1">
              Manage all tenant companies, module presets, plans &amp; system health.
            </p>
          </div>
          <Button asChild className="bg-blue-600 hover:bg-blue-500 text-white font-bold">
            <Link href="/super-admin">Open Super Admin Overview →</Link>
          </Button>
        </div>
      )}

    </div>
  );
}
