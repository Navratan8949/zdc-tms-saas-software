"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { AdminPageHeader } from "@/components/admin/page-header";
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
import {
  UserCheck,
  CalendarDays,
  WalletCards,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Loader2,
  Save,
  Sparkles,
  IndianRupee,
  CheckCheck,
  ShieldAlert,
  Search,
  Download,
  Printer,
  Settings2,
  CalendarRange,
  UserPlus,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import {
  getOfficeStaff,
  updateStaffSalary,
  getStaffAttendance,
  markStaffAttendance,
  getStaffLeaves,
  applyStaffLeave,
  reviewStaffLeave,
  getStaffPayrolls,
  generateMonthlyStaffPayroll,
  payStaffSalary,
} from "@/service/staffHr.service";

const ATTENDANCE_STATUSES = [
  {
    value: "PRESENT",
    short: "P",
    label: "Present",
    pill: "bg-emerald-600 text-white border-emerald-600",
    idle: "bg-white text-slate-600 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700",
    cell: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  {
    value: "HALF_DAY",
    short: "HD",
    label: "Half Day",
    pill: "bg-amber-500 text-white border-amber-500",
    idle: "bg-white text-slate-600 border-slate-200 hover:bg-amber-50 hover:text-amber-700",
    cell: "bg-amber-100 text-amber-800 border-amber-200",
  },
  {
    value: "ABSENT",
    short: "A",
    label: "Absent",
    pill: "bg-rose-600 text-white border-rose-600",
    idle: "bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700",
    cell: "bg-rose-100 text-rose-800 border-rose-200",
  },
  {
    value: "LEAVE",
    short: "L",
    label: "Leave",
    pill: "bg-blue-600 text-white border-blue-600",
    idle: "bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-700",
    cell: "bg-blue-100 text-blue-800 border-blue-200",
  },
  {
    value: "HOLIDAY",
    short: "WO",
    label: "Holiday",
    pill: "bg-purple-600 text-white border-purple-600",
    idle: "bg-white text-slate-600 border-slate-200 hover:bg-purple-50 hover:text-purple-700",
    cell: "bg-purple-100 text-purple-800 border-purple-200",
  },
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function StaffHrPage() {
  const user = useSelector(selectUser);
  const { hasPayrollHR, hasPayroll } = useCompanyModules();
  const allowHR = hasPayrollHR || hasPayroll;
  const canManageStaff = canAccessAdminPath("/admin/users", user);

  const [activeTab, setActiveTab] = useState("attendance"); // attendance | muster | leaves | payroll
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState("ALL");

  // Daily Attendance State
  const [attDate, setAttDate] = useState(new Date().toISOString().split("T")[0]);
  const [attMap, setAttMap] = useState({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Monthly Muster Roll State
  const now = new Date();
  const [musterMonth, setMusterMonth] = useState(now.getMonth() + 1);
  const [musterYear, setMusterYear] = useState(now.getFullYear());
  const [musterRecords, setMusterRecords] = useState([]);
  const [musterLoading, setMusterLoading] = useState(false);

  // Leaves State
  const [leaves, setLeaves] = useState([]);
  const [leaveFilter, setLeaveFilter] = useState("ALL");
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    userId: "",
    leaveType: "CASUAL",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    reason: "",
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Payroll State
  const [payMonth, setPayMonth] = useState(now.getMonth() + 1);
  const [payYear, setPayYear] = useState(now.getFullYear());
  const [workingDays, setWorkingDays] = useState(26);
  const [payrolls, setPayrolls] = useState([]);
  const [generatingPayroll, setGeneratingPayroll] = useState(false);

  // Salary Config Modal
  const [salaryModalOpen, setSalaryModalOpen] = useState(false);
  const [selectedStaffMember, setSelectedStaffMember] = useState(null);
  const [salaryForm, setSalaryForm] = useState({ monthlySalary: "", designation: "" });
  const [savingSalary, setSavingSalary] = useState(false);

  // Pay Salary Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentMode: "BANK_TRANSFER",
    transactionRef: "",
    notes: "",
  });

  // Printable Pay Slip Modal
  const [slipModalOpen, setSlipModalOpen] = useState(false);
  const [selectedSlip, setSelectedSlip] = useState(null);

  const loadData = useCallback(async () => {
    if (!allowHR) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [staffRes, attRes, leaveRes, payRes] = await Promise.all([
        getOfficeStaff(),
        getStaffAttendance({ date: attDate }),
        getStaffLeaves(),
        getStaffPayrolls({ month: payMonth, year: payYear }),
      ]);

      const staffList = staffRes.staff || [];
      setStaff(staffList);

      const map = {};
      for (const s of staffList) {
        map[s._id] = {
          userId: s._id,
          status: "PRESENT",
          checkInTime: "09:30",
          checkOutTime: "18:30",
          overtimeHours: 0,
          remarks: "",
        };
      }
      for (const rec of attRes.records || []) {
        const uid = rec.userId?._id || rec.userId;
        if (uid && map[uid]) {
          map[uid] = {
            userId: uid,
            status: rec.status || "PRESENT",
            checkInTime: rec.checkInTime || "09:30",
            checkOutTime: rec.checkOutTime || "18:30",
            overtimeHours: rec.overtimeHours || 0,
            remarks: rec.remarks || "",
          };
        }
      }
      setAttMap(map);
      setLeaves(leaveRes.leaves || []);
      setPayrolls(payRes.payrolls || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load HR & Attendance data");
    } finally {
      setLoading(false);
    }
  }, [allowHR, attDate, payMonth, payYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadMusterRoll = useCallback(async () => {
    if (!allowHR) return;
    try {
      setMusterLoading(true);
      const res = await getStaffAttendance({ month: musterMonth, year: musterYear });
      setMusterRecords(res.records || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load monthly muster roll");
    } finally {
      setMusterLoading(false);
    }
  }, [allowHR, musterMonth, musterYear]);

  useEffect(() => {
    if (activeTab === "muster") {
      loadMusterRoll();
    }
  }, [activeTab, loadMusterRoll]);

  // Branch options derived from staff
  const branchOptions = useMemo(() => {
    const map = new Map();
    for (const s of staff) {
      for (const b of s.branchIds || []) {
        if (b?._id) map.set(b._id, b);
      }
    }
    return Array.from(map.values());
  }, [staff]);

  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      if (branchFilter !== "ALL") {
        const hasBranch = (s.branchIds || []).some((b) => (b?._id || b) === branchFilter);
        if (!hasBranch) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          (s.fullName || "").toLowerCase().includes(q) ||
          (s.email || "").toLowerCase().includes(q) ||
          (s.role || "").toLowerCase().includes(q) ||
          (s.designation || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [staff, branchFilter, searchQuery]);

  // Handlers
  const handleMarkAllPresent = () => {
    const next = { ...attMap };
    for (const s of filteredStaff) {
      next[s._id] = { ...(next[s._id] || { userId: s._id }), status: "PRESENT" };
    }
    setAttMap(next);
    toast.success("Marked visible staff as Present (click Save Attendance to commit)");
  };

  const handleSaveAttendance = async () => {
    try {
      setSavingAtt(true);
      const entries = Object.values(attMap);
      if (entries.length === 0) return toast.error("No staff members to save");
      const res = await markStaffAttendance({ date: attDate, entries });
      toast.success(res.message || "Attendance saved!");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save attendance");
    } finally {
      setSavingAtt(false);
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.userId) return toast.error("Please select a staff member");
    try {
      setSubmittingLeave(true);
      const start = new Date(leaveForm.startDate);
      const end = new Date(leaveForm.endDate);
      const totalDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);
      await applyStaffLeave({ ...leaveForm, totalDays });
      toast.success("Leave request submitted!");
      setLeaveModalOpen(false);
      setLeaveForm({
        userId: "",
        leaveType: "CASUAL",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        reason: "",
      });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to submit leave request");
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleReviewLeave = async (leaveId, status) => {
    try {
      const res = await reviewStaffLeave(leaveId, { status });
      toast.success(res.message || `Leave ${status.toLowerCase()}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to review leave");
    }
  };

  const handleOpenSalaryConfig = (member) => {
    setSelectedStaffMember(member);
    setSalaryForm({
      monthlySalary: String(member.monthlySalary || 0),
      designation: member.designation || "",
    });
    setSalaryModalOpen(true);
  };

  const handleSaveSalaryConfig = async (e) => {
    e.preventDefault();
    if (!selectedStaffMember) return;
    try {
      setSavingSalary(true);
      await updateStaffSalary(selectedStaffMember._id, {
        monthlySalary: Number(salaryForm.monthlySalary || 0),
        designation: salaryForm.designation,
      });
      toast.success(`Salary updated for ${selectedStaffMember.fullName}`);
      setSalaryModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update salary");
    } finally {
      setSavingSalary(false);
    }
  };

  const handleGeneratePayroll = async () => {
    try {
      setGeneratingPayroll(true);
      const res = await generateMonthlyStaffPayroll({
        month: payMonth,
        year: payYear,
        workingDays,
      });
      toast.success(res.message || "Monthly payroll generated!");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate payroll");
    } finally {
      setGeneratingPayroll(false);
    }
  };

  const handleConfirmPay = async (e) => {
    e.preventDefault();
    if (!selectedPayroll) return;
    try {
      const res = await payStaffSalary(selectedPayroll._id, payForm);
      toast.success(res.message || "Salary marked as PAID!");
      setPayModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to pay salary");
    }
  };

  const handleExportPayrollCsv = () => {
    if (!payrolls.length) return toast.error("No payroll records to export");
    const headers = [
      "Slip #",
      "Staff Name",
      "Role",
      "Month/Year",
      "Base Salary",
      "Present Days",
      "Half Days",
      "Absent Days",
      "Leave Days",
      "OT Pay",
      "Deductions",
      "Net Payable",
      "Status",
    ];
    const rows = payrolls.map((p) => [
      p.payrollNumber,
      p.userId?.fullName || "-",
      p.userId?.role || "-",
      `${p.month}/${p.year}`,
      p.baseSalary,
      p.presentDays,
      p.halfDays,
      p.absentDays,
      p.leaveDays,
      p.overtimePay,
      p.deductions,
      p.netPayable,
      p.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `staff-payroll-${payMonth}-${payYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Muster Roll lookup
  const daysInMusterMonth = new Date(musterYear, musterMonth, 0).getDate();
  const musterLookup = useMemo(() => {
    const map = {};
    for (const rec of musterRecords) {
      const uid = rec.userId?._id || rec.userId;
      if (!uid || !rec.date) continue;
      if (!map[uid]) map[uid] = {};
      const day = parseInt(rec.date.split("-")[2], 10);
      map[uid][day] = rec;
    }
    return map;
  }, [musterRecords]);

  if (!allowHR) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
        <ShieldAlert className="mx-auto size-10 text-amber-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-900">
          HR &amp; Payroll Module Not Enabled
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Contact your Super Admin to enable the <strong>Staff Attendance &amp; HR</strong> module
          for your company.
        </p>
      </div>
    );
  }

  const presentCount = Object.values(attMap).filter((a) => a.status === "PRESENT").length;
  const absentOrLeaveCount = Object.values(attMap).filter((a) =>
    ["ABSENT", "LEAVE"].includes(a.status)
  ).length;
  const pendingLeavesCount = leaves.filter((l) => l.status === "PENDING").length;
  const totalPayrollOutflow = payrolls.reduce((sum, p) => sum + (p.netPayable || 0), 0);
  const paidPayrollCount = payrolls.filter((p) => p.status === "PAID").length;
  const filteredLeaves =
    leaveFilter === "ALL" ? leaves : leaves.filter((l) => l.status === leaveFilter);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Office Staff Attendance, Leave & HR Payroll"
        description="Daily attendance register, monthly muster roll calendar, leave approvals, salary configuration, and printable monthly pay slips."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLeaveModalOpen(true)}
              className="rounded-xl text-xs font-bold"
            >
              <CalendarDays className="size-3.5 mr-1.5 text-blue-600" />
              Apply Leave
            </Button>
            {canManageStaff && (
              <Button asChild size="sm" className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                <Link href="/admin/users">
                  <UserPlus className="size-3.5 mr-1.5" />
                  Manage / Add Staff
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title={`Present (${attDate})`}
          value={`${presentCount} / ${staff.length}`}
          subtitle={
            staff.length > 0
              ? `${Math.round((presentCount / staff.length) * 100)}% attendance today`
              : "Add staff in Staff & Operators"
          }
          icon={UserCheck}
          color="emerald"
        />
        <StatsCard
          title="Absent / On Leave"
          value={absentOrLeaveCount}
          subtitle="Marked absent or approved leave"
          icon={Clock}
          color={absentOrLeaveCount > 0 ? "rose" : "blue"}
        />
        <div onClick={() => setActiveTab("leaves")} className="cursor-pointer">
          <StatsCard
            title="Pending Leave Requests"
            value={pendingLeavesCount}
            subtitle="Click to review & approve"
            icon={CalendarDays}
            color="amber"
          />
        </div>
        <StatsCard
          title={`Payroll (${MONTHS[payMonth - 1]?.slice(0, 3)} ${payYear})`}
          value={`₹${totalPayrollOutflow.toLocaleString("en-IN")}`}
          subtitle={`${paidPayrollCount}/${payrolls.length} slips paid`}
          icon={IndianRupee}
          color="indigo"
        />
      </div>

      {/* Tabs + Global Staff Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5">
          {[
            { id: "attendance", label: "Daily Attendance", icon: UserCheck },
            { id: "muster", label: "Monthly Muster Roll", icon: CalendarRange },
            {
              id: "leaves",
              label: `Leave Requests${pendingLeavesCount > 0 ? ` (${pendingLeavesCount})` : ""}`,
              icon: CalendarDays,
            },
            { id: "payroll", label: "Salary & Pay Slips", icon: WalletCards },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  activeTab === tab.id
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search staff, role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-9 rounded-xl bg-white text-xs"
            />
          </div>
          {branchOptions.length > 0 && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            >
              <option value="ALL">All Branches ({staff.length})</option>
              {branchOptions.map((b) => (
                <option key={b._id} value={b._id}>
                  [{b.branchCode}] {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14">
          <Loader2 className="size-6 animate-spin text-blue-600" />
        </div>
      ) : (
        <>
          {/* ================= TAB 1: DAILY ATTENDANCE ================= */}
          {activeTab === "attendance" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Label className="text-xs font-bold text-slate-700">Attendance Date:</Label>
                  <Input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="w-44 h-9 rounded-xl text-xs"
                  />
                </div>
                {filteredStaff.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleMarkAllPresent}
                      className="rounded-xl text-xs font-bold"
                    >
                      <CheckCheck className="mr-1.5 size-4 text-emerald-600" />
                      Mark All Present
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveAttendance}
                      disabled={savingAtt}
                      className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      {savingAtt ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : (
                        <Save className="mr-1.5 size-4" />
                      )}
                      Save Attendance
                    </Button>
                  </div>
                )}
              </div>

              {filteredStaff.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center space-y-3">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                    <UserPlus className="size-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      No Salaried Office Staff Found
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                      Company Owner accounts are excluded from attendance &amp; salary. Add your
                      Branch Managers, Booking Operators, Dispatchers, or Accountants to mark daily
                      attendance and generate monthly payroll.
                    </p>
                  </div>
                  {canManageStaff && (
                    <Button asChild size="sm" className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                      <Link href="/admin/users">
                        <Plus className="size-3.5 mr-1.5" />
                        Add Staff Member in Staff &amp; Operators
                      </Link>
                    </Button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4 text-left">Staff Member</th>
                        <th className="py-3 px-3 text-left">Branch &amp; Role</th>
                        <th className="py-3 px-3 text-left">Quick Status</th>
                        <th className="py-3 px-3 text-left">Check-In</th>
                        <th className="py-3 px-3 text-left">Check-Out</th>
                        <th className="py-3 px-3 text-left">OT (Hrs)</th>
                        <th className="py-3 px-3 text-left">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStaff.map((member) => {
                        const row = attMap[member._id] || {
                          status: "PRESENT",
                          checkInTime: "09:30",
                          checkOutTime: "18:30",
                          overtimeHours: 0,
                          remarks: "",
                        };
                        return (
                          <tr key={member._id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{member.fullName}</p>
                              <p className="text-[11px] text-slate-500">{member.email}</p>
                            </td>
                            <td className="py-3 px-3">
                              <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-200">
                                {member.role?.replace(/_/g, " ")}
                              </span>
                              {member.branchIds?.[0]?.branchCode && (
                                <p className="text-[10px] font-mono text-blue-700 mt-0.5">
                                  [{member.branchIds[0].branchCode}] {member.branchIds[0].name}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1">
                                {ATTENDANCE_STATUSES.map((st) => (
                                  <button
                                    key={st.value}
                                    type="button"
                                    onClick={() =>
                                      setAttMap((prev) => ({
                                        ...prev,
                                        [member._id]: { ...row, status: st.value },
                                      }))
                                    }
                                    title={st.label}
                                    className={`px-2 py-1 rounded-lg border text-[10px] font-extrabold transition ${
                                      row.status === st.value ? st.pill : st.idle
                                    }`}
                                  >
                                    {st.short}
                                  </button>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <Input
                                type="time"
                                value={row.checkInTime}
                                onChange={(e) =>
                                  setAttMap((prev) => ({
                                    ...prev,
                                    [member._id]: { ...row, checkInTime: e.target.value },
                                  }))
                                }
                                className="h-8 w-28 text-xs"
                              />
                            </td>
                            <td className="py-3 px-3">
                              <Input
                                type="time"
                                value={row.checkOutTime}
                                onChange={(e) =>
                                  setAttMap((prev) => ({
                                    ...prev,
                                    [member._id]: { ...row, checkOutTime: e.target.value },
                                  }))
                                }
                                className="h-8 w-28 text-xs"
                              />
                            </td>
                            <td className="py-3 px-3">
                              <Input
                                type="number"
                                min="0"
                                step="0.5"
                                value={row.overtimeHours}
                                onChange={(e) =>
                                  setAttMap((prev) => ({
                                    ...prev,
                                    [member._id]: { ...row, overtimeHours: e.target.value },
                                  }))
                                }
                                className="h-8 w-16 text-xs font-mono"
                              />
                            </td>
                            <td className="py-3 px-3">
                              <Input
                                placeholder="Notes..."
                                value={row.remarks}
                                onChange={(e) =>
                                  setAttMap((prev) => ({
                                    ...prev,
                                    [member._id]: { ...row, remarks: e.target.value },
                                  }))
                                }
                                className="h-8 w-36 text-xs"
                              />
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

          {/* ================= TAB 2: MONTHLY MUSTER ROLL ================= */}
          {activeTab === "muster" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={musterMonth}
                    onChange={(e) => setMusterMonth(Number(e.target.value))}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                  >
                    {MONTHS.map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    value={musterYear}
                    onChange={(e) => setMusterYear(Number(e.target.value))}
                    className="h-9 w-24 rounded-xl text-xs font-mono"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                  {ATTENDANCE_STATUSES.map((s) => (
                    <span key={s.value} className={`px-2 py-0.5 rounded border ${s.cell}`}>
                      {s.short} = {s.label}
                    </span>
                  ))}
                </div>
              </div>

              {musterLoading ? (
                <div className="py-10 text-center">
                  <Loader2 className="size-6 animate-spin text-blue-600 mx-auto" />
                </div>
              ) : filteredStaff.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No salaried staff members found for this muster roll.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-[11px]">
                    <thead className="bg-slate-50 text-slate-600 font-bold">
                      <tr>
                        <th className="py-2 px-3 text-left sticky left-0 bg-slate-50 z-10 min-w-[160px]">
                          Staff Member
                        </th>
                        {Array.from({ length: daysInMusterMonth }, (_, i) => i + 1).map((d) => (
                          <th key={d} className="py-2 px-1.5 text-center font-mono min-w-[26px]">
                            {d}
                          </th>
                        ))}
                        <th className="py-2 px-2 text-center bg-emerald-50 text-emerald-800">P</th>
                        <th className="py-2 px-2 text-center bg-rose-50 text-rose-800">A</th>
                        <th className="py-2 px-2 text-center bg-blue-50 text-blue-800">OT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStaff.map((member) => {
                        const days = musterLookup[member._id] || {};
                        let pCount = 0;
                        let aCount = 0;
                        let otSum = 0;
                        return (
                          <tr key={member._id} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 font-bold text-slate-800 sticky left-0 bg-white z-10 border-r border-slate-100">
                              <p className="truncate max-w-[150px]">{member.fullName}</p>
                              <span className="text-[9px] text-slate-400 font-normal">
                                {member.role?.replace(/_/g, " ")}
                              </span>
                            </td>
                            {Array.from({ length: daysInMusterMonth }, (_, i) => i + 1).map(
                              (d) => {
                                const rec = days[d];
                                if (rec?.status === "PRESENT") pCount++;
                                else if (rec?.status === "HALF_DAY") pCount += 0.5;
                                else if (rec?.status === "ABSENT") aCount++;
                                otSum += Number(rec?.overtimeHours || 0);
                                const cfg = ATTENDANCE_STATUSES.find(
                                  (s) => s.value === rec?.status
                                );
                                return (
                                  <td key={d} className="py-1.5 px-1 text-center">
                                    {cfg ? (
                                      <span
                                        className={`inline-block w-5 rounded border text-[9px] font-extrabold ${cfg.cell}`}
                                        title={`${d}/${musterMonth}: ${cfg.label}`}
                                      >
                                        {cfg.short}
                                      </span>
                                    ) : (
                                      <span className="text-slate-300">·</span>
                                    )}
                                  </td>
                                );
                              }
                            )}
                            <td className="py-2 px-2 text-center font-mono font-bold text-emerald-700 bg-emerald-50/40">
                              {pCount}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold text-rose-700 bg-rose-50/40">
                              {aCount}
                            </td>
                            <td className="py-2 px-2 text-center font-mono font-bold text-blue-700 bg-blue-50/40">
                              {otSum}h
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

          {/* ================= TAB 3: LEAVE REQUESTS ================= */}
          {activeTab === "leaves" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {["ALL", "PENDING", "APPROVED", "REJECTED"].map((f) => (
                    <button
                      key={f}
                      onClick={() => setLeaveFilter(f)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        leaveFilter === f
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  onClick={() => setLeaveModalOpen(true)}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Apply Leave
                </Button>
              </div>

              {filteredLeaves.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No leave requests found in this filter.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4 text-left">Staff Member</th>
                        <th className="py-3 px-3 text-left">Leave Type</th>
                        <th className="py-3 px-3 text-left">Dates &amp; Days</th>
                        <th className="py-3 px-3 text-left">Reason</th>
                        <th className="py-3 px-3 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLeaves.map((l) => (
                        <tr key={l._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">
                              {l.userId?.fullName || "Staff"}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {l.userId?.role?.replace(/_/g, " ")}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-semibold">{l.leaveType}</td>
                          <td className="py-3 px-3 font-mono">
                            {new Date(l.startDate).toLocaleDateString("en-IN")} →{" "}
                            {new Date(l.endDate).toLocaleDateString("en-IN")} ({l.totalDays || 1}d)
                          </td>
                          <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                            {l.reason || "-"}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                                l.status === "APPROVED"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : l.status === "REJECTED"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {l.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {l.status === "PENDING" ? (
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => handleReviewLeave(l._id, "APPROVED")}
                                  className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                                >
                                  <CheckCircle2 className="size-3 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleReviewLeave(l._id, "REJECTED")}
                                  className="h-7 px-2.5 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 text-[10px] font-bold"
                                >
                                  <XCircle className="size-3 mr-1" />
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {l.reviewedBy?.fullName ? `By ${l.reviewedBy.fullName}` : "Reviewed"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 4: STAFF SALARY & PAYROLL ================= */}
          {activeTab === "payroll" && (
            <div className="space-y-4">
              {/* Payroll Controls */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={payMonth}
                    onChange={(e) => setPayMonth(Number(e.target.value))}
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                  >
                    {MONTHS.map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    value={payYear}
                    onChange={(e) => setPayYear(Number(e.target.value))}
                    className="h-9 w-24 rounded-xl text-xs font-mono"
                  />
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 font-semibold">Working Days:</span>
                    <Input
                      type="number"
                      min="1"
                      max="31"
                      value={workingDays}
                      onChange={(e) => setWorkingDays(Number(e.target.value) || 26)}
                      className="h-9 w-16 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportPayrollCsv}
                    className="rounded-xl text-xs font-bold"
                  >
                    <Download className="size-3.5 mr-1.5" />
                    Export CSV
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleGeneratePayroll}
                    disabled={generatingPayroll || staff.length === 0}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    {generatingPayroll ? (
                      <Loader2 className="size-3.5 animate-spin mr-1.5" />
                    ) : (
                      <Sparkles className="size-3.5 mr-1.5" />
                    )}
                    Generate Monthly Payroll
                  </Button>
                </div>
              </div>

              {/* Staff Base Salary Configuration Table */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  1. Staff Salary Structure &amp; Designation Config ({filteredStaff.length})
                </h3>
                {filteredStaff.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No salaried staff members found. Add staff in Staff &amp; Operators first.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredStaff.map((m) => (
                      <div
                        key={m._id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{m.fullName}</p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {m.designation || m.role?.replace(/_/g, " ")}
                          </p>
                          <p className="text-xs font-mono font-black text-blue-700 mt-1">
                            ₹{Number(m.monthlySalary || 0).toLocaleString("en-IN")} / mo
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenSalaryConfig(m)}
                          className="h-8 px-2.5 rounded-lg text-[11px] font-bold shrink-0 bg-white"
                        >
                          <Settings2 className="size-3.5 mr-1" />
                          Set Salary
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Generated Monthly Payroll Slips */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  2. Generated Monthly Salary Slips — {MONTHS[payMonth - 1]} {payYear}
                </h3>
                {payrolls.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Click <strong>Generate Monthly Payroll</strong> above to auto-calculate salaries
                    from attendance &amp; overtime records.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="py-2.5 px-3 text-left">Slip #</th>
                          <th className="py-2.5 px-3 text-left">Staff Member</th>
                          <th className="py-2.5 px-3 text-center">Attendance</th>
                          <th className="py-2.5 px-3 text-right">Base Salary</th>
                          <th className="py-2.5 px-3 text-right">OT (+)</th>
                          <th className="py-2.5 px-3 text-right">Ded (-)</th>
                          <th className="py-2.5 px-3 text-right">Net Payable</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payrolls.map((p) => (
                          <tr key={p._id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                              {p.payrollNumber}
                            </td>
                            <td className="py-2.5 px-3">
                              <p className="font-bold text-slate-900">
                                {p.userId?.fullName || "Staff"}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {p.userId?.designation || p.userId?.role?.replace(/_/g, " ")}
                              </p>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                              <span className="text-emerald-700 font-bold">{p.presentDays}P</span> •{" "}
                              <span className="text-rose-600">{p.absentDays}A</span> •{" "}
                              <span className="text-blue-600">{p.leaveDays}L</span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              ₹{Number(p.baseSalary || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                              +₹{Number(p.overtimePay || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-rose-600">
                              -₹{Number(p.deductions || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                              ₹{Number(p.netPayable || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                                  p.status === "PAID"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                }`}
                              >
                                {p.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedSlip(p);
                                    setSlipModalOpen(true);
                                  }}
                                  className="h-7 px-2 rounded-lg text-[10px] font-bold"
                                  title="View / Download Pay Slip"
                                >
                                  <Printer className="size-3 mr-1" />
                                  Slip
                                </Button>
                                {p.status !== "PAID" && (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setSelectedPayroll(p);
                                      setPayModalOpen(true);
                                    }}
                                    className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                                  >
                                    Pay
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ================= APPLY LEAVE MODAL ================= */}
      <Dialog open={leaveModalOpen} onOpenChange={setLeaveModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Apply Staff Leave</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleApplyLeave} className="space-y-3 mt-2">
            <div>
              <Label className="text-xs font-bold">Staff Member *</Label>
              <select
                required
                value={leaveForm.userId}
                onChange={(e) => setLeaveForm({ ...leaveForm, userId: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="">-- Select Staff Member --</option>
                {staff.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.role?.replace(/_/g, " ")})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold">Leave Type</Label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="CASUAL">Casual Leave (CL)</option>
                <option value="SICK">Sick Leave (SL)</option>
                <option value="EARNED">Earned / Privilege Leave</option>
                <option value="UNPAID">Leave Without Pay (LWP)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold">Start Date *</Label>
                <Input
                  required
                  type="date"
                  value={leaveForm.startDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                  className="mt-1 h-9 rounded-xl text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold">End Date *</Label>
                <Input
                  required
                  type="date"
                  value={leaveForm.endDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                  className="mt-1 h-9 rounded-xl text-xs"
                />
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold">Reason *</Label>
              <Input
                required
                placeholder="Reason for leave..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="mt-1 h-9 rounded-xl text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeaveModalOpen(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingLeave}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {submittingLeave ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                Submit Leave
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= SALARY CONFIG MODAL ================= */}
      <Dialog open={salaryModalOpen} onOpenChange={setSalaryModalOpen}>
        <DialogContent className="max-w-sm bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Set Salary — {selectedStaffMember?.fullName}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSalaryConfig} className="space-y-3 mt-2">
            <div>
              <Label className="text-xs font-bold">Designation</Label>
              <Input
                placeholder="e.g. Senior Billing Operator"
                value={salaryForm.designation}
                onChange={(e) => setSalaryForm({ ...salaryForm, designation: e.target.value })}
                className="mt-1 h-9 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold">Monthly Basic Salary (₹) *</Label>
              <Input
                required
                type="number"
                min="0"
                value={salaryForm.monthlySalary}
                onChange={(e) => setSalaryForm({ ...salaryForm, monthlySalary: e.target.value })}
                className="mt-1 h-9 rounded-xl text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSalaryModalOpen(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingSalary}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {savingSalary ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                Save Salary
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= PAY SALARY MODAL ================= */}
      <Dialog open={payModalOpen} onOpenChange={setPayModalOpen}>
        <DialogContent className="max-w-sm bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Confirm Salary Payout — ₹
              {Number(selectedPayroll?.netPayable || 0).toLocaleString("en-IN")}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmPay} className="space-y-3 mt-2">
            <div>
              <Label className="text-xs font-bold">Payment Mode</Label>
              <select
                value={payForm.paymentMode}
                onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold">UTR / Transaction Ref #</Label>
              <Input
                placeholder="e.g. UTR-994821"
                value={payForm.transactionRef}
                onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                className="mt-1 h-9 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold">Remarks</Label>
              <Input
                placeholder="Optional payout note"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                className="mt-1 h-9 rounded-xl text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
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
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Confirm Paid
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= PRINTABLE SALARY SLIP MODAL ================= */}
      <Dialog open={slipModalOpen} onOpenChange={setSlipModalOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center justify-between">
              <span>Official Salary Pay Slip — {selectedSlip?.payrollNumber}</span>
              <Button
                size="sm"
                onClick={() =>
                  downloadElementAsPdf(
                    "staff-salary-slip-print",
                    `${selectedSlip?.payrollNumber || "salary-slip"}.pdf`
                  )
                }
                className="rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                <Download className="size-3.5 mr-1.5" />
                Download PDF
              </Button>
            </DialogTitle>
          </DialogHeader>

          {selectedSlip && (
            <div
              id="staff-salary-slip-print"
              className="mt-2 rounded-xl border border-slate-300 bg-white p-6 space-y-4 text-xs"
            >
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-1.5">
                    <Building2 className="size-4 text-blue-600" />
                    {user?.companyId?.name || "TMS Transport Company"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Salary Pay Slip for {MONTHS[(selectedSlip.month || 1) - 1]} {selectedSlip.year}
                  </p>
                </div>
                <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-200">
                  {selectedSlip.payrollNumber}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg">
                <div>
                  <span className="text-slate-500 block text-[10px]">EMPLOYEE NAME</span>
                  <strong className="text-slate-900">
                    {selectedSlip.userId?.fullName || "Staff"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">ROLE / DESIGNATION</span>
                  <strong className="text-slate-900">
                    {selectedSlip.userId?.designation ||
                      selectedSlip.userId?.role?.replace(/_/g, " ")}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">ATTENDANCE SUMMARY</span>
                  <strong className="font-mono">
                    {selectedSlip.presentDays} Present • {selectedSlip.halfDays} Half •{" "}
                    {selectedSlip.absentDays} Absent • {selectedSlip.leaveDays} Leave
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">PAYOUT STATUS</span>
                  <strong
                    className={
                      selectedSlip.status === "PAID" ? "text-emerald-700" : "text-amber-700"
                    }
                  >
                    {selectedSlip.status}
                  </strong>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-slate-100 text-[10px] uppercase text-slate-600">
                    <tr>
                      <th className="py-2 px-3 text-left">Earnings / Deductions</th>
                      <th className="py-2 px-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 px-3">Monthly Basic Salary ({selectedSlip.workingDays} days)</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        ₹{Number(selectedSlip.baseSalary || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-emerald-700">Overtime Allowance (+)</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                        +₹{Number(selectedSlip.overtimePay || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 text-rose-600">Absence / Half-Day Deduction (-)</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">
                        -₹{Number(selectedSlip.deductions || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-black text-sm">
                      <td className="py-2.5 px-3">Net Payable Salary</td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-700">
                        ₹{Number(selectedSlip.netPayable || 0).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
