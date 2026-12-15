"use client";

import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDriverKhata, addDriverKhataEntry } from "@/service/fleet.service";
import { toast } from "sonner";
import { WalletCards, Plus, Loader2, ArrowUpRight, ArrowDownLeft } from "lucide-react";

export function DriverKhataModal({ open, onOpenChange, driver }) {
  const user = useSelector(selectUser);
  const canWriteKhata = [
    "SUPER_ADMIN",
    "COMPANY_ADMIN",
    "BRANCH_MANAGER",
    "FLEET_MANAGER",
    "ACCOUNTANT",
  ].includes(user?.role);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState({
    totalDebits: 0,
    totalCredits: 0,
    netRunningBalance: 0,
    tripsCount: 0,
  });
  const [ledger, setLedger] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [entryForm, setEntryForm] = useState({
    date: new Date().toISOString().split("T")[0],
    type: "ADVANCE_GIVEN",
    amount: "",
    paymentMode: "CASH",
    remarks: "",
  });

  const loadKhata = async () => {
    if (!driver?._id) return;
    try {
      setLoading(true);
      const res = await getDriverKhata(driver._id);
      if (res?.success) {
        setSummary(res.summary || {});
        setLedger(res.ledger || []);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load Driver Khata");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && driver?._id) {
      setShowAddForm(false);
      loadKhata();
    }
  }, [open, driver?._id]);

  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!driver?._id) return;
    setSaving(true);
    try {
      await addDriverKhataEntry(driver._id, {
        ...entryForm,
        amount: Number(entryForm.amount),
      });
      toast.success("Khata entry recorded!");
      setShowAddForm(false);
      setEntryForm({
        date: new Date().toISOString().split("T")[0],
        type: "ADVANCE_GIVEN",
        amount: "",
        paymentMode: "CASH",
        remarks: "",
      });
      await loadKhata();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add Khata entry");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <WalletCards className="size-5 text-indigo-600" />
              Driver Running Khata — {driver?.name}
            </span>
            {canWriteKhata && (
              <Button
                size="sm"
                onClick={() => setShowAddForm(!showAddForm)}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                <Plus className="size-3.5 mr-1" />
                Add Khata Entry
              </Button>
            )}
          </DialogTitle>
          <p className="text-xs text-slate-500">
            Mobile: {driver?.phone || "-"} • DL: {driver?.licenseNumber || "-"} • Vehicle:{" "}
            {driver?.assignedVehicleNumber || "Unassigned"}
          </p>
        </DialogHeader>

        {/* Summary KPIs */}
        <div className="grid grid-cols-3 gap-3 mt-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
            <p className="text-[10px] font-bold uppercase text-amber-800">
              Total Advances (Debit)
            </p>
            <p className="text-base font-black font-mono text-amber-900 mt-0.5">
              ₹{Number(summary.totalDebits || 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="text-[10px] font-bold uppercase text-emerald-800">
              Accounted / Returned (Credit)
            </p>
            <p className="text-base font-black font-mono text-emerald-900 mt-0.5">
              ₹{Number(summary.totalCredits || 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div
            className={`rounded-xl border p-3 ${
              summary.netRunningBalance > 0
                ? "border-rose-200 bg-rose-50/60"
                : "border-blue-200 bg-blue-50/60"
            }`}
          >
            <p className="text-[10px] font-bold uppercase text-slate-700">
              Net Running Balance
            </p>
            <p
              className={`text-base font-black font-mono mt-0.5 ${
                summary.netRunningBalance > 0 ? "text-rose-700" : "text-blue-700"
              }`}
            >
              ₹{Math.abs(Number(summary.netRunningBalance || 0)).toLocaleString("en-IN")}{" "}
              <span className="text-[10px] font-sans">
                {summary.netRunningBalance > 0
                  ? "(Cash in Driver Hand)"
                  : summary.netRunningBalance < 0
                  ? "(Payable to Driver)"
                  : "(Settled)"}
              </span>
            </p>
          </div>
        </div>

        {/* Add Manual Entry Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddEntry}
            className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-[11px] font-bold">Entry Type *</Label>
                <select
                  value={entryForm.type}
                  onChange={(e) => setEntryForm({ ...entryForm, type: e.target.value })}
                  className="mt-1 w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                >
                  <option value="ADVANCE_GIVEN">Cash Advance Given (Debit)</option>
                  <option value="CASH_RETURNED">Cash Returned by Driver (Credit)</option>
                  <option value="EXPENSE_CREDIT">Bill / Expense Submitted (Credit)</option>
                  <option value="ADJUSTMENT">Penalty / Adjustment (Debit)</option>
                </select>
              </div>
              <div>
                <Label className="text-[11px] font-bold">Amount (₹) *</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  value={entryForm.amount}
                  onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                  className="mt-1 h-9 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold">Date</Label>
                <Input
                  type="date"
                  value={entryForm.date}
                  onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                  className="mt-1 h-9 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold">Mode</Label>
                <select
                  value={entryForm.paymentMode}
                  onChange={(e) => setEntryForm({ ...entryForm, paymentMode: e.target.value })}
                  className="mt-1 w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Remarks / voucher note..."
                value={entryForm.remarks}
                onChange={(e) => setEntryForm({ ...entryForm, remarks: e.target.value })}
                className="h-9 bg-white text-xs flex-1"
              />
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                {saving ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                Save Entry
              </Button>
            </div>
          </form>
        )}

        {/* Ledger Table */}
        <div className="mt-3 rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 text-left">Date</th>
                <th className="py-2.5 px-3 text-left">Ref</th>
                <th className="py-2.5 px-3 text-left">Particulars</th>
                <th className="py-2.5 px-3 text-right">Debit (Given)</th>
                <th className="py-2.5 px-3 text-right">Credit (Settled)</th>
                <th className="py-2.5 px-3 text-right">Running Bal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    <Loader2 className="size-5 animate-spin mx-auto mb-1" />
                    Loading Driver Khata...
                  </td>
                </tr>
              ) : ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No advances, trip expenses, or manual entries recorded for this driver yet.
                  </td>
                </tr>
              ) : (
                ledger.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {new Date(row.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-blue-700">
                      {row.reference}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">{row.particulars}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                      {row.debit > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <ArrowUpRight className="size-3" />₹
                          {Number(row.debit).toLocaleString("en-IN")}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                      {row.credit > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <ArrowDownLeft className="size-3" />₹
                          {Number(row.credit).toLocaleString("en-IN")}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                      ₹{Number(row.runningBalance || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

