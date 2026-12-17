"use client";

import { useState, useEffect, useCallback } from "react";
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
  WalletCards,
  ArrowDownLeft,
  ArrowUpRight,
  Lock,
  Plus,
  ShieldAlert,
  IndianRupee,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDailyCashbook,
  setCashbookOpening,
  addCashbookEntry,
  closeCashbookDay,
} from "@/service/cashbook.service";

export default function BranchDailyCashbookPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasCashbook } = useCompanyModules();

  const isAllowed = hasCashbook && canAccessAdminPath("/admin/expenses/cashbook", user);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [cashbook, setCashbook] = useState({
    status: "OPEN",
    summary: {
      openingBalance: 0,
      cashReceiptsTotal: 0,
      manualInTotal: 0,
      totalCashIn: 0,
      driverAdvancesTotal: 0,
      labourPayoutsTotal: 0,
      pettyCashTotal: 0,
      manualOutTotal: 0,
      totalCashOut: 0,
      closingBalance: 0,
    },
    entries: [],
  });

  // Modals
  const [openingModal, setOpeningModal] = useState(false);
  const [openingInput, setOpeningInput] = useState("0");
  const [entryModal, setEntryModal] = useState(false);
  const [entryForm, setEntryForm] = useState({
    type: "CASH_OUT",
    category: "BANK_DEPOSIT",
    amount: "",
    description: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAllowed) return;
    try {
      setLoading(true);
      const res = await getDailyCashbook({
        date,
        branchId: activeBranch?._id || undefined,
      });
      if (res?.data) setCashbook(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load daily cashbook");
    } finally {
      setLoading(false);
    }
  }, [isAllowed, date, activeBranch?._id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveOpening = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await setCashbookOpening({
        date,
        branchId: activeBranch?._id || undefined,
        openingBalance: Number(openingInput) || 0,
      });
      if (res?.data) setCashbook(res.data);
      toast.success("Opening cash updated!");
      setOpeningModal(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update opening balance");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await addCashbookEntry({
        date,
        branchId: activeBranch?._id || undefined,
        ...entryForm,
        amount: Number(entryForm.amount) || 0,
      });
      if (res?.data) setCashbook(res.data);
      toast.success("Cashbook entry recorded!");
      setEntryModal(false);
      setEntryForm({ type: "CASH_OUT", category: "BANK_DEPOSIT", amount: "", description: "" });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add entry");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseDay = async () => {
    try {
      setSubmitting(true);
      const res = await closeCashbookDay({
        date,
        branchId: activeBranch?._id || undefined,
        notes: "Verified and closed by branch manager",
      });
      if (res?.data) setCashbook(res.data);
      toast.success(res?.message || "Day cashbook closed!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to close cashbook");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-2">
        <ShieldAlert className="size-8 mx-auto text-amber-600" />
        <h2 className="text-base font-extrabold text-slate-900">
          Branch Daily Cashbook Module Not Enabled
        </h2>
        <p className="text-xs text-slate-600">
          Contact your Company Admin or Super Admin to enable <strong>CASHBOOK</strong> &amp;{" "}
          <strong>cashbook</strong> permission.
        </p>
      </div>
    );
  }

  const s = cashbook.summary || {};
  const isClosed = cashbook.status === "CLOSED";

  const columns = [
    {
      key: "source",
      label: "Transaction Type",
      render: (r) => (
        <div>
          <p className="font-bold text-slate-900 text-xs">{r.label}</p>
          <p className="text-[11px] text-slate-500">{r.partyOrDesc}</p>
        </div>
      ),
    },
    {
      key: "time",
      label: "Time",
      render: (r) => (
        <span className="font-mono text-xs text-slate-600">
          {r.time ? new Date(r.time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-"}
        </span>
      ),
    },
    {
      key: "cashIn",
      label: "Cash In (+)",
      render: (r) =>
        r.cashIn > 0 ? (
          <span className="font-mono font-black text-emerald-700">
            + ₹{Number(r.cashIn).toLocaleString("en-IN")}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: "cashOut",
      label: "Cash Out (−)",
      render: (r) =>
        r.cashOut > 0 ? (
          <span className="font-mono font-black text-rose-600">
            − ₹{Number(r.cashOut).toLocaleString("en-IN")}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <DashboardHero
        badge={`GALLA REGISTER • ${activeBranch?.branchCode ? `[${activeBranch.branchCode}] ${activeBranch.name}` : "ALL BRANCHES"}`}
        title="Branch Daily Cashbook (Cash-in-Hand)"
        subtitle="Track daily opening galla cash, cash receipts, driver advances, labour payouts, and petty cash expenses to match your physical branch cash-in-hand every evening."
        stats={[
          { label: "OPENING CASH", value: `₹${Number(s.openingBalance || 0).toLocaleString("en-IN")}` },
          { label: "CASH IN (+)", value: `₹${Number(s.totalCashIn || 0).toLocaleString("en-IN")}` },
          { label: "CASH OUT (−)", value: `₹${Number(s.totalCashOut || 0).toLocaleString("en-IN")}` },
          { label: "CLOSING CASH-IN-HAND", value: `₹${Number(s.closingBalance || 0).toLocaleString("en-IN")}` },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isClosed && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setOpeningInput(String(s.openingBalance || 0));
                    setOpeningModal(true);
                  }}
                  className="h-9 bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs font-bold"
                >
                  Set Opening Cash
                </Button>
                <Button
                  size="sm"
                  onClick={() => setEntryModal(true)}
                  className="h-9 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
                >
                  <Plus className="size-3.5 mr-1" /> Bank / Manual Entry
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={handleCloseDay}
                  className="h-9 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
                >
                  <Lock className="size-3.5 mr-1" /> Close Day Galla
                </Button>
              </>
            )}
            {isClosed && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs font-extrabold text-emerald-200">
                <Lock className="size-3.5" /> Day Closed &amp; Verified
              </span>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="OPENING CASH"
          value={`₹${Number(s.openingBalance || 0).toLocaleString("en-IN")}`}
          hint="Carried from previous day"
          icon={WalletCards}
          tone="bg-slate-800 text-white"
        />
        <StatsCard
          title="TOTAL CASH IN (+)"
          value={`₹${Number(s.totalCashIn || 0).toLocaleString("en-IN")}`}
          hint={`Receipts ₹${(s.cashReceiptsTotal || 0).toLocaleString("en-IN")} + Contra ₹${(s.manualInTotal || 0).toLocaleString("en-IN")}`}
          icon={ArrowDownLeft}
          tone="bg-emerald-600 text-white"
        />
        <StatsCard
          title="TOTAL CASH OUT (−)"
          value={`₹${Number(s.totalCashOut || 0).toLocaleString("en-IN")}`}
          hint={`Driver ₹${(s.driverAdvancesTotal || 0).toLocaleString("en-IN")} • Labour ₹${(s.labourPayoutsTotal || 0).toLocaleString("en-IN")} • Petty ₹${(s.pettyCashTotal || 0).toLocaleString("en-IN")}`}
          icon={ArrowUpRight}
          tone="bg-rose-600 text-white"
        />
        <StatsCard
          title="CLOSING CASH-IN-HAND"
          value={`₹${Number(s.closingBalance || 0).toLocaleString("en-IN")}`}
          hint={isClosed ? "Day Register Locked" : "Live Galla Balance"}
          icon={IndianRupee}
          tone="bg-indigo-600 text-white"
        />
      </div>

      {/* Formula Breakdown Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-700">
        <div>
          <span className="font-extrabold text-slate-900 mr-2">Galla Formula:</span>
          <span className="font-mono">
            Opening (₹{Number(s.openingBalance || 0).toLocaleString("en-IN")}) + Cash In (₹
            {Number(s.totalCashIn || 0).toLocaleString("en-IN")}) − Cash Out (₹
            {Number(s.totalCashOut || 0).toLocaleString("en-IN")}) ={" "}
            <strong className="text-indigo-700">
              ₹{Number(s.closingBalance || 0).toLocaleString("en-IN")}
            </strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs font-bold text-slate-600">Register Date:</Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-8 w-40 text-xs font-semibold bg-white"
          />
          <Button size="icon-xs" variant="outline" onClick={loadData} title="Refresh Cashbook">
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={cashbook.entries || []}
        loading={loading}
        exportFileName={`cashbook-${date}`}
        empty={`Is date (${date}) ke liye koi cash transaction record nahi hua hai.`}
      />

      {/* SET OPENING CASH MODAL */}
      <Dialog open={openingModal} onOpenChange={setOpeningModal}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Set Opening Cash ({date})</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveOpening} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Opening Cash Balance (₹) *</Label>
              <Input
                type="number"
                required
                value={openingInput}
                onChange={(e) => setOpeningInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpeningModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-blue-600 hover:bg-blue-500">
                {submitting ? "Saving..." : "Save Opening Cash"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADD MANUAL / BANK CONTRA ENTRY MODAL */}
      <Dialog open={entryModal} onOpenChange={setEntryModal}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Add Bank / Manual Galla Entry</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEntry} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Direction *</Label>
                <select
                  value={entryForm.type}
                  onChange={(e) =>
                    setEntryForm({
                      ...entryForm,
                      type: e.target.value,
                      category: e.target.value === "CASH_IN" ? "BANK_WITHDRAWAL" : "BANK_DEPOSIT",
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="CASH_OUT">Cash Out (−)</option>
                  <option value="CASH_IN">Cash In (+)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <select
                  value={entryForm.category}
                  onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  {entryForm.type === "CASH_IN" ? (
                    <>
                      <option value="BANK_WITHDRAWAL">Bank Cash Withdrawal</option>
                      <option value="OWNER_CAPITAL">Owner Cash Added</option>
                      <option value="OTHER_IN">Other Cash In</option>
                    </>
                  ) : (
                    <>
                      <option value="BANK_DEPOSIT">Cash Deposited to Bank</option>
                      <option value="OTHER_OUT">Other Cash Out</option>
                    </>
                  )}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                min="1"
                required
                value={entryForm.amount}
                onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                placeholder="e.g. 15000"
              />
            </div>
            <div className="space-y-1">
              <Label>Description / Slip #</Label>
              <Input
                value={entryForm.description}
                onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })}
                placeholder="e.g. Deposited to HDFC Branch A/c"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEntryModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-blue-600 hover:bg-blue-500">
                {submitting ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

