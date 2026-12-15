"use client";

import React, { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Printer,
  Download,
  CheckCircle2,
  Receipt,
  Truck,
  Fuel,
  Coins,
  ShieldCheck,
  Building2,
  Calendar,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { downloadElementAsPdf } from "@/lib/pdf-download";

export function DriverSettlementPrintableModal({
  open,
  onOpenChange,
  settlement,
  companyName = "Jaipur Golden Logistics Ltd",
  onEdit,
}) {
  const [downloading, setDownloading] = useState(false);
  const printContainerRef = useRef(null);

  if (!settlement) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `Driver-Hisaab-${settlement.settlementNumber || "Voucher"}.pdf`;
      await downloadElementAsPdf("driver-settlement-print-sheet", filename);
      toast.success(`PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can use standard print option.");
    } finally {
      setDownloading(false);
    }
  };

  const totalDiesel = Number(settlement.totalDiesel || 0);
  const totalOther =
    (Number(settlement.tollExpenses) || 0) +
    (Number(settlement.driverBatta) || 0) +
    (Number(settlement.loadingUnloading) || 0) +
    (Number(settlement.otherExpenses) || 0);

  const totalExpense = Number(settlement.totalTripExpense || totalDiesel + totalOther);
  const totalAdvance = Number(settlement.driverAdvanceGiven || 0);
  const netBalance = settlement.netPayableToDriver !== undefined
    ? Number(settlement.netPayableToDriver)
    : totalExpense - totalAdvance;

  const isDriverRefund = netBalance < 0;
  const isCompanyPayable = netBalance > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[94vh] overflow-y-auto sleek-scrollbar">
        <DialogHeader className="border-b border-slate-100 pb-4 flex flex-row items-center justify-between no-print">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Receipt className="size-5 text-indigo-600" />
              Printable Driver Settlement Sheet (Hisaab Parchi)
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Voucher #{settlement.settlementNumber} • {settlement.tripNumber}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(settlement)}
                className="h-8 text-xs font-bold rounded-xl border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 flex items-center gap-1.5 shadow-sm"
              >
                <Pencil className="size-3.5 text-amber-700" /> Edit / Add Missed Slip
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="h-8 text-xs font-bold rounded-xl border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              <Download className="size-3.5" /> {downloading ? "Saving PDF..." : "Save PDF"}
            </Button>

            <Button
              size="sm"
              onClick={handlePrint}
              className="h-8 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
            >
              <Printer className="size-3.5" /> Print Hisaab Parchi
            </Button>
          </div>
        </DialogHeader>

        {/* ========================================================================= */}
        {/* PRINTABLE VOUCHER SHEET (STANDALONE CLEAN TRANSPORT LETTERHEAD)            */}
        {/* ========================================================================= */}
        <div
          id="driver-settlement-print-sheet"
          ref={printContainerRef}
          className="bg-white border-2 border-slate-900 p-6 sm:p-8 rounded-2xl space-y-6 text-slate-900 font-sans print:border-none print:p-0 print:m-0"
        >
          {/* HEADER LETTERHEAD */}
          <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="size-7 bg-slate-900 text-white flex items-center justify-center rounded font-black text-sm">
                  TMS
                </div>
                <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {companyName}
                </h1>
              </div>
              <p className="text-xs text-slate-600 font-medium mt-1">
                Branch: <span className="font-bold text-slate-900">{settlement.branchId?.name || "Jaipur Central Hub [JPR]"}</span> • {settlement.branchId?.city || "Jaipur, Rajasthan"}
              </p>
              <p className="text-[11px] text-slate-500 font-mono">
                GSTIN: 08AAACJ4921K1ZM • National Goods Transport Permit # RJ-TC-99421
              </p>
            </div>

            <div className="text-right">
              <span className="inline-block bg-slate-900 text-white text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded">
                DRIVER TRIP SETTLEMENT VOUCHER
              </span>
              <p className="text-xs font-mono font-bold text-slate-900 mt-1">
                Voucher #: <span className="text-indigo-700">{settlement.settlementNumber}</span>
              </p>
              <p className="text-[11px] text-slate-500">
                Date: {new Date(settlement.settlementDate || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
              </p>
            </div>
          </div>

          {/* TRIP & VEHICLE PROFILE */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 text-[10px] font-bold uppercase block">Trip Sheet #</span>
              <span className="font-mono font-black text-slate-900">{settlement.tripNumber}</span>
            </div>

            <div>
              <span className="text-slate-500 text-[10px] font-bold uppercase block">Vehicle Number</span>
              <span className="font-mono font-black text-indigo-800">{settlement.vehicleNumber || settlement.tripId?.vehicleNumber || "RJ14-GB-2969"}</span>
            </div>

            <div>
              <span className="text-slate-500 text-[10px] font-bold uppercase block">Pilot Driver</span>
              <span className="font-bold text-slate-900">{settlement.driverName || settlement.tripId?.driverName || "Commercial Driver"}</span>
            </div>

            <div>
              <span className="text-slate-500 text-[10px] font-bold uppercase block">Settlement Status</span>
              <span className="font-black text-emerald-700 uppercase">{settlement.settlementStatus || "SETTLED"}</span>
            </div>
          </div>

          {/* DIESEL EXPENSES SLIP BREAKDOWN */}
          <div>
            <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider flex items-center gap-1.5 mb-2">
              <Fuel className="size-3.5 text-blue-600" />
              1. Diesel & Fuel Pump Slips
            </h3>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">Slip / Bill #</th>
                    <th className="p-2">Fuel Pump / Station</th>
                    <th className="p-2 text-right">Liters</th>
                    <th className="p-2 text-right">Rate / L</th>
                    <th className="p-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {settlement.dieselExpenses && settlement.dieselExpenses.length > 0 ? (
                    settlement.dieselExpenses.map((s, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-2 text-slate-500">{idx + 1}</td>
                        <td className="p-2 font-bold">{s.slipNumber || "SLIP-REC"}</td>
                        <td className="p-2 font-sans">{s.fuelStation || "Highway Pump"}</td>
                        <td className="p-2 text-right">{s.liters || 0} L</td>
                        <td className="p-2 text-right">₹{s.ratePerLiter || 90.5}</td>
                        <td className="p-2 text-right font-black text-blue-800">
                          ₹{(Number(s.amount) || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-2 text-center text-slate-500 italic font-sans">
                        Consolidated Diesel: ₹{totalDiesel.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-slate-50 font-bold border-t border-slate-200 text-xs">
                  <tr>
                    <td colSpan={5} className="p-2 text-right uppercase text-slate-700 font-sans">
                      Total Diesel Incurred:
                    </td>
                    <td className="p-2 text-right font-mono font-black text-blue-800">
                      ₹{totalDiesel.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* HIGHWAY OUT-OF-POCKET CASH EXPENSES */}
          <div>
            <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider flex items-center gap-1.5 mb-2">
              <Coins className="size-3.5 text-amber-600" />
              2. Highway Cash & En-Route Disbursements
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="border border-slate-200 p-2.5 rounded-xl bg-white">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Fastag & Cash Tolls</span>
                <span className="font-mono font-black text-slate-900">
                  ₹{(Number(settlement.tollExpenses) || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="border border-slate-200 p-2.5 rounded-xl bg-white">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Driver Batta / Meals</span>
                <span className="font-mono font-black text-slate-900">
                  ₹{(Number(settlement.driverBatta) || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="border border-slate-200 p-2.5 rounded-xl bg-white">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Hamali / Unloading Labor</span>
                <span className="font-mono font-black text-slate-900">
                  ₹{(Number(settlement.loadingUnloading) || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="border border-slate-200 p-2.5 rounded-xl bg-white">
                <span className="text-[10px] text-slate-500 uppercase font-bold block">AdBlue / Repairs / Misc</span>
                <span className="font-mono font-black text-slate-900">
                  ₹{(Number(settlement.otherExpenses) || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* FINAL RECONCILIATION SUMMARY BOX */}
          <div className="border-2 border-slate-900 rounded-2xl p-4 bg-slate-50/70 space-y-3">
            <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider">
              3. Final Trip Cash Reconciliation
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[11px] block">A. Total Advance Received:</span>
                <span className="text-base font-black text-slate-900 font-mono">
                  ₹{totalAdvance.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">(Cash + Fuel Advance)</span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[11px] block">B. Total Authorized Expenses:</span>
                <span className="text-base font-black text-slate-900 font-mono">
                  ₹{totalExpense.toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] text-slate-500 block mt-0.5">(Diesel + Tolls + Batta + Hamali)</span>
              </div>

              <div
                className={`p-3 rounded-xl border ${
                  isDriverRefund
                    ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                    : isCompanyPayable
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : "bg-slate-100 border-slate-300 text-slate-900"
                }`}
              >
                <span className="text-[11px] font-black uppercase tracking-wider block">
                  {isDriverRefund
                    ? "C. Refund Collected from Driver:"
                    : isCompanyPayable
                    ? "C. Net Reimbursement Paid to Driver:"
                    : "C. Net Balance Settled:"}
                </span>
                <span className="text-xl font-black font-mono">
                  ₹{Math.abs(netBalance).toLocaleString("en-IN")}
                </span>
                <span className="text-[10px] block font-bold mt-0.5">
                  {isDriverRefund ? "Full unspent advance received" : isCompanyPayable ? "Cash reimbursed at counter" : "Account Balanced"}
                </span>
              </div>
            </div>

            {settlement.remarks && (
              <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800">Accountant Notes:</span> {settlement.remarks}
              </p>
            )}
          </div>

          {/* DUAL SIGNATURE DECLARATIONS */}
          <div className="pt-8 border-t border-slate-300 grid grid-cols-2 gap-8 text-xs">
            <div className="space-y-12">
              <p className="text-[11px] text-slate-600 italic">
                "Maine trip hisaab pura samajh liya hai aur mere dwara diye gaye sabhi diesel slips aur toll vouchers sahi hain."
              </p>
              <div className="border-t border-slate-400 pt-1 text-center">
                <p className="font-bold text-slate-900">{settlement.driverName || "Driver Signature / Thumb"}</p>
                <p className="text-[10px] text-slate-500">Commercial Pilot</p>
              </div>
            </div>

            <div className="space-y-12">
              <p className="text-[11px] text-slate-600 italic text-right">
                "Verified against branch cash ledger and official fuel company credit statement."
              </p>
              <div className="border-t border-slate-400 pt-1 text-center">
                <p className="font-bold text-slate-900">Branch Cashier / Accountant</p>
                <p className="text-[10px] text-slate-500">Authorized Signatory & Stamp</p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

