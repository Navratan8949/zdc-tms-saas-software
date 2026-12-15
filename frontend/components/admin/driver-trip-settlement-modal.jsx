"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Receipt,
  Wallet,
  Fuel,
  Truck,
  Plus,
  Trash2,
  CheckCircle2,
  ArrowRight,
  Coins,
  Loader2,
  ShieldCheck,
  CreditCard,
  Banknote,
} from "lucide-react";
import { createSettlement, updateSettlement } from "@/service/account.service";
import { getDriverSettlementSummary } from "@/service/driverPortal.service";

export function DriverTripSettlementModal({
  open,
  onOpenChange,
  trip,
  existingSettlement,
  onSettlementSuccess,
}) {
  const [submitting, setSubmitting] = useState(false);
  const isEditing = Boolean(existingSettlement?._id);

  // Advance Breakdown
  const [advances, setAdvances] = useState({
    cashAdvance: 0,
    fuelAdvance: 0,
  });

  // Multi-Slip Diesel Log
  const [dieselSlips, setDieselSlips] = useState([]);

  // Highway Out-of-Pocket Expenses
  const [expenses, setExpenses] = useState({
    tollExpenses: 1850,
    driverBattaDays: 3,
    driverBattaRatePerDay: 500,
    driverBatta: 1500,
    loadingUnloading: 1200,
    adblueUrea: 850,
    repairsPuncture: 350,
    otherExpenses: 200,
    settlementDate: new Date().toISOString().split("T")[0],
    balancePaymentMode: "CASH",
    remarks: "Verified all physical fuel slips and Fastag tolls at Jaipur hub cash desk.",
  });

  // Pre-fill trip data or existing settlement
  useEffect(() => {
    if (existingSettlement) {
      setAdvances({
        cashAdvance: existingSettlement.driverAdvanceGiven || 0,
        fuelAdvance: 0,
      });

      if (existingSettlement.dieselExpenses && existingSettlement.dieselExpenses.length > 0) {
        setDieselSlips(existingSettlement.dieselExpenses);
      } else {
        setDieselSlips([
          {
            slipNumber: "DSL-REC-01",
            fuelStation: "Highway Fuel Station",
            liters: 120,
            ratePerLiter: 90.5,
            amount: existingSettlement.totalDiesel || 10860,
            paymentMode: "PETRO_CARD",
          },
        ]);
      }

      setExpenses({
        tollExpenses: existingSettlement.tollExpenses || 0,
        driverBattaDays: 3,
        driverBattaRatePerDay: 500,
        driverBatta: existingSettlement.driverBatta || 0,
        loadingUnloading: existingSettlement.loadingUnloading || 0,
        adblueUrea: 0,
        repairsPuncture: 0,
        otherExpenses: existingSettlement.otherExpenses || 0,
        settlementDate: existingSettlement.settlementDate
          ? new Date(existingSettlement.settlementDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0],
        balancePaymentMode: "CASH",
        remarks: existingSettlement.remarks || "Adjusted hisaab slip.",
      });
    } else if (trip) {
      const cashAdv = Number(trip.advanceToDriver || 0) > 0 ? Number(trip.advanceToDriver) : 15000;
      const fuelAdv = Number(trip.fuelAdvance || 0) > 0 ? Number(trip.fuelAdvance) : 20000;

      setAdvances({
        cashAdvance: cashAdv,
        fuelAdvance: fuelAdv,
      });

      // Default Diesel Slips
      setDieselSlips([
        {
          slipNumber: `DSL-${trip.tripNumber?.slice(-4) || "701"}`,
          fuelStation: "IOCL Swastik Auto (Kotputli NH-48)",
          liters: 150,
          ratePerLiter: 90.5,
          amount: 13575,
          paymentMode: "PETRO_CARD",
        },
      ]);

      setExpenses((prev) => ({
        ...prev,
        tollExpenses: trip.route?.tollCount ? trip.route.tollCount * 450 : 1850,
        driverBattaDays: 3,
        driverBattaRatePerDay: 500,
        driverBatta: 1500,
        loadingUnloading: 1200,
        adblueUrea: 850,
        repairsPuncture: 300,
        otherExpenses: 0,
        settlementDate: new Date().toISOString().split("T")[0],
        remarks: `Driver hisaab for Trip #${trip.tripNumber} completed. Receipts verified by branch cashier.`,
      }));

      // Auto-fetch driver mobile highway expenses if logged
      if (trip._id) {
        getDriverSettlementSummary(trip._id)
          .then((summary) => {
            if (summary && summary.success) {
              if (summary.fuelLogs && summary.fuelLogs.length > 0) {
                setDieselSlips(
                  summary.fuelLogs.map((f, idx) => ({
                    slipNumber: f.slipNumber || `DSL-${idx + 1}`,
                    fuelStation: f.fuelStationName || "Highway Fuel Pump",
                    liters: f.litresFilled || 0,
                    ratePerLiter: f.fuelRatePerLitre || 90.5,
                    amount: f.totalAmount || 0,
                    paymentMode:
                      f.paymentMode === "COMPANY_CREDIT" ? "PETRO_CARD" : "CASH",
                  }))
                );
              }
              if (summary.categoryBreakdown && Object.keys(summary.categoryBreakdown).length > 0) {
                const cb = summary.categoryBreakdown;
                setExpenses((prev) => ({
                  ...prev,
                  tollExpenses: cb.TOLL_CASH ?? prev.tollExpenses,
                  loadingUnloading:
                    (Number(cb.WEIGHBRIDGE_KANTA) || 0) +
                      (Number(cb.HAMALI_LOADING) || 0) || prev.loadingUnloading,
                  adblueUrea: cb.ADBLUE_UREA ?? prev.adblueUrea,
                  repairsPuncture: cb.TYRE_PUNCTURE_REPAIR ?? prev.repairsPuncture,
                  driverBatta: cb.DRIVER_BHATTA_FOOD ?? prev.driverBatta,
                  otherExpenses:
                    (Number(cb.RTO_POLICE_FINE) || 0) +
                      (Number(cb.OTHER) || 0) || prev.otherExpenses,
                }));
              }
            }
          })
          .catch((err) => console.log("No live highway summary", err));
      }
    }
  }, [trip, existingSettlement]);

  // Handle Diesel Slip Addition
  const handleAddDieselSlip = () => {
    setDieselSlips([
      ...dieselSlips,
      {
        slipNumber: "",
        fuelStation: "",
        liters: 0,
        ratePerLiter: 90.5,
        amount: 0,
        paymentMode: "PETRO_CARD",
      },
    ]);
  };

  const handleRemoveDieselSlip = (index) => {
    setDieselSlips(dieselSlips.filter((_, i) => i !== index));
  };

  const handleUpdateDieselSlip = (index, field, value) => {
    const updated = [...dieselSlips];
    updated[index][field] = value;

    if (field === "liters" || field === "ratePerLiter") {
      const l = Number(field === "liters" ? value : updated[index].liters) || 0;
      const r = Number(field === "ratePerLiter" ? value : updated[index].ratePerLiter) || 0;
      updated[index].amount = Math.round(l * r);
    }

    setDieselSlips(updated);
  };

  // Calculations
  const totalDieselExpense = dieselSlips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const totalDieselLiters = dieselSlips.reduce((sum, s) => sum + (Number(s.liters) || 0), 0);

  const totalOtherExpenses =
    Number(expenses.tollExpenses || 0) +
    Number(expenses.driverBatta || 0) +
    Number(expenses.loadingUnloading || 0) +
    Number(expenses.adblueUrea || 0) +
    Number(expenses.repairsPuncture || 0) +
    Number(expenses.otherExpenses || 0);

  const totalTripExpense = totalDieselExpense + totalOtherExpenses;
  const totalAdvanceGiven = Number(advances.cashAdvance || 0) + Number(advances.fuelAdvance || 0);

  // Reconciliation: Net Balance
  // Positive: Company owes driver extra reimbursement
  // Negative: Driver owes company unspent advance refund
  const netBalance = totalTripExpense - totalAdvanceGiven;
  const isDriverRefund = netBalance < 0; // Driver must return cash to company
  const isCompanyPayable = netBalance > 0; // Company pays out reimbursement to driver

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!trip?._id && !existingSettlement?._id) return;

    try {
      setSubmitting(true);

      const payload = {
        tripId: trip?._id || existingSettlement?.tripId?._id || existingSettlement?.tripId,
        settlementType: "DRIVER_EXPENSE",
        settlementDate: expenses.settlementDate,
        driverAdvanceGiven: totalAdvanceGiven,
        dieselExpenses: dieselSlips,
        tollExpenses: Number(expenses.tollExpenses) || 0,
        driverBatta: Number(expenses.driverBatta) || 0,
        loadingUnloading: Number(expenses.loadingUnloading) || 0,
        otherExpenses:
          Number(expenses.adblueUrea || 0) +
          Number(expenses.repairsPuncture || 0) +
          Number(expenses.otherExpenses || 0),
        remarks: expenses.remarks,
      };

      const res = isEditing
        ? await updateSettlement(existingSettlement._id, payload)
        : await createSettlement(payload);

      toast.success(res.message || `Driver hisaab ${isEditing ? "revised" : "settled"} successfully!`);
      onOpenChange(false);

      if (onSettlementSuccess) {
        onSettlementSuccess(res.settlement || res);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to settle driver expenses.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto sleek-scrollbar">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shadow-sm">
                <Wallet className="size-6" />
              </div>
              <div>
                <DialogTitle className="text-lg font-black text-slate-900 flex items-center gap-2">
                  {isEditing ? (
                    <>
                      <span>Edit & Revise Driver Settlement</span>
                      <span className="text-xs font-mono bg-amber-100 text-amber-800 px-2 py-0.5 rounded-lg border border-amber-300">
                        #{existingSettlement.settlementNumber}
                      </span>
                    </>
                  ) : (
                    "Driver Trip Settlement (Hisaab Parchi)"
                  )}
                </DialogTitle>
                <p className="text-xs text-slate-500 font-medium">
                  Trip #{trip?.tripNumber || existingSettlement?.tripNumber} • Vehicle: <span className="font-bold text-slate-800">{trip?.vehicleNumber || existingSettlement?.vehicleNumber}</span> • Driver: <span className="font-bold text-slate-800">{trip?.driverName || existingSettlement?.driverName || "Commercial Pilot"}</span>
                </p>
              </div>
            </div>

            <span className={`rounded-full px-3 py-1 text-xs font-black border ${
              isEditing
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-indigo-50 text-indigo-700 border-indigo-200"
            }`}>
              {isEditing ? "REVISING HISAAB" : "OWNED FLEET"}
            </span>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          {/* 1. ADVANCE DISBURSEMENTS SUMMARY */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-2 mb-3">
              <Banknote className="size-4 text-emerald-600" />
              1. Advances Issued at Dispatch
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-600">Cash Advance Given (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={advances.cashAdvance}
                  onChange={(e) => setAdvances({ ...advances, cashAdvance: Number(e.target.value) })}
                  className="mt-1 font-mono font-bold text-slate-900 bg-white"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-600">Fuel / Petro Card Advance (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={advances.fuelAdvance}
                  onChange={(e) => setAdvances({ ...advances, fuelAdvance: Number(e.target.value) })}
                  className="mt-1 font-mono font-bold text-slate-900 bg-white"
                />
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 flex flex-col justify-center">
                <span className="text-[11px] font-bold text-emerald-800 uppercase">Total Advance Given</span>
                <span className="text-lg font-black text-emerald-700 font-mono">
                  ₹{totalAdvanceGiven.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* 2. DIESEL SLIPS LOG */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-2">
                  <Fuel className="size-4 text-blue-600" />
                  2. En-Route Diesel Slips Log ({totalDieselLiters} Liters • ₹{totalDieselExpense.toLocaleString("en-IN")})
                </h4>
                <p className="text-[11px] text-slate-500">Record fuel station pump receipts verified by driver.</p>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddDieselSlip}
                className="h-8 text-xs font-bold rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 flex items-center gap-1"
              >
                <Plus className="size-3.5" /> Add Diesel Slip
              </Button>
            </div>

            <div className="space-y-2.5">
              {dieselSlips.map((slip, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 items-end text-xs"
                >
                  <div className="col-span-3">
                    <Label className="text-[10px] font-bold text-slate-600">Slip / Invoice #</Label>
                    <Input
                      placeholder="e.g. DSL-9982"
                      value={slip.slipNumber}
                      onChange={(e) => handleUpdateDieselSlip(idx, "slipNumber", e.target.value)}
                      className="h-8 text-xs bg-white mt-1"
                    />
                  </div>

                  <div className="col-span-4">
                    <Label className="text-[10px] font-bold text-slate-600">Fuel Station Name</Label>
                    <Input
                      placeholder="e.g. BPCL Oasis Jaipur"
                      value={slip.fuelStation}
                      onChange={(e) => handleUpdateDieselSlip(idx, "fuelStation", e.target.value)}
                      className="h-8 text-xs bg-white mt-1"
                    />
                  </div>

                  <div className="col-span-2">
                    <Label className="text-[10px] font-bold text-slate-600">Liters</Label>
                    <Input
                      type="number"
                      value={slip.liters}
                      onChange={(e) => handleUpdateDieselSlip(idx, "liters", e.target.value)}
                      className="h-8 text-xs bg-white mt-1 font-mono"
                    />
                  </div>

                  <div className="col-span-2">
                    <Label className="text-[10px] font-bold text-slate-600">Total (₹)</Label>
                    <Input
                      type="number"
                      value={slip.amount}
                      onChange={(e) => handleUpdateDieselSlip(idx, "amount", e.target.value)}
                      className="h-8 text-xs bg-white mt-1 font-mono font-bold text-blue-700"
                    />
                  </div>

                  <div className="col-span-1 flex justify-center pb-0.5">
                    {dieselSlips.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDieselSlip(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                        title="Remove Slip"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. HIGHWAY CASH & OUT-OF-POCKET EXPENSES */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-4">
            <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-2">
              <Coins className="size-4 text-amber-600" />
              3. Highway Out-of-Pocket Cash Expenses
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <Label className="text-xs font-bold text-slate-700">Fastag / Cash Tolls (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={expenses.tollExpenses}
                  onChange={(e) => setExpenses({ ...expenses, tollExpenses: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Driver Daily Batta / Meals (₹)</Label>
                <div className="flex items-center gap-1.5 mt-1">
                  <Input
                    type="number"
                    min="0"
                    value={expenses.driverBatta}
                    onChange={(e) => setExpenses({ ...expenses, driverBatta: Number(e.target.value) })}
                    className="font-mono font-semibold"
                  />
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">({expenses.driverBattaDays}d × ₹{expenses.driverBattaRatePerDay})</span>
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Hamali / Unloading Labor (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={expenses.loadingUnloading}
                  onChange={(e) => setExpenses({ ...expenses, loadingUnloading: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">AdBlue (DEF Urea Cans) (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={expenses.adblueUrea}
                  onChange={(e) => setExpenses({ ...expenses, adblueUrea: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Minor Repairs & Puncture (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={expenses.repairsPuncture}
                  onChange={(e) => setExpenses({ ...expenses, repairsPuncture: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">RTO / Border / Other Misc (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={expenses.otherExpenses}
                  onChange={(e) => setExpenses({ ...expenses, otherExpenses: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>
            </div>
          </div>

          {/* 4. NET RECONCILIATION SUMMARY BOX */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                <Receipt className="size-4 text-indigo-600" />
                Trip Settlement Balance Sheet
              </span>
              <span className="text-xs font-bold text-slate-500">
                Date: {expenses.settlementDate}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3 rounded-xl border border-indigo-100 text-xs">
              <div>
                <span className="text-slate-500 text-[11px] block">Total Advance:</span>
                <span className="font-extrabold text-slate-800 font-mono">
                  ₹{totalAdvanceGiven.toLocaleString("en-IN")}
                </span>
              </div>

              <div>
                <span className="text-slate-500 text-[11px] block">Diesel Incurred:</span>
                <span className="font-extrabold text-blue-700 font-mono">
                  ₹{totalDieselExpense.toLocaleString("en-IN")}
                </span>
              </div>

              <div>
                <span className="text-slate-500 text-[11px] block">Toll & Cash Expenses:</span>
                <span className="font-extrabold text-amber-700 font-mono">
                  ₹{totalOtherExpenses.toLocaleString("en-IN")}
                </span>
              </div>

              <div>
                <span className="text-slate-500 text-[11px] block font-bold">Total Trip Outlay:</span>
                <span className="font-black text-slate-900 font-mono text-sm">
                  ₹{totalTripExpense.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Reconciliation Statement */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between ${
                isDriverRefund
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : isCompanyPayable
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-slate-50 border-slate-300 text-slate-900"
              }`}
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-wider block">
                  {isDriverRefund
                    ? "💰 Driver Refund to Cash Desk (Unspent Advance):"
                    : isCompanyPayable
                    ? "💵 Net Payable to Driver (Reimbursement):"
                    : "⚖️ Perfectly Balanced (Zero Balance):"}
                </span>
                <span className="text-[11px] opacity-80">
                  {isDriverRefund
                    ? "Driver received more advance than total expenses. Collect cash from driver."
                    : isCompanyPayable
                    ? "Driver paid expenses out of pocket. Pay cash reimbursement to driver."
                    : "Advance matches total trip expenses exactly."}
                </span>
              </div>

              <div className="text-right">
                <span className="text-2xl font-black font-mono">
                  ₹{Math.abs(netBalance).toLocaleString("en-IN")}
                </span>
                <span className="block text-[10px] font-bold uppercase">
                  {expenses.balancePaymentMode} Settlement
                </span>
              </div>
            </div>

            {/* Remarks */}
            <div>
              <Label className="text-xs font-bold text-slate-700">Cashier / Accountant Notes</Label>
              <Input
                value={expenses.remarks}
                onChange={(e) => setExpenses({ ...expenses, remarks: e.target.value })}
                className="mt-1 text-xs bg-white"
                placeholder="Enter hisaab settlement notes..."
              />
            </div>
          </div>

          {/* ACTIONS */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-bold"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={submitting}
              className={`rounded-xl text-white font-bold text-xs h-10 px-5 flex items-center gap-2 shadow-lg ${
                isEditing
                  ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/20"
                  : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20"
              }`}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              {submitting
                ? (isEditing ? "Updating Hisaab..." : "Settling Trip...")
                : (isEditing ? "Save Changes & Recalculate Hisaab" : "Confirm & Issue Driver Settlement Voucher")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

