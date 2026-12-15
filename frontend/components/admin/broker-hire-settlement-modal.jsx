"use client";

import { useState, useEffect } from "react";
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
  Handshake,
  DollarSign,
  ShieldCheck,
  CreditCard,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Printer,
  FileText,
  Truck,
  ArrowRight,
  Pencil,
} from "lucide-react";
import {
  createSettlement,
  updateSettlement,
  getSettlementById,
  getSettlements,
} from "@/service/account.service";
import { toast } from "sonner";

export function BrokerHireSettlementModal({
  open,
  onOpenChange,
  trip,
  company,
  onSuccess,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [settledRecord, setSettledRecord] = useState(null);
  const [showVoucher, setShowVoucher] = useState(false);

  // Fallback / default values:
  const mvd = trip?.marketVehicleDetails || {};
  const isAlreadySettled = mvd.settlementStatus === "SETTLED" || trip?.isSettled === true;

  const rawAgreed = Number(mvd.agreedFreight) || 0;
  const rawAdvCash = Number(mvd.advancePaid) || Number(trip?.advanceToDriver) || 0;
  const rawAdvDiesel = Number(mvd.fuelAdvance) || Number(trip?.fuelAdvance) || 0;
  const tdsRate = Number(mvd.tdsRate) !== undefined ? Number(mvd.tdsRate) : 1;
  const defaultTdsAmount = Math.round((rawAgreed * tdsRate) / 100);

  const [form, setForm] = useState({
    settlementDate: new Date().toISOString().split("T")[0],
    shortageClaimDeducted: 0,
    lateDeliveryPenaltyDeducted: 0,
    tollOrOtherDeducted: 0,
    tdsRate: tdsRate,
    tdsDeducted: defaultTdsAmount,
    paymentMode: "NEFT_RTGS",
    paymentReference: "",
    remarks: "",
  });

  useEffect(() => {
    if (trip && open) {
      const curMvd = trip.marketVehicleDetails || {};
      const settled = curMvd.settlementStatus === "SETTLED" || trip.isSettled === true;

      const curAgreed = Number(curMvd.agreedFreight) || 0;
      const curRate = Number(curMvd.tdsRate) !== undefined ? Number(curMvd.tdsRate) : 1;
      const curTds = Math.round((curAgreed * curRate) / 100);

      setForm({
        settlementDate: new Date().toISOString().split("T")[0],
        shortageClaimDeducted: 0,
        lateDeliveryPenaltyDeducted: 0,
        tollOrOtherDeducted: 0,
        tdsRate: curRate,
        tdsDeducted: curTds,
        paymentMode: "NEFT_RTGS",
        paymentReference: "",
        remarks: `Final settlement for Trip ${trip.tripNumber} (LHA ${curMvd.lhaNumber || "Direct"})`,
      });

      if (settled) {
        setShowVoucher(true);
        const sId = curMvd.settlementId?._id || curMvd.settlementId;
        if (sId) {
          getSettlementById(sId)
            .then((res) => {
              if (res?.settlement) {
                setSettledRecord(res.settlement);
                const bd = res.settlement.brokerDetails || {};
                setForm((prev) => ({
                  ...prev,
                  settlementDate: res.settlement.settlementDate
                    ? new Date(res.settlement.settlementDate).toISOString().split("T")[0]
                    : prev.settlementDate,
                  shortageClaimDeducted: bd.shortageClaimDeducted || 0,
                  lateDeliveryPenaltyDeducted: bd.lateDeliveryPenaltyDeducted || 0,
                  tollOrOtherDeducted: bd.tollOrOtherDeducted || 0,
                  tdsRate: bd.tdsRate !== undefined ? bd.tdsRate : prev.tdsRate,
                  tdsDeducted: bd.tdsDeducted || 0,
                  paymentMode: bd.paymentMode || prev.paymentMode,
                  paymentReference: bd.paymentReference || prev.paymentReference,
                  remarks: res.settlement.remarks || prev.remarks,
                }));
              }
            })
            .catch(() => {});
        } else {
          getSettlements({ search: trip.tripNumber })
            .then((res) => {
              const matched = (res?.settlements || []).find(
                (s) =>
                  s.tripNumber === trip.tripNumber &&
                  s.settlementType === "BROKER_HIRE"
              );
              if (matched) {
                setSettledRecord(matched);
                const bd = matched.brokerDetails || {};
                setForm((prev) => ({
                  ...prev,
                  settlementDate: matched.settlementDate
                    ? new Date(matched.settlementDate).toISOString().split("T")[0]
                    : prev.settlementDate,
                  shortageClaimDeducted: bd.shortageClaimDeducted || 0,
                  lateDeliveryPenaltyDeducted: bd.lateDeliveryPenaltyDeducted || 0,
                  tollOrOtherDeducted: bd.tollOrOtherDeducted || 0,
                  tdsRate: bd.tdsRate !== undefined ? bd.tdsRate : prev.tdsRate,
                  tdsDeducted: bd.tdsDeducted || 0,
                  paymentMode: bd.paymentMode || prev.paymentMode,
                  paymentReference: bd.paymentReference || prev.paymentReference,
                  remarks: matched.remarks || prev.remarks,
                }));
              }
            })
            .catch(() => {});
        }
      } else {
        setSettledRecord(null);
        setShowVoucher(false);
      }
    }
  }, [trip, open]);

  if (!trip) return null;

  // Active numbers (use settledRecord if available, otherwise form/trip values):
  const bd = settledRecord?.brokerDetails || {};
  const agreed = bd.agreedFreight !== undefined ? Number(bd.agreedFreight) : rawAgreed;
  const advCash = bd.advanceDeducted !== undefined ? Number(bd.advanceDeducted) : rawAdvCash;
  const advDiesel = bd.dieselDeducted !== undefined ? Number(bd.dieselDeducted) : rawAdvDiesel;
  const shortage = Number(form.shortageClaimDeducted) || 0;
  const latePenalty = Number(form.lateDeliveryPenaltyDeducted) || 0;
  const otherDed = Number(form.tollOrOtherDeducted) || 0;
  const tdsAmt = Number(form.tdsDeducted) || 0;

  const totalDeductions = advCash + advDiesel + shortage + latePenalty + otherDed + tdsAmt;
  const netPayable =
    bd.netPayableToBroker !== undefined
      ? Number(bd.netPayableToBroker)
      : Math.max(0, agreed - totalDeductions);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        tripId: trip._id,
        settlementDate: form.settlementDate,
        settlementType: "BROKER_HIRE",
        brokerDetails: {
          brokerName: mvd.brokerName || "Market Broker",
          brokerPhone: mvd.brokerPhone || "",
          brokerPan: (mvd.brokerPan || "").toUpperCase().trim(),
          agreedFreight: agreed,
          advanceDeducted: advCash,
          dieselDeducted: advDiesel,
          shortageClaimDeducted: shortage,
          lateDeliveryPenaltyDeducted: latePenalty,
          tollOrOtherDeducted: otherDed,
          tdsRate: form.tdsRate,
          tdsDeducted: tdsAmt,
          netPayableToBroker: netPayable,
          paymentMode: form.paymentMode,
          paymentReference: form.paymentReference.trim(),
        },
        remarks: form.remarks,
      };

      const res = settledRecord?._id
        ? await updateSettlement(settledRecord._id, payload)
        : await createSettlement(payload);
      toast.success(res.message || "Broker settlement saved successfully!");
      if (res?.settlement) setSettledRecord(res.settlement);
      setShowVoucher(true);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to settle broker balance");
    } finally {
      setSubmitting(false);
    }
  };

  const lhaNo = mvd.lhaNumber || `LHA-${trip.tripNumber?.replace(/[^0-9]/g, "").slice(-4) || "0001"}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto bg-white p-6">
        <DialogHeader className="flex flex-row items-center justify-between pb-2">
          <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Handshake className="size-5 text-blue-600" />
            {showVoucher ? "Broker Payment & Settlement Voucher" : "Settle Market Truck LHA Balance"}
          </DialogTitle>
          {isAlreadySettled && (
            <button
              type="button"
              onClick={() => setShowVoucher(!showVoucher)}
              className="text-xs font-bold text-blue-600 hover:text-blue-800 underline mr-6 flex items-center gap-1"
            >
              <Pencil className="size-3" />
              {showVoucher ? "Edit / Re-settle Form" : "View Voucher"}
            </button>
          )}
        </DialogHeader>

        {!showVoucher ? (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
            {/* Trip & Broker Summary Bar */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div>
                  <span className="font-extrabold text-slate-900 text-sm">
                    {mvd.brokerName || "Market Broker"}
                  </span>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    PAN: <span className="font-mono font-bold text-slate-800">{mvd.brokerPan || "Not set"}</span> • Phone:{" "}
                    <span className="font-mono font-bold text-slate-800">{mvd.brokerPhone || "N/A"}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="rounded-full bg-blue-100 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800 font-mono">
                    {lhaNo}
                  </span>
                  <span className="text-[11px] text-slate-500 block font-mono mt-0.5">
                    Trip #{trip.tripNumber} • {trip.vehicleNumber}
                  </span>
                </div>
              </div>

              {/* Route */}
              <div className="flex items-center gap-2 text-slate-600 font-medium text-[11px]">
                <Truck className="size-3.5 text-blue-600" />
                <span>
                  Route: <strong className="text-slate-900">{trip.originBranchId?.city || "Jaipur"}</strong> ➔{" "}
                  <strong className="text-slate-900">{trip.destinationCity}</strong>
                </span>
              </div>
            </div>

            {/* Financial Ledger Calculation Grid */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
              <span className="font-bold text-amber-950 flex items-center gap-1.5 text-xs">
                <DollarSign className="size-4 text-amber-600" />
                LHA Freight &amp; Deductions Breakdown
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-white p-2.5 rounded-xl border border-amber-200/80">
                  <span className="text-[10px] font-bold text-slate-500 block uppercase">Agreed Freight</span>
                  <span className="font-mono text-sm font-black text-slate-900">
                    ₹{agreed.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-amber-200/80">
                  <span className="text-[10px] font-bold text-slate-500 block uppercase">Cash Advance</span>
                  <span className="font-mono text-sm font-bold text-rose-700">
                    - ₹{advCash.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-amber-200/80">
                  <span className="text-[10px] font-bold text-slate-500 block uppercase">Diesel Advance</span>
                  <span className="font-mono text-sm font-bold text-rose-700">
                    - ₹{advDiesel.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Editable Deductions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div>
                  <Label className="text-[11px] font-bold text-amber-950">Shortage / Damage Claim</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="₹ 0"
                    value={form.shortageClaimDeducted}
                    onChange={(e) =>
                      setForm({ ...form, shortageClaimDeducted: Number(e.target.value) || 0 })
                    }
                    className="mt-1 h-8 font-mono text-xs bg-white border-amber-200"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-amber-950">Late Delivery Penalty</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="₹ 0"
                    value={form.lateDeliveryPenaltyDeducted}
                    onChange={(e) =>
                      setForm({ ...form, lateDeliveryPenaltyDeducted: Number(e.target.value) || 0 })
                    }
                    className="mt-1 h-8 font-mono text-xs bg-white border-amber-200"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-amber-950">
                    TDS u/s 194C ({form.tdsRate}%)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.tdsDeducted}
                    onChange={(e) => setForm({ ...form, tdsDeducted: Number(e.target.value) || 0 })}
                    className="mt-1 h-8 font-mono text-xs bg-white border-amber-200"
                  />
                </div>
              </div>

              {/* Net Payable Highlight Card */}
              <div className="mt-2 rounded-xl bg-slate-900 p-3 text-white flex items-center justify-between shadow-md">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Net Balance Payable to Broker
                  </span>
                  <span className="text-xs text-slate-300">
                    Agreed ₹{agreed.toLocaleString("en-IN")} - Deductions ₹{totalDeductions.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xl font-black text-emerald-400">
                    ₹{netPayable.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Method & Bank UTR */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                <CreditCard className="size-4 text-blue-600" />
                Payment Disbursement Details
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Payment Mode</Label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                    className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-800"
                  >
                    <option value="NEFT_RTGS">Bank NEFT / RTGS</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="UPI">UPI Transfer</option>
                    <option value="CASH">Cash Voucher</option>
                  </select>
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Bank UTR / Cheque Ref #</Label>
                  <Input
                    required
                    placeholder="e.g. UTR123456789 / CHQ-1045"
                    value={form.paymentReference}
                    onChange={(e) => setForm({ ...form, paymentReference: e.target.value })}
                    className="mt-1 h-9 font-mono text-xs bg-white"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Settlement Date</Label>
                  <Input
                    type="date"
                    value={form.settlementDate}
                    onChange={(e) => setForm({ ...form, settlementDate: e.target.value })}
                    className="mt-1 h-9 text-xs bg-white"
                  />
                </div>
              </div>

              <div>
                <Label className="text-[11px] font-bold text-slate-700">Settlement Remarks</Label>
                <Input
                  placeholder="e.g. Cleared after receiving verified POD slip"
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="mt-1 h-9 text-xs bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
              >
                {submitting ? (
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5 mr-1.5" />
                )}
                {settledRecord?._id ? (
                  "Update Settlement Record"
                ) : (
                  `Confirm Balance Payment (₹${netPayable.toLocaleString("en-IN")})`
                )}
              </Button>
            </div>
          </form>
        ) : (
          /* Official Printable Broker Settlement Voucher */
          <div className="space-y-4 pt-2 text-xs">
            <div
              id="printable-broker-voucher-container"
              className="rounded-2xl border border-slate-300 bg-white p-6 space-y-4 shadow-sm print:p-0 print:border-none print:shadow-none"
            >
              {/* Voucher Header */}
              <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
                <div>
                  <h2 className="text-base font-black tracking-wide text-slate-900 uppercase">
                    {company?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                  </h2>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    GSTIN: {company?.gstin || "08AABCJ1234F1Z5"} • Head Office Transport Nagar, Jaipur
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    Broker Payment Voucher
                  </span>
                  <div className="font-mono font-bold text-xs text-slate-900 mt-1">
                    Voucher: {settledRecord?.settlementNumber || "JPR/EXP/0001"}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Date: {new Date(form.settlementDate).toLocaleDateString("en-IN")}
                  </div>
                </div>
              </div>

              {/* Payee Profile */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Payee Broker Firm</span>
                  <span className="text-xs font-black text-slate-900">{mvd.brokerName}</span>
                  <span className="text-[10px] text-slate-600 block mt-0.5 font-mono">
                    PAN: {mvd.brokerPan} • Phone: {mvd.brokerPhone}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Trip Reference</span>
                  <span className="text-xs font-bold text-slate-900">
                    Trip #{trip.tripNumber} ({trip.vehicleNumber})
                  </span>
                  <span className="text-[10px] text-slate-600 block mt-0.5">
                    LHA Ref: <strong className="font-mono">{lhaNo}</strong> • Route: {trip.originBranchId?.city || "Jaipur"} ➔ {trip.destinationCity}
                  </span>
                </div>
              </div>

              {/* Settlement Calculation Table */}
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-bold text-slate-700">
                    <th className="py-2 px-3">Description / Particulars</th>
                    <th className="py-2 px-3 text-right">Debit (Deduction)</th>
                    <th className="py-2 px-3 text-right">Credit (Earnings)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                  <tr>
                    <td className="py-2 px-3 font-sans">Agreed LHA Hire Freight</td>
                    <td className="py-2 px-3 text-right text-slate-400">—</td>
                    <td className="py-2 px-3 text-right font-bold text-slate-900">
                      ₹{agreed.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  {advCash > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-sans">Less: Cash Advance given at Dispatch</td>
                      <td className="py-2 px-3 text-right text-rose-700 font-bold">
                        ₹{advCash.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-400">—</td>
                    </tr>
                  )}
                  {advDiesel > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-sans">Less: Diesel Advance Pump Slip ({mvd.fuelSlipNumber || "Pump Slip"})</td>
                      <td className="py-2 px-3 text-right text-rose-700 font-bold">
                        ₹{advDiesel.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-400">—</td>
                    </tr>
                  )}
                  {shortage > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-sans">Less: Cargo Shortage / Transit Damage Claim</td>
                      <td className="py-2 px-3 text-right text-rose-700 font-bold">
                        ₹{shortage.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-400">—</td>
                    </tr>
                  )}
                  {latePenalty > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-sans">Less: Transit Delay Penalty</td>
                      <td className="py-2 px-3 text-right text-rose-700 font-bold">
                        ₹{latePenalty.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-400">—</td>
                    </tr>
                  )}
                  {tdsAmt > 0 && (
                    <tr>
                      <td className="py-2 px-3 font-sans">Less: Section 194C TDS Deducted ({form.tdsRate}%)</td>
                      <td className="py-2 px-3 text-right text-amber-800 font-bold">
                        ₹{tdsAmt.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-400">—</td>
                    </tr>
                  )}
                  <tr className="border-t-2 border-slate-900 bg-slate-50 font-black text-xs">
                    <td className="py-2.5 px-3 font-sans uppercase">
                      Net Paid via {form.paymentMode || "Bank Transfer"}{form.paymentReference ? ` (Ref: ${form.paymentReference})` : ""}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-800" colSpan={2}>
                      ₹{netPayable.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Signatures */}
              <div className="pt-8 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
                <div className="border-t border-slate-400 pt-1 font-semibold">
                  Prepared By (Accountant)
                </div>
                <div className="border-t border-slate-400 pt-1 font-semibold">
                  Authorized Signatory
                </div>
                <div className="border-t border-slate-400 pt-1 font-semibold">
                  Received By (Broker / Truck Owner)
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="text-xs font-bold"
              >
                <Printer className="size-3.5 mr-1.5" />
                Print Voucher
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white"
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

