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
  PieChart,
  Scale,
  DollarSign,
  TrendingUp,
  Percent,
  CheckCircle2,
  Printer,
  Download,
  Loader2,
  AlertCircle,
  FileText,
  Truck,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { allocatePartLoadCost, getPartLoadCostAllocation } from "@/service/trip.service";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function PartLoadCostModal({
  open,
  onOpenChange,
  trip,
  company,
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [method, setMethod] = useState("BY_WEIGHT");
  const [manualExpense, setManualExpense] = useState(0);
  const [allocationData, setAllocationData] = useState(null);

  // Load existing allocation or initialize from trip
  useEffect(() => {
    if (trip && open) {
      setLoading(true);
      getPartLoadCostAllocation(trip._id)
        .then((res) => {
          if (res?.success) {
            setAllocationData(res.allocation);
            if (res.allocation?.method && res.allocation.method !== "NONE") {
              setMethod(res.allocation.method);
            }
            if (res.allocation?.totalAllocatedExpense) {
              setManualExpense(res.allocation.totalAllocatedExpense);
            } else {
              const defaultExp =
                Number(trip.settlementId?.totalTripExpense) ||
                (Number(trip.advanceToDriver) || 0) + (Number(trip.fuelAdvance) || 0) ||
                25000;
              setManualExpense(defaultExp);
            }
          }
        })
        .catch((err) => {
          console.error("Failed to load allocation:", err);
          const defaultExp =
            Number(trip.settlementId?.totalTripExpense) ||
            (Number(trip.advanceToDriver) || 0) + (Number(trip.fuelAdvance) || 0) ||
            25000;
          setManualExpense(defaultExp);
        })
        .finally(() => setLoading(false));
    }
  }, [trip, open]);

  if (!trip) return null;

  const lrs = trip.lrIds || [];
  const totalWeightKg = Number(trip.totalWeightKg) || lrs.reduce((s, lr) => s + (Number(lr.totalChargedWeightKg) || 1), 0);
  const totalFreightRevenue = lrs.reduce(
    (s, lr) => s + (Number(lr.chargesSummary?.grandTotal) || Number(lr.freightDetails?.grandTotal) || Number(lr.freightBreakup?.netTotal) || 0),
    0
  );

  // Calculate live preview rows if not yet persisted or if inputs change
  const currentExpense = Number(manualExpense) || 0;
  let cumulative = 0;
  const previewRows = lrs.map((lr, idx) => {
    const lrWeight = Number(lr.totalChargedWeightKg) || Number(lr.totalActualWeightKg) || 1;
    const lrFreight = Number(lr.chargesSummary?.grandTotal) || Number(lr.freightDetails?.grandTotal) || Number(lr.freightBreakup?.netTotal) || 0;

    let ratio = 0;
    if (method === "BY_WEIGHT") {
      ratio = totalWeightKg > 0 ? lrWeight / totalWeightKg : 1 / lrs.length;
    } else if (method === "BY_FREIGHT") {
      ratio = totalFreightRevenue > 0 ? lrFreight / totalFreightRevenue : 1 / lrs.length;
    } else {
      ratio = 1 / lrs.length;
    }

    let allocated = 0;
    if (idx === lrs.length - 1) {
      allocated = Math.max(0, currentExpense - cumulative);
    } else {
      allocated = Math.round(currentExpense * ratio);
      cumulative += allocated;
    }

    const netMargin = lrFreight - allocated;
    const marginPercent = lrFreight > 0 ? Number(((netMargin / lrFreight) * 100).toFixed(1)) : 0;

    return {
      lrId: lr._id,
      lrNumber: lr.lrNumber,
      consignor: lr.consignor?.name || lr.consignorName || "Shipper",
      consignee: lr.consignee?.name || lr.consigneeName || "Receiver",
      weightKg: lrWeight,
      freightRevenue: lrFreight,
      ratioPercent: Number((ratio * 100).toFixed(1)),
      allocatedExpense: allocated,
      netMargin,
      marginPercent,
    };
  });

  const handleApplyAllocation = async () => {
    setSubmitting(true);
    try {
      const res = await allocatePartLoadCost(trip._id, {
        method,
        manualTotalExpense: currentExpense,
      });
      toast.success(res.message || "Part-load costs allocated successfully!");
      setAllocationData(res.allocation);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to allocate costs");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `Part-Load-Allocation-${trip.tripNumber}.pdf`;
      await downloadElementAsPdf("printable-partload-cost-container", filename);
      toast.success(`PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloading(false);
    }
  };

  const isAllocated = allocationData?.method && allocationData.method !== "NONE";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-100 p-6 print:p-0 print:bg-white print:max-w-none">
        <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-300 print:hidden">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <PieChart className="size-5 text-indigo-600" />
              Part-Load (PTL) Shared Trip Cost Allocation Engine
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Trip #{trip.tripNumber} • Vehicle: {trip.vehicleNumber} • {trip.originBranchId?.name || "Origin"} ➔ {trip.destinationCity}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="text-xs font-bold border-slate-300 bg-white hover:bg-slate-50"
            >
              <Printer className="size-3.5 mr-1.5" />
              Print Sheet
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
            >
              {downloading ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="size-3.5 mr-1.5" />
              )}
              Download Allocation PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Configuration Controls (Hidden on Print) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-800">
                1. Select Allocation Algorithm (Blueprint Section 6)
              </Label>
              <div className="flex items-center gap-2 mt-1.5">
                {[
                  { id: "BY_WEIGHT", label: "By Charged Weight (KG)", icon: Scale },
                  { id: "BY_FREIGHT", label: "By Freight Value (₹)", icon: DollarSign },
                  { id: "EQUAL", label: "Equal Consignment Split", icon: Layers },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        method === m.id
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-full sm:w-60">
              <Label className="text-xs font-bold text-slate-800">
                2. Total Trip Operating Cost (₹)
              </Label>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                <Input
                  type="number"
                  value={manualExpense}
                  onChange={(e) => setManualExpense(Number(e.target.value) || 0)}
                  className="pl-7 h-9 text-xs font-mono font-bold"
                  placeholder="25000"
                />
              </div>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {trip.settlementId ? "Reconciled from Trip Settlement" : "From Dispatched Trip Advances"}
              </span>
            </div>
          </div>
        </div>

        {/* Printable Document Container */}
        <div
          id="printable-partload-cost-container"
          className="border-2 border-slate-900 rounded-lg p-6 bg-white text-slate-900 font-sans print:border-none print:p-0 space-y-4 shadow-sm"
        >
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-3">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  {company?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  Plot 12-14, Transport Nagar, NH-48 Bypass, Jaipur, Rajasthan - 302003
                </p>
                <div className="flex items-center gap-4 text-xs font-mono text-slate-700 pt-0.5">
                  <span><strong>GSTIN:</strong> 08AABCJ1234F1Z5</span>
                  <span><strong>Phone:</strong> +91 98290 12345 / 0141-2345678</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block bg-indigo-100 text-indigo-900 border border-indigo-400 font-black px-2.5 py-1 text-xs rounded-md uppercase tracking-wider">
                  PTL Cost Allocation Sheet
                </span>
                <p className="text-[10px] text-slate-500 font-mono">
                  Carriage by Road Act / GAAP Cost Accounting
                </p>
              </div>
            </div>

            <div className="mt-3 text-center border-t border-slate-300 pt-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 bg-slate-100 py-1 border border-slate-300 rounded">
                PART-LOAD (PTL) CONSIGNMENT COST ALLOCATION &amp; MARGIN RECONCILIATION
              </h2>
            </div>
          </div>

          {/* Trip & Allocation Particulars Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border border-slate-300 rounded-lg p-3 bg-slate-50/80 text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Trip Sheet Number</span>
              <span className="font-mono font-black text-indigo-900 text-sm">{trip.tripNumber}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Truck Number &amp; Type</span>
              <span className="font-mono font-black text-slate-900 text-sm">{trip.vehicleNumber}</span>
              <span className="text-[10px] text-slate-500 block">{trip.vehicleType}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Corridor Lane</span>
              <span className="font-bold text-slate-800">
                {trip.originBranchId?.name || "Jaipur"} ➔ {trip.destinationCity}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Allocation Basis</span>
              <span className="inline-block mt-0.5 px-2 py-0.5 text-[10px] font-extrabold rounded-md bg-indigo-100 text-indigo-800">
                {method === "BY_WEIGHT" ? "WEIGHT PROPORTIONAL (KG)" : method === "BY_FREIGHT" ? "FREIGHT REVENUE PROPORTIONAL (₹)" : "EQUAL SPLIT"}
              </span>
            </div>
          </div>

          {/* 4-Card Performance KPI Banner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="border border-blue-200 rounded-lg p-2.5 bg-blue-50/60 space-y-0.5">
              <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">Consignments Loaded</span>
              <span className="text-xl font-black text-blue-800 block">{lrs.length} LRs</span>
              <span className="text-[10px] text-blue-700 block">Total: {(totalWeightKg / 1000).toFixed(2)} MT</span>
            </div>

            <div className="border border-emerald-200 rounded-lg p-2.5 bg-emerald-50/60 space-y-0.5">
              <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">Total Billed Freight</span>
              <span className="text-xl font-black text-emerald-800 block">₹{totalFreightRevenue.toLocaleString("en-IN")}</span>
              <span className="text-[10px] text-emerald-700 block">Gross inflow from all consignees</span>
            </div>

            <div className="border border-amber-200 rounded-lg p-2.5 bg-amber-50/60 space-y-0.5">
              <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">Operating Cost Allocated</span>
              <span className="text-xl font-black text-amber-800 block">₹{currentExpense.toLocaleString("en-IN")}</span>
              <span className="text-[10px] text-amber-700 block">Fuel + FASTag + Driver Batta</span>
            </div>

            <div className={`border rounded-lg p-2.5 space-y-0.5 ${
              totalFreightRevenue - currentExpense >= 0 ? "border-emerald-300 bg-emerald-100/70" : "border-rose-300 bg-rose-50"
            }`}>
              <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-800">Net Trip Margin</span>
              <span className={`text-xl font-black block ${
                totalFreightRevenue - currentExpense >= 0 ? "text-emerald-800" : "text-rose-700"
              }`}>
                ₹{(totalFreightRevenue - currentExpense).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-bold text-slate-700 block">
                {totalFreightRevenue > 0 ? (((totalFreightRevenue - currentExpense) / totalFreightRevenue) * 100).toFixed(1) : 0}% Margin
              </span>
            </div>
          </div>

          {/* Itemized LR Allocation Table */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-900 text-white px-3 py-1.5 font-bold uppercase text-[11px] tracking-wider flex items-center justify-between">
              <span>Itemized Consignment Cost &amp; Profit Allocation Breakdown</span>
              <span className="text-amber-300 text-[10px] font-mono font-bold">100% Zero-Leakage Reconciled</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[9px]">
                  <tr>
                    <th className="py-2 px-3">LR Number</th>
                    <th className="py-2 px-3">Shipper &amp; Consignee</th>
                    <th className="py-2 px-3 text-right">Weight (KG)</th>
                    <th className="py-2 px-3 text-right">Gross Freight (₹)</th>
                    <th className="py-2 px-3 text-center">Cost Ratio</th>
                    <th className="py-2 px-3 text-right">Allocated Cost (₹)</th>
                    <th className="py-2 px-3 text-right">Net Margin (₹)</th>
                    <th className="py-2 px-3 text-center">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewRows.map((r) => (
                    <tr key={r.lrId} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-blue-900">{r.lrNumber}</td>
                      <td className="py-2 px-3 text-slate-700">
                        <div className="font-semibold text-slate-900 truncate max-w-[180px]">{r.consignor}</div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[180px]">➔ {r.consignee}</div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">{r.weightKg.toLocaleString()} kg</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                        ₹{r.freightRevenue.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-indigo-700">
                        {r.ratioPercent}%
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-rose-700">
                        ₹{r.allocatedExpense.toLocaleString("en-IN")}
                      </td>
                      <td className={`py-2 px-3 text-right font-mono font-black ${
                        r.netMargin >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}>
                        ₹{r.netMargin.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.marginPercent >= 20 ? "bg-emerald-100 text-emerald-800" : r.marginPercent >= 0 ? "bg-blue-100 text-blue-800" : "bg-rose-100 text-rose-800"
                        }`}>
                          {r.marginPercent}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-400 text-slate-900 text-[11px]">
                  <tr>
                    <td className="py-2 px-3 uppercase" colSpan={2}>Reconciled Total</td>
                    <td className="py-2 px-3 text-right font-mono">{totalWeightKg.toLocaleString()} kg</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-800">₹{totalFreightRevenue.toLocaleString("en-IN")}</td>
                    <td className="py-2 px-3 text-center font-mono">100.0%</td>
                    <td className="py-2 px-3 text-right font-mono text-rose-800">₹{currentExpense.toLocaleString("en-IN")}</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-800">₹{(totalFreightRevenue - currentExpense).toLocaleString("en-IN")}</td>
                    <td className="py-2 px-3 text-center font-mono">
                      {totalFreightRevenue > 0 ? (((totalFreightRevenue - currentExpense) / totalFreightRevenue) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Audit Note & Dual Signatures */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[10px] text-slate-600 leading-relaxed">
            <strong>Reconciliation Clause:</strong> In compliance with Goods Transport Cost Accounting guidelines, the total operating expenditure (₹{currentExpense.toLocaleString("en-IN")}) has been distributed without duplicate allocation. The rounding delta has been reconciled against the terminal consignment to achieve exact mathematical parity.
          </div>

          <div className="pt-6 border-t border-slate-300 grid grid-cols-2 text-center text-xs">
            <div className="space-y-6">
              <div className="font-serif italic text-slate-400 text-sm">Authorized Signatory</div>
              <div className="border-t border-dashed border-slate-400 pt-1 mx-8 font-bold text-slate-800">
                Logistics Cost Accountant
              </div>
            </div>
            <div className="space-y-6">
              <div className="font-serif italic text-slate-400 text-sm">Authorized Signatory</div>
              <div className="border-t border-dashed border-slate-400 pt-1 mx-8 font-bold text-slate-800">
                Dispatch &amp; Operations Manager
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 print:hidden">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="size-4 text-emerald-600" />
            <span>Updates LR records with allocated operating cost for accurate P&amp;L accounting.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs font-bold"
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleApplyAllocation}
              disabled={submitting || currentExpense <= 0}
              className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Saving Allocations...
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" />
                  Apply &amp; Save Allocation to LRs
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

