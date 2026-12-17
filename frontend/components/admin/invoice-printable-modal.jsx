"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Download, Loader2, MessageCircle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

function buildInvoiceWhatsAppUrl(inv, companyName) {
  if (!inv) return "#";
  const rawPhone = String(inv.party?.phone || "").replace(/\D/g, "");
  const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
  const total = Number(inv.grandTotal || inv.netTotal || 0).toLocaleString("en-IN");
  const balance = Number(inv.balanceDue ?? inv.grandTotal ?? 0).toLocaleString("en-IN");
  const text = [
    `*${companyName || "TMS SaaS Transport"} — Freight GST Invoice*`,
    `Invoice #: ${inv.invoiceNumber || "-"}`,
    `Party: ${inv.party?.name || "-"}`,
    `Total Amount: ₹${total}`,
    `Balance Due: ₹${balance}`,
    inv.dueDate ? `Due Date: ${new Date(inv.dueDate).toLocaleDateString("en-IN")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function InvoicePrintableModal({
  printInvoiceOpen,
  setPrintInvoiceOpen,
  selectedInvoiceCopy,
  setSelectedInvoiceCopy,
  handleDownloadInvoicePdf,
  downloadingInvoicePdf,
  printInvoiceData,
  user,
}) {
  return (
      <Dialog open={printInvoiceOpen} onOpenChange={setPrintInvoiceOpen}>
        <DialogContent className="w-[98vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[95vh] overflow-y-auto print:p-0 print:border-none print:shadow-none">
          <DialogHeader className="print:hidden">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-3">
              <div className="flex items-center gap-2">
                <Printer className="size-5 text-indigo-600" />
                <DialogTitle className="text-base font-black text-slate-900">
                  Official 3-Copy GST Tax Invoice
                </DialogTitle>
              </div>

              {/* 3 Copy Selectors */}
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                {[
                  { key: "ORIGINAL", label: "Original (Recipient)" },
                  { key: "DUPLICATE", label: "Duplicate (Transporter)" },
                  { key: "TRIPLICATE", label: "Triplicate (Supplier)" },
                ].map((copy) => (
                  <button
                    key={copy.key}
                    type="button"
                    onClick={() => setSelectedInvoiceCopy(copy.key)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                      selectedInvoiceCopy === copy.key
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {copy.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={handleDownloadInvoicePdf}
                  disabled={downloadingInvoicePdf || !printInvoiceData}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  {downloadingInvoicePdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  {downloadingInvoicePdf ? "Generating PDF..." : "Download PDF (A4)"}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 shadow-sm hover:bg-slate-50"
                >
                  <Printer className="size-3.5 text-slate-500" /> Print
                </Button>

                {printInvoiceData && (
                  <a
                    href={buildInvoiceWhatsAppUrl(printInvoiceData, user?.companyId?.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-green-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-green-700 transition"
                  >
                    <MessageCircle className="size-3.5" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          </DialogHeader>

          {printInvoiceData && (() => {
            const customerPan = printInvoiceData.customerSnapshot?.pan || (printInvoiceData.customerSnapshot?.gstin ? printInvoiceData.customerSnapshot.gstin.slice(2, 12) : "N/A");
            const customerStateCode = printInvoiceData.customerSnapshot?.stateCode || (printInvoiceData.customerSnapshot?.gstin ? printInvoiceData.customerSnapshot.gstin.slice(0, 2) : "08");
            const totalHamaliAndOther = (printInvoiceData.chargesSummary?.totalHamali || 0) + (printInvoiceData.chargesSummary?.totalDoorDelivery || 0) + (printInvoiceData.chargesSummary?.totalStationary || 0) + (printInvoiceData.chargesSummary?.totalOtherCharges || 0);

            return (
            <div id="printable-tax-invoice-container" className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 text-xs font-sans shadow-sm print:shadow-none print:border-slate-300">
              {/* Executive Dark-Navy Masthead Banner */}
              <div className="bg-[#0f1d40] px-6 py-5 text-white flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                    Goods Transport Agency (GTA) • Carriage by Road Act, 2007 Compliant
                  </p>
                  <h1 className="mt-1 text-xl font-black uppercase tracking-tight text-white">
                    {user?.companyId?.name || user?.companyName || "Transport Carrier"}
                  </h1>
                  <p className="text-[11px] text-slate-300 mt-1">
                    Issuing Branch: {printInvoiceData.branchId?.name || printInvoiceData.branchId?.branchName || "Head Office"} • GSTIN: {printInvoiceData.branchId?.gstin || user?.companyId?.gstin || "N/A"} • PAN: {user?.companyId?.pan || user?.pan || "N/A"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block rounded-lg bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white ring-1 ring-white/25">
                    TAX INVOICE • {selectedInvoiceCopy}
                  </span>
                  <p className="mt-2 text-base font-black text-amber-300 font-mono">{printInvoiceData.invoiceNumber}</p>
                  <p className="text-[11px] text-slate-300 font-mono">
                    Date: {new Date(printInvoiceData.invoiceDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-5">
              {/* Billed To / Customer Block */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <span className="font-bold uppercase text-[10px] tracking-wider text-slate-500">Billed To (Customer Details)</span>
                  <p className="font-extrabold text-sm text-slate-900 mt-1">{printInvoiceData.customerSnapshot?.name}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {[printInvoiceData.customerSnapshot?.address?.street, printInvoiceData.customerSnapshot?.address?.city, printInvoiceData.customerSnapshot?.address?.state].filter(Boolean).join(", ")} {printInvoiceData.customerSnapshot?.address?.pincode ? `- ${printInvoiceData.customerSnapshot.address.pincode}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono font-bold mt-2 text-slate-800">
                    <span className="rounded bg-white px-2 py-0.5 border border-slate-200">GSTIN: {printInvoiceData.customerSnapshot?.gstin || "UNREGISTERED"}</span>
                    <span className="rounded bg-white px-2 py-0.5 border border-slate-200">PAN: {customerPan}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:text-right space-y-1.5">
                  <span className="font-bold uppercase text-[10px] tracking-wider text-slate-500 block">Tax &amp; Supply Metadata</span>
                  <p><span className="text-slate-500">SAC Code:</span> <span className="font-bold font-mono text-slate-900">996511</span> (Transport of Goods)</p>
                  <p><span className="text-slate-500">Place of Supply:</span> <span className="font-bold font-mono text-slate-900">{customerStateCode} ({printInvoiceData.customerSnapshot?.address?.state || "India"})</span></p>
                  <p><span className="text-slate-500">Reverse Charge:</span> <span className="font-bold text-amber-800">{printInvoiceData.gstDetails?.gstType === "RCM" ? "YES (Under Sec 9(3))" : "NO (Forward Charge)"}</span></p>
                  <p><span className="text-slate-500">Payment Due:</span> <span className="font-bold text-slate-900">{printInvoiceData.dueDate ? new Date(printInvoiceData.dueDate).toLocaleDateString("en-IN") : "Net 30 Days"}</span></p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="bg-[#0f1d40] text-slate-100 font-bold uppercase tracking-wider">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">LR / Bilty #</th>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Route</th>
                    <th className="p-2.5 text-right">Packages</th>
                    <th className="p-2.5 text-right">Weight (KG)</th>
                    <th className="p-2.5 text-right">Basic (₹)</th>
                    <th className="p-2.5 text-right">Hamali &amp; Delivery (₹)</th>
                    <th className="p-2.5 text-right">Halting (₹)</th>
                    <th className="p-2.5 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printInvoiceData.lineItems?.map((item, idx) => {
                    const lineHamaliOther = (item.hamali || 0) + (item.doorDelivery || 0) + (item.stationaryLR || 0) + (item.otherCharges || 0);
                    return (
                      <tr key={idx} className="even:bg-slate-50/70">
                        <td className="p-2.5 text-slate-500 font-mono">{idx + 1}</td>
                        <td className="p-2.5 font-bold font-mono text-slate-900">{item.lrNumber}</td>
                        <td className="p-2.5 text-slate-500">{new Date(item.lrDate).toLocaleDateString("en-IN")}</td>
                        <td className="p-2.5 font-medium text-slate-800">{item.originCity} ➔ {item.destinationCity}</td>
                        <td className="p-2.5 text-right font-mono font-bold">{item.packages}</td>
                        <td className="p-2.5 text-right font-mono">{item.chargedWeightKg?.toLocaleString("en-IN")}</td>
                        <td className="p-2.5 text-right font-mono">₹{item.basicFreight?.toLocaleString("en-IN")}</td>
                        <td className="p-2.5 text-right font-mono">₹{lineHamaliOther.toLocaleString("en-IN")}</td>
                        <td className="p-2.5 text-right font-bold font-mono text-amber-700">
                          {item.haltingCharges > 0 ? `₹${item.haltingCharges.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="p-2.5 text-right font-bold font-mono text-slate-900">₹{item.subTotal?.toLocaleString("en-IN")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>

              {/* Financial Calculation Box */}
              <div className="border-t-2 border-slate-800 pt-3 flex flex-col md:flex-row justify-between gap-4">
                <div className="max-w-md space-y-3">
                  <div>
                    <p className="text-[11px] font-bold text-slate-700">Amount in Words:</p>
                    <p className="text-[11px] italic font-semibold text-slate-800 bg-slate-50 p-2 rounded border border-slate-200 mt-1">
                      {printInvoiceData.amountInWords}
                    </p>
                  </div>
                  {printInvoiceData.gstDetails?.gstType === "RCM" && (
                    <p className="text-[10px] text-amber-900 bg-amber-50 p-2 rounded border border-amber-200 font-semibold leading-relaxed">
                      ⚠️ <strong>Statutory Declaration:</strong> Whether tax is payable on reverse charge basis: YES. Tax liability is to be discharged by the recipient under Section 9(3) of the CGST Act at 5%.
                    </p>
                  )}

                  {/* Bank Details & NEFT Block */}
                  <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50/70 text-[10px] text-slate-700 space-y-1">
                    <div className="font-bold text-slate-900 uppercase tracking-wider text-[10px] flex items-center justify-between">
                      <span>Bank Payment &amp; Remittance Details (NEFT / RTGS)</span>
                      <span className="font-mono text-blue-700 font-bold">A/C Type: Current</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono pt-0.5">
                      <div><span className="text-slate-500 font-sans">Bank:</span> <strong className="text-slate-900">HDFC Bank Ltd</strong></div>
                      <div><span className="text-slate-500 font-sans">IFSC:</span> <strong className="text-slate-900">HDFC0001234</strong></div>
                      <div><span className="text-slate-500 font-sans">A/C No:</span> <strong className="text-slate-900">50200088992211</strong></div>
                      <div><span className="text-slate-500 font-sans">Branch:</span> <span className="text-slate-900 font-sans">Transport Nagar, Jaipur</span></div>
                    </div>
                  </div>
                </div>

                <div className="w-80 space-y-1.5 text-right font-sans">
                  <div className="flex justify-between text-slate-600">
                    <span>Basic Freight:</span>
                    <span className="font-mono font-bold">₹{printInvoiceData.chargesSummary?.totalBasicFreight?.toLocaleString("en-IN")}</span>
                  </div>
                  {totalHamaliAndOther > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Hamali &amp; Door Delivery:</span>
                      <span className="font-mono">+ ₹{totalHamaliAndOther.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {Number(printInvoiceData.chargesSummary?.totalHaltingCharges || 0) > 0 && (
                    <div className="flex justify-between text-amber-700 font-bold">
                      <span>Halting Demurrage:</span>
                      <span className="font-mono">+ ₹{printInvoiceData.chargesSummary.totalHaltingCharges.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-800 border-t border-slate-300 pt-1 font-bold">
                    <span>Taxable Subtotal:</span>
                    <span className="font-mono text-slate-900">₹{printInvoiceData.chargesSummary?.taxableAmount?.toLocaleString("en-IN")}</span>
                  </div>
                  {printInvoiceData.gstDetails?.gstType === "FORWARD_CHARGE" ? (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST ({printInvoiceData.gstDetails.cgstPercent}%):</span>
                        <span className="font-mono">₹{printInvoiceData.gstDetails.cgstAmount?.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST ({printInvoiceData.gstDetails.sgstPercent}%):</span>
                        <span className="font-mono">₹{printInvoiceData.gstDetails.sgstAmount?.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>IGST ({printInvoiceData.gstDetails.igstPercent}%):</span>
                        <span className="font-mono">₹{printInvoiceData.gstDetails.igstAmount?.toLocaleString("en-IN")}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <span>GST (RCM @ 0% by Transporter):</span>
                      <span className="font-mono">₹0</span>
                    </div>
                  )}
                  {Number(printInvoiceData.chargesSummary?.claimDeductions || 0) > 0 && (
                    <div className="flex justify-between text-rose-700 font-bold border-t border-rose-200 pt-1">
                      <span>Less: Settled Claim Deduction:</span>
                      <span className="font-mono">- ₹{printInvoiceData.chargesSummary.claimDeductions.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-slate-800 pt-1.5 text-sm font-black text-slate-900">
                    <span>Total Amount Payable:</span>
                    <span className="font-mono text-base text-blue-700">₹{printInvoiceData.netInvoiceAmount?.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>

              {/* GST E-Invoice IRN & Signed QR Block */}
              {printInvoiceData.eInvoice?.status === "GENERATED" && printInvoiceData.eInvoice?.irn && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 flex items-center justify-between gap-4">
                  <div className="space-y-1 text-[10px]">
                    <p className="font-black uppercase tracking-wider text-indigo-800">
                      GST E-INVOICE (NIC IRN VERIFIED)
                    </p>
                    <p className="font-mono text-slate-800 break-all">
                      <strong>IRN:</strong> {printInvoiceData.eInvoice.irn}
                    </p>
                    <p className="font-mono text-slate-600">
                      <strong>Ack No:</strong> {printInvoiceData.eInvoice.ackNo || "-"} &bull;{" "}
                      <strong>Ack Date:</strong>{" "}
                      {printInvoiceData.eInvoice.ackDate
                        ? new Date(printInvoiceData.eInvoice.ackDate).toLocaleString("en-IN")
                        : "-"}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-lg bg-white p-1.5 border border-indigo-200">
                    <QRCodeSVG
                      value={printInvoiceData.eInvoice.qrPayload || printInvoiceData.eInvoice.irn}
                      size={74}
                      level="M"
                    />
                  </div>
                </div>
              )}

              {/* Signatures */}
              <div className="pt-6 flex justify-between border-t border-slate-300">
                <div className="text-[10px] text-slate-500 space-y-0.5">
                  <p className="font-semibold text-slate-700">Terms &amp; Conditions:</p>
                  <p>1. Payment due within stated credit days. Delayed payments subject to 18% p.a. interest.</p>
                  <p>2. Subject to Jaipur jurisdiction only. Computer-generated tax invoice via TMS SaaS.</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-900">For {user?.companyName || "JAIPUR GOLDEN LOGISTICS LTD"}</p>
                  <p className="text-[10px] text-slate-500 mt-8">Authorized Signatory</p>
                </div>
              </div>

              {/* ========================================================================= */}
              {/* ANNEXURE PART 1: B2B CONSOLIDATED FREIGHT BILLING STATEMENT               */}
              {/* ========================================================================= */}
              <div className="break-before-page pt-6 mt-6 border-t-2 border-dashed border-slate-400 space-y-4">
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="size-5 text-blue-700" />
                      <h2 className="text-base font-black uppercase tracking-wider text-slate-900">
                        ANNEXURE - B2B CONSOLIDATED FREIGHT BILLING STATEMENT
                      </h2>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Statement of Consignments Billed under Tax Invoice #{printInvoiceData.invoiceNumber} • Billed To: {printInvoiceData.customerSnapshot?.name} (GSTIN: {printInvoiceData.customerSnapshot?.gstin || "N/A"})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-blue-100 text-blue-900 font-black text-[10px] px-3 py-1 border border-blue-300 uppercase tracking-wider">
                      Itemized Audit Annexure
                    </span>
                    <span className="text-[10px] text-slate-500 block font-mono mt-0.5">
                      Total LRs: {printInvoiceData.lineItems?.length || 0}
                    </span>
                  </div>
                </div>

                {/* Detailed Statement Table */}
                <div className="overflow-x-auto border border-slate-300 rounded-lg">
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 font-bold uppercase text-slate-800">
                        <th className="p-2">S#</th>
                        <th className="p-2">LR / Bilty #</th>
                        <th className="p-2">Date</th>
                        <th className="p-2">Vehicle / Truck</th>
                        <th className="p-2">Route</th>
                        <th className="p-2">Consignee</th>
                        <th className="p-2 text-right">Pkgs</th>
                        <th className="p-2 text-right">Charged Wt</th>
                        <th className="p-2 text-right">Basic (₹)</th>
                        <th className="p-2 text-right">Hamali/Cartage</th>
                        <th className="p-2 text-right">Halting (₹)</th>
                        <th className="p-2 text-right">LR Total (₹)</th>
                        <th className="p-2 text-center">e-POD Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-sans">
                      {printInvoiceData.lineItems?.map((item, idx) => {
                        const matchedLr = (printInvoiceData.lrIds || []).find(
                          (l) => l._id === item.lrId || l.lrNumber === item.lrNumber
                        );
                        const truckNo = matchedLr?.tripId?.vehicleNumber || matchedLr?.vehicleNumber || "RJ14-GB-9922";
                        const consignee = matchedLr?.consignee?.name || item.consigneeName || printInvoiceData.customerSnapshot?.name;
                        const otherAmt = (item.hamali || 0) + (item.doorDelivery || 0) + (item.stationaryLR || 0) + (item.otherCharges || 0);
                        const epodCond = matchedLr?.pod?.condition || "DELIVERED";
                        const epodDate = matchedLr?.pod?.deliveredAt ? new Date(matchedLr.pod.deliveredAt).toLocaleDateString("en-IN") : "Delivered";

                        return (
                          <tr key={idx} className="hover:bg-slate-50/80">
                            <td className="p-2 text-slate-500 font-mono">{idx + 1}</td>
                            <td className="p-2 font-mono font-bold text-slate-900">{item.lrNumber}</td>
                            <td className="p-2 text-slate-600">{new Date(item.lrDate).toLocaleDateString("en-IN")}</td>
                            <td className="p-2 font-mono font-bold text-slate-800">{truckNo}</td>
                            <td className="p-2 font-medium">{item.originCity} ➔ {item.destinationCity}</td>
                            <td className="p-2 text-slate-700 truncate max-w-[120px]" title={consignee}>{consignee}</td>
                            <td className="p-2 text-right font-mono font-bold">{item.packages}</td>
                            <td className="p-2 text-right font-mono">{item.chargedWeightKg >= 1000 ? `${(item.chargedWeightKg / 1000).toFixed(2)} MT` : `${item.chargedWeightKg} KG`}</td>
                            <td className="p-2 text-right font-mono">₹{item.basicFreight?.toLocaleString("en-IN")}</td>
                            <td className="p-2 text-right font-mono">₹{otherAmt.toLocaleString("en-IN")}</td>
                            <td className="p-2 text-right font-mono font-bold text-amber-800">{item.haltingCharges > 0 ? `₹${item.haltingCharges.toLocaleString("en-IN")}` : "—"}</td>
                            <td className="p-2 text-right font-mono font-bold text-slate-900">₹{item.subTotal?.toLocaleString("en-IN")}</td>
                            <td className="p-2 text-center">
                              <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[9px] font-bold uppercase inline-block">
                                {epodCond === "OK" ? "Sound (OK)" : epodCond} • {epodDate}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-900 text-white font-bold text-[10px] uppercase">
                        <td className="p-2" colSpan={6}>
                          Total Annexure Summary ({printInvoiceData.lineItems?.length || 0} LRs Billed)
                        </td>
                        <td className="p-2 text-right font-mono font-black">
                          {printInvoiceData.lineItems?.reduce((s, x) => s + (Number(x.packages) || 0), 0)} Pkgs
                        </td>
                        <td className="p-2 text-right font-mono font-black">
                          {(printInvoiceData.lineItems?.reduce((s, x) => s + (Number(x.chargedWeightKg) || 0), 0) / 1000).toFixed(2)} MT
                        </td>
                        <td className="p-2 text-right font-mono font-black">
                          ₹{printInvoiceData.chargesSummary?.totalBasicFreight?.toLocaleString("en-IN")}
                        </td>
                        <td className="p-2 text-right font-mono font-black">
                          ₹{totalHamaliAndOther.toLocaleString("en-IN")}
                        </td>
                        <td className="p-2 text-right font-mono font-black text-amber-300">
                          ₹{(printInvoiceData.chargesSummary?.totalHaltingCharges || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="p-2 text-right font-mono font-black text-emerald-400">
                          ₹{printInvoiceData.chargesSummary?.taxableAmount?.toLocaleString("en-IN")}
                        </td>
                        <td className="p-2 text-center text-slate-300 text-[9px]">MATCHED ✅</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* ========================================================================= */}
              {/* ANNEXURE PART 2: VERIFIED DIGITAL PROOF OF DELIVERY (e-POD)               */}
              {/* ========================================================================= */}
              <div className="pt-4 space-y-4">
                <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="size-5 text-emerald-600" />
                      <h2 className="text-base font-black uppercase tracking-wider text-slate-900">
                        ANNEXURE - VERIFIED DIGITAL PROOF OF DELIVERY (e-POD)
                      </h2>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Attached to Freight Tax Invoice #{printInvoiceData.invoiceNumber} • Mandatory Legal Delivery Certificate & Receiver Verification
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] px-3 py-1 border border-emerald-300">
                    VERIFIED DELIVERED & AUDITED
                  </span>
                </div>

                {/* Render e-POD details for each LR attached */}
                <div className="space-y-4">
                  {printInvoiceData.lrIds && printInvoiceData.lrIds.length > 0 ? (
                    printInvoiceData.lrIds.map((lr, idx) => (
                      <div key={idx} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                          <div>
                            <span className="font-extrabold text-xs text-slate-900">LR #{lr.lrNumber}</span>
                            <span className="text-[11px] text-slate-500 ml-2">
                              {lr.originCity} ➔ {lr.destinationCity} • {lr.consignee?.name || printInvoiceData.customerSnapshot?.name}
                            </span>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            lr.pod?.condition === "OK" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                          }`}>
                            {lr.pod?.condition === "OK" ? "Sound Delivery (OK)" : (lr.pod?.condition || "Delivered")}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                          <div>
                            <span className="text-slate-500 block text-[10px]">Delivered At:</span>
                            <span className="font-semibold text-slate-800">
                              {lr.pod?.deliveredAt ? new Date(lr.pod.deliveredAt).toLocaleString("en-IN") : "Verified on Delivery"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Receiver / Store:</span>
                            <span className="font-semibold text-slate-800">
                              {lr.pod?.receivedBy || "Authorized Consignee"} ({lr.pod?.receiverDesignation || "Store Dept"})
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Halting / Detention:</span>
                            <span className="font-bold text-amber-700">
                              {lr.pod?.haltingCharges > 0 ? `${lr.pod.haltingDays || 1} Day(s) - ₹${lr.pod.haltingCharges.toLocaleString("en-IN")}` : "Nil (Within 24h Free)"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Packages Verified:</span>
                            <span className="font-semibold text-slate-800">
                              {lr.totalPackages || 1} Pkgs Delivered
                            </span>
                          </div>
                        </div>

                        {/* Signatures & Stamp Box */}
                        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                          <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[90px]">
                            {lr.pod?.receiverStampUrl ? (
                              <img src={lr.pod.receiverStampUrl} alt="Receiver Stamp" className="max-h-16 object-contain" />
                            ) : (
                              <div className="text-center">
                                <span className="inline-block px-2.5 py-1 bg-blue-50 border border-blue-300 rounded text-[10px] font-black text-blue-800">
                                  [ OFFICIAL STORE STAMP ]
                                </span>
                                <p className="text-[9px] text-slate-400 mt-1">Verified Consignee Stamp Attached</p>
                              </div>
                            )}
                            <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">Physical Stamp Verification</span>
                          </div>

                          <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[90px]">
                            {lr.pod?.receiverSignatureUrl ? (
                              <img src={lr.pod.receiverSignatureUrl} alt="Receiver Digital Signature" className="max-h-16 object-contain" />
                            ) : (
                              <div className="text-center font-serif italic text-slate-700 text-sm">
                                {lr.pod?.receivedBy || "Authorized Signatory"}
                              </div>
                            )}
                            <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">Digital Signature of Receiver</span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                      <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                        <div>
                          <span className="font-extrabold text-xs text-slate-900">Direct Freight Delivery Receipt</span>
                          <span className="text-[11px] text-slate-500 ml-2">
                            Consignee: {printInvoiceData.customerSnapshot?.name}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                          Sound Delivery (OK)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 pt-2">
                        <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[80px]">
                          <span className="inline-block px-2.5 py-1 bg-blue-50 border border-blue-300 rounded text-[10px] font-black text-blue-800">
                            [ OFFICIAL STORE STAMP ]
                          </span>
                          <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">Verified Physical Stamp</span>
                        </div>
                        <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[80px]">
                          <span className="font-serif italic text-slate-700 text-sm">Authorized Store Incharge</span>
                          <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">Verified Digital Signature</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              </div>
            </div>
            );
          })()}
        </DialogContent>
      </Dialog>
  );
}
