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
import {
  getVehicleChallans,
  addVehicleChallan,
  updateVehicleChallanStatus,
  deleteVehicleChallan,
} from "@/service/fleet.service";
import { toast } from "sonner";
import { ShieldAlert, Plus, Loader2, CheckCircle2, Trash2 } from "lucide-react";

export function VehicleChallansModal({ open, onOpenChange, vehicle }) {
  const user = useSelector(selectUser);
  const canWriteChallans = [
    "SUPER_ADMIN",
    "COMPANY_ADMIN",
    "FLEET_MANAGER",
    "BRANCH_MANAGER",
  ].includes(user?.role);
  const [loading, setLoading] = useState(false);
  const [challans, setChallans] = useState([]);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    challanNumber: "",
    challanDate: new Date().toISOString().split("T")[0],
    location: "",
    offence: "",
    amount: "",
    status: "PENDING",
    remarks: "",
  });

  const loadChallans = async () => {
    if (!vehicle?._id) return;
    try {
      setLoading(true);
      const res = await getVehicleChallans(vehicle._id);
      if (res?.success) {
        setChallans(res.challans || []);
        setPendingAmount(res.pendingAmount || 0);
        setPendingCount(res.pendingCount || 0);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load traffic challans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && vehicle?._id) {
      setShowAdd(false);
      loadChallans();
    }
  }, [open, vehicle?._id]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!vehicle?._id) return;
    setSaving(true);
    try {
      await addVehicleChallan(vehicle._id, {
        ...form,
        amount: Number(form.amount),
      });
      toast.success("Traffic E-Challan logged!");
      setShowAdd(false);
      setForm({
        challanNumber: "",
        challanDate: new Date().toISOString().split("T")[0],
        location: "",
        offence: "",
        amount: "",
        status: "PENDING",
        remarks: "",
      });
      await loadChallans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add challan");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (challanId) => {
    try {
      await updateVehicleChallanStatus(vehicle._id, challanId, { status: "PAID" });
      toast.success("Challan marked as PAID");
      await loadChallans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update challan");
    }
  };

  const handleDelete = async (challanId) => {
    try {
      await deleteVehicleChallan(vehicle._id, challanId);
      toast.success("Challan removed");
      await loadChallans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete challan");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-rose-600" />
              Traffic E-Challan Tracker — {vehicle?.vehicleNumber}
            </span>
            {canWriteChallans && (
              <Button
                size="sm"
                onClick={() => setShowAdd(!showAdd)}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                <Plus className="size-3.5 mr-1" />
                Log E-Challan
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 mt-2">
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
            <p className="text-[10px] font-bold uppercase text-rose-800">Pending E-Challans</p>
            <p className="text-lg font-black text-rose-900 font-mono">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
            <p className="text-[10px] font-bold uppercase text-amber-800">Pending Fine Amount</p>
            <p className="text-lg font-black text-amber-900 font-mono">
              ₹{Number(pendingAmount || 0).toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAdd}
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50/30 p-4 space-y-3"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <Label className="text-[11px] font-bold">Challan # *</Label>
                <Input
                  required
                  placeholder="RJ14-ECH-9921"
                  value={form.challanNumber}
                  onChange={(e) =>
                    setForm({ ...form, challanNumber: e.target.value.toUpperCase() })
                  }
                  className="mt-1 h-9 bg-white text-xs font-mono uppercase"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold">Fine Amount (₹) *</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="mt-1 h-9 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold">Date</Label>
                <Input
                  type="date"
                  value={form.challanDate}
                  onChange={(e) => setForm({ ...form, challanDate: e.target.value })}
                  className="mt-1 h-9 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold">Location / Toll</Label>
                <Input
                  placeholder="e.g. Shahjahanpur Border"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="mt-1 h-9 bg-white text-xs"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Offence (e.g. Over-speeding, Overload, No Entry)"
                value={form.offence}
                onChange={(e) => setForm({ ...form, offence: e.target.value })}
                className="h-9 bg-white text-xs flex-1"
              />
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {saving ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                Save Challan
              </Button>
            </div>
          </form>
        )}

        <div className="mt-3 rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 text-left">Challan # &amp; Date</th>
                <th className="py-2.5 px-3 text-left">Location &amp; Offence</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    <Loader2 className="size-5 animate-spin mx-auto mb-1" />
                    Loading E-Challans...
                  </td>
                </tr>
              ) : challans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No traffic e-challans logged for {vehicle?.vehicleNumber}.
                  </td>
                </tr>
              ) : (
                challans.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <span className="font-mono font-bold text-slate-900">
                        {c.challanNumber}
                      </span>
                      <p className="text-[10px] text-slate-400">
                        {new Date(c.challanDate).toLocaleDateString("en-IN")}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-800">{c.offence || "Violation"}</p>
                      <p className="text-[11px] text-slate-500">{c.location || "-"}</p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      ₹{Number(c.amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          c.status === "PAID"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {canWriteChallans ? (
                        <div className="inline-flex items-center gap-1.5">
                          {c.status !== "PAID" && (
                            <Button
                              size="sm"
                              onClick={() => handleMarkPaid(c._id)}
                              className="h-7 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                            >
                              <CheckCircle2 className="size-3 mr-1" />
                              Paid
                            </Button>
                          )}
                          <button
                            onClick={() => handleDelete(c._id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                            title="Delete Challan"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">View Only</span>
                      )}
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

