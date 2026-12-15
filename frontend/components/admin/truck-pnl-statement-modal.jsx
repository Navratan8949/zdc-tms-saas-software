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
  TrendingUp,
  FileText,
  Fuel,
  Wrench,
  Navigation,
  Truck,
  CheckCircle2,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";

export function TruckPnlStatementModal({
  open,
  onOpenChange,
  vehicle,
  company,
  dateRange,
}) {
  const [downloading, setDownloading] = useState(false);
  const [activeSection, setActiveSection] = useState("all"); // 'all' | 'trips' | 'fuel' | 'maintenance'

  if (!vehicle) return null;

  const statementNo = `PNL-${vehicle.vehicleNumber?.replace(/[^a-zA-Z0-9]/g, "") || "TRK"}-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}`;

  const trips = vehicle.trips || [];
  const fuelLogs = vehicle.fuelLogs || [];
  const maintRecords = vehicle.maintenanceRecords || [];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      const filename = `Vehicle-PnL-Statement-${vehicle.vehicleNumber}.pdf`;
      await downloadElementAsPdf("printable-truck-pnl-statement-container", filename);
      toast.success(`Vehicle P&L Statement downloaded: ${filename}`);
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

  const profitPerKm = vehicle.totalKmRun > 0
    ? Number((vehicle.netProfit / vehicle.totalKmRun).toFixed(2))
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto bg-slate-100 p-6 print:p-0 print:bg-white print:max-w-none">
        <DialogHeader className="flex flex-row items-center justify-between pb-4 border-b border-slate-300 print:hidden">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <TrendingUp className="size-5 text-indigo-600" />
              Truck Operating P&amp;L Financial Audit Statement
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Ref: {statementNo} • Vehicle: {vehicle.vehicleNumber} ({vehicle.vehicleType})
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
              Download Statement PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Section View Filter (Hidden on Print) */}
        <div className="flex items-center gap-2 print:hidden pb-1">
          <span className="text-xs font-bold text-slate-600">Breakdown Filter:</span>
          {[
            { id: "all", label: "Consolidated P&L Audit" },
            { id: "trips", label: `Direct Trips (${trips.length})` },
            { id: "fuel", label: `Fuel Slips (${fuelLogs.length})` },
            { id: "maintenance", label: `Maintenance (${maintRecords.length})` },
          ].map((sec) => (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-colors ${
                activeSection === sec.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* Printable Document Container */}
        <div
          id="printable-truck-pnl-statement-container"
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
                  <span><strong>Phone:</strong> {companyPhone}</span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block bg-indigo-100 text-indigo-900 border border-indigo-400 font-black px-2.5 py-1 text-xs rounded-md uppercase tracking-wider">
                  Vehicle Financial Audit Statement
                </span>
                <p className="text-[10px] text-slate-500 font-mono">
                  ISO 9001 / Fleet Logistics Cost Accounting
                </p>
              </div>
            </div>

            <div className="mt-3 text-center border-t border-slate-300 pt-2">
              <h2 className="text-sm font-black uppercase tracking-widest text-slate-900 bg-slate-100 py-1 border border-slate-300 rounded">
                COMMERCIAL TRUCK ASSET OPERATING PROFIT &amp; LOSS (P&amp;L) AUDIT REPORT
              </h2>
            </div>
          </div>

          {/* Vehicle & Audit Period Details */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 border border-slate-300 rounded-lg p-3 bg-slate-50/80 text-xs">
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Statement Reference</span>
              <span className="font-mono font-black text-indigo-900 text-sm">{statementNo}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Vehicle Number</span>
              <span className="font-mono font-black text-slate-900 text-base">{vehicle.vehicleNumber}</span>
              <span className="text-[10px] text-slate-500 block">{vehicle.vehicleType}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Ownership Status</span>
              <span className={`inline-block mt-0.5 px-2 py-0.5 text-[10px] font-extrabold rounded-md ${
                vehicle.ownership === "OWNED" ? "bg-blue-100 text-blue-800" : "bg-purple-100 text-purple-800"
              }`}>
                {vehicle.ownership} COMMERCIAL FLEET
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] font-bold uppercase">Audit Period Range</span>
              <span className="font-bold text-slate-800">
                {dateRange?.startDate ? new Date(dateRange.startDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "All Time"}
                {" ➔ "}
                {dateRange?.endDate ? new Date(dateRange.endDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Present"}
              </span>
            </div>
          </div>

          {/* 5-Card Financial KPI Performance Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
            <div className="border border-emerald-300 rounded-lg p-2.5 bg-emerald-50/60 space-y-0.5">
              <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider block">
                Total Freight Revenue
              </span>
              <span className="text-lg font-black text-emerald-700 block">
                ₹{(vehicle.freightRevenue || 0).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-emerald-800 font-medium block">
                From {vehicle.tripsCount || 0} trips ({vehicle.totalKmRun || 0} KM)
              </span>
            </div>

            <div className="border border-amber-300 rounded-lg p-2.5 bg-amber-50/60 space-y-0.5">
              <span className="text-[10px] font-black text-amber-900 uppercase tracking-wider block">
                Diesel Fuel Expense
              </span>
              <span className="text-lg font-black text-amber-800 block">
                ₹{(vehicle.fuelCost || 0).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-amber-800 font-medium block">
                {vehicle.fuelLiters > 0 ? `${vehicle.fuelLiters} L Filled` : "Highway Pumps & Advances"}
              </span>
            </div>

            <div className="border border-blue-300 rounded-lg p-2.5 bg-blue-50/60 space-y-0.5">
              <span className="text-[10px] font-black text-blue-900 uppercase tracking-wider block">
                Workshop &amp; Spares
              </span>
              <span className="text-lg font-black text-blue-800 block">
                ₹{(vehicle.maintenanceCost || 0).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-blue-800 font-medium block">
                {maintRecords.length} Job cards serviced
              </span>
            </div>

            <div className="border border-purple-300 rounded-lg p-2.5 bg-purple-50/60 space-y-0.5">
              <span className="text-[10px] font-black text-purple-900 uppercase tracking-wider block">
                Driver Batta &amp; Toll
              </span>
              <span className="text-lg font-black text-purple-800 block">
                ₹{(vehicle.driverAllowancesAndToll || 0).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] text-purple-800 font-medium block">
                FASTag toll + trip wages
              </span>
            </div>

            <div className={`border rounded-lg p-2.5 col-span-2 md:col-span-1 space-y-0.5 ${
              vehicle.netProfit >= 0 ? "border-emerald-500 bg-emerald-100/70" : "border-rose-400 bg-rose-50"
            }`}>
              <span className="text-[10px] font-black uppercase tracking-wider block text-slate-800">
                Net Operating Margin
              </span>
              <span className={`text-lg font-black block ${
                vehicle.netProfit >= 0 ? "text-emerald-800" : "text-rose-700"
              }`}>
                ₹{(vehicle.netProfit || 0).toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-bold block text-slate-700">
                {vehicle.profitMarginPercent}% Margin ({profitPerKm >= 0 ? `+₹${profitPerKm}` : `-₹${Math.abs(profitPerKm)}`}/KM)
              </span>
            </div>
          </div>

          {/* ITEM 1: TRIPS & FREIGHT REVENUE BREAKDOWN */}
          {(activeSection === "all" || activeSection === "trips") && (
            <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
              <div className="bg-slate-800 text-white px-3 py-1.5 font-bold uppercase text-[11px] tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Navigation className="size-3.5 text-emerald-400" />
                  1. Direct Dispatch Trips &amp; Freight Revenue Ledger ({trips.length} Trips)
                </span>
                <span className="font-mono text-emerald-300 text-xs font-black">
                  Subtotal: ₹{(vehicle.freightRevenue || 0).toLocaleString("en-IN")}
                </span>
              </div>
              {trips.length === 0 ? (
                <div className="p-4 text-center text-slate-500">
                  No individual trips recorded for this vehicle in the selected period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[9px]">
                      <tr>
                        <th className="py-2 px-3">Trip #</th>
                        <th className="py-2 px-3">Trip Date</th>
                        <th className="py-2 px-3">Route Corridor</th>
                        <th className="py-2 px-3">Pilot Driver</th>
                        <th className="py-2 px-3 text-center">LRs</th>
                        <th className="py-2 px-3 text-right">Distance</th>
                        <th className="py-2 px-3 text-right">Toll/Batta</th>
                        <th className="py-2 px-3 text-right">Trip Freight (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {trips.map((t, idx) => (
                        <tr key={t._id || idx} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-slate-900">{t.tripNumber}</td>
                          <td className="py-2 px-3 text-slate-600">
                            {t.tripDate ? new Date(t.tripDate).toLocaleDateString("en-IN") : "-"}
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-800">
                            {t.originCity} ➔ {t.destinationCity}
                          </td>
                          <td className="py-2 px-3 text-slate-700">{t.driverName}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold">{t.lrsCount || 1}</td>
                          <td className="py-2 px-3 text-right font-mono">{t.totalKmRun || "-"} KM</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">
                            ₹{(t.driverAllowancesAndToll || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                            ₹{(t.freightRevenue || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ITEM 2: DIESEL FUEL CONSUMPTION BREAKDOWN */}
          {(activeSection === "all" || activeSection === "fuel") && (
            <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
              <div className="bg-slate-800 text-white px-3 py-1.5 font-bold uppercase text-[11px] tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Fuel className="size-3.5 text-amber-400" />
                  2. Diesel Refueling Logs &amp; Pump Vouchers ({fuelLogs.length} Slips)
                </span>
                <span className="font-mono text-amber-300 text-xs font-black">
                  Subtotal: ₹{(vehicle.fuelCost || 0).toLocaleString("en-IN")}
                </span>
              </div>
              {fuelLogs.length === 0 ? (
                <div className="p-3 text-center text-slate-500">
                  No individual fuel logs on file for this vehicle; advance diesel logged via trip dispatches (₹{(vehicle.fuelCost || 0).toLocaleString("en-IN")}).
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[9px]">
                      <tr>
                        <th className="py-2 px-3">Slip Ref #</th>
                        <th className="py-2 px-3">Fuel Date</th>
                        <th className="py-2 px-3">Petrol Pump / Station</th>
                        <th className="py-2 px-3 text-right">Litres</th>
                        <th className="py-2 px-3 text-right">Rate / L</th>
                        <th className="py-2 px-3 text-right">Odometer</th>
                        <th className="py-2 px-3 text-center">Payment Mode</th>
                        <th className="py-2 px-3 text-right">Slip Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {fuelLogs.map((f, idx) => (
                        <tr key={f._id || idx} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-amber-900">{f.fuelSlipNumber}</td>
                          <td className="py-2 px-3 text-slate-600">
                            {f.fuelDate ? new Date(f.fuelDate).toLocaleDateString("en-IN") : "-"}
                          </td>
                          <td className="py-2 px-3 font-medium text-slate-800">{f.vendorName}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{f.litresFilled} L</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">₹{f.ratePerLitre}</td>
                          <td className="py-2 px-3 text-right font-mono text-slate-600">{f.odometerReading ? `${f.odometerReading} KM` : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono text-[10px] text-slate-600">{f.paymentMode}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-rose-700">
                            ₹{(f.totalAmount || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ITEM 3: WORKSHOP MAINTENANCE BREAKDOWN */}
          {(activeSection === "all" || activeSection === "maintenance") && (
            <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
              <div className="bg-slate-800 text-white px-3 py-1.5 font-bold uppercase text-[11px] tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Wrench className="size-3.5 text-blue-400" />
                  3. Workshop Maintenance &amp; Spare Parts Job Cards ({maintRecords.length} Work Orders)
                </span>
                <span className="font-mono text-blue-300 text-xs font-black">
                  Subtotal: ₹{(vehicle.maintenanceCost || 0).toLocaleString("en-IN")}
                </span>
              </div>
              {maintRecords.length === 0 ? (
                <div className="p-3 text-center text-slate-500">
                  No garage maintenance records incurred for this vehicle during this period (₹0).
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase text-[9px]">
                      <tr>
                        <th className="py-2 px-3">Job Card #</th>
                        <th className="py-2 px-3">Service Date</th>
                        <th className="py-2 px-3">Service Type</th>
                        <th className="py-2 px-3">Workshop / Garage</th>
                        <th className="py-2 px-3">Key Spares Replaced</th>
                        <th className="py-2 px-3 text-center">Status</th>
                        <th className="py-2 px-3 text-right">Job Bill Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {maintRecords.map((m, idx) => (
                        <tr key={m._id || idx} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-blue-900">{m.jobCardNumber}</td>
                          <td className="py-2 px-3 text-slate-600">
                            {m.serviceDate ? new Date(m.serviceDate).toLocaleDateString("en-IN") : "-"}
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-800">{m.serviceType}</td>
                          <td className="py-2 px-3 text-slate-700">{m.workshopName}</td>
                          <td className="py-2 px-3 text-slate-600 text-[10px]">
                            {Array.isArray(m.partsReplaced) && m.partsReplaced.length > 0
                              ? m.partsReplaced.map((p) => p.partName || p.description).join(", ")
                              : "Standard Service & Consumables"}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                              {m.status || "COMPLETED"}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-blue-700">
                            ₹{(m.totalBillAmount || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section 4: Consolidated Reconciliation Summary */}
          <div className="border-2 border-slate-900 rounded-lg overflow-hidden text-xs">
            <div className="bg-slate-900 px-3 py-1.5 font-bold uppercase text-[11px] text-white tracking-wider flex items-center justify-between">
              <span>4. Direct Cost Accounting &amp; Net Asset Profit Reconciliation</span>
              <span className="text-amber-300 font-mono text-[10px]">
                Cost / KM: ₹{vehicle.costPerKm || 0}
              </span>
            </div>
            <div className="p-4 bg-white space-y-3">
              <table className="w-full text-xs">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="py-1.5 text-slate-800 font-bold">
                      Gross Freight Revenue Inflow (Trips Bilty Total)
                    </td>
                    <td className="py-1.5 text-right font-mono font-bold text-emerald-700 text-sm">
                      + ₹{(vehicle.freightRevenue || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200 text-rose-700">
                    <td className="py-1.5 font-medium pl-4">
                      Less: Diesel Fuel Slips &amp; En-route Pump Advances
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold">
                      - ₹{(vehicle.fuelCost || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200 text-rose-700">
                    <td className="py-1.5 font-medium pl-4">
                      Less: Central Workshop Maintenance &amp; Spare Parts Bills
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold">
                      - ₹{(vehicle.maintenanceCost || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-200 text-rose-700">
                    <td className="py-1.5 font-medium pl-4">
                      Less: Driver Toll Taxes (FASTag) &amp; Trip Batta Allowances
                    </td>
                    <td className="py-1.5 text-right font-mono font-semibold">
                      - ₹{(vehicle.driverAllowancesAndToll || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className="border-b border-slate-300 bg-slate-50 font-bold text-slate-800">
                    <td className="py-2 pl-4">
                      Total Operational Direct Cost Incurred
                    </td>
                    <td className="py-2 text-right font-mono text-sm text-slate-900">
                      ₹{(vehicle.totalOperatingCost || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                  <tr className={`border-t-2 font-black text-sm ${
                    vehicle.netProfit >= 0 ? "bg-emerald-50 border-emerald-600 text-emerald-950" : "bg-rose-50 border-rose-600 text-rose-950"
                  }`}>
                    <td className="py-2.5 px-2 uppercase">
                      <div className="flex items-center gap-2">
                        <span>Net Operating Asset Contribution (EBITDA)</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          vehicle.netProfit >= 0 ? "bg-emerald-200 text-emerald-900 border border-emerald-400" : "bg-rose-200 text-rose-900 border border-rose-400"
                        }`}>
                          {vehicle.profitMarginPercent}% Margin
                        </span>
                      </div>
                    </td>
                    <td className={`py-2.5 px-2 text-right font-mono text-base ${
                      vehicle.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}>
                      ₹{(vehicle.netProfit || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] text-slate-600 leading-relaxed">
                <strong>Financial Note:</strong> This audit statement reflects operational P&amp;L direct cost allocation (Fuel + Garage Maintenance + Highway FASTag/Driver Batta). Vehicle capital depreciation, EMI interest, and corporate road tax/fitness permit amortization are calculated separately in the annual audited ledger.
              </div>
            </div>
          </div>

          {/* Dual Signatures */}
          <div className="pt-8 border-t border-slate-300 grid grid-cols-2 text-center text-xs">
            <div className="space-y-8">
              <div className="font-serif italic text-slate-400 text-sm">Authorized Signatory</div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 mx-8 font-bold text-slate-800">
                Fleet Accounts &amp; Cost Auditor
                <span className="block text-[10px] text-slate-500 font-normal">Jaipur Golden Logistics Ltd</span>
              </div>
            </div>
            <div className="space-y-8">
              <div className="font-serif italic text-slate-400 text-sm">Authorized Signatory</div>
              <div className="border-t border-dashed border-slate-400 pt-1.5 mx-8 font-bold text-slate-800">
                Head of Fleet &amp; Transport Operations
                <span className="block text-[10px] text-slate-500 font-normal">Jaipur Golden Logistics Ltd</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

