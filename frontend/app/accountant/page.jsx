"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  Calculator,
  LayoutDashboard,
  FileText,
  Receipt,
  Wallet,
  BarChart3,
  RefreshCw,
  Download,
  Plus,
  Search,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  ArrowUpRight,
  LogIn,
  Building2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { PortalPanelShell } from "@/components/admin/portal-panel-shell";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
import { SimplePagination } from "@/components/admin/simple-pagination";
import { downloadCsv } from "@/lib/csv-export";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { selectUser, fetchUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import {
  getInvoices,
  getUnbilledLRs,
  createInvoice,
  getReceipts,
  createReceipt,
  getSettlements,
  downloadTallySalesXml,
  downloadMargSalesXml,
  downloadTallyReceiptsXml,
  downloadTallySettlementsXml,
} from "@/service/account.service";
import { getOfficeExpenses, createOfficeExpense } from "@/service/expense.service";
import {
  getGstr1Report,
  getTds194cReport,
  getCustomerAgingReport,
} from "@/service/report.service";

const ALLOWED_ACCOUNTANT_ROLES = new Set([
  "ACCOUNTANT",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "SUPER_ADMIN",
]);

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const INVOICE_BADGE = {
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PARTIAL: "bg-amber-50 text-amber-700 border-amber-200",
  UNPAID: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
};

export default function AccountantPortalPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const {
    hasAccountantPortal,
    hasBilling,
    hasExpenses,
    hasReports,
    hasLR,
    hasTrips,
    hasCreditDebitNotes,
    hasCashbook,
    hasEwayBill,
    hasModule,
  } = useCompanyModules();

  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Core Finance Datasets
  const [invoices, setInvoices] = useState([]);
  const [unbilledLrs, setUnbilledLrs] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [gstr1, setGstr1] = useState({ summary: {}, records: [] });
  const [tds194c, setTds194c] = useState({ summary: {}, records: [] });
  const [aging, setAging] = useState({ summary: {}, records: [] });

  // Filters
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatus, setInvoiceStatus] = useState("ALL");
  const [invPage, setInvPage] = useState(1);
  const [invPageSize, setInvPageSize] = useState(10);
  const [expenseSubTab, setExpenseSubTab] = useState("office");
  const [reportSubTab, setReportSubTab] = useState("gstr1");

  // Modals
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [receiptForm, setReceiptForm] = useState({
    invoiceId: "",
    customerId: "",
    amountReceived: "",
    paymentMode: "NEFT",
    referenceNumber: "",
    remarks: "",
  });

  const [expenseForm, setExpenseForm] = useState({
    category: "OFFICE_RENT",
    amount: "",
    paymentMode: "CASH",
    paidTo: "",
    description: "",
  });

  const [selectedLrIds, setSelectedLrIds] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState({
    gstRate: "5",
    isRcm: false,
    remarks: "",
  });

  useEffect(() => {
    let mounted = true;
    async function verifyAuth() {
      try {
        if (!user) {
          await dispatch(fetchUser()).unwrap();
        }
      } catch {
        // Handled by unauthenticated UI state
      } finally {
        if (mounted) setAuthChecked(true);
      }
    }
    verifyAuth();
    return () => {
      mounted = false;
    };
  }, [dispatch, user]);

  const loadFinanceData = useCallback(async (showToast = false) => {
    setRefreshing(true);
    try {
      const [
        invRes,
        unbilledRes,
        recRes,
        expRes,
        setRes,
        gstrRes,
        tdsRes,
        agingRes,
      ] = await Promise.allSettled([
        getInvoices({ limit: 50 }),
        hasBilling && hasLR ? getUnbilledLRs() : Promise.resolve({ lrs: [] }),
        hasBilling ? getReceipts({ limit: 50 }) : Promise.resolve({ receipts: [] }),
        hasExpenses ? getOfficeExpenses({ limit: 50 }) : Promise.resolve({ expenses: [] }),
        hasExpenses && hasTrips ? getSettlements({ limit: 50 }) : Promise.resolve({ settlements: [] }),
        hasReports ? getGstr1Report() : Promise.resolve({ summary: {}, records: [] }),
        hasReports ? getTds194cReport() : Promise.resolve({ summary: {}, records: [] }),
        hasReports ? getCustomerAgingReport() : Promise.resolve({ summary: {}, records: [] }),
      ]);

      if (invRes.status === "fulfilled") {
        setInvoices(invRes.value?.data || invRes.value?.invoices || []);
      }
      if (unbilledRes.status === "fulfilled") {
        setUnbilledLrs(unbilledRes.value?.data || unbilledRes.value?.lrs || []);
      }
      if (recRes.status === "fulfilled") {
        setReceipts(recRes.value?.data || recRes.value?.receipts || []);
      }
      if (expRes.status === "fulfilled") {
        setExpenses(expRes.value?.data || expRes.value?.expenses || []);
      }
      if (setRes.status === "fulfilled") {
        setSettlements(setRes.value?.data || setRes.value?.settlements || []);
      }
      if (gstrRes.status === "fulfilled") {
        setGstr1(
          gstrRes.value?.data || {
            summary: gstrRes.value?.summary || {},
            records: gstrRes.value?.records || [],
          }
        );
      }
      if (tdsRes.status === "fulfilled") {
        setTds194c(
          tdsRes.value?.data || {
            summary: tdsRes.value?.summary || {},
            records: tdsRes.value?.records || [],
          }
        );
      }
      if (agingRes.status === "fulfilled") {
        setAging(
          agingRes.value?.data || {
            summary: agingRes.value?.summary || {},
            records: agingRes.value?.records || [],
          }
        );
      }

      if (showToast) toast.success("Finance ledger refreshed");
    } catch {
      toast.error("Could not load some finance records");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (authChecked && user && ALLOWED_ACCOUNTANT_ROLES.has(user.role)) {
      loadFinanceData(false);
    } else if (authChecked) {
      setLoading(false);
    }
  }, [authChecked, user, loadFinanceData]);

  // Derived KPIs
  const activeInvoices = invoices.filter((i) => i.status !== "CANCELLED");
  const totalBilled = activeInvoices.reduce((s, i) => s + Number(i.grandTotal || 0), 0);
  const totalCollected = activeInvoices.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  const totalOutstanding = activeInvoices.reduce(
    (s, i) => s + Math.max(0, Number(i.balanceDue ?? (i.grandTotal || 0) - (i.paidAmount || 0))),
    0
  );
  const totalOfficeExpenses = expenses
    .filter((e) => e.status !== "CANCELLED")
    .reduce((s, e) => s + Number(e.amount || 0), 0);

  const filteredInvoices = invoices.filter((inv) => {
    const matchStatus = invoiceStatus === "ALL" || inv.status === invoiceStatus;
    const q = invoiceSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      (inv.invoiceNumber || "").toLowerCase().includes(q) ||
      (inv.customerName || inv.customerId?.name || "").toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  function openReceiptForInvoice(inv) {
    const due = Math.max(
      0,
      Number(inv.balanceDue ?? (inv.grandTotal || 0) - (inv.paidAmount || 0))
    );
    setReceiptForm({
      invoiceId: inv._id,
      customerId: inv.customerId?._id || inv.customerId || "",
      amountReceived: due ? String(due) : "",
      paymentMode: "NEFT",
      referenceNumber: "",
      remarks: `Payment against ${inv.invoiceNumber}`,
    });
    setReceiptModalOpen(true);
  }

  async function handleCreateReceipt(e) {
    e.preventDefault();
    if (!receiptForm.amountReceived || Number(receiptForm.amountReceived) <= 0) {
      toast.error("Valid amount enter karein");
      return;
    }
    setSubmitting(true);
    try {
      await createReceipt({
        invoiceId: receiptForm.invoiceId || undefined,
        customerId: receiptForm.customerId || undefined,
        amountReceived: Number(receiptForm.amountReceived),
        paymentMode: receiptForm.paymentMode,
        referenceNumber: receiptForm.referenceNumber,
        remarks: receiptForm.remarks,
      });
      toast.success("Money receipt recorded!");
      setReceiptModalOpen(false);
      setReceiptForm({
        invoiceId: "",
        customerId: "",
        amountReceived: "",
        paymentMode: "NEFT",
        referenceNumber: "",
        remarks: "",
      });
      loadFinanceData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record receipt");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateExpense(e) {
    e.preventDefault();
    if (!expenseForm.amount || Number(expenseForm.amount) <= 0) {
      toast.error("Valid expense amount enter karein");
      return;
    }
    setSubmitting(true);
    try {
      await createOfficeExpense({
        category: expenseForm.category,
        amount: Number(expenseForm.amount),
        paymentMode: expenseForm.paymentMode,
        paidTo: expenseForm.paidTo,
        description: expenseForm.description,
      });
      toast.success("Office expense voucher saved!");
      setExpenseModalOpen(false);
      setExpenseForm({
        category: "OFFICE_RENT",
        amount: "",
        paymentMode: "CASH",
        paidTo: "",
        description: "",
      });
      loadFinanceData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save expense");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    if (selectedLrIds.length === 0) {
      toast.error("Kam se kam ek unbilled LR select karein");
      return;
    }
    const firstLr = unbilledLrs.find((lr) => lr._id === selectedLrIds[0]);
    const customerId = firstLr?.consignor?._id || firstLr?.customerId?._id || firstLr?.customerId;
    setSubmitting(true);
    try {
      await createInvoice({
        lrIds: selectedLrIds,
        customerId: customerId || undefined,
        gstRate: Number(invoiceForm.gstRate || 5),
        isRcm: Boolean(invoiceForm.isRcm),
        remarks: invoiceForm.remarks,
      });
      toast.success("GST Invoice generated!");
      setInvoiceModalOpen(false);
      setSelectedLrIds([]);
      loadFinanceData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate invoice");
    } finally {
      setSubmitting(false);
    }
  }

  if (!authChecked || (loading && user)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="size-8 animate-spin text-emerald-600" />
          <p className="text-sm font-semibold">Loading Accountant Desk...</p>
        </div>
      </div>
    );
  }

  if (!user || !ALLOWED_ACCOUNTANT_ROLES.has(user.role)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200">
            <Calculator className="size-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Accountant Desk Login Required
          </h1>
          <p className="text-sm text-slate-600">
            Is dedicated Finance & Billing panel ko access karne ke liye apne{" "}
            <span className="font-semibold text-slate-900">Accountant</span> account se sign in
            karein.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              onClick={() => router.push("/login")}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              <LogIn className="size-4 mr-2" /> Sign In to Accountant Panel
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/">Back Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!hasAccountantPortal && user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
            <Calculator className="size-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Accountant Desk Module Disabled
          </h1>
          <p className="text-sm text-slate-600">
            Aapki company ke current subscription plan me{" "}
            <span className="font-semibold text-slate-900">Dedicated Accountant Desk</span>{" "}
            enabled nahi hai. Super Admin se is module ko activate karwayein.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button asChild className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold">
              <Link href="/admin">Open Standard Workspace</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/">Back Home</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { key: "overview", label: "Finance Overview", icon: LayoutDashboard },
    hasBilling && {
      key: "invoices",
      label: "GST Invoices",
      icon: FileText,
      badge: activeInvoices.filter((i) => i.status !== "PAID").length || undefined,
    },
    hasBilling && {
      key: "receipts",
      label: "Money Receipts",
      icon: Receipt,
      badge: receipts.length || undefined,
    },
    hasExpenses && { key: "expenses", label: "Expenses & Settlements", icon: Wallet },
    hasReports && { key: "reports", label: "GSTR-1, TDS & Aging", icon: BarChart3 },
  ].filter(Boolean);

  const isCompanyOwner = user.role === "COMPANY_ADMIN" || user.role === "SUPER_ADMIN";

  return (
    <>
      <PortalPanelShell
        brandTitle={user.companyName || "TMS Finance Cloud"}
        brandSubtitle="Accountant Desk"
        brandIcon={Calculator}
        accentClass="bg-emerald-600"
        badgeLabel="ACCOUNTANT WORKSPACE"
        entityName={user.name || "Accountant"}
        entitySublabel={user.email || "Accounts & GST Compliance"}
        navItems={navItems}
        activeKey={activeTab}
        onSelectNav={setActiveTab}
        headerRight={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadFinanceData(true)}
              disabled={refreshing}
              className="h-8 text-xs font-semibold"
            >
              <RefreshCw className={`size-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            {isCompanyOwner && (
              <Button asChild size="sm" variant="outline" className="h-8 text-xs font-semibold">
                <Link href="/admin">
                  Admin TMS <ArrowUpRight className="size-3.5 ml-1" />
                </Link>
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-6">
          {/* Top Hero Header */}
          <DashboardHero
            badge="ACCOUNTS, GST BILLING & RECONCILIATION"
            title={`Welcome, ${user.name || "Accountant"}`}
            subtitle="Sirf billing, receipts, petty cash, trip settlements, GSTR-1 aur TDS 194C — zero operations clutter."
            icon={ShieldCheck}
            theme="emerald"
            actions={
              <div className="flex flex-wrap gap-2">
                {hasBilling && (
                  <button
                    type="button"
                    onClick={() => setInvoiceModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition"
                  >
                    <Plus className="size-3.5" /> New GST Invoice
                  </button>
                )}
                {hasBilling && (
                  <button
                    type="button"
                    onClick={() => setReceiptModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
                  >
                    <Receipt className="size-3.5" /> Record Receipt
                  </button>
                )}
                {hasExpenses && (
                  <button
                    type="button"
                    onClick={() => setExpenseModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
                  >
                    <Wallet className="size-3.5" /> Add Expense
                  </button>
                )}
              </div>
            }
            metrics={[
              {
                label: "Collection Rate",
                value:
                  totalBilled > 0
                    ? `${Math.min(100, Math.round((totalCollected / totalBilled) * 100))}%`
                    : "0%",
              },
              { label: "Unbilled LRs", value: `${unbilledLrs.length} Ready` },
              { label: "Active Invoices", value: `${activeInvoices.length} GST Bills` },
              { label: "Settlements", value: `${settlements.length} Records` },
            ]}
          />

          {/* 4 Finance KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatsCard
              label="Total Billed (GST)"
              value={formatINR(totalBilled)}
              hint={`${activeInvoices.length} active invoices`}
              icon={FileText}
              color="blue"
            />
            <StatsCard
              label="Collected Receipts"
              value={formatINR(totalCollected)}
              hint={`${receipts.length} receipts recorded`}
              icon={CheckCircle2}
              color="emerald"
            />
            <StatsCard
              label="Pending Receivables"
              value={formatINR(totalOutstanding)}
              hint={`${unbilledLrs.length} unbilled LRs ready`}
              icon={AlertCircle}
              color="rose"
            />
            <StatsCard
              label="Office & Petty Cash"
              value={formatINR(totalOfficeExpenses)}
              hint={`${settlements.length} trip/broker settlements`}
              icon={Wallet}
              color="amber"
            />
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Permitted Accounting & Compliance Modules */}
              {(hasCreditDebitNotes || hasCashbook || hasModule("EXPENSES_LOANS") || hasEwayBill) && (
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Permitted Finance &amp; GST Compliance Modules
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {hasCreditDebitNotes && canAccessAdminPath("/admin/accounts/notes", user) && (
                      <Link
                        href="/admin/accounts/notes"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        <FileSpreadsheet className="size-3.5" /> Credit &amp; Debit Notes (CDNR)
                      </Link>
                    )}
                    {hasCashbook && canAccessAdminPath("/admin/expenses/cashbook", user) && (
                      <Link
                        href="/admin/expenses/cashbook"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition"
                      >
                        <Wallet className="size-3.5" /> Branch Daily Cashbook (Galla)
                      </Link>
                    )}
                    {hasModule("EXPENSES_LOANS") && canAccessAdminPath("/admin/expenses/loans", user) && (
                      <Link
                        href="/admin/expenses/loans"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition"
                      >
                        <IndianRupee className="size-3.5" /> Loans &amp; EMIs
                      </Link>
                    )}
                    {hasEwayBill && canAccessAdminPath("/admin/trips/eway-bills", user) && (
                      <Link
                        href="/admin/trips/eway-bills"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 transition"
                      >
                        <ShieldCheck className="size-3.5" /> E-Way Bill &amp; GST E-Invoice (IRN)
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* Visual Finance Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900">
                        Billing, Collections &amp; Outflow (₹)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Live comparison of GST billed vs collected receipts vs expenses
                      </p>
                    </div>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: "Billed (GST)", amount: totalBilled, fill: "#2563eb" },
                          { name: "Collected", amount: totalCollected, fill: "#10b981" },
                          { name: "Outstanding", amount: totalOutstanding, fill: "#f43f5e" },
                          { name: "Petty Cash", amount: totalOfficeExpenses, fill: "#f59e0b" },
                        ]}
                        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                        <YAxis
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                        />
                        <Tooltip
                          formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Amount"]}
                          contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }}
                        />
                        <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                          {[
                            { name: "Billed", fill: "#2563eb" },
                            { name: "Collected", fill: "#10b981" },
                            { name: "Outstanding", fill: "#f43f5e" },
                            { name: "Petty Cash", fill: "#f59e0b" },
                          ].map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between">
                  <div className="border-b border-slate-100 pb-3 mb-2">
                    <h2 className="text-sm font-extrabold text-slate-900">Invoice Status Mix</h2>
                    <p className="text-xs text-slate-500">{activeInvoices.length} active GST bills</p>
                  </div>
                  <div className="h-44 w-full">
                    {activeInvoices.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Paid", value: activeInvoices.filter((i) => i.status === "PAID").length, color: "#10b981" },
                              { name: "Partial", value: activeInvoices.filter((i) => i.status === "PARTIAL").length, color: "#f59e0b" },
                              { name: "Unpaid", value: activeInvoices.filter((i) => i.status === "UNPAID").length, color: "#f43f5e" },
                            ].filter((d) => d.value > 0)}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={40}
                            outerRadius={66}
                            paddingAngle={4}
                          >
                            {[
                              { name: "Paid", value: activeInvoices.filter((i) => i.status === "PAID").length, color: "#10b981" },
                              { name: "Partial", value: activeInvoices.filter((i) => i.status === "PARTIAL").length, color: "#f59e0b" },
                              { name: "Unpaid", value: activeInvoices.filter((i) => i.status === "UNPAID").length, color: "#f43f5e" },
                            ]
                              .filter((d) => d.value > 0)
                              .map((e) => (
                                <Cell key={e.name} fill={e.color} />
                              ))}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        No active GST invoices yet
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold">
                    <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">
                      {activeInvoices.filter((i) => i.status === "PAID").length} Paid
                    </div>
                    <div className="rounded-lg bg-amber-50 p-1.5 text-amber-700">
                      {activeInvoices.filter((i) => i.status === "PARTIAL").length} Partial
                    </div>
                    <div className="rounded-lg bg-rose-50 p-1.5 text-rose-700">
                      {activeInvoices.filter((i) => i.status === "UNPAID").length} Unpaid
                    </div>
                  </div>
                </div>
              </div>
              {(hasReports || hasExpenses) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {hasReports && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportSubTab("gstr1");
                        setActiveTab("reports");
                      }}
                      className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs hover:border-blue-300 transition"
                    >
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        GSTR-1 Tax Summary
                      </p>
                      <p className="mt-1 text-lg font-black text-slate-900 tabular-nums">
                        {formatINR(gstr1?.summary?.totalTaxAmount ?? gstr1?.summary?.totalGst ?? 0)}
                      </p>
                      <p className="text-[11px] text-blue-600 font-semibold mt-0.5">
                        {gstr1?.records?.length || 0} B2B/B2C records • View GSTR-1 →
                      </p>
                    </button>
                  )}
                  {hasReports && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportSubTab("tds");
                        setActiveTab("reports");
                      }}
                      className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs hover:border-indigo-300 transition"
                    >
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        TDS Sec 194C Deducted
                      </p>
                      <p className="mt-1 text-lg font-black text-indigo-700 tabular-nums">
                        {formatINR(tds194c?.summary?.totalTdsDeducted ?? 0)}
                      </p>
                      <p className="text-[11px] text-indigo-600 font-semibold mt-0.5">
                        {tds194c?.records?.length || 0} broker deductees • View TDS →
                      </p>
                    </button>
                  )}
                  {hasReports && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportSubTab("aging");
                        setActiveTab("reports");
                      }}
                      className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs hover:border-rose-300 transition"
                    >
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        60+ Days Overdue Aging
                      </p>
                      <p className="mt-1 text-lg font-black text-rose-700 tabular-nums">
                        {formatINR(aging?.summary?.bucket60Plus ?? aging?.summary?.over60Days ?? 0)}
                      </p>
                      <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
                        {aging?.records?.length || 0} customer ledgers • View Aging →
                      </p>
                    </button>
                  )}
                </div>
              )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Unbilled LRs Ready for Invoicing ({unbilledLrs.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Delivered/dispatched LRs jinka GST invoice abhi generate nahi hua hai.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setInvoiceModalOpen(true)}
                    disabled={unbilledLrs.length === 0}
                  >
                    Bill Now
                  </Button>
                </div>

                {unbilledLrs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                    Saare eligible LRs bill ho chuke hain.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-2.5 pr-4">LR Number</th>
                          <th className="py-2.5 pr-4">Party</th>
                          <th className="py-2.5 pr-4">Route</th>
                          <th className="py-2.5 text-right">Freight</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {unbilledLrs.slice(0, 6).map((lr) => (
                          <tr key={lr._id} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-4 font-bold text-slate-900">{lr.lrNumber}</td>
                            <td className="py-2.5 pr-4 text-slate-700">
                              {lr.consignor?.name || lr.consignorName || "—"}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-500 text-xs">
                              {lr.origin || "—"} → {lr.destination || "—"}
                            </td>
                            <td className="py-2.5 text-right font-bold text-slate-900">
                              {formatINR(lr.totalAmount || lr.freightAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  Quick Tally / Marg Exports
                </h2>
                <p className="text-xs text-slate-500">
                  One-click accounting XML vouchers download karein.
                </p>
                <div className="space-y-2.5">
                  <Button
                    variant="outline"
                    className="w-full justify-between font-semibold"
                    onClick={() =>
                      downloadTallySalesXml()
                        .then(() => toast.success("Tally Sales XML downloaded"))
                        .catch(() => toast.error("Export failed"))
                    }
                  >
                    <span>Tally Sales Vouchers (XML)</span>
                    <Download className="size-4 text-emerald-600" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between font-semibold"
                    onClick={() =>
                      downloadMargSalesXml()
                        .then(() => toast.success("Marg Sales XML downloaded"))
                        .catch(() => toast.error("Export failed"))
                    }
                  >
                    <span>Marg Sales Vouchers (XML)</span>
                    <Download className="size-4 text-blue-600" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between font-semibold"
                    onClick={() =>
                      downloadTallyReceiptsXml()
                        .then(() => toast.success("Tally Receipts XML downloaded"))
                        .catch(() => toast.error("Export failed"))
                    }
                  >
                    <span>Tally Receipt Vouchers (XML)</span>
                    <Download className="size-4 text-indigo-600" />
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-between font-semibold"
                    onClick={() =>
                      downloadTallySettlementsXml()
                        .then(() => toast.success("Tally Settlements XML downloaded"))
                        .catch(() => toast.error("Export failed"))
                    }
                  >
                    <span>Tally Trip Settlements (XML)</span>
                    <Download className="size-4 text-amber-600" />
                  </Button>
                </div>
              </div>
            </div>
            </div>
          )}

          {/* TAB 2: INVOICES */}
          {activeTab === "invoices" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Search invoice # or party..."
                    className="pl-9 h-9"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {["ALL", "UNPAID", "PARTIAL", "PAID"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setInvoiceStatus(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        invoiceStatus === st
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                  {filteredInvoices.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          "gst-invoices",
                          ["Invoice #", "Party", "Date", "Grand Total", "Paid", "Balance", "Status"],
                          filteredInvoices.map((inv) => [
                            inv.invoiceNumber || "",
                            inv.customerName || inv.customerId?.name || "",
                            formatDate(inv.invoiceDate || inv.createdAt),
                            inv.grandTotal || 0,
                            inv.amountPaid || 0,
                            Math.max(0, Number(inv.grandTotal || 0) - Number(inv.amountPaid || 0)),
                            inv.status || "UNPAID",
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition"
                    >
                      <Download className="size-3.5 text-blue-600" />
                      Export CSV
                    </button>
                  )}
                </div>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  Koi invoice match nahi hua.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 pr-4">Invoice #</th>
                        <th className="py-3 pr-4">Party</th>
                        <th className="py-3 pr-4">Date</th>
                        <th className="py-3 pr-4 text-right">Grand Total</th>
                        <th className="py-3 pr-4 text-right">Balance Due</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInvoices
                        .slice((invPage - 1) * invPageSize, invPage * invPageSize)
                        .map((inv) => {
                        const due = Math.max(
                          0,
                          Number(
                            inv.balanceDue ?? (inv.grandTotal || 0) - (inv.paidAmount || 0)
                          )
                        );
                        return (
                          <tr key={inv._id} className="hover:bg-slate-50">
                            <td className="py-3 pr-4 font-bold text-slate-900">
                              {inv.invoiceNumber}
                            </td>
                            <td className="py-3 pr-4 text-slate-700">
                              {inv.customerName || inv.customerId?.name || "—"}
                            </td>
                            <td className="py-3 pr-4 text-slate-500 text-xs">
                              {formatDate(inv.invoiceDate || inv.createdAt)}
                            </td>
                            <td className="py-3 pr-4 text-right font-bold text-slate-900">
                              {formatINR(inv.grandTotal)}
                            </td>
                            <td className="py-3 pr-4 text-right font-bold text-rose-600">
                              {formatINR(due)}
                            </td>
                            <td className="py-3 pr-4">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  INVOICE_BADGE[inv.status] || INVOICE_BADGE.UNPAID
                                }`}
                              >
                                {inv.status}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              {inv.status !== "PAID" && inv.status !== "CANCELLED" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                                  onClick={() => openReceiptForInvoice(inv)}
                                >
                                  Collect Payment
                                </Button>
                              ) : (
                                <span className="text-xs text-slate-400">Settled</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <SimplePagination
                    totalItems={filteredInvoices.length}
                    page={invPage}
                    pageSize={invPageSize}
                    onPageChange={setInvPage}
                    onPageSizeChange={(sz) => {
                      setInvPageSize(sz);
                      setInvPage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RECEIPTS */}
          {activeTab === "receipts" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Customer Money Receipts ({receipts.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    NEFT, RTGS, Cheque aur Cash collections ka verified register.
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setReceiptModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  <Plus className="size-4 mr-1" /> Record Receipt
                </Button>
              </div>

              {receipts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  Abhi koi money receipt record nahi hai.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 pr-4">Receipt #</th>
                        <th className="py-3 pr-4">Party</th>
                        <th className="py-3 pr-4">Mode</th>
                        <th className="py-3 pr-4">Reference</th>
                        <th className="py-3 pr-4">Date</th>
                        <th className="py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {receipts.map((r) => (
                        <tr key={r._id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4 font-bold text-slate-900">
                            {r.receiptNumber || r._id?.slice(-6)}
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {r.customerName || r.customerId?.name || "—"}
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-slate-600">
                            {r.paymentMode || "—"}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-500">
                            {r.referenceNumber || "—"}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-500">
                            {formatDate(r.receiptDate || r.createdAt)}
                          </td>
                          <td className="py-3 text-right font-bold text-emerald-700">
                            {formatINR(r.amountReceived)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <SimplePagination
                    totalItems={filteredInvoices.length}
                    page={invPage}
                    pageSize={invPageSize}
                    onPageChange={setInvPage}
                    onPageSizeChange={(sz) => {
                      setInvPageSize(sz);
                      setInvPage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EXPENSES & SETTLEMENTS */}
          {activeTab === "expenses" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setExpenseSubTab("office")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border ${
                      expenseSubTab === "office"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    Office Petty Cash ({expenses.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpenseSubTab("settlements")}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border ${
                      expenseSubTab === "settlements"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    Trip & Broker Settlements ({settlements.length})
                  </button>
                </div>
                {expenseSubTab === "office" && (
                  <Button
                    size="sm"
                    onClick={() => setExpenseModalOpen(true)}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold"
                  >
                    <Plus className="size-4 mr-1" /> Add Expense
                  </Button>
                )}
              </div>

              {expenseSubTab === "office" ? (
                expenses.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                    Abhi koi office expense voucher nahi hai.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-3 pr-4">Voucher #</th>
                          <th className="py-3 pr-4">Category</th>
                          <th className="py-3 pr-4">Paid To</th>
                          <th className="py-3 pr-4">Mode</th>
                          <th className="py-3 pr-4">Date</th>
                          <th className="py-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {expenses.map((ex) => (
                          <tr key={ex._id} className="hover:bg-slate-50">
                            <td className="py-3 pr-4 font-bold text-slate-900">
                              {ex.voucherNumber || ex._id?.slice(-6)}
                            </td>
                            <td className="py-3 pr-4 text-xs font-semibold text-slate-700">
                              {ex.category}
                            </td>
                            <td className="py-3 pr-4 text-slate-600">{ex.paidTo || "—"}</td>
                            <td className="py-3 pr-4 text-xs text-slate-500">
                              {ex.paymentMode || "CASH"}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-500">
                              {formatDate(ex.expenseDate || ex.createdAt)}
                            </td>
                            <td className="py-3 text-right font-bold text-rose-700">
                              {formatINR(ex.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : settlements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  Abhi koi trip settlement record nahi hai.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-3 pr-4">Settlement #</th>
                        <th className="py-3 pr-4">Trip</th>
                        <th className="py-3 pr-4">Type</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Net Payable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {settlements.map((st) => (
                        <tr key={st._id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4 font-bold text-slate-900">
                            {st.settlementNumber || st._id?.slice(-6)}
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {st.tripId?.tripNumber || st.tripNumber || "—"}
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-slate-600">
                            {st.settlementType || "DRIVER"}
                          </td>
                          <td className="py-3 pr-4 text-xs font-bold text-slate-700">
                            {st.settlementStatus || "PENDING"}
                          </td>
                          <td className="py-3 text-right font-bold text-slate-900">
                            {formatINR(st.netPayable ?? st.totalAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <SimplePagination
                    totalItems={filteredInvoices.length}
                    page={invPage}
                    pageSize={invPageSize}
                    onPageChange={setInvPage}
                    onPageSizeChange={(sz) => {
                      setInvPageSize(sz);
                      setInvPage(1);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 5: TAX & COMPLIANCE REPORTS */}
          {activeTab === "reports" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "gstr1", label: "GSTR-1 Sales Register" },
                  { key: "tds", label: "Section 194C TDS" },
                  { key: "aging", label: "Customer Aging" },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setReportSubTab(t.key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border ${
                      reportSubTab === t.key
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {reportSubTab === "gstr1" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <p className="text-xs font-bold text-slate-500">Taxable Value</p>
                      <p className="text-xl font-black text-slate-900 mt-1">
                        {formatINR(gstr1.summary?.totalTaxableValue)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <p className="text-xs font-bold text-slate-500">Total GST</p>
                      <p className="text-xl font-black text-emerald-700 mt-1">
                        {formatINR(gstr1.summary?.totalGst)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <p className="text-xs font-bold text-slate-500">Invoice Count</p>
                      <p className="text-xl font-black text-slate-900 mt-1">
                        {gstr1.summary?.invoiceCount || gstr1.records?.length || 0}
                      </p>
                    </div>
                  </div>
                  {(gstr1.records || []).length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">
                      GSTR-1 register me abhi koi record nahi hai.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2.5 pr-4">Invoice #</th>
                            <th className="py-2.5 pr-4">GSTIN</th>
                            <th className="py-2.5 pr-4 text-right">Taxable</th>
                            <th className="py-2.5 text-right">GST</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {gstr1.records.slice(0, 15).map((row, idx) => (
                            <tr key={row._id || idx}>
                              <td className="py-2.5 pr-4 font-bold text-slate-900">
                                {row.invoiceNumber}
                              </td>
                              <td className="py-2.5 pr-4 text-xs text-slate-600">
                                {row.customerGstin || "UNREGISTERED"}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-semibold">
                                {formatINR(row.taxableAmount)}
                              </td>
                              <td className="py-2.5 text-right font-bold text-emerald-700">
                                {formatINR(row.totalGst)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {reportSubTab === "tds" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <p className="text-xs font-bold text-slate-500">Gross Broker Freight</p>
                      <p className="text-xl font-black text-slate-900 mt-1">
                        {formatINR(tds194c.summary?.totalGrossFreight)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                      <p className="text-xs font-bold text-slate-500">Total 194C TDS Deducted</p>
                      <p className="text-xl font-black text-amber-700 mt-1">
                        {formatINR(tds194c.summary?.totalTdsDeducted)}
                      </p>
                    </div>
                  </div>
                  {(tds194c.records || []).length === 0 && (
                    <p className="text-sm text-slate-500 py-4 text-center">
                      Section 194C TDS register me abhi koi deduction entry nahi hai.
                    </p>
                  )}
                </div>
              )}

              {reportSubTab === "aging" && (
                <div className="space-y-4">
                  {(aging.records || []).length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">
                      Koi overdue customer aging balance nahi hai.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                            <th className="py-2.5 pr-4">Customer</th>
                            <th className="py-2.5 pr-4 text-right">0-30 Days</th>
                            <th className="py-2.5 pr-4 text-right">31-60 Days</th>
                            <th className="py-2.5 text-right">Total Due</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {aging.records.slice(0, 15).map((row, idx) => (
                            <tr key={row.customerId || idx}>
                              <td className="py-2.5 pr-4 font-bold text-slate-900">
                                {row.customerName}
                              </td>
                              <td className="py-2.5 pr-4 text-right">{formatINR(row.bucket0to30)}</td>
                              <td className="py-2.5 pr-4 text-right">
                                {formatINR(row.bucket31to60)}
                              </td>
                              <td className="py-2.5 text-right font-bold text-rose-700">
                                {formatINR(row.totalDue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </PortalPanelShell>

      {/* MODAL: RECORD MONEY RECEIPT */}
      <Dialog open={receiptModalOpen} onOpenChange={setReceiptModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Customer Money Receipt</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateReceipt} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Amount Received (INR)</Label>
              <Input
                type="number"
                min="1"
                required
                value={receiptForm.amountReceived}
                onChange={(e) =>
                  setReceiptForm((prev) => ({ ...prev, amountReceived: e.target.value }))
                }
                placeholder="e.g. 25000"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <select
                  value={receiptForm.paymentMode}
                  onChange={(e) =>
                    setReceiptForm((prev) => ({ ...prev, paymentMode: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="NEFT">NEFT / RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>UTR / Cheque No.</Label>
                <Input
                  value={receiptForm.referenceNumber}
                  onChange={(e) =>
                    setReceiptForm((prev) => ({ ...prev, referenceNumber: e.target.value }))
                  }
                  placeholder="UTR123456"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Remarks</Label>
              <Input
                value={receiptForm.remarks}
                onChange={(e) =>
                  setReceiptForm((prev) => ({ ...prev, remarks: e.target.value }))
                }
                placeholder="Against invoice settlement"
              />
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              {submitting ? "Saving..." : "Save Money Receipt"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: ADD OFFICE EXPENSE */}
      <Dialog open={expenseModalOpen} onOpenChange={setExpenseModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Office / Petty Cash Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  value={expenseForm.category}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="OFFICE_RENT">Office Rent</option>
                  <option value="ELECTRICITY">Electricity / Utility</option>
                  <option value="TEA_SNACKS">Tea & Staff Welfare</option>
                  <option value="STATIONERY">Stationery & Printing</option>
                  <option value="OTHER">Other Petty Cash</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount (INR)</Label>
                <Input
                  type="number"
                  min="1"
                  required
                  value={expenseForm.amount}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({ ...prev, amount: e.target.value }))
                  }
                  placeholder="e.g. 1500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payment Mode</Label>
                <select
                  value={expenseForm.paymentMode}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({ ...prev, paymentMode: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Paid To</Label>
                <Input
                  value={expenseForm.paidTo}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({ ...prev, paidTo: e.target.value }))
                  }
                  placeholder="Vendor / Staff name"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={expenseForm.description}
                onChange={(e) =>
                  setExpenseForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Voucher narration"
              />
            </div>
            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold"
            >
              {submitting ? "Saving..." : "Save Expense Voucher"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: GENERATE GST INVOICE */}
      <Dialog open={invoiceModalOpen} onOpenChange={setInvoiceModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Generate GST Invoice from Unbilled LRs</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateInvoice} className="space-y-4">
            <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              {unbilledLrs.length === 0 ? (
                <p className="p-4 text-sm text-slate-500 text-center">
                  Koi unbilled LR available nahi hai.
                </p>
              ) : (
                unbilledLrs.map((lr) => {
                  const checked = selectedLrIds.includes(lr._id);
                  return (
                    <label
                      key={lr._id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedLrIds((prev) =>
                              e.target.checked
                                ? [...prev, lr._id]
                                : prev.filter((id) => id !== lr._id)
                            );
                          }}
                        />
                        <div>
                          <p className="font-bold text-slate-900">{lr.lrNumber}</p>
                          <p className="text-xs text-slate-500">
                            {lr.consignor?.name || lr.consignorName || "Party"} • {lr.origin} →{" "}
                            {lr.destination}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900">
                        {formatINR(lr.totalAmount || lr.freightAmount)}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>GST Rate (%)</Label>
                <select
                  value={invoiceForm.gstRate}
                  onChange={(e) =>
                    setInvoiceForm((prev) => ({ ...prev, gstRate: e.target.value }))
                  }
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="5">5% (GTA Standard)</option>
                  <option value="12">12% (FCM)</option>
                  <option value="18">18%</option>
                  <option value="0">0% (Exempt / RCM)</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invoiceForm.isRcm}
                    onChange={(e) =>
                      setInvoiceForm((prev) => ({ ...prev, isRcm: e.target.checked }))
                    }
                  />
                  Reverse Charge (RCM)
                </label>
              </div>
            </div>
            <Button
              type="submit"
              disabled={submitting || selectedLrIds.length === 0}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
            >
              {submitting ? "Generating..." : "Generate GST Invoice"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

