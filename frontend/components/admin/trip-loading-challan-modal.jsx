"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, Loader2 } from "lucide-react";

export function TripLoadingChallanModal({
  open,
  onOpenChange,
  printTripData,
  companyName,
  downloadingManifestPdf,
  onDownloadPdf,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto print:p-0 print:border-none print:shadow-none">
        <div className="flex justify-between items-center mb-4 print:hidden">
          <span className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Printer className="size-5 text-indigo-600" />
            Print Loading Challan / Truck Manifest
          </span>
          <div className="flex items-center gap-2">
            <Button
              onClick={onDownloadPdf}
              disabled={downloadingManifestPdf || !printTripData}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 shadow-sm"
            >
              {downloadingManifestPdf ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              {downloadingManifestPdf ? "Generating PDF..." : "Download PDF (A4)"}
            </Button>
            <Button
              variant="outline"
              onClick={() => window.print()}
              className="rounded-xl border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 hover:bg-slate-50"
            >
              <Printer className="size-3.5 text-slate-500" /> Print
            </Button>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-bold"
            >
              Close
            </Button>
          </div>
        </div>

        {printTripData && (
          <div
            id="printable-trip-manifest-container"
            className="border border-slate-300 rounded-lg p-6 bg-white text-slate-900 font-sans print:border-none print:p-0 space-y-4"
          >
            {/* Header */}
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <h1 className="text-xl font-black uppercase tracking-wide">
                {companyName || "TRANSPORT MANAGEMENT SYSTEM"}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                FLEET DISPATCH MANIFEST & TRUCK LOADING SHEET
              </p>
              <div className="flex justify-between items-center text-xs mt-3 pt-2 border-t border-slate-200 font-mono">
                <span>
                  <strong>MANIFEST #:</strong> {printTripData.tripNumber}
                </span>
                <span>
                  <strong>DATE:</strong> {new Date(printTripData.tripDate).toLocaleDateString()}
                </span>
                <span>
                  <strong>ORIGIN HUB:</strong> {printTripData.originBranchId?.name}
                </span>
              </div>
            </div>

            {/* Truck & Driver Info Grid */}
            <div className="grid grid-cols-2 gap-4 border border-slate-300 p-3 rounded text-xs">
              <div>
                <p>
                  <strong>VEHICLE #:</strong>{" "}
                  <span className="font-mono font-bold text-sm">
                    {printTripData.vehicleNumber}
                  </span>
                </p>
                <p>
                  <strong>BODY TYPE:</strong> {printTripData.vehicleType}
                </p>
                <p>
                  <strong>DESTINATION CITY:</strong> {printTripData.destinationCity}
                </p>
              </div>
              <div>
                <p>
                  <strong>DRIVER:</strong> {printTripData.driver?.name}
                </p>
                <p>
                  <strong>PHONE:</strong> {printTripData.driver?.phone || "N/A"}
                </p>
                <p>
                  <strong>LICENSE #:</strong> {printTripData.driver?.licenseNumber || "N/A"}
                </p>
              </div>
            </div>

            {/* Consignments Table */}
            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 font-bold">
                  <th className="p-2 border-r border-slate-300 w-8 text-center">#</th>
                  <th className="p-2 border-r border-slate-300">LR #</th>
                  <th className="p-2 border-r border-slate-300">Consignor (Sender)</th>
                  <th className="p-2 border-r border-slate-300">Consignee (Receiver)</th>
                  <th className="p-2 border-r border-slate-300 text-center">Pkgs</th>
                  <th className="p-2 border-r border-slate-300 text-right">Weight (kg)</th>
                  <th className="p-2 text-right">Freight (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {printTripData.lrIds?.map((lr, idx) => (
                  <tr key={lr._id}>
                    <td className="p-2 border-r border-slate-300 text-center">{idx + 1}</td>
                    <td className="p-2 border-r border-slate-300 font-mono font-bold">
                      {lr.lrNumber}
                    </td>
                    <td className="p-2 border-r border-slate-300">{lr.consignor?.name}</td>
                    <td className="p-2 border-r border-slate-300">
                      {lr.consignee?.name} ({lr.destinationCity})
                    </td>
                    <td className="p-2 border-r border-slate-300 text-center">
                      {lr.totalPackages}
                    </td>
                    <td className="p-2 border-r border-slate-300 text-right font-mono">
                      {(lr.totalChargedWeightKg || lr.totalActualWeightKg || 0).toLocaleString()}
                    </td>
                    <td className="p-2 text-right font-mono font-bold">
                      ₹{(lr.freightBreakup?.netTotal || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 font-bold border-t-2 border-slate-400">
                  <td colSpan={4} className="p-2 text-right">
                    MANIFEST TOTAL:
                  </td>
                  <td className="p-2 text-center border-r border-slate-300">
                    {printTripData.totalPackages} pkgs
                  </td>
                  <td className="p-2 text-right font-mono border-r border-slate-300">
                    {(printTripData.totalWeightKg || 0).toLocaleString()} kg
                  </td>
                  <td className="p-2 text-right font-mono text-blue-800">
                    ₹
                    {printTripData.lrIds
                      ?.reduce((sum, lr) => sum + (lr.freightBreakup?.netTotal || 0), 0)
                      .toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Advance & Driver Acknowledgment */}
            <div className="grid grid-cols-2 gap-4 border border-slate-300 p-3 rounded text-xs mt-4">
              <div>
                <p>
                  <strong>CASH ADVANCE TO DRIVER:</strong> ₹
                  {(printTripData.advanceToDriver || 0).toLocaleString()}
                </p>
                <p>
                  <strong>DIESEL / FUEL ADVANCE:</strong> ₹
                  {(printTripData.fuelAdvance || 0).toLocaleString()}
                </p>
                <p>
                  <strong>START ODOMETER:</strong> {printTripData.odometerStart || 0} km
                </p>
              </div>
              <div className="text-[11px] text-slate-600">
                <p>
                  I hereby acknowledge receipt of the above listed consignments in good sound
                  condition for delivery to the designated destinations.
                </p>
              </div>
            </div>

            {/* Signatures */}
            <div className="grid grid-cols-2 gap-8 pt-8 text-xs font-bold text-center">
              <div>
                <div className="border-t border-slate-400 pt-1">
                  Signature of Driver / Transporter
                </div>
              </div>
              <div>
                <div className="border-t border-slate-400 pt-1">
                  Authorized Branch Dispatcher Signature
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

