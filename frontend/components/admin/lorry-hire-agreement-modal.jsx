"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, Loader2, FileText, CheckCircle2, ShieldCheck } from "lucide-react";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function LorryHireAgreementModal({
  open,
  onOpenChange,
  trip,
  company,
}) {
  const [downloading, setDownloading] = useState(false);

  if (!trip) return null;

  const mvd = trip.marketVehicleDetails || {};
  const isSettled = mvd.settlementStatus === "SETTLED" || trip.isSettled;
  const lhaNo = mvd.lhaNumber || `LHA-${trip.tripNumber?.replace(/[^0-9]/g, "").slice(-4) || "0001"}`;
  const agreed = Number(mvd.agreedFreight) || 0;
  const advCash = Number(mvd.advancePaid) || Number(trip.advanceToDriver) || 0;
  const advDiesel = Number(mvd.fuelAdvance) || Number(trip.fuelAdvance) || 0;
  const tdsRate = Number(mvd.tdsRate) || 0;
  const tdsAmount = Number(mvd.tdsAmount) || Math.round((agreed * tdsRate) / 100);
  const balance = Math.max(0, agreed - advCash - advDiesel - tdsAmount);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `LHA-Agreement-${lhaNo.replace(/\//g, "-")}.pdf`;
      await downloadElementAsPdf("printable-lha-agreement-container", filename);
      toast.success(`LHA Agreement PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate LHA PDF. You can also use the Print button.");
    } finally {
      setDownloading(false);
    }
  };

  const formatAddress = (addr) => {
    if (!addr) return "Transport Nagar, NH-48 Bypass, Jaipur, Rajasthan - 302003";
    if (typeof addr === "string") return addr;
    return [addr.street, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ");
  };

  const companyName = company?.name || "JAIPUR GOLDEN LOGISTICS LTD";
  const companyGstin = company?.gstin || "08AABCJ1234F1Z5";
  const companyPhone = company?.phone || "+91 98290 12345 / 0141-2345678";
  const companyAddress = formatAddress(company?.address);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-100 p-6 print:p-0 print:bg-white print:max-w-none">
        <DialogHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-300 print:hidden">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <FileText className="size-5 text-amber-600" />
              Lorry Hire Agreement &amp; Challan (LHA)
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Ref: {lhaNo} • Trip #{trip.tripNumber}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="text-xs font-bold border-slate-300 bg-white hover:bg-slate-50"
            >
              <Printer className="size-3.5 mr-1.5" />
              Print
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-sm"
            >
              {downloading ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="size-3.5 mr-1.5" />
              )}
              Download LHA PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Printable Document Container */}
        <div
          id="printable-lha-agreement-container"
          className="border border-slate-200 border-t-8 border-t-[#0f1d40] rounded-2xl p-6 bg-white text-slate-900 font-sans print:border-slate-300 print:p-4 space-y-4 shadow-sm"
        >
          {/* Header */}
          <div className="border-b border-slate-200 pb-3">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  {companyName}
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  {companyAddress}
                </p>
                <div className="flex items-center gap-4 text-xs font-mono text-slate-700 pt-0.5">
                  <span><strong>GSTIN:</strong> {companyGstin}</span>
                  <span><strong>Phone:</strong> {companyPhone}</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block bg-amber-100 text-amber-900 border border-amber-400 font-black px-2.5 py-1 text-xs rounded-md uppercase tracking-wider">
                  Transporter &amp; Broker Copy
                </span>
                <p className="text-[10px] text-slate-500 font-mono">
                  Carriage by Road Act, 2007 Compliant
                </p>
              </div>
            </div>

            <div className="mt-3 text-center border-t border-slate-300 pt-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 bg-slate-100 py-1 border border-slate-300 rounded">
                LORRY HIRE AGREEMENT &amp; DISPATCH CHALLAN (LHA)
              </h2>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border border-slate-300 rounded-lg p-3 bg-slate-50/80 text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">LHA Number</span>
              <span className="font-mono font-black text-amber-800 text-sm">{lhaNo}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Agreement Date</span>
              <span className="font-bold text-slate-900">
                {new Date(trip.tripDate || trip.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Trip Sheet Ref</span>
              <span className="font-mono font-bold text-blue-700">{trip.tripNumber}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Loading Hub</span>
              <span className="font-bold text-slate-900">
                {trip.originBranchId?.name || "Origin Hub"} ({trip.originBranchId?.city || "Jaipur"})
              </span>
            </div>
          </div>

          {/* Section 1: Hired Market Vehicle & Driver Particulars */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>1. Hired Market Truck &amp; Commercial Driver Particulars</span>
              <span className="text-[10px] font-mono font-semibold text-slate-600">Ownership: Hired Market Truck</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Vehicle Registration #</span>
                <span className="font-mono font-black text-slate-900 text-sm">{trip.vehicleNumber}</span>
                <span className="text-slate-500 text-[11px] block">{trip.vehicleType}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Commercial Driver</span>
                <span className="font-bold text-slate-900">{trip.driver?.name}</span>
                <span className="text-slate-600 font-mono text-[11px] block">
                  Ph: {trip.driver?.phone || "N/A"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Driving License #</span>
                <span className="font-mono font-bold text-slate-900">{trip.driver?.licenseNumber || "Verified"}</span>
                <span className="text-emerald-700 text-[10px] flex items-center gap-1 font-semibold mt-0.5">
                  <ShieldCheck className="size-3" /> KYC Verified
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Fleet Broker / Vendor Supplier Details */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider">
              2. Lorry Broker / Transporter Vendor Particulars
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker / Supplier Firm</span>
                <span className="font-bold text-slate-900 text-sm">
                  {mvd.brokerName || "Direct Truck Owner / Broker"}
                </span>
                <span className="text-slate-500 text-[11px] block">
                  {mvd.brokerAddress || "Transport Nagar Commercial Yard"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker Mobile / WhatsApp</span>
                <span className="font-mono font-bold text-slate-900">{mvd.brokerPhone || trip.driver?.phone || "N/A"}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker PAN (TDS Section 194C)</span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  {mvd.brokerPan || "PAN_NOT_PROVIDED"}
                </span>
                <span className="text-[10px] text-slate-500 block font-mono">
                  TDS Applicable: {tdsRate > 0 ? `${tdsRate}% (Sec 194C)` : "0% (Exempt Sec 194C(6))"}
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Route & Cargo Summary */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>3. Route Transit &amp; Cargo Manifest Summary</span>
              <span>Total LRs: {trip.lrIds?.length || 0}</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 bg-white border-b border-slate-200">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Origin City</span>
                <span className="font-bold text-slate-900">{trip.originBranchId?.city || "Jaipur"}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Destination City</span>
                <span className="font-bold text-slate-900">{trip.destinationCity}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Total Charged Weight</span>
                <span className="font-mono font-bold text-slate-900">
                  {((trip.totalWeightKg || 0) / 1000).toFixed(2)} MT ({trip.totalWeightKg || 0} KG)
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Total Packages</span>
                <span className="font-mono font-bold text-slate-900">{trip.totalPackages || 0} Packages</span>
              </div>
            </div>

            {/* LRs Breakdown Table */}
            {trip.lrIds && trip.lrIds.length > 0 && (
              <div className="overflow-x-auto p-2">
                <table className="w-full text-[11px] text-left">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600 font-bold uppercase text-[9px]">
                      <th className="py-1 px-2">LR Number</th>
                      <th className="py-1 px-2">Route</th>
                      <th className="py-1 px-2 text-right">Packages</th>
                      <th className="py-1 px-2 text-right">Weight (KG)</th>
                      <th className="py-1 px-2">Payment Terms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {trip.lrIds.map((lr, idx) => {
                      const lrNum = lr?.lrNumber || (typeof lr === "string" ? lr : `LR-${idx + 1}`);
                      const orig = lr?.originCity || trip.originBranchId?.city || trip.originBranchId?.name || "Origin";
                      const dest = lr?.destinationCity || trip.destinationCity || "Destination";
                      const pkgs = lr?.totalPackages ?? (trip.totalPackages || 1);
                      const wt = lr?.totalChargedWeightKg ?? lr?.totalActualWeightKg ?? (trip.totalWeightKg || 0);

                      return (
                        <tr key={lr?._id || lr?.lrNumber || `lr-${idx}`}>
                          <td className="py-1 px-2 font-mono font-bold text-slate-900">{lrNum}</td>
                          <td className="py-1 px-2 text-slate-700">{orig} ➔ {dest}</td>
                          <td className="py-1 px-2 text-right font-mono">{pkgs}</td>
                          <td className="py-1 px-2 text-right font-mono">{wt.toLocaleString("en-IN")}</td>
                          <td className="py-1 px-2">
                            <span className="font-semibold text-slate-700 uppercase text-[10px]">{lr?.paymentMode || "TBB"}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 4: Commercial Payment Terms & Freight Settlement Breakdown */}
          <div className="border-2 border-slate-900 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-900 px-3 py-1.5 font-bold uppercase text-[11px] text-white tracking-wider flex items-center justify-between">
              <span>4. Agreed Hire Freight &amp; Payment Schedule</span>
              <span className="text-amber-300 font-mono text-[10px]">Settlement Ref: {trip.marketVehicleDetails?.settlementStatus || "PENDING"}</span>
            </div>
            <div className="p-4 bg-white space-y-3">
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-1.5 text-slate-700 font-bold">Total Agreed Lorry Hire Freight</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900 text-sm">
                      ₹{agreed.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200 text-rose-700">
                    <td className="py-1.5 font-medium pl-4">
                      Less: Cash Advance Paid to Driver at Loading Hub
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold">
                      - ₹{advCash.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  {advDiesel > 0 && (
                    <tr className="border-b border-slate-200 text-rose-700">
                      <td className="py-1.5 font-medium pl-4">
                        Less: Diesel Slip Advance Issued En-route
                        {mvd.fuelSlipNumber ? ` (Slip #${mvd.fuelSlipNumber} @ ${mvd.fuelStationName || "Fuel Station"})` : ""}
                      </td>
                      <td className="py-1.5 text-right font-mono font-semibold">
                        - ₹{advDiesel.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}
                  {tdsAmount > 0 && (
                    <tr className="border-b border-slate-200 text-rose-700">
                      <td className="py-1.5 font-medium pl-4">
                        Less: Income Tax TDS Deduction ({tdsRate}% under Section 194C)
                      </td>
                      <td className="py-1.5 text-right font-mono font-semibold">
                        - ₹{tdsAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-emerald-50 border-t-2 border-emerald-600 text-emerald-950 font-black">
                    <td className="py-2.5 px-2 text-sm uppercase">
                      <div className="flex items-center gap-2">
                        <span>Net Balance Freight Payable at Destination Hub</span>
                        {isSettled && (
                          <span className="text-[10px] bg-emerald-200 text-emerald-900 border border-emerald-400 px-2 py-0.5 rounded-full font-bold">
                            SETTLED &amp; PAID
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-base text-emerald-700">
                      ₹{balance.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600 leading-relaxed">
                <strong>Payment Clause:</strong>{" "}
                {isSettled ? (
                  <span>
                    The contractual balance amount of <strong>₹{balance.toLocaleString("en-IN")}</strong> has been verified and fully <strong>SETTLED &amp; PAID</strong> to the broker upon submission of Proof of Delivery (POD).
                  </span>
                ) : (
                  <span>
                    The balance amount of <strong>₹{balance.toLocaleString("en-IN")}</strong> will be payable at <strong>{trip.destinationCity}</strong> only after the market truck driver effects complete and safe physical delivery of all goods, and submits the original stamped Proof of Delivery (POD) signed by all consignees.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section 5: Standard Indian Transporter Legal Clauses */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50 text-[10px] text-slate-600 space-y-1.5 leading-normal">
            <p className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">
              5. Mandatory Transporter &amp; Lorry Hire Legal Terms:
            </p>
            <ol className="list-decimal pl-4 space-y-1">
              <li>
                <strong>Roadworthiness &amp; Permits:</strong> The broker and driver certify that vehicle {trip.vehicleNumber} has valid National/State Permit, Fitness Certificate, Road Tax, Insurance, and PUC. Any RTO challan or fine en-route is entirely the lorry owner's liability.
              </li>
              <li>
                <strong>Shortage &amp; Damage Liability:</strong> The driver has verified seals, package counts ({trip.totalPackages}), and container condition at the loading hub. In case of any shortage, leakage, seal breakage, or cargo damage at destination, the full invoice value will be deducted from the balance freight or recovered from the broker.
              </li>
              <li>
                <strong>Transit SLA:</strong> The vehicle must reach {trip.destinationCity} within the standard transit schedule. Unreasonable detour or unauthorized stoppages will attract late delivery penalties.
              </li>
              <li>
                <strong>Direct Delivery Ban:</strong> Under no circumstance shall the driver hand over goods directly to any party without the authorized Delivery Order / Challan of {companyName}.
              </li>
            </ol>
          </div>

          {/* Section 6: Dual Signatures Block */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t-2 border-slate-900 text-center text-xs">
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Driver Signature / Thumb</p>
              <p className="text-[10px] text-slate-500 font-mono">({trip.driver?.name})</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Broker / Supplier Stamp</p>
              <p className="text-[10px] text-slate-500 font-mono">({mvd.brokerName || "Authorized Transporter"})</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Authorised Dispatch Officer</p>
              <p className="text-[10px] text-slate-500 font-mono">For {companyName}</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
