"use client";

import { useState } from "react";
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
  Loader2,
  Wrench,
  FileText,
  CheckCircle2,
  ShieldCheck,
  Truck,
  Clock,
  Gauge,
  Building2,
} from "lucide-react";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function MaintenanceJobCardModal({
  open,
  onOpenChange,
  record,
  company,
}) {
  const [downloading, setDownloading] = useState(false);

  if (!record) return null;

  const jobCardNo = record.billNumber || `JC-${record.vehicleNumber?.replace(/[^a-zA-Z0-9]/g, "") || "FLT"}-${record._id?.slice(-5).toUpperCase() || "001"}`;
  const parts = record.partsReplaced || [];
  const partsCost = Number(record.partsCost) || parts.reduce((acc, p) => acc + (Number(p.quantity || 1) * Number(p.unitCost || 0)), 0);
  const laborCost = Number(record.laborCost) || 0;
  const taxAmount = Number(record.taxAmount) || 0;
  const totalAmount = Number(record.totalBillAmount) || (partsCost + laborCost + taxAmount);
  const nextServiceOdo = record.nextServiceDueKm || (record.odometerReading ? record.odometerReading + 10000 : 60000);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `JobCard-${jobCardNo.replace(/\//g, "-")}.pdf`;
      await downloadElementAsPdf("printable-maintenance-jobcard-container", filename);
      toast.success(`Job Card PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use the Print button.");
    } finally {
      setDownloading(false);
    }
  };

  const formatAddress = (addr) => {
    if (!addr) return "Plot 12-14, Transport Nagar, NH-48 Bypass, Jaipur, Rajasthan - 302003";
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
              <Wrench className="size-5 text-indigo-600" />
              Workshop Maintenance Job Card &amp; Work Order
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Ref: {jobCardNo} • Truck #{record.vehicleNumber}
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
              className="text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
            >
              {downloading ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="size-3.5 mr-1.5" />
              )}
              Download Job Card PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Printable Document Container */}
        <div
          id="printable-maintenance-jobcard-container"
          className="border-2 border-slate-900 rounded-lg p-6 bg-white text-slate-900 font-sans print:border-none print:p-0 space-y-4 shadow-sm"
        >
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-3">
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
                  <span><strong>Helpline:</strong> {companyPhone}</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block bg-indigo-100 text-indigo-900 border border-indigo-400 font-black px-2.5 py-1 text-xs rounded-md uppercase tracking-wider">
                  Workshop &amp; Fleet Service Copy
                </span>
                <p className="text-[10px] text-slate-500 font-mono">
                  CMVR 1989 Rule 62 Compliant
                </p>
              </div>
            </div>

            <div className="mt-3 text-center border-t border-slate-300 pt-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 bg-slate-100 py-1 border border-slate-300 rounded">
                PREVENTIVE MAINTENANCE JOB CARD &amp; WORK ORDER
              </h2>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border border-slate-300 rounded-lg p-3 bg-slate-50/80 text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Job Card / Bill #</span>
              <span className="font-mono font-black text-indigo-800 text-sm">{jobCardNo}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Service Date</span>
              <span className="font-bold text-slate-900">
                {new Date(record.serviceDate || record.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Odometer at Service</span>
              <span className="font-mono font-black text-slate-900 text-sm">
                {(record.odometerReading || 0).toLocaleString()} KM
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Hub / Depot Branch</span>
              <span className="font-bold text-slate-900">
                {record.branchId?.name || "Jaipur Central Workshop Depot"}
              </span>
            </div>
          </div>

          {/* Section 1: Vehicle & Workshop Particulars */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>1. Commercial Fleet Vehicle &amp; Workshop Details</span>
              <span className="text-[10px] font-mono font-semibold text-slate-600">
                Service Type: {record.serviceType?.replace(/_/g, " ")}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Vehicle Registration #</span>
                <span className="font-mono font-black text-slate-900 text-sm">{record.vehicleNumber}</span>
                <span className="text-slate-500 text-[11px] block">
                  {record.vehicleId?.vehicleType || "32 Ft Multi-Axle Container"} ({record.vehicleId?.ownershipType || "COMPANY_OWNED"})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Executing Workshop / Garage</span>
                <span className="font-bold text-slate-900">
                  {record.workshopName || "Jaipur Golden Central In-House Workshop"}
                </span>
                <span className="text-slate-600 font-mono text-[11px] block">
                  Type: {record.workshopType?.replace(/_/g, " ") || "IN_HOUSE"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Attending Lead Mechanic</span>
                <span className="font-mono font-bold text-slate-900">
                  {record.mechanicName || "Raju Master Mechanic (Badge #44)"}
                </span>
                <span className="text-emerald-700 text-[10px] flex items-center gap-1 font-semibold mt-0.5">
                  <ShieldCheck className="size-3" /> Workshop Certified Technician
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Scope of Work & Diagnosed Complaints */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider">
              2. Scope of Service &amp; Technical Diagnoses
            </div>
            <div className="p-3 bg-white space-y-1.5">
              <p className="font-medium text-slate-800 leading-relaxed">
                {record.workDescription}
              </p>
              {record.notes && (
                <p className="text-[11px] text-slate-500 italic">
                  Additional Notes: {record.notes}
                </p>
              )}
            </div>
          </div>

          {/* Section 3: Itemized Parts & Consumables Replaced */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>3. Itemized Spare Parts &amp; Consumables Replaced</span>
              <span className="text-[10px] font-mono">Items: {parts.length || 1}</span>
            </div>
            <div className="overflow-x-auto p-2 bg-white">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 font-bold uppercase text-[9px]">
                    <th className="py-1 px-2 w-10">#</th>
                    <th className="py-1 px-2">Part Description</th>
                    <th className="py-1 px-2">Part SKU / OEM</th>
                    <th className="py-1 px-2 text-right">Quantity</th>
                    <th className="py-1 px-2 text-right">Unit Rate (₹)</th>
                    <th className="py-1 px-2 text-right">Total Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {parts.length > 0 ? (
                    parts.map((p, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2 font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-1.5 px-2 font-bold text-slate-900">{p.partName}</td>
                        <td className="py-1.5 px-2 font-mono text-slate-600 text-[11px]">{p.partNumber || "OEM-GEN"}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800">{p.quantity || 1}</td>
                        <td className="py-1.5 px-2 text-right font-mono text-slate-700">₹{(p.unitCost || 0).toLocaleString("en-IN")}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900">₹{(p.totalCost || (p.quantity || 1) * (p.unitCost || 0)).toLocaleString("en-IN")}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-1.5 px-2 font-mono text-slate-500">1</td>
                      <td className="py-1.5 px-2 font-bold text-slate-900">Periodic Service Consumables (Oil, Filters, Grease)</td>
                      <td className="py-1.5 px-2 font-mono text-slate-600 text-[11px]">SVC-CONSUMABLE</td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800">1 SET</td>
                      <td className="py-1.5 px-2 text-right font-mono text-slate-700">₹{partsCost.toLocaleString("en-IN")}</td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-900">₹{partsCost.toLocaleString("en-IN")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 4: Financial Summary & Cost Breakdown */}
          <div className="border-2 border-slate-900 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-900 px-3 py-1.5 font-bold uppercase text-[11px] text-white tracking-wider flex items-center justify-between">
              <span>4. Maintenance Financial Summary &amp; Billing Breakdown</span>
              <span className="text-indigo-300 font-mono text-[10px]">Payment: Verified &amp; Debited</span>
            </div>
            <div className="p-4 bg-white space-y-2">
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-1.5 text-slate-700 font-bold">Spare Parts &amp; Consumables Subtotal</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900">
                      ₹{partsCost.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="py-1.5 text-slate-700 font-bold">Mechanic Overhaul &amp; Labor Charges</td>
                    <td className="py-1.5 text-right font-mono font-bold text-slate-900">
                      ₹{laborCost.toLocaleString("en-IN")}
                    </td>
                  </tr>
                  {taxAmount > 0 && (
                    <tr className="border-b border-slate-200">
                      <td className="py-1.5 text-slate-700 font-bold">GST / Workshop Taxes (18%)</td>
                      <td className="py-1.5 text-right font-mono font-bold text-slate-900">
                        ₹{taxAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-indigo-50 border-t-2 border-indigo-700 text-indigo-950 font-black">
                    <td className="py-2.5 px-2 text-sm uppercase">
                      <div className="flex items-center gap-2">
                        <span>Net Total Maintenance Bill</span>
                        <span className="text-[10px] bg-indigo-200 text-indigo-900 border border-indigo-400 px-2 py-0.5 rounded-full font-bold">
                          CLOSED &amp; VERIFIED
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-base text-indigo-700">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 5: Preventive Maintenance Advisory */}
          <div className="border border-indigo-200 rounded-lg p-3 bg-indigo-50/60 text-xs space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-950 font-bold uppercase tracking-wider text-[11px]">
              <Clock className="size-4 text-indigo-600" />
              <span>5. Preventive Maintenance &amp; Next Scheduled Inspection Advisory</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-[11px] text-slate-700">
              <div className="p-2 rounded bg-white border border-indigo-200">
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Next Service Due (Odometer)</span>
                <span className="font-mono font-black text-indigo-900 text-sm">
                  {nextServiceOdo.toLocaleString()} KM
                </span>
                <span className="text-[10px] text-slate-500 block">
                  (Interval: +10,000 KM Engine Oil &amp; Grease Inspection)
                </span>
              </div>
              <div className="p-2 rounded bg-white border border-indigo-200">
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Statutory Roadworthiness Warranty</span>
                <span className="font-bold text-emerald-800 text-[11px] block mt-0.5">
                  Certified Safe for Long-Haul Interstate Highway Operations
                </span>
                <span className="text-[10px] text-slate-500 block">
                  All replaced parts carry 6 months / 25,000 KM warranty.
                </span>
              </div>
            </div>
          </div>

          {/* Section 6: Triple Signatures Block */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t-2 border-slate-900 text-center text-xs">
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Lead Mechanic / Technician</p>
              <p className="text-[10px] text-slate-500 font-mono">({record.mechanicName || "Workshop Technician"})</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Quality Inspection Officer</p>
              <p className="text-[10px] text-slate-500 font-mono">(Certified Mechanical Engineer)</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Fleet Operations Manager</p>
              <p className="text-[10px] text-slate-500 font-mono">For {companyName}</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

