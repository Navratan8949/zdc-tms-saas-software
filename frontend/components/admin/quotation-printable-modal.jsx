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
  FileText,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Calendar,
  Clock,
  MapPin,
  Phone,
  Mail,
  DollarSign,
} from "lucide-react";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function QuotationPrintableModal({
  open,
  onOpenChange,
  quotation,
  company,
}) {
  const [downloading, setDownloading] = useState(false);

  if (!quotation) return null;

  const comp = company || quotation.companyId || {};
  const cust = quotation.customerDetails || {};
  const terms = quotation.commercialTerms || {};
  const isTender = Boolean(quotation.isTender);
  const tender = quotation.tenderDetails || {};

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const fileName = `Quotation_${quotation.quotationNumber.replace(/[\/\\]/g, "_")}.pdf`;
      await downloadElementAsPdf("quotation-proposal-printable", fileName);
      toast.success("Quotation proposal PDF downloaded successfully!");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-100 p-4 sm:p-6 text-slate-900 border border-slate-300">
        <DialogHeader className="flex flex-row items-center justify-between border-b pb-3 border-slate-200">
          <DialogTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
            <FileText className="size-4 text-blue-600" />
            Freight Quotation &amp; Commercial Proposal Preview
          </DialogTitle>
          <div className="flex items-center gap-2 pr-6">
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="h-8 rounded-lg text-xs font-bold gap-1 bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Printer className="size-3.5" />
              <span>Print</span>
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="h-8 rounded-lg text-xs font-bold gap-1 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
              {downloading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              <span>Download A4 PDF</span>
            </Button>
          </div>
        </DialogHeader>

        {/* Printable Proposal Document */}
        <div
          id="quotation-proposal-printable"
          className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 border-t-8 border-t-[#0f1d40] space-y-5 text-slate-900 max-w-3xl mx-auto print:shadow-none print:border-slate-300"
          style={{ minHeight: "1000px" }}
        >
          {/* Header & Letterhead */}
          <div className="flex flex-col sm:flex-row justify-between items-start border-b border-slate-200 pb-4 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-lg bg-slate-900 text-white font-black text-sm">
                  TMS
                </div>
                <div>
                  <h1 className="text-xl font-black uppercase text-slate-900 tracking-tight">
                    {comp.name || comp.legalName || "Jaipur Golden Logistics Ltd"}
                  </h1>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Fleet Owners, Heavy Containerized Transporters &amp; Logistics Contractors
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 max-w-sm pt-1">
                {comp.address?.street || "Transport Nagar Highway Hub"}, {comp.address?.city || "Jaipur"},{" "}
                {comp.address?.state || "Rajasthan"} {comp.address?.pincode ? `- ${comp.address.pincode}` : ""}
              </p>
              <p className="text-[11px] text-slate-600 font-mono">
                Phone: {comp.phone || "9829012345"} • Email: {comp.email || "support@transport.com"}
              </p>
              <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-500 pt-0.5">
                <span>GSTIN: <strong className="text-slate-800">{comp.gstin || "08AABFS1234F1Z1"}</strong></span>
                <span>•</span>
                <span>PAN: <strong className="text-slate-800">{comp.pan || "AABFS1234F"}</strong></span>
              </div>
            </div>

            <div className="text-right sm:self-start bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1 min-w-[200px]">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                {isTender ? "TENDER BID PROPOSAL" : "FREIGHT RATE QUOTATION"}
              </span>
              <div className="font-mono text-base font-black text-blue-700">
                {quotation.quotationNumber}
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                Date: {new Date(quotation.quotationDate).toLocaleDateString("en-IN")}
              </div>
              <div className="text-[11px] font-bold text-amber-700 font-mono bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Valid Until: {new Date(quotation.validUntil).toLocaleDateString("en-IN")}
              </div>
            </div>
          </div>

          {/* Tender Banner if applicable */}
          {isTender && (
            <div className="rounded-lg bg-purple-50 border border-purple-200 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-purple-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-purple-700" />
                  Official Tender / Contract Bid Particulars
                </span>
                <span className="font-mono text-[10px] font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded">
                  Ref: {tender.tenderRefNumber || "TENDER-2026"}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-purple-950 pt-1">
                <div>
                  <span className="text-purple-600 block text-[10px]">Tender Authority:</span>
                  <strong>{tender.authorityName || "Client Tender Cell"}</strong>
                </div>
                {tender.bidSubmissionDeadline && (
                  <div>
                    <span className="text-purple-600 block text-[10px]">Submission Deadline:</span>
                    <strong>{new Date(tender.bidSubmissionDeadline).toLocaleDateString("en-IN")}</strong>
                  </div>
                )}
                {Number(tender.securityDepositEmd) > 0 && (
                  <div>
                    <span className="text-purple-600 block text-[10px]">EMD Security Deposit:</span>
                    <strong className="font-mono">₹{tender.securityDepositEmd.toLocaleString("en-IN")}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Addressed To (Client Particulars) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              PROPOSAL SUBMITTED TO (PROSPECTIVE CLIENT / SHIPPER):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <h3 className="text-sm font-black text-slate-900">{cust.customerName}</h3>
                <p className="text-slate-600 text-[11px]">
                  Attn: <strong>{cust.contactPerson || "Commercial In-Charge / Logistics Head"}</strong>
                </p>
                <p className="text-slate-600 text-[11px]">
                  {cust.address || "Factory / Corporate Address on File"}
                </p>
              </div>
              <div className="space-y-0.5 font-mono text-[11px] text-slate-700 sm:text-right">
                <p>Phone: <strong className="text-slate-900">{cust.phone || "Not Disclosed"}</strong></p>
                <p>Email: <strong className="text-slate-900">{cust.email || "commercial@client.com"}</strong></p>
                <p>GSTIN: <strong className="text-blue-700">{cust.gstin || "N/A (Unregistered)"}</strong></p>
              </div>
            </div>
          </div>

          {/* Section 2: Route Corridor & Freight Rate Matrix */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase text-slate-800 tracking-wider">
                1. Proposed Transport Lanes &amp; Commercial Rate Schedule
              </span>
              <span className="text-[10px] text-slate-500 font-semibold">
                Rates quoted in INR exclusive of GST unless indicated
              </span>
            </div>

            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-white text-[10px] uppercase font-bold tracking-wider">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Route Corridor</th>
                    <th className="p-2.5">Vehicle Type / Size</th>
                    <th className="p-2.5">Commodity / Goods</th>
                    <th className="p-2.5 text-center">Transit SLA</th>
                    <th className="p-2.5 text-right">Quoted Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {quotation.rateItems?.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      <td className="p-2.5 font-mono font-bold text-slate-500">{idx + 1}</td>
                      <td className="p-2.5 font-bold text-slate-900">
                        {item.originCity} ➔ {item.destinationCity}
                      </td>
                      <td className="p-2.5 text-slate-700 text-[11px]">
                        {item.vehicleType}
                      </td>
                      <td className="p-2.5 text-slate-600 text-[11px]">
                        {item.commodityName || "General Cargo"}
                      </td>
                      <td className="p-2.5 text-center font-mono text-[11px]">
                        {item.transitDaysSla || 2} Days
                      </td>
                      <td className="p-2.5 text-right font-mono font-black text-blue-700 text-sm">
                        ₹{item.baseRate?.toLocaleString("en-IN")}
                        <span className="text-[10px] font-normal text-slate-500 block">
                          {item.billingBasis === "PER_TRIP_FTL"
                            ? "per FTL Trip"
                            : item.billingBasis === "PER_TON"
                            ? "per Ton"
                            : item.billingBasis === "PER_PACKAGE"
                            ? "per Pkg"
                            : item.billingBasis === "PER_QUINTAL"
                            ? "per Quintal"
                            : "per KG"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Commercial Terms & Value-Added Services */}
          <div className="space-y-2">
            <span className="text-xs font-black uppercase text-slate-800 tracking-wider">
              2. Commercial Terms, Demurrage &amp; Statutory GST Conditions
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Terms:</span>
                  <strong className="text-slate-900">
                    {terms.paymentTerms === "CREDIT_30_DAYS"
                      ? "30 Days Net Credit against Invoice"
                      : terms.paymentTerms === "CREDIT_15_DAYS"
                      ? "15 Days Net Credit"
                      : terms.paymentTerms === "CREDIT_45_DAYS"
                      ? "45 Days Net Credit"
                      : terms.paymentTerms === "ADVANCE_50_BALANCE_POD"
                      ? "50% Advance, Balance on e-POD"
                      : "Immediate against verified e-POD"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Loading Labor:</span>
                  <strong>{terms.loadingBy === "SHIPPER" ? "Consignor / Shipper Scope" : "Transporter Scope"}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Unloading Labor:</span>
                  <strong>{terms.unloadingBy === "RECEIVER" ? "Consignee / Receiver Scope" : "Transporter Scope"}</strong>
                </div>
              </div>

              <div className="space-y-1.5 border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Highway Tolls &amp; FASTag:</span>
                  <strong className="text-emerald-700">
                    {terms.tollChargesIncluded ? "Included in Quoted Freight" : "Extra as per FASTag Slips"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">GST Applicability:</span>
                  <strong className="text-blue-700 font-mono">
                    {terms.gstApplicability === "RCM_5PCT"
                      ? "GTA RCM @ 5% (Payable by Service Recipient)"
                      : terms.gstApplicability === "FORWARD_CHARGE_12PCT"
                      ? "Forward Charge @ 12% (ITC Eligible)"
                      : "Exempt"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Demurrage / Detention:</span>
                  <span className="font-mono text-slate-800">
                    24 Hrs Free; then ₹2,000 / day
                  </span>
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded bg-amber-50/70 border border-amber-200 text-[10px] text-amber-900 space-y-1">
              <strong>Special Conditions &amp; Transit Liability:</strong>
              <p>
                {terms.specialTerms ||
                  "Goods transported at Owner's Risk unless carrier risk value is declared. Proper e-Way Bill must accompany the vehicle before highway dispatch."}
              </p>
            </div>
          </div>

          {/* Section 4: Dual Signatures & Acceptance Block */}
          <div className="grid grid-cols-2 gap-8 pt-8 border-t-2 border-slate-900 text-xs">
            <div className="space-y-12">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                ISSUED BY TRANSPORTER:
              </span>
              <div className="border-t border-slate-400 pt-1 text-[11px]">
                <p className="font-bold text-slate-900">For {comp.name || "Jaipur Golden Logistics Ltd"}</p>
                <p className="text-slate-500 text-[10px]">Authorized Commercial Signatory &amp; Stamp</p>
              </div>
            </div>

            <div className="space-y-12 text-right">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                ACCEPTED &amp; CONFIRMED BY CLIENT:
              </span>
              <div className="border-t border-slate-400 pt-1 text-[11px]">
                <p className="font-bold text-slate-900">For {cust.customerName}</p>
                <p className="text-slate-500 text-[10px]">Authorized Signatory Stamp &amp; Date</p>
              </div>
            </div>
          </div>

          {/* Footer Clause */}
          <div className="text-center text-[9px] text-slate-400 border-t border-slate-100 pt-2 font-mono">
            Document generated via Antigravity Goods Transport TMS • ISO 9001:2015 Compliant Logistics Workflow
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

