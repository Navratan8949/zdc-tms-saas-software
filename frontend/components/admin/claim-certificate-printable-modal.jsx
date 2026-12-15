"use client";

import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, ShieldAlert, AlertTriangle } from "lucide-react";

export function ClaimCertificatePrintableModal({
  open,
  onOpenChange,
  claim,
  company,
}) {
  if (!claim) return null;

  const handlePrint = () => {
    window.print();
  };

  const branchName = claim.branchId?.name || "Jaipur Head Office";
  const branchCity = claim.branchId?.city || "Jaipur";
  const issueDate = claim.createdAt
    ? new Date(claim.createdAt).toLocaleDateString("en-IN")
    : new Date().toLocaleDateString("en-IN");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-0 shadow-2xl overflow-hidden max-h-[95vh] flex flex-col">
        {/* Modal Toolbar (hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-5 text-rose-600" />
            <span className="font-extrabold text-sm text-slate-900">
              Shortage & Damage Certificate (SDC) #{claim.certificateNumber}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 h-9 shadow-sm"
            >
              <Printer className="size-4" /> Print SDC Certificate
            </Button>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-bold h-9"
            >
              Close
            </Button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="p-8 overflow-y-auto sleek-scrollbar flex-1 print:p-0 print:m-0 print:overflow-visible">
          <div className="border-2 border-rose-900 p-6 rounded-xl space-y-5 bg-white text-slate-900 text-xs">
            {/* Header */}
            <div className="border-b-2 border-rose-900 pb-4 flex justify-between items-start">
              <div>
                <h1 className="text-xl font-black uppercase tracking-wider text-rose-950">
                  {company?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  COMMERCIAL ROAD TRANSPORT CLAIMS DIVISION • GSTIN: {company?.gstin || "08AAACJ1234F1Z5"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Issuing Hub: {branchName} ({branchCity}) • Reg. Ref: Carriage by Road Act, 2007
                </p>
              </div>

              <div className="text-right">
                <span className="inline-block bg-rose-700 text-white font-black text-xs px-3 py-1 rounded">
                  DISCREPANCY CERTIFICATE (SDC)
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1.5">
                  Certificate #: <span className="font-mono text-rose-700">{claim.certificateNumber}</span>
                </p>
                <p className="text-[11px] text-slate-500">Issued On: {issueDate}</p>
              </div>
            </div>

            {/* Consignment & Carrier Particulars */}
            <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded-lg p-3 bg-slate-50/50">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase text-slate-500">Consignment Details</p>
                <p className="text-xs font-bold text-slate-900">
                  Trip #: <span className="font-mono">{claim.tripNumber}</span> • LR #: <span className="font-mono">{claim.lrNumber}</span>
                </p>
                <p className="text-[11px] text-slate-700">
                  Route: <span className="font-semibold">{claim.originCity} ➔ {claim.destinationCity}</span>
                </p>
                <p className="text-[11px] text-slate-700">
                  Shipper: {claim.consignorName}
                </p>
                <p className="text-[11px] text-slate-700 font-semibold">
                  Consignee: {claim.consigneeName} ({claim.consigneePhone || "N/A"})
                </p>
              </div>

              <div className="space-y-1 text-right">
                <p className="text-[10px] font-bold uppercase text-slate-500">Carrier & Vehicle Particulars</p>
                <p className="text-xs font-bold text-slate-900">
                  Vehicle #: <span className="font-mono">{claim.vehicleNumber}</span>
                </p>
                <p className="text-[11px] text-slate-700">
                  Driver: {claim.driverName} ({claim.driverPhone || "N/A"})
                </p>
                {claim.transporterBrokerName && (
                  <p className="text-[11px] text-purple-700 font-bold">
                    Hired Broker: {claim.transporterBrokerName}
                  </p>
                )}
                <p className="text-[11px] text-slate-600 mt-1">
                  Claim Status: <span className="font-extrabold text-rose-700">{claim.status}</span>
                </p>
              </div>
            </div>

            {/* Discrepancy Breakdown Table */}
            <div>
              <p className="font-bold text-xs uppercase tracking-wide mb-1.5 text-slate-800">
                1. Shortage & Damage Goods Assessment
              </p>
              <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-rose-50 border-b border-slate-300 text-slate-900">
                    <th className="p-2 border-r border-slate-300 text-center">Booked Pkgs</th>
                    <th className="p-2 border-r border-slate-300 text-center">Received Sound</th>
                    <th className="p-2 border-r border-slate-300 text-center text-amber-800">Shortage (Missing)</th>
                    <th className="p-2 border-r border-slate-300 text-center text-rose-800">Damaged Pkgs</th>
                    <th className="p-2 border-r border-slate-300">Severity</th>
                    <th className="p-2 text-right">Claim Value (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 border-r border-slate-200 text-center font-bold">{claim.bookedPackages || 0}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-bold text-emerald-700">{claim.receivedPackages || 0}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-bold text-amber-700">{claim.shortPackages || 0}</td>
                    <td className="p-2 border-r border-slate-200 text-center font-bold text-rose-700">{claim.damagedPackages || 0}</td>
                    <td className="p-2 border-r border-slate-200 font-semibold">{claim.damageSeverity || "NONE"}</td>
                    <td className="p-2 text-right font-black text-rose-700">₹{(claim.claimedAmount || 0).toLocaleString("en-IN")}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="font-bold text-slate-700">Discrepancy Description: </span>
                <span className="text-slate-800">{claim.discrepancyDescription || "Packages reported short / damaged during unloading."}</span>
              </div>
            </div>

            {/* Halting & Detention Section (if applicable) */}
            {claim.totalHaltingCharges > 0 && (
              <div>
                <p className="font-bold text-xs uppercase tracking-wide mb-1.5 text-slate-800">
                  2. Detention & Halting Demurrage Assessment
                </p>
                <div className="grid grid-cols-4 gap-2 border border-amber-200 bg-amber-50/50 p-2.5 rounded-lg text-center">
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Total Halting</p>
                    <p className="font-extrabold text-xs text-slate-900">{claim.totalHaltingHours} Hours</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Free Hours Allowed</p>
                    <p className="font-extrabold text-xs text-slate-900">{claim.freeHoursAllowed} Hours</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Billable Days</p>
                    <p className="font-extrabold text-xs text-amber-800">{claim.haltingDaysBilled} Day(s)</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold uppercase">Demurrage Amount</p>
                    <p className="font-black text-xs text-amber-700">₹{(claim.totalHaltingCharges || 0).toLocaleString("en-IN")}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Liability Allocation */}
            <div className="p-3 bg-slate-100 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-700">Determined Liability: </span>
                <span className="font-extrabold text-slate-900">{claim.liabilityAssignedTo}</span>
              </div>
              <div>
                <span className="font-bold text-slate-700">Settled Recovery Amount: </span>
                <span className="font-extrabold text-emerald-700">
                  {claim.settledAmount ? `₹${claim.settledAmount.toLocaleString("en-IN")}` : "Pending Review"}
                </span>
              </div>
            </div>

            {/* Formal Signature & Rubber Stamp Verification */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t-2 border-slate-300 text-center">
              <div className="border border-slate-300 rounded-xl p-2.5 bg-slate-50/40">
                <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Receiver (Consignee)</p>
                <div className="h-16 flex items-center justify-center border border-dashed border-slate-300 rounded bg-white overflow-hidden p-1">
                  {claim.receiverStampUrl ? (
                    <img src={claim.receiverStampUrl} alt="Receiver Stamp" className="max-h-full max-w-full object-contain" />
                  ) : claim.receiverSignatureUrl ? (
                    <img src={claim.receiverSignatureUrl} alt="Receiver Sign" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[10px] text-slate-400">Stamp / Sign Attached</span>
                  )}
                </div>
                <p className="text-[10px] font-bold text-slate-700 mt-1">{claim.receiverName || "Receiver"}</p>
              </div>

              <div className="border border-slate-300 rounded-xl p-2.5 bg-slate-50/40">
                <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Driver Verification</p>
                <div className="h-16 flex items-center justify-center border border-dashed border-slate-300 rounded bg-white">
                  <span className="text-slate-400 font-serif italic text-xs">{claim.driverName || "Driver Sign"}</span>
                </div>
                <p className="text-[10px] font-bold text-slate-700 mt-1">Commercial Driver</p>
              </div>

              <div className="border border-slate-300 rounded-xl p-2.5 bg-slate-50/40">
                <p className="text-[10px] font-bold uppercase text-slate-500 mb-1">Branch Manager Authorization</p>
                <div className="h-16 flex items-center justify-center border border-dashed border-slate-300 rounded bg-white">
                  <span className="text-slate-400 font-serif italic text-xs">Authorized Official</span>
                </div>
                <p className="text-[10px] font-bold text-slate-700 mt-1">{branchName}</p>
              </div>
            </div>

            {/* Legal Footer */}
            <div className="pt-2 border-t border-slate-200 text-[9px] text-slate-400 text-center leading-normal">
              Notice: This certificate serves as prima facie evidence of shortage/damage sustained during motor transit under Rule 14 of the Carriage by Road Rules, 2011. Transporter or Consignee retains legal rights to adjust claims as per mutual agreement.
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

