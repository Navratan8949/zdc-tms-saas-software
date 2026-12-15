"use client";

import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Plus,
  Search,
  Eye,
  Printer,
  Download,
  CreditCard,
  DollarSign,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  User,
  Truck,
  Fuel,
  ShieldCheck,
  Building2,
  Calendar,
  Loader2,
  XCircle,
  FileCheck,
  ChevronRight,
  ArrowRight,
  Percent,
  Share2,
} from "lucide-react";
import { WhatsAppShareModal } from "@/components/admin/whatsapp-share-modal";
import { prepareWhatsAppNotification } from "@/service/notification.service";
import {
  getDriverPayrolls,
  calculateDraftPayroll,
  createDriverPayroll,
  getDriverPayrollById,
  updateDriverPayroll,
  payDriverPayroll,
  cancelDriverPayroll,
} from "@/service/driverPayroll.service";
import { getDrivers } from "@/service/fleet.service";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { toast } from "sonner";
import { downloadElementAsPdf } from "@/lib/pdf-download";

// Helper: Convert number to Indian currency words
function numberToWordsINR(amount) {
  const num = Math.round(Number(amount) || 0);
  if (num === 0) return "Zero Rupees Only";
  const a = [
    "", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ",
    "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function inWords(n) {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + a[n % 10] : " ");
    if (n < 1000) return inWords(Math.floor(n / 100)) + "Hundred " + (n % 100 !== 0 ? "and " + inWords(n % 100) : "");
    if (n < 100000) return inWords(Math.floor(n / 1000)) + "Thousand " + (n % 1000 !== 0 ? inWords(n % 1000) : "");
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + "Lakh " + (n % 100000 !== 0 ? inWords(n % 100000) : "");
    return inWords(Math.floor(n / 10000000)) + "Crore " + (n % 10000000 !== 0 ? inWords(n % 10000000) : "");
  }
  return inWords(num).trim() + " Rupees Only";
}

export function FleetDriverPayrollTab() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);

  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drivers, setDrivers] = useState([]);
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("2026-11");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stats, setStats] = useState({
    totalGross: 0,
    totalDeductions: 0,
    totalNetPaid: 0,
    pendingApprovals: 0,
    totalDriversPaid: 0,
  });

  // Create / Generate Payroll Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [calculatingDraft, setCalculatingDraft] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("2026-11");

  const [payrollForm, setPayrollForm] = useState({
    attendance: {
      totalDaysInMonth: 30,
      presentDays: 28,
      absentDays: 2,
      tripsCompleted: 0,
      totalKmDriven: 0,
      onTimeDeliveryRate: 98,
      safeDrivingScore: 4.8,
    },
    earnings: {
      baseSalary: 18000,
      proratedBaseSalary: 16800,
      tripIncentive: 0,
      dailyBattaAllowance: 0,
      performanceBonus: 1000,
      otherAllowances: 0,
      grossEarnings: 17800,
    },
    deductions: {
      salaryAdvanceDeduction: 0,
      damageOrShortageDeduction: 0,
      challanOrTrafficFineDeduction: 0,
      tdsDeduction: 0,
      otherDeductions: 0,
      totalDeductions: 0,
    },
    netSalary: 17800,
    paymentStatus: "DRAFT",
    paymentDetails: {
      paymentMode: "BANK_TRANSFER",
      bankName: "HDFC Bank",
      accountNumber: "",
      ifscCode: "",
      transactionRef: "",
    },
    remarks: "",
  });

  // View / Print Salary Slip Modal
  const [printSlipOpen, setPrintSlipOpen] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Quick Pay Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payingPayroll, setPayingPayroll] = useState(null);
  const [payDetails, setPayDetails] = useState({
    paymentMode: "BANK_TRANSFER",
    transactionRef: "",
    bankName: "",
    accountNumber: "",
  });
  const [submittingPay, setSubmittingPay] = useState(false);

  // Load Drivers
  useEffect(() => {
    async function fetchDrivers() {
      try {
        const res = await getDrivers({ limit: 100 });
        setDrivers(res.drivers || []);
        if (res.drivers?.length > 0 && !selectedDriverId) {
          setSelectedDriverId(res.drivers[0]._id);
        }
      } catch (err) {
        console.error("Failed to load drivers", err);
      }
    }
    fetchDrivers();
  }, []);

  // Load Payrolls Data
  const loadPayrollData = async () => {
    try {
      setLoading(true);
      const params = {
        search,
        payrollMonth: monthFilter,
        paymentStatus: statusFilter,
      };
      if (activeBranch?._id) params.branchId = activeBranch._id;
      const res = await getDriverPayrolls(params);
      setPayrolls(res.payrolls || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load driver payroll data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayrollData();
  }, [search, monthFilter, statusFilter, activeBranch?._id]);

  // Handle Driver or Month Change in Create Modal to Auto-Calculate
  const handleAutoCalculate = async (driverId, month) => {
    if (!driverId) return;
    try {
      setCalculatingDraft(true);
      const res = await calculateDraftPayroll({
        driverId,
        payrollMonth: month,
        branchId: activeBranch?._id,
      });
      if (res.draft) {
        setPayrollForm({
          attendance: res.draft.attendance,
          earnings: res.draft.earnings,
          deductions: res.draft.deductions,
          netSalary: res.draft.netSalary,
          paymentStatus: "DRAFT",
          paymentDetails: res.draft.paymentDetails || {},
          remarks: `Monthly settlement for ${res.draft.attendance?.tripsCompleted || 0} completed trips. Verified by transport fleet manager.`,
        });
        toast.success("Draft salary slip calculated automatically from trip manifests!");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to calculate draft salary");
    } finally {
      setCalculatingDraft(false);
    }
  };

  const handleOpenCreateModal = () => {
    setCreateModalOpen(true);
    if (selectedDriverId) {
      handleAutoCalculate(selectedDriverId, selectedMonth);
    }
  };

  // Recalculate Totals on form field change
  const updateEarning = (field, val) => {
    const num = Number(val) || 0;
    setPayrollForm((prev) => {
      const newEarnings = { ...prev.earnings, [field]: num };
      const gross =
        (Number(newEarnings.proratedBaseSalary) || 0) +
        (Number(newEarnings.tripIncentive) || 0) +
        (Number(newEarnings.dailyBattaAllowance) || 0) +
        (Number(newEarnings.performanceBonus) || 0) +
        (Number(newEarnings.otherAllowances) || 0);
      newEarnings.grossEarnings = gross;
      const totalDed = Number(prev.deductions.totalDeductions) || 0;
      return {
        ...prev,
        earnings: newEarnings,
        netSalary: Math.max(0, gross - totalDed),
      };
    });
  };

  const updateDeduction = (field, val) => {
    const num = Number(val) || 0;
    setPayrollForm((prev) => {
      const newDeductions = { ...prev.deductions, [field]: num };
      const totalDed =
        (Number(newDeductions.salaryAdvanceDeduction) || 0) +
        (Number(newDeductions.damageOrShortageDeduction) || 0) +
        (Number(newDeductions.challanOrTrafficFineDeduction) || 0) +
        (Number(newDeductions.tdsDeduction) || 0) +
        (Number(newDeductions.otherDeductions) || 0);
      newDeductions.totalDeductions = totalDed;
      const gross = Number(prev.earnings.grossEarnings) || 0;
      return {
        ...prev,
        deductions: newDeductions,
        netSalary: Math.max(0, gross - totalDed),
      };
    });
  };

  // Submit Create Payroll
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDriverId) {
      toast.error("Please select a commercial driver");
      return;
    }
    try {
      setSubmittingCreate(true);
      const payload = {
        driverId: selectedDriverId,
        payrollMonth: selectedMonth,
        branchId: activeBranch?._id,
        ...payrollForm,
      };
      const res = await createDriverPayroll(payload);
      toast.success(res.message || "Driver salary slip generated successfully!");
      setCreateModalOpen(false);
      loadPayrollData();
      // Auto open print view
      handleViewSlip(res.payroll);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate salary slip");
    } finally {
      setSubmittingCreate(false);
    }
  };

  // View / Print Salary Slip
  const handleViewSlip = async (p) => {
    try {
      setSelectedPayroll(p);
      setPrintSlipOpen(true);
      const res = await getDriverPayrollById(p._id);
      setSelectedPayroll(res.payroll);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load salary slip details");
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedPayroll) return;
    try {
      setDownloadingPdf(true);
      const driverName = selectedPayroll.driverSnapshot?.name?.replace(/[^a-zA-Z0-9]/g, "_") || "Driver";
      const filename = `SalarySlip-${driverName}-${selectedPayroll.payrollMonth}.pdf`;
      await downloadElementAsPdf("printable-driver-salary-slip", filename);
      toast.success(`Salary slip PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to download PDF. You can also click Print.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Open Quick Pay Modal
  const handleOpenPay = (p) => {
    setPayingPayroll(p);
    setPayDetails({
      paymentMode: p.paymentDetails?.paymentMode || "BANK_TRANSFER",
      transactionRef: `UTR-${Date.now().toString().slice(-6)}`,
      bankName: p.paymentDetails?.bankName || "HDFC Bank Ltd",
      accountNumber: p.paymentDetails?.accountNumber || "",
    });
    setPayModalOpen(true);
  };

  const handleConfirmPay = async (e) => {
    e.preventDefault();
    if (!payingPayroll) return;
    try {
      setSubmittingPay(true);
      await payDriverPayroll(payingPayroll._id, payDetails);
      toast.success(`Salary disbursed to ${payingPayroll.driverSnapshot?.name} successfully!`);
      setPayModalOpen(false);
      loadPayrollData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to disburse salary");
    } finally {
      setSubmittingPay(false);
    }
  };

  // Approve Salary Slip
  const handleApprove = async (p) => {
    try {
      await updateDriverPayroll(p._id, { paymentStatus: "APPROVED" });
      toast.success(`Salary slip #${p.payrollNumber} approved for payout!`);
      loadPayrollData();
    } catch (err) {
      toast.error("Failed to approve salary slip");
    }
  };

  // Cancel Payroll
  const handleCancel = async (p) => {
    const reason = window.prompt("Enter cancellation reason for this salary slip:");
    if (!reason) return;
    try {
      await cancelDriverPayroll(p._id, reason);
      toast.success(`Salary slip #${p.payrollNumber} cancelled`);
      loadPayrollData();
    } catch (err) {
      toast.error("Failed to cancel salary slip");
    }
  };

  // WhatsApp Share State & Handler
  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [whatsAppData, setWhatsAppData] = useState({
    phone: "",
    driverName: "",
    message: "",
    docNumber: "",
    docId: null,
  });

  const handleOpenWhatsApp = async (p) => {
    try {
      const res = await prepareWhatsAppNotification("PAYROLL", p._id);
      if (res?.success) {
        setWhatsAppData({
          phone: p.driverSnapshot?.phone || "",
          driverName: p.driverSnapshot?.name || "Driver",
          message: res.data?.message || "",
          docNumber: p.payrollNumber,
          docId: p._id,
        });
        setWhatsAppOpen(true);
      }
    } catch (err) {
      setWhatsAppData({
        phone: p.driverSnapshot?.phone || "",
        driverName: p.driverSnapshot?.name || "Driver",
        message: `Namaste ${p.driverSnapshot?.name || "Driver"} ji, aapka month ${p.payrollMonth} ka salary voucher #${p.payrollNumber} ready hai. Net take-home salary: ₹${(p.netSalary || 0).toLocaleString("en-IN")}.`,
        docNumber: p.payrollNumber,
        docId: p._id,
      });
      setWhatsAppOpen(true);
    }
  };

  // DataTable Columns
  const columns = [
    {
      key: "payrollNumber",
      label: "VOUCHER # & MONTH",
      render: (p) => (
        <div className="space-y-0.5">
          <span className="font-extrabold text-blue-700">{p.payrollNumber}</span>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-semibold">
            <Calendar className="size-3 text-slate-400" />
            <span>Month: {p.payrollMonth}</span>
          </div>
        </div>
      ),
    },
    {
      key: "driverName",
      label: "COMMERCIAL DRIVER",
      render: (p) => (
        <div className="space-y-0.5">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <User className="size-3.5 text-indigo-600" />
            {p.driverSnapshot?.name}
          </div>
          <div className="text-[11px] text-slate-500 font-mono">
            DL: {p.driverSnapshot?.licenseNumber || "N/A"}
          </div>
          {p.driverSnapshot?.assignedVehicleNumber && (
            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
              🚛 {p.driverSnapshot.assignedVehicleNumber}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "attendance",
      label: "ATTENDANCE & TRIPS",
      render: (p) => {
        const att = p.attendance || {};
        return (
          <div className="space-y-0.5 text-xs">
            <div className="flex items-center gap-1 font-semibold text-slate-800">
              <span className="text-emerald-700 font-bold">{att.presentDays || 0}</span>
              <span className="text-slate-400">/ {att.totalDaysInMonth || 30} Days Present</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>🎯 {att.tripsCompleted || 0} Trips Completed</span>
              <span className="text-amber-600 font-bold">★ {att.safeDrivingScore || 4.8}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: "grossEarnings",
      label: "GROSS SALARY",
      render: (p) => {
        const earn = p.earnings || {};
        return (
          <div className="space-y-0.5 text-xs">
            <span className="font-extrabold text-slate-900">
              ₹{(earn.grossEarnings || 0).toLocaleString("en-IN")}
            </span>
            <div className="text-[10px] text-slate-500">
              Base: ₹{(earn.proratedBaseSalary || 0).toLocaleString("en-IN")} + Inc: ₹{(earn.tripIncentive || 0).toLocaleString("en-IN")}
            </div>
          </div>
        );
      },
    },
    {
      key: "deductions",
      label: "DEDUCTIONS",
      render: (p) => {
        const ded = p.deductions || {};
        return (
          <div className="space-y-0.5 text-xs">
            <span className="font-bold text-rose-600">
              -₹{(ded.totalDeductions || 0).toLocaleString("en-IN")}
            </span>
            <div className="text-[10px] text-slate-400">
              Adv: ₹{(ded.salaryAdvanceDeduction || 0).toLocaleString("en-IN")}
            </div>
          </div>
        );
      },
    },
    {
      key: "netSalary",
      label: "NET TAKE-HOME",
      render: (p) => (
        <div className="space-y-0.5">
          <span className="text-sm font-black text-emerald-700">
            ₹{(p.netSalary || 0).toLocaleString("en-IN")}
          </span>
          <div className="text-[10px] text-slate-400 uppercase font-semibold">
            {p.paymentDetails?.paymentMode?.replace("_", " ") || "Bank Transfer"}
          </div>
        </div>
      ),
    },
    {
      key: "paymentStatus",
      label: "STATUS",
      render: (p) => {
        const s = p.paymentStatus;
        if (s === "PAID") {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="size-3" /> PAID
            </span>
          );
        }
        if (s === "APPROVED") {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-extrabold text-blue-700 border border-blue-200">
              <FileCheck className="size-3" /> APPROVED
            </span>
          );
        }
        if (s === "CANCELLED") {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700 border border-rose-200">
              <XCircle className="size-3" /> CANCELLED
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-700 border border-amber-200">
            <Clock className="size-3" /> DRAFT
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "ACTIONS",
      render: (p) => (
        <div className="flex items-center gap-1.5">
          {/* View / Print Slip */}
          <button
            onClick={() => handleViewSlip(p)}
            title="Print Official Salary Slip"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 transition hover:text-blue-600"
          >
            <Printer className="size-4" />
          </button>

          {/* Share on WhatsApp */}
          <button
            onClick={() => handleOpenWhatsApp(p)}
            title="Share Salary Voucher on WhatsApp"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-emerald-50 transition hover:text-emerald-600"
          >
            <Share2 className="size-4" />
          </button>

          {/* Approve Button */}
          {p.paymentStatus === "DRAFT" && (
            <button
              onClick={() => handleApprove(p)}
              title="Approve Salary Slip"
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 transition"
            >
              <CheckCircle2 className="size-4" />
            </button>
          )}

          {/* Pay Button */}
          {p.paymentStatus !== "PAID" && p.paymentStatus !== "CANCELLED" && (
            <button
              onClick={() => handleOpenPay(p)}
              title="Disburse / Mark as Paid"
              className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 transition"
            >
              <CreditCard className="size-4" />
            </button>
          )}

          {/* Cancel Button */}
          {p.paymentStatus !== "CANCELLED" && (
            <button
              onClick={() => handleCancel(p)}
              title="Cancel Salary Slip"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
            >
              <XCircle className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Net Disbursed</span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <CreditCard className="size-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-700">
            ₹{(stats.totalNetPaid || 0).toLocaleString("en-IN")}
          </p>
          <span className="text-xs text-slate-400">
            {stats.totalDriversPaid || 0} drivers salaries paid
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Pending Approvals</span>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <Clock className="size-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-amber-600">
            {stats.pendingApprovals || 0}
          </p>
          <span className="text-xs text-slate-400">Salary slips awaiting review</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Gross Month Earnings</span>
            <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <TrendingUp className="size-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            ₹{(stats.totalGross || 0).toLocaleString("en-IN")}
          </p>
          <span className="text-xs text-slate-400">Base salary + Trip Incentives</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Authorized Deductions</span>
            <div className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <AlertCircle className="size-5" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-black text-rose-600">
            ₹{(stats.totalDeductions || 0).toLocaleString("en-IN")}
          </p>
          <span className="text-xs text-slate-400">Advances, penalties & fines</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search by Voucher #, Driver Name, or Commercial License..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 rounded-xl border-slate-200 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Month Selector */}
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none shadow-sm"
          >
            <option value="2026-11">November 2026</option>
            <option value="2026-10">October 2026</option>
            <option value="2026-09">September 2026</option>
            <option value="ALL">All Months</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none shadow-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft Only</option>
            <option value="APPROVED">Approved</option>
            <option value="PAID">Disbursed (Paid)</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <Button
            onClick={handleOpenCreateModal}
            className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2 h-10 shrink-0"
          >
            <Plus className="size-4" />
            Generate Driver Salary Slip
          </Button>
        </div>
      </div>

      {/* Payroll DataTable */}
      <DataTable
        columns={columns}
        rows={payrolls}
        loading={loading}
        empty={
          <div className="flex flex-col items-center justify-center gap-3 py-10">
            <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <CreditCard className="size-6" />
            </div>
            <div className="text-center">
              <p className="font-bold text-slate-800 text-sm">No driver salary slips generated yet</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Generate monthly salary vouchers with completed trip incentives, attendance, and advance deductions.
              </p>
            </div>
            <Button
              onClick={handleOpenCreateModal}
              className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
            >
              <Plus className="size-4" />
              Generate Driver Salary Slip
            </Button>
          </div>
        }
      />

      {/* ========================================================= */}
      {/* MODAL 1: GENERATE / CALCULATE DRIVER SALARY SLIP */}
      {/* ========================================================= */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <CreditCard className="size-5 text-blue-600" />
              Generate Monthly Driver Salary Slip & Incentive Payroll
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Prorated base salary, trip mileage incentives, transit batta, and mid-month advance deductions.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="mt-5 space-y-6">
            {/* Top Row: Driver & Month Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">Select Commercial Driver *</Label>
                <select
                  value={selectedDriverId}
                  onChange={(e) => {
                    setSelectedDriverId(e.target.value);
                    handleAutoCalculate(e.target.value, selectedMonth);
                  }}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none"
                  required
                >
                  <option value="">-- Choose Driver --</option>
                  {drivers.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} ({d.licenseNumber}) - {d.assignedVehicleNumber || "Floating"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Payroll Month *</Label>
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    handleAutoCalculate(selectedDriverId, e.target.value);
                  }}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none"
                >
                  <option value="2026-11">November 2026</option>
                  <option value="2026-10">October 2026</option>
                  <option value="2026-09">September 2026</option>
                </select>
              </div>

              <div className="flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleAutoCalculate(selectedDriverId, selectedMonth)}
                  disabled={calculatingDraft || !selectedDriverId}
                  className="w-full h-10 rounded-xl text-xs font-bold text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100 flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {calculatingDraft ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <TrendingUp className="size-3.5" />
                  )}
                  {calculatingDraft ? "Calculating..." : "Auto-Calculate From Trips"}
                </Button>
              </div>
            </div>

            {/* Attendance & Performance Row */}
            <div className="rounded-2xl border border-slate-200 p-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
                <Calendar className="size-3.5 text-blue-600" />
                1. Monthly Attendance & Transit Performance
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <Label className="text-[11px] text-slate-500">Days in Month</Label>
                  <Input
                    type="number"
                    value={payrollForm.attendance.totalDaysInMonth}
                    onChange={(e) => {
                      const total = Number(e.target.value) || 30;
                      setPayrollForm((p) => ({
                        ...p,
                        attendance: { ...p.attendance, totalDaysInMonth: total },
                      }));
                    }}
                    className="h-9 mt-1 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-500">Present Days</Label>
                  <Input
                    type="number"
                    value={payrollForm.attendance.presentDays}
                    onChange={(e) => {
                      const pres = Number(e.target.value) || 0;
                      const tot = payrollForm.attendance.totalDaysInMonth || 30;
                      const base = payrollForm.earnings.baseSalary || 18000;
                      const prorated = Math.round((base / tot) * pres);
                      setPayrollForm((p) => ({
                        ...p,
                        attendance: { ...p.attendance, presentDays: pres, absentDays: Math.max(0, tot - pres) },
                      }));
                      updateEarning("proratedBaseSalary", prorated);
                    }}
                    className="h-9 mt-1 rounded-lg text-xs font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-500">Completed Trips</Label>
                  <Input
                    type="number"
                    value={payrollForm.attendance.tripsCompleted}
                    onChange={(e) => {
                      const trips = Number(e.target.value) || 0;
                      setPayrollForm((p) => ({
                        ...p,
                        attendance: { ...p.attendance, tripsCompleted: trips },
                      }));
                      updateEarning("tripIncentive", trips * 1000);
                    }}
                    className="h-9 mt-1 rounded-lg text-xs font-bold text-blue-700"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-500">Safe Driving Rating</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={payrollForm.attendance.safeDrivingScore}
                    onChange={(e) => {
                      const score = Number(e.target.value) || 4.5;
                      setPayrollForm((p) => ({
                        ...p,
                        attendance: { ...p.attendance, safeDrivingScore: score },
                      }));
                    }}
                    className="h-9 mt-1 rounded-lg text-xs font-bold text-amber-600"
                  />
                </div>
              </div>
            </div>

            {/* Side-by-side: Gross Earnings vs Authorized Deductions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Earnings Column */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/20 p-4 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                  <TrendingUp className="size-3.5" />
                  2. Gross Monthly Earnings (+)
                </h4>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Base Monthly Salary (Full):</span>
                    <Input
                      type="number"
                      value={payrollForm.earnings.baseSalary}
                      onChange={(e) => {
                        const base = Number(e.target.value) || 0;
                        const tot = payrollForm.attendance.totalDaysInMonth || 30;
                        const pres = payrollForm.attendance.presentDays || 0;
                        const prorated = Math.round((base / tot) * pres);
                        setPayrollForm((p) => ({
                          ...p,
                          earnings: { ...p.earnings, baseSalary: base },
                        }));
                        updateEarning("proratedBaseSalary", prorated);
                      }}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Prorated Salary for {payrollForm.attendance.presentDays} Days:</span>
                    <span className="font-bold text-slate-900">
                      ₹{payrollForm.earnings.proratedBaseSalary?.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Trip Mileage &amp; Delivery Incentive:</span>
                    <Input
                      type="number"
                      value={payrollForm.earnings.tripIncentive}
                      onChange={(e) => updateEarning("tripIncentive", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">En-Route Batta / Food Allowance:</span>
                    <Input
                      type="number"
                      value={payrollForm.earnings.dailyBattaAllowance}
                      onChange={(e) => updateEarning("dailyBattaAllowance", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Safety &amp; Performance Bonus:</span>
                    <Input
                      type="number"
                      value={payrollForm.earnings.performanceBonus}
                      onChange={(e) => updateEarning("performanceBonus", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="pt-2 border-t border-emerald-200 flex items-center justify-between font-extrabold text-emerald-800 text-sm">
                    <span>Total Gross Earnings:</span>
                    <span>₹{payrollForm.earnings.grossEarnings?.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>

              {/* Deductions Column */}
              <div className="rounded-2xl border border-rose-200 bg-rose-50/20 p-4 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                  <AlertCircle className="size-3.5" />
                  3. Authorized Deductions (-)
                </h4>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Mid-Month Salary Advance Taken:</span>
                    <Input
                      type="number"
                      value={payrollForm.deductions.salaryAdvanceDeduction}
                      onChange={(e) => updateDeduction("salaryAdvanceDeduction", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Transit Damage / Shortage Penalty:</span>
                    <Input
                      type="number"
                      value={payrollForm.deductions.damageOrShortageDeduction}
                      onChange={(e) => updateDeduction("damageOrShortageDeduction", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Traffic Challan &amp; Highway Fines:</span>
                    <Input
                      type="number"
                      value={payrollForm.deductions.challanOrTrafficFineDeduction}
                      onChange={(e) => updateDeduction("challanOrTrafficFineDeduction", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Other Deductions / Uniform:</span>
                    <Input
                      type="number"
                      value={payrollForm.deductions.otherDeductions}
                      onChange={(e) => updateDeduction("otherDeductions", e.target.value)}
                      className="w-28 h-8 rounded-lg text-right text-xs"
                    />
                  </div>

                  <div className="pt-2 border-t border-rose-200 flex items-center justify-between font-extrabold text-rose-800 text-sm">
                    <span>Total Deductions:</span>
                    <span>-₹{payrollForm.deductions.totalDeductions?.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Salary Highlight Box */}
            <div className="rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-950 p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
              <div>
                <span className="text-xs uppercase font-extrabold tracking-wider text-blue-200">
                  Final Net Take-Home Salary Payable
                </span>
                <p className="text-3xl font-black text-white mt-1">
                  ₹{(payrollForm.netSalary || 0).toLocaleString("en-IN")}
                </p>
                <p className="text-[11px] text-blue-200/80 mt-0.5 font-medium">
                  In Words: {numberToWordsINR(payrollForm.netSalary)}
                </p>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div>
                  <Label className="text-[10px] text-blue-200 font-bold uppercase">Payment Mode</Label>
                  <select
                    value={payrollForm.paymentDetails.paymentMode}
                    onChange={(e) =>
                      setPayrollForm((p) => ({
                        ...p,
                        paymentDetails: { ...p.paymentDetails, paymentMode: e.target.value },
                      }))
                    }
                    className="h-9 mt-1 rounded-xl bg-white/10 text-white border border-white/20 text-xs px-2.5 outline-none font-bold"
                  >
                    <option value="BANK_TRANSFER" className="text-slate-900">Direct Bank NEFT</option>
                    <option value="CASH" className="text-slate-900">Cash-in-Hand</option>
                    <option value="UPI" className="text-slate-900">UPI / QR Transfer</option>
                    <option value="CHEQUE" className="text-slate-900">Company Cheque</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingCreate}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-600/20"
              >
                {submittingCreate ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileCheck className="size-4" />
                )}
                {submittingCreate ? "Generating Slip..." : "Generate & Print Salary Slip"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 2: OFFICIAL PRINTABLE DRIVER SALARY SLIP */}
      {/* ========================================================= */}
      <Dialog open={printSlipOpen} onOpenChange={setPrintSlipOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[94vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogTitle className="text-lg font-black text-slate-900">
                  Official Driver Monthly Salary Slip &amp; Cash Voucher
                </DialogTitle>
                <p className="text-xs text-slate-500">
                  Voucher #{selectedPayroll?.payrollNumber} • Month: {selectedPayroll?.payrollMonth}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <Button
                  variant="outline"
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf}
                  className="rounded-xl text-xs font-bold gap-1.5 border-slate-200"
                >
                  {downloadingPdf ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  Save PDF
                </Button>
                <Button
                  onClick={() => window.print()}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1.5 shadow-md shadow-blue-600/20"
                >
                  <Printer className="size-3.5" /> Print Salary Slip
                </Button>
              </div>
            </div>
          </DialogHeader>

          {selectedPayroll && (
            <div
              id="printable-driver-salary-slip"
              className="mt-4 rounded-2xl border border-slate-300 bg-white p-6 sm:p-8 text-slate-900 shadow-sm print:p-0 print:border-none"
            >
              {/* Header Letterhead */}
              <div className="flex flex-col sm:flex-row items-start justify-between border-b-2 border-slate-900 pb-5 gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-blue-700 px-2 py-0.5 text-xs font-black text-white">
                      TMS
                    </span>
                    <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                      Jaipur Golden Logistics Ltd
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Branch: [{selectedPayroll.branchId?.branchCode || "JPR"}] {selectedPayroll.branchId?.name || "Jaipur Head Office"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    GSTIN: {selectedPayroll.branchId?.gstin || "08AAACJ4923K1ZM"} • Goods Transport Agency (GTA)
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded-lg bg-slate-900 px-3 py-1 text-xs font-black uppercase text-white tracking-wider">
                    DRIVER SALARY VOUCHER
                  </span>
                  <p className="text-xs font-bold text-slate-800 mt-1">
                    Voucher #: {selectedPayroll.payrollNumber}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Month: {selectedPayroll.payrollMonth} • Date: {new Date(selectedPayroll.payrollDate || selectedPayroll.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>

              {/* Driver Employee Info Bar */}
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Pilot Driver Name</span>
                  <p className="font-extrabold text-slate-900 mt-0.5">{selectedPayroll.driverSnapshot?.name}</p>
                  <p className="text-[11px] text-slate-500">{selectedPayroll.driverSnapshot?.phone}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Commercial License</span>
                  <p className="font-mono font-bold text-blue-700 mt-0.5">{selectedPayroll.driverSnapshot?.licenseNumber}</p>
                  <p className="text-[11px] text-slate-500">Class: {selectedPayroll.driverSnapshot?.licenseClass || "HGMV"}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Assigned Truck</span>
                  <p className="font-extrabold text-slate-900 mt-0.5">
                    {selectedPayroll.driverSnapshot?.assignedVehicleNumber || "Floating Pool"}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-semibold">{selectedPayroll.driverSnapshot?.driverType || "PERMANENT"}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Identity &amp; Tax ID</span>
                  <p className="text-[11px] text-slate-700 mt-0.5">Aadhaar: {selectedPayroll.driverSnapshot?.aadhaarNumber ? `XXXX-${selectedPayroll.driverSnapshot.aadhaarNumber.slice(-4)}` : "Verified"}</p>
                  <p className="text-[11px] text-slate-700">PAN: {selectedPayroll.driverSnapshot?.panNumber || "Applied"}</p>
                </div>
              </div>

              {/* Attendance & Transit Summary */}
              <div className="mt-4 rounded-xl border border-slate-200 p-3 bg-white text-xs grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="border-r border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Total Working Days</span>
                  <p className="font-bold text-slate-900">{selectedPayroll.attendance?.totalDaysInMonth || 30} Days</p>
                </div>
                <div className="border-r border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Days Present</span>
                  <p className="font-bold text-emerald-700">{selectedPayroll.attendance?.presentDays || 0} Days</p>
                </div>
                <div className="border-r border-slate-100">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Trips Dispatched</span>
                  <p className="font-bold text-blue-700">{selectedPayroll.attendance?.tripsCompleted || 0} Trips</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Safety Rating</span>
                  <p className="font-bold text-amber-600">★ {selectedPayroll.attendance?.safeDrivingScore || 4.8} / 5.0</p>
                </div>
              </div>

              {/* Itemized Earnings & Deductions Table */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Earnings Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-900 text-white px-3 py-2 text-xs font-bold uppercase tracking-wider flex justify-between">
                    <span>Gross Earnings Breakdown</span>
                    <span>Amount (₹)</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs p-3 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Base Salary (Prorated for {selectedPayroll.attendance?.presentDays} days)</span>
                      <span className="font-bold">₹{(selectedPayroll.earnings?.proratedBaseSalary || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Trip Mileage &amp; Delivery Incentive</span>
                      <span className="font-bold">₹{(selectedPayroll.earnings?.tripIncentive || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">En-Route Batta / Food Allowance</span>
                      <span className="font-bold">₹{(selectedPayroll.earnings?.dailyBattaAllowance || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Safety &amp; Zero-Incident Bonus</span>
                      <span className="font-bold">₹{(selectedPayroll.earnings?.performanceBonus || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t-2 border-slate-900 font-extrabold text-slate-900">
                      <span>TOTAL GROSS EARNINGS [A]</span>
                      <span className="text-emerald-700">₹{(selectedPayroll.earnings?.grossEarnings || 0).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>

                {/* Deductions Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-900 text-white px-3 py-2 text-xs font-bold uppercase tracking-wider flex justify-between">
                    <span>Authorized Deductions</span>
                    <span>Amount (₹)</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs p-3 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Mid-Month Salary Cash Advance</span>
                      <span className="font-bold text-rose-600">₹{(selectedPayroll.deductions?.salaryAdvanceDeduction || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Transit Shortage / Damage Penalties</span>
                      <span className="font-bold text-rose-600">₹{(selectedPayroll.deductions?.damageOrShortageDeduction || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Highway Traffic Challans &amp; Fines</span>
                      <span className="font-bold text-rose-600">₹{(selectedPayroll.deductions?.challanOrTrafficFineDeduction || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Other Deductions / Uniform</span>
                      <span className="font-bold text-rose-600">₹{(selectedPayroll.deductions?.otherDeductions || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t-2 border-slate-900 font-extrabold text-slate-900">
                      <span>TOTAL DEDUCTIONS [B]</span>
                      <span className="text-rose-700">-₹{(selectedPayroll.deductions?.totalDeductions || 0).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Payable Highlight Banner */}
              <div className="mt-4 rounded-xl border-2 border-slate-900 bg-slate-50 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <span className="text-xs uppercase font-extrabold text-slate-500 tracking-wider">
                    NET SALARY PAYABLE [A - B]
                  </span>
                  <p className="text-2xl font-black text-slate-900">
                    ₹{(selectedPayroll.netSalary || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-600 font-semibold italic mt-0.5">
                    Amount in Words: {numberToWordsINR(selectedPayroll.netSalary)}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <span className="inline-block px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {selectedPayroll.paymentStatus === "PAID" ? "STATUS: DISBURSED / PAID" : "STATUS: APPROVED FOR PAYOUT"}
                  </span>
                  <p className="text-slate-500 mt-1 text-[11px]">
                    Mode: {selectedPayroll.paymentDetails?.paymentMode?.replace("_", " ") || "Bank Transfer"}
                  </p>
                  {selectedPayroll.paymentDetails?.transactionRef && (
                    <p className="text-slate-600 font-mono text-[10px]">
                      Ref: {selectedPayroll.paymentDetails.transactionRef}
                    </p>
                  )}
                </div>
              </div>

              {/* Dual Signature Block */}
              <div className="mt-10 grid grid-cols-2 gap-8 text-xs pt-6 border-t border-slate-200">
                <div className="text-center space-y-8">
                  <p className="text-[11px] text-slate-400 italic">
                    "Maine apna monthly salary voucher pura hisaab samajh liya hai aur rashi praapt kar li hai."
                  </p>
                  <div className="border-t border-slate-400 pt-1.5 mx-auto w-48">
                    <p className="font-bold text-slate-900">{selectedPayroll.driverSnapshot?.name}</p>
                    <p className="text-[10px] text-slate-500">Commercial Pilot Driver Signature / Thumb</p>
                  </div>
                </div>

                <div className="text-center space-y-8">
                  <p className="text-[11px] text-slate-400 italic">
                    "Verified against branch attendance register, GPS trip radar sheets, and diesel settlement slips."
                  </p>
                  <div className="border-t border-slate-400 pt-1.5 mx-auto w-48">
                    <p className="font-bold text-slate-900">Authorized Accountant / Fleet Cashier</p>
                    <p className="text-[10px] text-slate-500">Jaipur Golden Logistics Ltd</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 3: DISBURSE / RECORD PAYMENT */}
      {/* ========================================================= */}
      <Dialog open={payModalOpen} onOpenChange={setPayModalOpen}>
        <DialogContent className="w-[96vw] max-w-md bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
              <CreditCard className="size-5 text-indigo-600" />
              Disburse Driver Salary
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Voucher #{payingPayroll?.payrollNumber} for {payingPayroll?.driverSnapshot?.name}
            </p>
          </DialogHeader>

          {payingPayroll && (
            <form onSubmit={handleConfirmPay} className="mt-4 space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 text-center">
                <span className="text-xs uppercase font-extrabold text-slate-500">Net Salary to Disburse</span>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  ₹{(payingPayroll.netSalary || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Payment Mode</Label>
                <select
                  value={payDetails.paymentMode}
                  onChange={(e) => setPayDetails((p) => ({ ...p, paymentMode: e.target.value }))}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none"
                >
                  <option value="BANK_TRANSFER">Direct Bank NEFT / IMPS</option>
                  <option value="CASH">Cash Payment from Branch Cash</option>
                  <option value="UPI">UPI / Google Pay / PhonePe</option>
                  <option value="CHEQUE">Bank Cheque</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Bank / UTR Reference #</Label>
                <Input
                  value={payDetails.transactionRef}
                  onChange={(e) => setPayDetails((p) => ({ ...p, transactionRef: e.target.value }))}
                  placeholder="e.g. UTR-88921829 or Cash Voucher #..."
                  className="mt-1.5 h-10 rounded-xl text-xs font-mono"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPayModalOpen(false)}
                  className="rounded-xl text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submittingPay}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20"
                >
                  {submittingPay ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                  {submittingPay ? "Processing..." : "Confirm Payout"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 4: WHATSAPP SALARY VOUCHER MODAL */}
      <WhatsAppShareModal
        open={whatsAppOpen}
        onOpenChange={setWhatsAppOpen}
        title="Share Driver Salary Voucher on WhatsApp"
        description="Send monthly net salary calculation and disbursement acknowledgment directly to driver's mobile."
        driverPhone={whatsAppData.phone}
        driverName={whatsAppData.driverName}
        initialMessage={whatsAppData.message}
        docType="PAYROLL"
        docId={whatsAppData.docId}
        docNumber={whatsAppData.docNumber}
        triggerType="DRIVER_PAYROLL"
      />
    </div>
  );
}
