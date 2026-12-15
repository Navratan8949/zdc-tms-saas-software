"use client";

import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { StatsCard } from "@/components/admin/stats-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuickAddVehicleModal } from "@/components/admin/quick-add-modals";
import {
  getLoans,
  createLoan,
  updateLoan,
  payInstallment,
  sendLoanReminder,
  deleteLoan,
} from "@/service/loan.service";
import { getVehicles } from "@/service/fleet.service";
import { toast } from "sonner";
import {
  Landmark,
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  CreditCard,
  Mail,
  Pencil,
  Trash2,
  Download,
  Loader2,
  Truck,
  IndianRupee,
  ListChecks,
  Undo2,
  Info,
} from "lucide-react";

const WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
];

const INITIAL_LOAN_FORM = {
  vehicleId: "",
  bankName: "",
  loanNumber: "",
  loanAmount: "",
  downPayment: "0",
  interestRate: "9.5",
  interestType: "REDUCING",
  totalInstallments: "12",
  emiAmount: "",
  emiManuallyEdited: false,
  loanStartDate: new Date().toISOString().split("T")[0],
  loanEndDate: "",
  emiDeductionDay: "5",
  status: "ACTIVE",
  notes: "",
};

function computeEmiPreview(form) {
  const loanAmt = Math.max(0, Number(form.loanAmount || 0));
  const down = Math.max(0, Number(form.downPayment || 0));
  const principal = Math.max(0, loanAmt - down);
  const n = Math.max(1, parseInt(form.totalInstallments, 10) || 12);
  const annualRate = Math.max(0, Number(form.interestRate || 0));
  const monthlyRate = annualRate / 12 / 100;

  let autoEmi = 0;
  if (principal > 0) {
    if (annualRate === 0) {
      autoEmi = Math.round(principal / n);
    } else if (form.interestType === "FLAT") {
      const flatInt = principal * (annualRate / 100) * (n / 12);
      autoEmi = Math.round((principal + flatInt) / n);
    } else {
      const factor = Math.pow(1 + monthlyRate, n);
      autoEmi = Math.round((principal * monthlyRate * factor) / (factor - 1));
    }
  }

  const emi = form.emiManuallyEdited ? Math.max(0, Number(form.emiAmount || 0)) : autoEmi;
  const totalPayable = emi * n;
  const totalInterest = Math.max(0, totalPayable - principal);

  return { principal, autoEmi, emi, totalInterest, totalPayable };
}

function computeEndDate(startDateStr, months) {
  if (!startDateStr) return "";
  const d = new Date(startDateStr);
  if (isNaN(d.getTime())) return "";
  d.setMonth(d.getMonth() + Math.max(1, parseInt(months, 10) || 12));
  return d.toISOString().split("T")[0];
}

export default function VehicleLoansPage() {
  const user = useSelector(selectUser);
  const { hasFleet } = useCompanyModules();

  const canWriteLoans =
    canAccessAdminPath(user, "/admin/expenses/loans") &&
    WRITE_ROLES.includes(user?.role);
  const canCreateVehicle = hasFleet && canAccessAdminPath(user, "/admin/fleet");

  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState({
    totalActiveLoans: 0,
    totalFinancedPrincipal: 0,
    monthlyEmiOutflow: 0,
    totalRemainingBalance: 0,
    overdueEmisCount: 0,
    upcomingEmisCount: 0,
  });
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Create Loan Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    ...INITIAL_LOAN_FORM,
    loanEndDate: computeEndDate(INITIAL_LOAN_FORM.loanStartDate, 12),
  });
  const [submitting, setSubmitting] = useState(false);
  const [quickVehicleOpen, setQuickVehicleOpen] = useState(false);

  // Schedule / Pay Modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [activeLoan, setActiveLoan] = useState(null);
  const [payingInst, setPayingInst] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentMode: "AUTO_DEBIT",
    transactionRef: "",
    paidDate: new Date().toISOString().split("T")[0],
    paidAmount: "",
    remarks: "",
  });
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Edit Loan Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    _id: "",
    bankName: "",
    loanNumber: "",
    emiDeductionDay: "5",
    status: "ACTIVE",
    notes: "",
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [sendingAlertId, setSendingAlertId] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [loanRes, vehRes] = await Promise.all([
        getLoans({ status: statusFilter, search }),
        getVehicles().catch(() => ({ vehicles: [] })),
      ]);
      if (loanRes?.success) {
        setLoans(loanRes.loans || []);
        setSummary(loanRes.summary || {});
      }
      setVehicles(vehRes?.vehicles || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load vehicle loans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const preview = useMemo(() => computeEmiPreview(createForm), [createForm]);

  const handleOpenCreate = () => {
    const start = new Date().toISOString().split("T")[0];
    setCreateForm({
      ...INITIAL_LOAN_FORM,
      loanStartDate: start,
      loanEndDate: computeEndDate(start, 12),
    });
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.vehicleId) return toast.error("Please select a vehicle");
    setSubmitting(true);
    try {
      const payload = {
        vehicleId: createForm.vehicleId,
        bankName: createForm.bankName,
        loanNumber: createForm.loanNumber,
        loanAmount: Number(createForm.loanAmount),
        downPayment: Number(createForm.downPayment || 0),
        interestRate: Number(createForm.interestRate || 0),
        interestType: createForm.interestType,
        totalInstallments: Number(createForm.totalInstallments || 12),
        emiAmount: preview.emi,
        loanStartDate: createForm.loanStartDate,
        loanEndDate: createForm.loanEndDate,
        emiDeductionDay: Number(createForm.emiDeductionDay || 5),
        status: createForm.status,
        notes: createForm.notes,
      };
      await createLoan(payload);
      toast.success("Vehicle loan & EMI schedule registered!");
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register loan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenSchedule = (loan) => {
    setActiveLoan(loan);
    setPayingInst(null);
    setScheduleOpen(true);
  };

  const handleStartPay = (loan, inst) => {
    setActiveLoan(loan);
    setPayingInst(inst);
    setPayForm({
      paymentMode: "AUTO_DEBIT",
      transactionRef: "",
      paidDate: new Date().toISOString().split("T")[0],
      paidAmount: String(inst.emiAmount || loan.emiAmount || 0),
      remarks: "",
    });
    setScheduleOpen(true);
  };

  const handleConfirmPay = async (e) => {
    e.preventDefault();
    if (!activeLoan || !payingInst) return;
    setPaySubmitting(true);
    try {
      const res = await payInstallment(activeLoan._id, payingInst._id, {
        paymentMode: payForm.paymentMode,
        transactionRef: payForm.transactionRef,
        paidDate: payForm.paidDate,
        paidAmount: Number(payForm.paidAmount || payingInst.emiAmount),
        remarks: payForm.remarks,
      });
      toast.success(`EMI #${payingInst.installmentNumber} marked as PAID!`);
      setPayingInst(null);
      if (res?.loan) setActiveLoan(res.loan);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record EMI payment");
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleRevertInstallment = async (inst) => {
    if (!activeLoan) return;
    try {
      const res = await payInstallment(activeLoan._id, inst._id, { markAs: "PENDING" });
      toast.success(`EMI #${inst.installmentNumber} reverted to Pending`);
      if (res?.loan) setActiveLoan(res.loan);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to revert installment");
    }
  };

  const handleSendAlert = async (loan) => {
    setSendingAlertId(loan._id);
    try {
      const res = await sendLoanReminder(loan._id);
      toast.success(res?.message || "EMI reminder alert sent!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send EMI reminder");
    } finally {
      setSendingAlertId(null);
    }
  };

  const handleOpenEdit = (loan) => {
    setEditForm({
      _id: loan._id,
      bankName: loan.bankName || "",
      loanNumber: loan.loanNumber || "",
      emiDeductionDay: String(loan.emiDeductionDay || 5),
      status: loan.status || "ACTIVE",
      notes: loan.notes || "",
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditSubmitting(true);
    try {
      await updateLoan(editForm._id, {
        bankName: editForm.bankName,
        loanNumber: editForm.loanNumber,
        emiDeductionDay: Number(editForm.emiDeductionDay || 5),
        status: editForm.status,
        notes: editForm.notes,
      });
      toast.success("Loan details updated");
      setEditOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update loan");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteLoan = async (loan) => {
    if (!confirm(`Delete loan ${loan.loanNumber || loan.bankName} for ${loan.vehicleNumber}?`)) {
      return;
    }
    try {
      await deleteLoan(loan._id);
      toast.success("Loan deleted");
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete loan");
    }
  };

  const handleExportCsv = () => {
    if (!loans.length) return toast.error("No loans to export");
    const headers = [
      "Vehicle",
      "Bank",
      "Loan Number",
      "Principal",
      "Interest %",
      "EMI Amount",
      "Paid EMIs",
      "Total EMIs",
      "Remaining Balance",
      "Deduction Day",
      "Status",
    ];
    const rows = loans.map((l) => [
      l.vehicleNumber,
      l.bankName,
      l.loanNumber || "-",
      l.principalAmount,
      l.interestRate,
      l.emiAmount,
      l.paidInstallmentsCount || 0,
      l.totalInstallments,
      l.remainingBalance || 0,
      l.emiDeductionDay,
      l.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vehicle-loans-emis-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredLoans = useMemo(() => {
    if (!search.trim()) return loans;
    const q = search.trim().toLowerCase();
    return loans.filter(
      (l) =>
        (l.vehicleNumber || "").toLowerCase().includes(q) ||
        (l.bankName || "").toLowerCase().includes(q) ||
        (l.loanNumber || "").toLowerCase().includes(q)
    );
  }, [loans, search]);

  const columns = [
    {
      key: "vehicle",
      label: "Truck & Bank",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-slate-900 text-xs flex items-center gap-1.5">
            <Truck className="size-3.5 text-amber-600" />
            {r.vehicleNumber}
          </span>
          <span className="text-[11px] font-semibold text-slate-600 mt-0.5">{r.bankName}</span>
          {r.loanNumber && (
            <span className="text-[10px] font-mono text-slate-400">A/C: {r.loanNumber}</span>
          )}
        </div>
      ),
    },
    {
      key: "principal",
      label: "Financed Principal",
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono font-bold text-slate-900">
            ₹{Number(r.principalAmount || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-500">
            {r.interestRate}% ({r.interestType === "FLAT" ? "Flat" : "Reducing"})
          </p>
        </div>
      ),
    },
    {
      key: "emi",
      label: "Monthly EMI",
      render: (r) => (
        <div className="text-xs">
          <p className="font-mono font-black text-amber-700">
            ₹{Number(r.emiAmount || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-500">Debit Day: {r.emiDeductionDay}th / mo</p>
        </div>
      ),
    },
    {
      key: "progress",
      label: "EMI Progress",
      render: (r) => {
        const paid = r.paidInstallmentsCount || 0;
        const total = r.totalInstallments || 1;
        const pct = Math.min(100, Math.round((paid / total) * 100));
        return (
          <div className="min-w-[120px]">
            <div className="flex justify-between text-[10px] font-bold text-slate-700 mb-1">
              <span>
                {paid}/{total} Paid
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono">
              Bal: ₹{Number(r.remainingBalance || 0).toLocaleString("en-IN")}
            </p>
          </div>
        );
      },
    },
    {
      key: "nextDue",
      label: "Next Due / Alert",
      render: (r) => {
        if (r.status !== "ACTIVE" || !r.nextDueInstallment) {
          return <span className="text-[11px] text-slate-400">—</span>;
        }
        const due = new Date(r.nextDueInstallment.dueDate);
        const isOverdue = r.nextDueInstallment.status === "OVERDUE" || r.overdueCount > 0;
        return (
          <div className="text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                isOverdue
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {isOverdue ? <AlertTriangle className="size-3" /> : <Clock className="size-3" />}
              {due.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
            </span>
            {r.overdueCount > 0 && (
              <p className="text-[10px] font-bold text-rose-600 mt-0.5">
                {r.overdueCount} Overdue
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      render: (r) => {
        const cls =
          r.status === "ACTIVE"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : r.status === "CLOSED"
            ? "bg-slate-100 text-slate-700 border-slate-200"
            : r.status === "FORECLOSED"
            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
            : "bg-rose-50 text-rose-700 border-rose-200";
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border uppercase tracking-wider ${cls}`}
          >
            {r.status}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => handleOpenSchedule(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="View Full EMI Schedule & Ledger"
          >
            <ListChecks className="size-3.5" />
          </button>

          {canWriteLoans && r.status === "ACTIVE" && r.nextDueInstallment && (
            <button
              onClick={() => handleStartPay(r, r.nextDueInstallment)}
              className="flex size-7 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
              title={`Pay Next EMI (#${r.nextDueInstallment.installmentNumber})`}
            >
              <CreditCard className="size-3.5" />
            </button>
          )}

          {canWriteLoans && r.status === "ACTIVE" && r.nextDueInstallment && (
            <button
              onClick={() => handleSendAlert(r)}
              disabled={sendingAlertId === r._id}
              className="flex size-7 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 transition"
              title="Send Email & In-App EMI Alert Now"
            >
              {sendingAlertId === r._id ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Mail className="size-3.5" />
              )}
            </button>
          )}

          {canWriteLoans && (
            <button
              onClick={() => handleOpenEdit(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 transition"
              title="Edit Loan Details"
            >
              <Pencil className="size-3.5" />
            </button>
          )}

          {canWriteLoans && (
            <button
              onClick={() => handleDeleteLoan(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
              title="Delete Loan"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Loans & EMIs"
        description="Track commercial vehicle financing, automated monthly EMI schedules, repayment ledger, and Email + In-App due alerts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="rounded-xl border-slate-200 text-xs font-bold"
            >
              <Download className="size-3.5 mr-1.5" />
              Export CSV
            </Button>
            {canWriteLoans && (
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm"
              >
                <Plus className="size-3.5 mr-1.5" />
                Register Vehicle Loan
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Vehicle Loans"
          value={summary.totalActiveLoans || 0}
          subtitle={`₹${Number(summary.totalFinancedPrincipal || 0).toLocaleString("en-IN")} financed`}
          icon={Landmark}
          color="blue"
        />
        <StatsCard
          title="Monthly EMI Outflow"
          value={`₹${Number(summary.monthlyEmiOutflow || 0).toLocaleString("en-IN")}`}
          subtitle="Scheduled monthly bank debits"
          icon={IndianRupee}
          color="amber"
        />
        <StatsCard
          title="Remaining Loan Balance"
          value={`₹${Number(summary.totalRemainingBalance || 0).toLocaleString("en-IN")}`}
          subtitle="Total unpaid principal + interest"
          icon={CheckCircle2}
          color="emerald"
        />
        <div onClick={() => setStatusFilter("OVERDUE_EMIS")} className="cursor-pointer">
          <StatsCard
            title="EMI Alerts (Overdue / Due)"
            value={`${summary.overdueEmisCount || 0} Overdue`}
            subtitle={`${summary.upcomingEmisCount || 0} due within next 3 days`}
            icon={AlertTriangle}
            color={summary.overdueEmisCount > 0 ? "rose" : "indigo"}
          />
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: "ALL", label: "All Loans" },
            { id: "ACTIVE", label: "Active" },
            { id: "OVERDUE_EMIS", label: "Overdue EMIs" },
            { id: "CLOSED", label: "Closed" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                statusFilter === tab.id
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search truck #, bank, or loan A/C..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 rounded-xl border-slate-200 text-xs"
          />
        </div>
      </div>

      {/* Loans Table */}
      <DataTable
        columns={columns}
        data={filteredLoans}
        loading={loading}
        emptyMessage="No vehicle loans found. Register your first truck loan to track EMIs & automated due alerts."
      />

      {/* ================= REGISTER NEW VEHICLE LOAN MODAL ================= */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-0 shadow-2xl max-h-[92vh] overflow-y-auto">
          <div className="bg-slate-900 text-white px-6 py-4 rounded-t-2xl flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500 text-white">
              <Landmark className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-extrabold text-white">
                Register New Vehicle Loan
              </DialogTitle>
              <p className="text-xs text-slate-300">
                Commercial financing, bank tenure, and monthly installment parameters
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                    Vehicle *
                  </Label>
                  {canCreateVehicle && (
                    <button
                      type="button"
                      onClick={() => setQuickVehicleOpen(true)}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200"
                    >
                      + Quick Add Vehicle
                    </button>
                  )}
                </div>
                <select
                  required
                  value={createForm.vehicleId}
                  onChange={(e) => setCreateForm({ ...createForm, vehicleId: e.target.value })}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900"
                >
                  <option value="">-- Select Vehicle --</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.vehicleNumber} — {v.vehicleType}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Bank Name *
                </Label>
                <Input
                  required
                  placeholder="e.g. HDFC Bank, Kotak Mahindra Bank, SBI"
                  value={createForm.bankName}
                  onChange={(e) => setCreateForm({ ...createForm, bankName: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Account / Loan Number
                </Label>
                <Input
                  placeholder="e.g. LN-84729184"
                  value={createForm.loanNumber}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, loanNumber: e.target.value.toUpperCase() })
                  }
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono uppercase"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Loan Amount (₹) *
                </Label>
                <Input
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="0.00"
                  value={createForm.loanAmount}
                  onChange={(e) => setCreateForm({ ...createForm, loanAmount: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Down Payment (₹) *
                </Label>
                <Input
                  required
                  type="number"
                  min="0"
                  value={createForm.downPayment}
                  onChange={(e) => setCreateForm({ ...createForm, downPayment: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Interest Rate (%)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={createForm.interestRate}
                  onChange={(e) => setCreateForm({ ...createForm, interestRate: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Interest Type *
                </Label>
                <select
                  value={createForm.interestType}
                  onChange={(e) => setCreateForm({ ...createForm, interestType: e.target.value })}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium"
                >
                  <option value="REDUCING">Reducing Balance</option>
                  <option value="FLAT">Flat Rate</option>
                </select>
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Installments (Months) *
                </Label>
                <Input
                  required
                  type="number"
                  min="1"
                  max="180"
                  value={createForm.totalInstallments}
                  onChange={(e) => {
                    const months = e.target.value;
                    setCreateForm((prev) => ({
                      ...prev,
                      totalInstallments: months,
                      loanEndDate: computeEndDate(prev.loanStartDate, months),
                    }));
                  }}
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  EMI Amount (₹) *
                </Label>
                <Input
                  required
                  type="number"
                  min="0"
                  value={createForm.emiManuallyEdited ? createForm.emiAmount : preview.autoEmi}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      emiAmount: e.target.value,
                      emiManuallyEdited: true,
                    })
                  }
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono font-bold text-amber-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Loan Start Date
                </Label>
                <Input
                  type="date"
                  value={createForm.loanStartDate}
                  onChange={(e) => {
                    const start = e.target.value;
                    setCreateForm((prev) => ({
                      ...prev,
                      loanStartDate: start,
                      loanEndDate: computeEndDate(start, prev.totalInstallments),
                    }));
                  }}
                  className="mt-1.5 h-10 rounded-xl text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Loan End Date
                </Label>
                <Input
                  type="date"
                  value={createForm.loanEndDate}
                  onChange={(e) => setCreateForm({ ...createForm, loanEndDate: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  EMI Deduction Day *
                </Label>
                <Input
                  required
                  type="number"
                  min="1"
                  max="31"
                  value={createForm.emiDeductionDay}
                  onChange={(e) => setCreateForm({ ...createForm, emiDeductionDay: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Day of month on which EMI will be debited (1 to 31)
                </p>
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Loan Status *
                </Label>
                <select
                  value={createForm.status}
                  onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="CLOSED">Closed</option>
                  <option value="FORECLOSED">Foreclosed</option>
                  <option value="DEFAULTED">Defaulted</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900 font-medium">
              <Info className="size-4 text-amber-600 shrink-0" />
              EMI payments will be automatically scheduled based on the total installments, with Email &amp; Bell alerts 3 days before due date.
            </div>

            {/* Loan Financing Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                Loan Financing Summary
              </p>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-[11px] text-slate-500">Principal Amount</p>
                  <p className="text-base font-black text-slate-900 font-mono">
                    ₹{preview.principal.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Total Interest</p>
                  <p className="text-base font-black text-amber-600 font-mono">
                    ₹{preview.totalInterest.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Total Payable</p>
                  <p className="text-base font-black text-emerald-600 font-mono">
                    ₹{preview.totalPayable.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-5 h-10"
              >
                {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
                Register Loan
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl text-xs font-bold h-10"
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= EMI SCHEDULE & PAYMENT MODAL ================= */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Calendar className="size-5 text-amber-600" />
                EMI Schedule — {activeLoan?.vehicleNumber} ({activeLoan?.bankName})
              </span>
              {activeLoan?.loanNumber && (
                <span className="text-xs font-mono bg-slate-100 px-2.5 py-1 rounded-lg">
                  A/C: {activeLoan.loanNumber}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {payingInst && canWriteLoans && (
            <form
              onSubmit={handleConfirmPay}
              className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-emerald-900 uppercase">
                  Record Payment for EMI #{payingInst.installmentNumber}
                </p>
                <button
                  type="button"
                  onClick={() => setPayingInst(null)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-[11px] font-bold">Paid Amount (₹)</Label>
                  <Input
                    required
                    type="number"
                    value={payForm.paidAmount}
                    onChange={(e) => setPayForm({ ...payForm, paidAmount: e.target.value })}
                    className="mt-1 h-9 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Paid Date</Label>
                  <Input
                    required
                    type="date"
                    value={payForm.paidDate}
                    onChange={(e) => setPayForm({ ...payForm, paidDate: e.target.value })}
                    className="mt-1 h-9 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] font-bold">Payment Mode</Label>
                  <select
                    value={payForm.paymentMode}
                    onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}
                    className="mt-1 w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    <option value="AUTO_DEBIT">Bank Auto-Debit (ECS/NACH)</option>
                    <option value="BANK_TRANSFER">NEFT / RTGS / IMPS</option>
                    <option value="UPI">UPI</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>
                <div>
                  <Label className="text-[11px] font-bold">UTR / Ref #</Label>
                  <Input
                    placeholder="UTR / Txn Ref"
                    value={payForm.transactionRef}
                    onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                    className="mt-1 h-9 bg-white text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={paySubmitting}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {paySubmitting ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                  Confirm EMI Paid
                </Button>
              </div>
            </form>
          )}

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 text-left">#</th>
                  <th className="py-2.5 px-3 text-left">Due Date</th>
                  <th className="py-2.5 px-3 text-right">EMI</th>
                  <th className="py-2.5 px-3 text-right">Principal</th>
                  <th className="py-2.5 px-3 text-right">Interest</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(activeLoan?.installments || []).map((inst) => (
                  <tr key={inst._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 font-mono font-bold">#{inst.installmentNumber}</td>
                    <td className="py-2.5 px-3">
                      {new Date(inst.dueDate).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold">
                      ₹{Number(inst.emiAmount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                      ₹{Number(inst.principalComponent || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                      ₹{Number(inst.interestComponent || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          inst.status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : inst.status === "OVERDUE"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {inst.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {canWriteLoans && inst.status !== "PAID" && (
                        <Button
                          size="sm"
                          onClick={() => handleStartPay(activeLoan, inst)}
                          className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                        >
                          Mark Paid
                        </Button>
                      )}
                      {canWriteLoans && inst.status === "PAID" && (
                        <button
                          onClick={() => handleRevertInstallment(inst)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-rose-600"
                          title="Revert to Pending"
                        >
                          <Undo2 className="size-3" /> Undo
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* ================= EDIT LOAN MODAL ================= */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Edit Vehicle Loan Details</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-3 mt-3">
            <div>
              <Label className="text-xs font-bold">Bank Name *</Label>
              <Input
                required
                value={editForm.bankName}
                onChange={(e) => setEditForm({ ...editForm, bankName: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold">Loan Account #</Label>
                <Input
                  value={editForm.loanNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, loanNumber: e.target.value.toUpperCase() })
                  }
                  className="mt-1 rounded-xl text-xs font-mono uppercase"
                />
              </div>
              <div>
                <Label className="text-xs font-bold">EMI Day (1-31)</Label>
                <Input
                  type="number"
                  min="1"
                  max="31"
                  value={editForm.emiDeductionDay}
                  onChange={(e) => setEditForm({ ...editForm, emiDeductionDay: e.target.value })}
                  className="mt-1 rounded-xl text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold">Loan Status</Label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="ACTIVE">Active</option>
                <option value="CLOSED">Closed</option>
                <option value="FORECLOSED">Foreclosed</option>
                <option value="DEFAULTED">Defaulted</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold">Notes</Label>
              <Input
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={editSubmitting}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {editSubmitting ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QuickAddVehicleModal
        open={quickVehicleOpen}
        onOpenChange={setQuickVehicleOpen}
        onCreated={(created) => {
          setVehicles((prev) => [created, ...prev]);
          setCreateForm((prev) => ({ ...prev, vehicleId: created._id }));
        }}
      />
    </div>
  );
}

