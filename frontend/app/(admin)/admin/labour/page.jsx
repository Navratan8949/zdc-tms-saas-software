"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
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
  HardHat,
  Plus,
  Search,
  CheckCheck,
  Save,
  IndianRupee,
  Users,
  CalendarDays,
  Wallet,
  Pencil,
  Power,
  ShieldAlert,
  Loader2,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { getBranches } from "@/service/branch.service";
import {
  getLabourWorkers,
  createLabourWorker,
  updateLabourWorker,
  toggleLabourWorkerStatus,
  getLabourAttendance,
  markLabourAttendance,
  getLabourPayouts,
  createLabourPayout,
} from "@/service/labour.service";

const CATEGORY_LABELS = {
  HAMAL_LOADER: "Hamal / Loader",
  GODOWN_WORKER: "Godown Worker",
  CLEANER_KHALASI: "Cleaner / Khalasi",
  MECHANIC_HELPER: "Mechanic Helper",
  SECURITY_PEON: "Security / Peon",
  OTHER: "Other Worker",
};

const ATT_STATUS = {
  PRESENT: { short: "P", label: "Present", pill: "bg-emerald-600 text-white border-emerald-600" },
  HALF_DAY: { short: "HD", label: "Half Day", pill: "bg-amber-500 text-white border-amber-500" },
  ABSENT: { short: "A", label: "Absent", pill: "bg-rose-600 text-white border-rose-600" },
  LEAVE: { short: "L", label: "Leave", pill: "bg-blue-600 text-white border-blue-600" },
};

const INITIAL_WORKER_FORM = {
  name: "",
  phone: "",
  category: "HAMAL_LOADER",
  wageType: "DAILY_WAGE",
  dailyWageRate: "500",
  monthlySalary: "0",
  overtimeRatePerHour: "80",
  branchId: "",
  aadhaarNumber: "",
  upiId: "",
  notes: "",
};

export default function LabourManagementPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasLabour } = useCompanyModules();

  const isAllowed = hasLabour && canAccessAdminPath("/admin/labour", user);

  const [activeTab, setActiveTab] = useState("workers");
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [payouts, setPayouts] = useState([]);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [includeInactive, setIncludeInactive] = useState(false);

  // Worker Modal
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState(null);
  const [workerForm, setWorkerForm] = useState(INITIAL_WORKER_FORM);
  const [savingWorker, setSavingWorker] = useState(false);

  // Daily Haziri / Attendance
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attMap, setAttMap] = useState({});
  const [savingAtt, setSavingAtt] = useState(false);
  const [attDirty, setAttDirty] = useState(false);

  // Payout Modal
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    workerId: "",
    periodLabel: new Date().toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
    daysWorked: "1",
    halfDays: "0",
    overtimeHours: "0",
    grossWage: "500",
    advanceDeducted: "0",
    paymentMode: "CASH",
    paymentReference: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    if (!isAllowed) return;
    try {
      setLoading(true);
      const branchId = activeBranch?._id || undefined;
      const [wRes, bRes, aRes, pRes] = await Promise.all([
        getLabourWorkers({
          branchId,
          includeInactive: includeInactive ? "true" : undefined,
        }),
        getBranches().catch(() => ({ data: [] })),
        getLabourAttendance({ date: attDate }),
        getLabourPayouts({ branchId }),
      ]);

      const wList = wRes?.data || [];
      setWorkers(wList);
      setBranches(bRes?.branches || bRes?.data || []);
      setPayouts(pRes?.data || []);

      const nextMap = {};
      for (const w of wList) {
        nextMap[w._id] = { status: "PRESENT", overtimeHours: 0, notes: "" };
      }
      for (const rec of aRes?.data || []) {
        const wId = rec.workerId?._id || rec.workerId;
        if (wId) {
          nextMap[wId] = {
            status: rec.status || "PRESENT",
            overtimeHours: Number(rec.overtimeHours || 0),
            notes: rec.notes || "",
          };
        }
      }
      setAttMap(nextMap);
      setAttDirty(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load labour records");
    } finally {
      setLoading(false);
    }
  }, [isAllowed, activeBranch?._id, includeInactive, attDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      if (categoryFilter !== "ALL" && w.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(w.name || "").toLowerCase().includes(q) ||
        String(w.phone || "").toLowerCase().includes(q) ||
        String(w.aadhaarNumber || "").toLowerCase().includes(q) ||
        String(w.aadhaarLast4 || "").toLowerCase().includes(q)
      );
    });
  }, [workers, search, categoryFilter]);

  const activeWorkers = useMemo(() => workers.filter((w) => w.isActive !== false), [workers]);

  const presentTodayCount = useMemo(
    () =>
      activeWorkers.filter((w) => {
        const st = attMap[w._id]?.status;
        return st === "PRESENT" || st === "HALF_DAY";
      }).length,
    [activeWorkers, attMap]
  );

  const todayWageLiability = useMemo(() => {
    return activeWorkers.reduce((sum, w) => {
      const rec = attMap[w._id];
      const base =
        w.wageType === "MONTHLY_SALARY"
          ? Number(w.monthlySalary || 0) / 30
          : Number(w.dailyWageRate || 0);
      const mult = rec?.status === "PRESENT" ? 1 : rec?.status === "HALF_DAY" ? 0.5 : 0;
      const ot = Number(rec?.overtimeHours || 0) * Number(w.overtimeRatePerHour || 0);
      return sum + Math.round(base * mult + ot);
    }, 0);
  }, [activeWorkers, attMap]);

  const totalPayoutsAmount = useMemo(
    () => payouts.reduce((s, p) => s + Number(p.netPaid || 0), 0),
    [payouts]
  );

  const openAddWorker = () => {
    setEditingWorker(null);
    setWorkerForm({
      ...INITIAL_WORKER_FORM,
      branchId: activeBranch?._id || branches[0]?._id || "",
    });
    setWorkerModalOpen(true);
  };

  const openEditWorker = (w) => {
    setEditingWorker(w);
    setWorkerForm({
      name: w.name || "",
      phone: w.phone || "",
      category: w.category || "HAMAL_LOADER",
      wageType: w.wageType || "DAILY_WAGE",
      dailyWageRate: String(w.dailyWageRate ?? 500),
      monthlySalary: String(w.monthlySalary ?? 0),
      overtimeRatePerHour: String(w.overtimeRatePerHour ?? 80),
      branchId: w.branchId?._id || w.branchId || "",
      aadhaarNumber: w.aadhaarNumber || w.aadhaarLast4 || "",
      upiId: w.upiId || "",
      notes: w.notes || "",
    });
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = async (e) => {
    e.preventDefault();
    try {
      setSavingWorker(true);
      const payload = {
        ...workerForm,
        dailyWageRate: Number(workerForm.dailyWageRate) || 0,
        monthlySalary: Number(workerForm.monthlySalary) || 0,
        overtimeRatePerHour: Number(workerForm.overtimeRatePerHour) || 0,
      };
      if (editingWorker?._id) {
        await updateLabourWorker(editingWorker._id, payload);
        toast.success("Worker details updated!");
      } else {
        await createLabourWorker(payload);
        toast.success("Worker added (no software login created)!");
      }
      setWorkerModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save worker");
    } finally {
      setSavingWorker(false);
    }
  };

  const handleToggleWorker = async (w) => {
    try {
      await toggleLabourWorkerStatus(w._id);
      toast.success(`Worker ${w.isActive ? "deactivated" : "activated"}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status");
    }
  };

  const handleSaveAttendance = async () => {
    try {
      setSavingAtt(true);
      const records = activeWorkers.map((w) => ({
        workerId: w._id,
        branchId: w.branchId?._id || w.branchId || activeBranch?._id || null,
        status: attMap[w._id]?.status || "PRESENT",
        overtimeHours: Number(attMap[w._id]?.overtimeHours || 0),
        notes: attMap[w._id]?.notes || "",
      }));
      await markLabourAttendance({ date: attDate, records });
      toast.success(`Daily haziri saved for ${records.length} workers!`);
      setAttDirty(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save haziri");
    } finally {
      setSavingAtt(false);
    }
  };

  const handleOpenPayoutModal = (worker = null) => {
    const w = worker || activeWorkers[0];
    const rate =
      w?.wageType === "MONTHLY_SALARY"
        ? Math.round(Number(w?.monthlySalary || 0) / 30)
        : Number(w?.dailyWageRate || 500);
    setPayoutForm({
      workerId: w?._id || "",
      periodLabel: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      daysWorked: "1",
      halfDays: "0",
      overtimeHours: "0",
      grossWage: String(rate),
      advanceDeducted: "0",
      paymentMode: "CASH",
      paymentReference: "",
      notes: "",
    });
    setPayoutModalOpen(true);
  };

  const recalcGross = (nextForm) => {
    const w = workers.find((x) => x._id === nextForm.workerId);
    if (!w) return nextForm;
    const dayRate =
      w.wageType === "MONTHLY_SALARY"
        ? Number(w.monthlySalary || 0) / 30
        : Number(w.dailyWageRate || 0);
    const gross = Math.round(
      (Number(nextForm.daysWorked) || 0) * dayRate +
        (Number(nextForm.halfDays) || 0) * (dayRate * 0.5) +
        (Number(nextForm.overtimeHours) || 0) * Number(w.overtimeRatePerHour || 0)
    );
    return { ...nextForm, grossWage: String(gross) };
  };

  const payoutCalc = useMemo(() => {
    const w = workers.find((x) => x._id === payoutForm.workerId);
    const dayRate = w
      ? w.wageType === "MONTHLY_SALARY"
        ? Math.round(Number(w.monthlySalary || 0) / 30)
        : Number(w.dailyWageRate || 0)
      : 0;
    const halfDayRate = Math.round(dayRate * 0.5);
    const otRate = Number(w?.overtimeRatePerHour || 0);
    const fullDays = Number(payoutForm.daysWorked) || 0;
    const halfDays = Number(payoutForm.halfDays) || 0;
    const otHours = Number(payoutForm.overtimeHours) || 0;
    const fullAmt = Math.round(fullDays * dayRate);
    const halfAmt = Math.round(halfDays * (dayRate * 0.5));
    const otAmt = Math.round(otHours * otRate);
    const gross = Number(payoutForm.grossWage) || 0;
    const advance = Number(payoutForm.advanceDeducted) || 0;
    const net = Math.max(0, gross - advance);
    return {
      worker: w,
      dayRate,
      halfDayRate,
      otRate,
      fullDays,
      halfDays,
      otHours,
      fullAmt,
      halfAmt,
      otAmt,
      gross,
      advance,
      net,
    };
  }, [workers, payoutForm]);

  const handleSavePayout = async (e) => {
    e.preventDefault();
    if (!payoutForm.workerId) {
      toast.error("Please select a worker");
      return;
    }
    try {
      setSavingPayout(true);
      await createLabourPayout(payoutForm);
      toast.success("Wage payout recorded!");
      setPayoutModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record payout");
    } finally {
      setSavingPayout(false);
    }
  };

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-2">
        <ShieldAlert className="size-8 mx-auto text-amber-600" />
        <h2 className="text-base font-extrabold text-slate-900">
          Labour &amp; Hamal Module Not Enabled
        </h2>
        <p className="text-xs text-slate-600">
          Contact your Company Admin or Super Admin to enable the <strong>LABOUR</strong> module permission.
        </p>
      </div>
    );
  }

  const workerColumns = [
    {
      key: "name",
      label: "Worker Name",
      render: (w) => (
        <div>
          <p className="font-bold text-slate-900">{w.name}</p>
          <p className="text-[11px] text-slate-500 font-mono">
            {w.phone || "No Phone"}{" "}
            {w.aadhaarNumber
              ? `• Aadhaar: ${w.aadhaarNumber}`
              : w.aadhaarLast4
              ? `• Aadhaar: ••••${w.aadhaarLast4}`
              : ""}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      label: "Category",
      render: (w) => (
        <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          {CATEGORY_LABELS[w.category] || w.category}
        </span>
      ),
    },
    {
      key: "branch",
      label: "Assigned Hub",
      render: (w) => (
        <span className="text-xs font-semibold text-slate-700">
          {w.branchId?.branchCode ? `[${w.branchId.branchCode}] ${w.branchId.name}` : "All Hubs"}
        </span>
      ),
    },
    {
      key: "wage",
      label: "Wage Rate",
      render: (w) => (
        <div className="font-mono text-xs">
          <p className="font-black text-slate-900">
            {w.wageType === "MONTHLY_SALARY"
              ? `₹${Number(w.monthlySalary || 0).toLocaleString("en-IN")}/mo`
              : `₹${Number(w.dailyWageRate || 0).toLocaleString("en-IN")}/day`}
          </p>
          <p className="text-[10px] text-slate-500">Overtime (OT): ₹{w.overtimeRatePerHour || 0}/hr</p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (w) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
            w.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-500 border-slate-200"
          }`}
        >
          {w.isActive !== false ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (w) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Pay Wage"
            onClick={() => handleOpenPayoutModal(w)}
            className="text-emerald-700"
          >
            <IndianRupee className="size-3.5" />
          </button>
          <button
            type="button"
            title="Edit Worker"
            onClick={() => openEditWorker(w)}
            className="text-slate-700"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            title={w.isActive !== false ? "Deactivate" : "Activate"}
            onClick={() => handleToggleWorker(w)}
            className={w.isActive !== false ? "text-rose-600" : "text-emerald-600"}
          >
            <Power className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const payoutColumns = [
    {
      key: "payoutNumber",
      label: "Voucher #",
      render: (p) => <span className="font-mono font-bold text-slate-900">{p.payoutNumber}</span>,
    },
    {
      key: "worker",
      label: "Worker",
      render: (p) => (
        <div>
          <p className="font-bold text-slate-900">{p.workerId?.name || "—"}</p>
          <p className="text-[11px] text-slate-500">
            {CATEGORY_LABELS[p.workerId?.category] || "Worker"}
          </p>
        </div>
      ),
    },
    { key: "periodLabel", label: "Period / Date" },
    {
      key: "attendance",
      label: "Days / OT",
      render: (p) => (
        <span className="font-mono text-xs text-slate-700">
          {p.daysWorked}d {p.halfDays > 0 ? `+ ${p.halfDays}hd` : ""} {p.overtimeHours > 0 ? `• ${p.overtimeHours}h OT` : ""}
        </span>
      ),
    },
    {
      key: "grossWage",
      label: "Gross / Advance",
      render: (p) => (
        <span className="font-mono text-xs text-slate-600">
          ₹{Number(p.grossWage || 0).toLocaleString("en-IN")} / -₹{Number(p.advanceDeducted || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "netPaid",
      label: "Net Paid",
      render: (p) => (
        <span className="font-mono font-black text-emerald-700">
          ₹{Number(p.netPaid || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "paymentMode",
      label: "Mode",
      render: (p) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
          {p.paymentMode}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        badge="NON-LOGIN WORKFORCE • HAMAL, LOADERS & GODOWN STAFF"
        title="Labour, Hamal & Daily Haziri Management"
        subtitle="Manage non-login transport workers (Hamal, Loaders, Godown Workers, Khalasi, Helpers), mark daily haziri & overtime, and settle daily/monthly wages."
        icon={HardHat}
        theme="amber"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAddWorker}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition cursor-pointer"
            >
              <Plus className="size-3.5" /> Add Worker (No Login)
            </button>
            <button
              type="button"
              onClick={() => handleOpenPayoutModal()}
              disabled={activeWorkers.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition cursor-pointer disabled:opacity-40"
            >
              <Wallet className="size-3.5" /> Record Wage Payout
            </button>
          </div>
        }
        metrics={[
          { label: "Active Workers", value: `${activeWorkers.length} Workers` },
          { label: "Present Today", value: `${presentTodayCount} / ${activeWorkers.length}` },
          { label: "Today's Wage Est.", value: `₹${todayWageLiability.toLocaleString("en-IN")}` },
          { label: "Total Payouts", value: `₹${totalPayoutsAmount.toLocaleString("en-IN")}` },
        ]}
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Active Labour / Hamal"
          value={activeWorkers.length}
          hint="No software login required"
          icon={Users}
          color="blue"
        />
        <StatsCard
          label={`Present (${attDate})`}
          value={`${presentTodayCount} / ${activeWorkers.length}`}
          hint="Daily haziri register"
          icon={CalendarDays}
          color="emerald"
        />
        <StatsCard
          label="Today's Wage Liability"
          value={`₹${todayWageLiability.toLocaleString("en-IN")}`}
          hint="Includes half-days & OT"
          icon={Clock}
          color="amber"
        />
        <StatsCard
          label="Total Wages Paid"
          value={`₹${totalPayoutsAmount.toLocaleString("en-IN")}`}
          hint={`${payouts.length} payout vouchers`}
          icon={IndianRupee}
          color="indigo"
        />
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
        {[
          { key: "workers", label: `Workers Register (${filteredWorkers.length})` },
          { key: "haziri", label: `Daily Haziri (${attDate})` },
          { key: "payouts", label: `Wage Payouts (${payouts.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === t.key
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: WORKERS DIRECTORY */}
      {activeTab === "workers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-sm">
                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search worker name, phone, Aadhaar..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Categories</option>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeInactive}
                  onChange={(e) => setIncludeInactive(e.target.checked)}
                />
                Show Inactive
              </label>
            </div>
            <Button size="sm" onClick={openAddWorker} className="h-9 bg-blue-600 hover:bg-blue-500 text-xs font-bold">
              <Plus className="size-3.5 mr-1" /> Add Worker
            </Button>
          </div>

          <DataTable
            columns={workerColumns}
            rows={filteredWorkers}
            loading={loading}
            exportFileName="labour-workers"
            empty="Abhi koi labour / hamal register nahi hua hai. '+ Add Worker (No Login)' par click karke add karein."
          />
        </div>
      )}

      {/* TAB 2: DAILY HAZIRI */}
      {activeTab === "haziri" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <Label className="text-xs font-bold text-slate-600">Haziri Date:</Label>
              <Input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="h-9 w-44 text-xs font-semibold"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = { ...attMap };
                  activeWorkers.forEach((w) => {
                    next[w._id] = { ...(next[w._id] || {}), status: "PRESENT" };
                  });
                  setAttMap(next);
                  setAttDirty(true);
                }}
                className="h-9 text-xs font-bold"
              >
                <CheckCheck className="size-3.5 mr-1.5 text-emerald-600" />
                Mark All Present
              </Button>
              {attDirty && (
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Unsaved changes
                </span>
              )}
              <Button
                size="sm"
                disabled={savingAtt || activeWorkers.length === 0}
                onClick={handleSaveAttendance}
                className="h-9 bg-blue-600 hover:bg-blue-500 text-xs font-bold"
              >
                {savingAtt ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Save className="size-3.5 mr-1.5" />}
                Save Haziri
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-700">
            <span className="font-extrabold text-slate-900">Short-Form Guide:</span>
            <span><strong className="text-emerald-700">P</strong> = Present (100% Day Wage)</span>
            <span><strong className="text-amber-700">HD</strong> = Half Day (50% Day Wage)</span>
            <span><strong className="text-rose-700">A</strong> = Absent (₹0)</span>
            <span><strong className="text-blue-700">L</strong> = Leave / Chhutti (₹0)</span>
            <span><strong className="text-slate-900">OT (Hrs)</strong> = Overtime Hours (Extra ghante × Worker OT Rate/hr)</span>
          </div>

          {activeWorkers.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Pehle Workers Register me kam se kam ek worker add karein.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#0f1d40] text-slate-200 uppercase text-[11px]">
                    <th className="px-4 py-3">Worker</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Status (Tap to Change)</th>
                    <th className="px-4 py-3">Overtime — OT (Hrs)</th>
                    <th className="px-4 py-3 text-right">Estimated Day Wage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {activeWorkers.map((w) => {
                    const rec = attMap[w._id] || { status: "PRESENT", overtimeHours: 0 };
                    const base =
                      w.wageType === "MONTHLY_SALARY"
                        ? Number(w.monthlySalary || 0) / 30
                        : Number(w.dailyWageRate || 0);
                    const mult = rec.status === "PRESENT" ? 1 : rec.status === "HALF_DAY" ? 0.5 : 0;
                    const otHoursNum = Number(rec.overtimeHours || 0);
                    const otRateNum = Number(w.overtimeRatePerHour || 0);
                    const baseEarned = Math.round(base * mult);
                    const otEarned = Math.round(otHoursNum * otRateNum);
                    const est = baseEarned + otEarned;
                    return (
                      <tr key={w._id} className="even:bg-slate-50/70">
                        <td className="px-4 py-3 font-bold text-slate-900">{w.name}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {CATEGORY_LABELS[w.category] || w.category}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {Object.entries(ATT_STATUS).map(([stKey, meta]) => (
                              <button
                                key={stKey}
                                type="button"
                                aria-pressed={rec.status === stKey}
                                title={meta.label}
                                onClick={() => {
                                  setAttMap((prev) => ({
                                    ...prev,
                                    [w._id]: { ...(prev[w._id] || {}), status: stKey },
                                  }));
                                  setAttDirty(true);
                                }}
                                className={`rounded-md border px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                                  rec.status === stKey
                                    ? `${meta.pill} shadow-xs`
                                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                                }`}
                              >
                                {meta.short} · {meta.label}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min="0"
                              step="0.5"
                              value={rec.overtimeHours}
                              onChange={(e) => {
                                setAttMap((prev) => ({
                                  ...prev,
                                  [w._id]: { ...(prev[w._id] || {}), overtimeHours: e.target.value },
                                }));
                                setAttDirty(true);
                              }}
                              className="h-8 w-20 text-xs font-mono"
                            />
                            <span className="text-[10px] text-slate-500 font-mono">
                              × ₹{otRateNum}/hr
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          <p className="font-black text-slate-900">₹{est.toLocaleString("en-IN")}</p>
                          <p className="text-[10px] text-slate-500">
                            Base ₹{baseEarned.toLocaleString("en-IN")} + OT ₹{otEarned.toLocaleString("en-IN")}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PAYOUTS */}
      {activeTab === "payouts" && (
        <DataTable
          columns={payoutColumns}
          rows={payouts}
          loading={loading}
          exportFileName="labour-payouts"
          empty="Abhi koi wage payout record nahi hua hai."
        />
      )}

      {/* ADD / EDIT WORKER MODAL */}
      <Dialog open={workerModalOpen} onOpenChange={setWorkerModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              {editingWorker ? "Edit Worker" : "Add Labour / Hamal (No Login Required)"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveWorker} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Worker Name *</Label>
                <Input
                  required
                  value={workerForm.name}
                  onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })}
                  placeholder="e.g. Raju Kumar"
                />
              </div>
              <div className="space-y-1">
                <Label>Mobile Number</Label>
                <Input
                  value={workerForm.phone}
                  onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })}
                  placeholder="10-digit phone"
                />
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={workerForm.category}
                  onChange={(e) => setWorkerForm({ ...workerForm, category: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Wage Type</Label>
                <select
                  value={workerForm.wageType}
                  onChange={(e) => setWorkerForm({ ...workerForm, wageType: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="DAILY_WAGE">Daily Wage (Haziri)</option>
                  <option value="MONTHLY_SALARY">Monthly Salary</option>
                </select>
              </div>
              {workerForm.wageType === "DAILY_WAGE" ? (
                <div className="space-y-1">
                  <Label>Daily Wage Rate (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={workerForm.dailyWageRate}
                    onChange={(e) => setWorkerForm({ ...workerForm, dailyWageRate: e.target.value })}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label>Monthly Salary (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={workerForm.monthlySalary}
                    onChange={(e) => setWorkerForm({ ...workerForm, monthlySalary: e.target.value })}
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label>Overtime Rate (₹/Hr)</Label>
                <Input
                  type="number"
                  min="0"
                  value={workerForm.overtimeRatePerHour}
                  onChange={(e) =>
                    setWorkerForm({ ...workerForm, overtimeRatePerHour: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Assigned Branch</Label>
                <select
                  value={workerForm.branchId}
                  onChange={(e) => setWorkerForm({ ...workerForm, branchId: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="">All Branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      [{b.branchCode}] {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Aadhaar Number (12 Digits)</Label>
                <Input
                  maxLength={12}
                  inputMode="numeric"
                  value={workerForm.aadhaarNumber}
                  onChange={(e) =>
                    setWorkerForm({
                      ...workerForm,
                      aadhaarNumber: e.target.value.replace(/\D/g, "").slice(0, 12),
                    })
                  }
                  placeholder="12-digit Aadhaar (e.g. 123456784821)"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>UPI ID (Optional for Digital Wage Payout)</Label>
              <Input
                value={workerForm.upiId}
                onChange={(e) => setWorkerForm({ ...workerForm, upiId: e.target.value })}
                placeholder="e.g. raju@ybl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setWorkerModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingWorker} className="bg-blue-600 hover:bg-blue-500">
                {savingWorker ? "Saving..." : editingWorker ? "Update Worker" : "Save Worker"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* RECORD PAYOUT MODAL */}
      <Dialog open={payoutModalOpen} onOpenChange={setPayoutModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Record Labour Wage Payout</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePayout} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Select Worker *</Label>
              <select
                required
                value={payoutForm.workerId}
                onChange={(e) => setPayoutForm(recalcGross({ ...payoutForm, workerId: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                <option value="">Choose Worker...</option>
                {activeWorkers.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.name} ({CATEGORY_LABELS[w.category] || w.category})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Full Days</Label>
                <Input
                  type="number"
                  min="0"
                  value={payoutForm.daysWorked}
                  onChange={(e) =>
                    setPayoutForm(recalcGross({ ...payoutForm, daysWorked: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Half Days</Label>
                <Input
                  type="number"
                  min="0"
                  value={payoutForm.halfDays}
                  onChange={(e) =>
                    setPayoutForm(recalcGross({ ...payoutForm, halfDays: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>OT (Overtime Hours)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={payoutForm.overtimeHours}
                  onChange={(e) =>
                    setPayoutForm(recalcGross({ ...payoutForm, overtimeHours: e.target.value }))
                  }
                />
              </div>
            </div>
            {payoutCalc.worker && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-[11px]">
                <p className="font-extrabold text-slate-800">
                  Calculation Breakdown ({payoutCalc.worker.name}):
                </p>
                <div className="flex justify-between text-slate-600 font-mono">
                  <span>Full Days ({payoutCalc.fullDays} × ₹{payoutCalc.dayRate}/day):</span>
                  <span className="font-bold text-slate-900">₹{payoutCalc.fullAmt.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-slate-600 font-mono">
                  <span>Half Days ({payoutCalc.halfDays} × ₹{payoutCalc.halfDayRate}/half):</span>
                  <span className="font-bold text-slate-900">₹{payoutCalc.halfAmt.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-slate-600 font-mono">
                  <span>Overtime / OT ({payoutCalc.otHours} hrs × ₹{payoutCalc.otRate}/hr):</span>
                  <span className="font-bold text-slate-900">₹{payoutCalc.otAmt.toLocaleString("en-IN")}</span>
                </div>
                <div className="border-t border-slate-200 pt-1 flex justify-between font-mono font-bold text-slate-800">
                  <span>Gross Wage (Full + Half + OT):</span>
                  <span>₹{payoutCalc.gross.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between font-mono text-rose-600">
                  <span>Less: Advance Deducted:</span>
                  <span>- ₹{payoutCalc.advance.toLocaleString("en-IN")}</span>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Gross Wage (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  required
                  value={payoutForm.grossWage}
                  onChange={(e) => setPayoutForm({ ...payoutForm, grossWage: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Advance Deducted (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={payoutForm.advanceDeducted}
                  onChange={(e) => setPayoutForm({ ...payoutForm, advanceDeducted: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Period / Label</Label>
                <Input
                  required
                  value={payoutForm.periodLabel}
                  onChange={(e) => setPayoutForm({ ...payoutForm, periodLabel: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Payment Mode</Label>
                <select
                  value={payoutForm.paymentMode}
                  onChange={(e) => setPayoutForm({ ...payoutForm, paymentMode: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between">
              <span className="font-bold text-emerald-800">Net Payable:</span>
              <span className="text-base font-black font-mono text-emerald-700">
                ₹{Math.max(0, (Number(payoutForm.grossWage) || 0) - (Number(payoutForm.advanceDeducted) || 0)).toLocaleString("en-IN")}
              </span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayoutModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPayout} className="bg-emerald-600 hover:bg-emerald-500">
                {savingPayout ? "Recording..." : "Pay & Save Voucher"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

