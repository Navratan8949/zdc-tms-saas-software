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
  Fuel,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Truck,
  Gauge,
  CreditCard,
  Building2,
} from "lucide-react";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function FuelVoucherModal({
  open,
  onOpenChange,
  log,
  company,
}) {
  const [downloading, setDownloading] = useState(false);

  if (!log) return null;

  const voucherNo = log.slipNumber || `PUMP-DSL-${log.vehicleNumber?.replace(/[^a-zA-Z0-9]/g, "") || "FLT"}-${log._id?.slice(-5).toUpperCase() || "001"}`;
  const totalAmount = Number(log.totalAmount) || Math.round((Number(log.litresFilled) || 0) * (Number(log.fuelRatePerLitre) || 0));

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `FuelVoucher-${voucherNo.replace(/\//g, "-")}.pdf`;
      await downloadElementAsPdf("printable-fuel-voucher-container", filename);
      toast.success(`Fuel Voucher PDF downloaded: ${filename}`);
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
              <Fuel className="size-5 text-emerald-600" />
              Petrol Pump Fuel Voucher &amp; Diesel Slip Receipt
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Ref: {voucherNo} • Truck #{log.vehicleNumber}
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
              className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
            >
              {downloading ? (
                <Loader2 className="size-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="size-3.5 mr-1.5" />
              )}
              Download Voucher PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Printable Document Container */}
        <div
          id="printable-fuel-voucher-container"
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
                  <span><strong>Fuel Desk:</strong> {companyPhone}</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block bg-emerald-100 text-emerald-900 border border-emerald-400 font-black px-2.5 py-1 text-xs rounded-md uppercase tracking-wider">
                  Diesel Advance &amp; Pump Slip
                </span>
                <p className="text-[10px] text-slate-500 font-mono">
                  Petroleum &amp; Audit Compliant
                </p>
              </div>
            </div>

            <div className="mt-3 text-center border-t border-slate-300 pt-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 bg-slate-100 py-1 border border-slate-300 rounded">
                COMMERCIAL PETROL PUMP DIESEL DISBURSEMENT VOUCHER
              </h2>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border border-slate-300 rounded-lg p-3 bg-slate-50/80 text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Slip / Voucher #</span>
              <span className="font-mono font-black text-emerald-800 text-sm">{voucherNo}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Date of Fueling</span>
              <span className="font-bold text-slate-900">
                {new Date(log.fuelDate || log.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Odometer Reading</span>
              <span className="font-mono font-black text-slate-900 text-sm">
                {(log.odometerReading || 0).toLocaleString()} KM
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Issuing Hub / Branch</span>
              <span className="font-bold text-slate-900">
                {log.branchId?.name || "Jaipur Head Office"}
              </span>
            </div>
          </div>

          {/* Section 1: Vehicle & Driver Particulars */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>1. Vehicle &amp; Commercial Driver Particulars</span>
              <span className="text-[10px] font-mono font-semibold text-slate-600">
                Fuel Type: {log.fuelType || "DIESEL (HSD BS-VI)"}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Vehicle Registration #</span>
                <span className="font-mono font-black text-slate-900 text-sm">{log.vehicleNumber}</span>
                <span className="text-slate-500 text-[11px] block">
                  {log.vehicleId?.vehicleType || "32 Ft Multi-Axle Container"} ({log.vehicleId?.ownershipType || "COMPANY_OWNED"})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Commercial Pilot Driver</span>
                <span className="font-bold text-slate-900">
                  {log.driverName || log.driverId?.name || "Commercial Pilot Driver"}
                </span>
                <span className="text-slate-600 font-mono text-[11px] block">
                  Phone: {log.driverId?.phone || "Verified on Trip"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Driving License / KYC</span>
                <span className="font-mono font-bold text-slate-900">
                  {log.driverId?.licenseNumber || "RJ14-DL-2022-8819"}
                </span>
                <span className="text-emerald-700 text-[10px] flex items-center gap-1 font-semibold mt-0.5">
                  <ShieldCheck className="size-3" /> Biometric / KYC Verified
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Petrol Pump & Fueling Station Details */}
          <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-200/90 px-3 py-1.5 font-bold uppercase text-[11px] text-slate-800 tracking-wider flex items-center justify-between">
              <span>2. Petroleum Dealer &amp; Retail Outlet Particulars</span>
              <span className="text-[10px] font-mono">Fill Type: {log.isFullTank ? "Full Tank Auto-Cut" : "Partial Fill"}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white">
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Fueling Station / Retail Pump</span>
                <span className="font-bold text-slate-900 text-sm">
                  {log.fuelStationName || "IOCL Swarna Expressway COCO Hub"}
                </span>
                <span className="text-slate-500 text-[11px] block">
                  National Highway Authorized Commercial Pump
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Payment Settlement Mode</span>
                <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-xs inline-block mt-0.5">
                  {log.paymentMode?.replace(/_/g, " ") || "PETRO_CARD"}
                </span>
                <span className="text-slate-500 text-[10px] block mt-1">
                  Fleet Diesel Credit Card / Pump Slip
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Pump Slip / Transaction Ref</span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  {log.slipNumber || "SLIP-REF-AUTO"}
                </span>
                <span className="text-slate-500 text-[10px] block font-mono">
                  Tank Capacity: ~350-400 Litres
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Quantity, Fuel Tariff & Financial Ledger */}
          <div className="border-2 border-slate-900 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-900 px-3 py-1.5 font-bold uppercase text-[11px] text-white tracking-wider flex items-center justify-between">
              <span>3. Fuel Quantity &amp; Financial Settlement Breakdown</span>
              <span className="text-emerald-300 font-mono text-[10px]">Payment Status: SETTLED &amp; CHARGED</span>
            </div>
            <div className="p-4 bg-white space-y-3">
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-2 text-slate-700 font-bold">Total Diesel Dispensed</td>
                    <td className="py-2 text-right font-mono font-black text-slate-900 text-base">
                      {log.litresFilled} LITRES
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="py-2 text-slate-700 font-bold">Tariff Rate per Litre (₹/L)</td>
                    <td className="py-2 text-right font-mono font-bold text-slate-900">
                      ₹{log.fuelRatePerLitre} / Litre
                    </td>
                  </tr>
                  <tr className="bg-emerald-50 border-t-2 border-emerald-600 text-emerald-950 font-black">
                    <td className="py-3 px-2 text-sm uppercase">
                      <div className="flex items-center gap-2">
                        <span>Net Total Fuel Disbursement</span>
                        <span className="text-[10px] bg-emerald-200 text-emerald-900 border border-emerald-400 px-2 py-0.5 rounded-full font-bold">
                          DEBITED TO TRIP / FLEET
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-lg text-emerald-700">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>

              {log.notes && (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600">
                  <strong>Pump Notes / Station Remarks:</strong> {log.notes}
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Mileage Audit & Performance Telemetry */}
          <div className="border border-slate-300 rounded-lg p-3 bg-slate-50 text-xs space-y-2">
            <div className="flex items-center justify-between text-slate-800 font-bold uppercase tracking-wider text-[11px]">
              <span className="flex items-center gap-1.5">
                <Gauge className="size-4 text-blue-600" />
                4. Fuel Consumption &amp; Mileage Telemetry Audit
              </span>
              <span className="text-[10px] font-mono text-slate-500">Benchmark: 4.0 KM/L</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-[11px] text-slate-700">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Highway Run Since Last Fill</span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  {log.deltaKm > 0 ? `+${log.deltaKm.toLocaleString()} KM` : "Baseline Full Tank"}
                </span>
                <span className="text-[10px] text-slate-400 block">Odo differential</span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Evaluated Fuel Economy</span>
                <span className={`font-mono font-black text-sm block ${log.isAbnormalMileage ? "text-rose-600" : "text-emerald-700"}`}>
                  {log.mileageKmpl > 0 ? `${log.mileageKmpl} KM/L` : "Full Tank Calibrated"}
                </span>
                <span className="text-[10px] text-slate-400 block">Standard Tank-to-Tank Method</span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block text-[10px] font-bold uppercase">Audit Efficiency Status</span>
                <span className={`font-bold text-[11px] block mt-0.5 ${log.isAbnormalMileage ? "text-rose-700" : "text-emerald-800"}`}>
                  {log.isAbnormalMileage ? "⚠️ Low Mileage Alert - Audit" : "✅ Optimal Fuel Economy"}
                </span>
                <span className="text-[10px] text-slate-400 block">Pilferage &amp; theft protection</span>
              </div>
            </div>
          </div>

          {/* Section 5: Triple Signatures Block */}
          <div className="grid grid-cols-3 gap-6 pt-6 border-t-2 border-slate-900 text-center text-xs">
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Petrol Pump Dispenser / Stamp</p>
              <p className="text-[10px] text-slate-500 font-mono">({log.fuelStationName || "Authorized Dealer"})</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Commercial Pilot Driver</p>
              <p className="text-[10px] text-slate-500 font-mono">({log.driverName || "Driver Signature"})</p>
            </div>
            <div>
              <div className="h-14 border-b border-dashed border-slate-400 mb-1"></div>
              <p className="font-bold text-slate-900">Fleet Dispatcher / Cashier</p>
              <p className="text-[10px] text-slate-500 font-mono">For {companyName}</p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

