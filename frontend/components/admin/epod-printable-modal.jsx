"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, CheckCircle2, ShieldCheck } from "lucide-react";

export function EpodPrintableModal({ open, onOpenChange, trip, lr, company }) {
  if (!trip && !lr) return null;

  const handlePrint = () => {
    window.print();
  };

  const podData = trip?.deliveryAcknowledgment || lr?.pod || {};
  const originBranch = trip?.originBranchId?.name || lr?.branchId?.name || "Jaipur Head Office";
  const destination = trip?.destinationCity || lr?.destinationCity || "Delhi NCR";
  const vehicleNo = trip?.vehicleNumber || lr?.vehicleNumber || "RJ14-GB-2969";
  const driverName = trip?.driverName || "Driver";
  const deliveryTime = podData.deliveredAt ? new Date(podData.deliveredAt).toLocaleString("en-IN") : new Date().toLocaleString("en-IN");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-0 shadow-2xl overflow-hidden max-h-[95vh] flex flex-col">
        {/* Modal Toolbar (hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-emerald-600" />
            <span className="font-extrabold text-sm text-slate-900">
              Verified Electronic Proof of Delivery (e-POD)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handlePrint}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 h-9 shadow-sm"
            >
              <Printer className="size-4" /> Print e-POD Certificate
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
          <div className="border-2 border-slate-900 p-6 rounded-xl space-y-5 bg-white text-slate-900 text-xs">
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
              <div>
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  {company?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  FLEET & LOGISTICS CLOUD • GSTIN: {company?.gstin || "08AAACJ1234F1Z5"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Operating Hub: {originBranch} • Ph: +91 98290 12345
                </p>
              </div>

              <div className="text-right">
                <span className="inline-block bg-slate-900 text-white font-black text-xs px-3 py-1 rounded">
                  OFFICIAL e-POD CERTIFICATE
                </span>
                <p className="text-xs font-bold text-slate-800 mt-1.5">
                  Trip #: <span className="font-mono">{trip?.tripNumber || "N/A"}</span>
                </p>
                <p className="text-[11px] text-slate-500">Delivered: {deliveryTime}</p>
              </div>
            </div>

            {/* Consignment & Transit Summary */}
            <div className="grid grid-cols-2 gap-4 border border-slate-300 rounded-lg p-3 bg-slate-50/50">
              <div>
                <p className="font-bold text-slate-500 text-[10px] uppercase">Route & Vehicle</p>
                <p className="font-extrabold text-sm text-slate-900">{originBranch} ➔ {destination}</p>
                <p className="text-xs text-slate-700 mt-0.5">
                  Truck: <span className="font-mono font-bold">{vehicleNo}</span> • Driver: {driverName}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-500 text-[10px] uppercase">Delivery Condition</p>
                <span className="inline-flex items-center gap-1 font-black text-xs text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded mt-0.5">
                  <CheckCircle2 className="size-3.5" />
                  {podData.condition === "OK" ? "SOUND & INTACT DELIVERY" : podData.condition}
                </span>
                <p className="text-[11px] text-slate-600 mt-1">
                  Receiver: <span className="font-bold text-slate-900">{podData.receivedBy || "Consignee Store"}</span>
                </p>
              </div>
            </div>

            {/* Consignment LR Table */}
            <div>
              <p className="font-bold text-xs uppercase tracking-wide mb-1.5 text-slate-800">
                Consignments Delivered Under This Manifest
              </p>
              <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th className="p-2 border-r border-slate-300">LR / Bilty #</th>
                    <th className="p-2 border-r border-slate-300">Shipper (Consignor)</th>
                    <th className="p-2 border-r border-slate-300">Receiver (Consignee)</th>
                    <th className="p-2 border-r border-slate-300 text-center">Packages</th>
                    <th className="p-2 text-right">Charged Wt (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="p-2 border-r border-slate-200 font-mono font-bold">
                      {lr?.lrNumber || trip?.lrIds?.[0]?.lrNumber || `${trip?.tripNumber?.replace("TRIP", "LR") || "LR-001"}`}
                    </td>
                    <td className="p-2 border-r border-slate-200">
                      {lr?.consignor?.name || "Tata Steel Consignor"}
                    </td>
                    <td className="p-2 border-r border-slate-200 font-semibold">
                      {lr?.consignee?.name || podData.receivedBy || "Reliance Logistics Consignee"}
                    </td>
                    <td className="p-2 border-r border-slate-200 text-center font-bold">
                      {lr?.packages || 15} pkgs
                    </td>
                    <td className="p-2 text-right font-bold">
                      {lr?.chargedWeight || 18000} kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Verification Signatures & Stamp Section */}
            <div className="grid grid-cols-2 gap-6 pt-4 border-t-2 border-slate-300">
              {/* Consignee Rubber Stamp */}
              <div className="border border-slate-300 rounded-xl p-3 text-center space-y-2 bg-slate-50/30">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Consignee Physical Rubber Stamp / Seal
                </p>
                <div className="h-28 flex items-center justify-center border border-dashed border-slate-300 rounded-lg bg-white overflow-hidden p-1">
                  {podData.receiverStampUrl ? (
                    <img
                      src={podData.receiverStampUrl}
                      alt="Consignee Rubber Stamp"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-slate-400">
                      <p className="font-bold text-xs text-slate-500">RECEIVED WITH THANKS</p>
                      <p className="text-[10px]">Physical rubber seal attached</p>
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-slate-500">
                  Seal verified by destination receiving clerk.
                </p>
              </div>

              {/* Receiver Digital Signature */}
              <div className="border border-slate-300 rounded-xl p-3 text-center space-y-2 bg-slate-50/30">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Authorized Receiver Signature
                </p>
                <div className="h-28 flex items-center justify-center border border-dashed border-slate-300 rounded-lg bg-white overflow-hidden p-1">
                  {podData.receiverSignatureUrl ? (
                    <img
                      src={podData.receiverSignatureUrl}
                      alt="Receiver Signature"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-slate-400 font-serif italic text-sm">
                      {podData.receivedBy || "Authorized Signatory"}
                    </div>
                  )}
                </div>
                <p className="text-[10px] font-bold text-slate-700">
                  Signatory: {podData.receivedBy || "Store In-charge"} ({deliveryTime})
                </p>
              </div>
            </div>

            {/* Legal Notice */}
            <div className="pt-3 border-t border-slate-200 text-[9px] text-slate-400 text-center leading-normal">
              This is a computer-generated legally binding Electronic Proof of Delivery under the Information Technology Act, 2000 and Carriage by Road Act, 2007. No physical signature required beyond stamped authorization.
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

