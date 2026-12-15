"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Printer,
  Download,
  Barcode,
  QrCode,
  ScanLine,
  Package,
  Layers,
  ArrowRight,
  ShieldCheck,
  Building2,
  CheckCircle2,
  AlertCircle,
  Truck,
  RotateCcw,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  getCityRoutingCode,
  formatCartonBarcode,
  formatQrPayload,
  renderBarcodeSvg,
} from "@/lib/barcode-utils";
import { toast } from "sonner";

// Individual Barcode Carton Card Component
function BarcodeLabelCard({
  lr,
  company,
  pkgIndex,
  totalPackages,
  profile = "4x6",
  isMaster = false,
}) {
  const barcodeRef = useRef(null);
  const barcodeValue = isMaster
    ? `${lr.lrNumber}-MASTER`
    : formatCartonBarcode(lr.lrNumber, pkgIndex);

  useEffect(() => {
    if (barcodeRef.current) {
      renderBarcodeSvg(barcodeRef.current, barcodeValue, {
        width: profile === "3x2" ? 1.4 : 1.9,
        height: profile === "3x2" ? 34 : 48,
        fontSize: profile === "3x2" ? 9 : 11,
        margin: 1,
      });
    }
  }, [barcodeValue, profile]);

  const originCode = getCityRoutingCode(lr.originCity);
  const destCode = getCityRoutingCode(lr.destinationCity);
  const companyName = company?.name || "JAIPUR GOLDEN LOGISTICS LTD";
  const commodity = lr.cargoDetails?.[0]?.description || "General Goods / Parcel";
  const singleWeight = lr.totalChargedWeightKg && totalPackages > 0
    ? (lr.totalChargedWeightKg / totalPackages).toFixed(1)
    : 0;

  const qrData = formatQrPayload(lr, pkgIndex, totalPackages);

  // Profile 1: 4" x 6" (100mm x 150mm) - Standard Roll Thermal Label
  if (profile === "4x6") {
    return (
      <div className="barcode-label-4x6 w-[384px] h-[576px] bg-white border-2 border-black p-3.5 flex flex-col justify-between text-black font-sans box-border select-none mx-auto shadow-sm print:shadow-none print:m-0 print:border-black print:page-break-after-always">
        {/* Row 1: Transporter Header */}
        <div className="border-b-2 border-black pb-1.5 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-black uppercase tracking-wider leading-none">
              {companyName}
            </h2>
            <p className="text-[9px] font-bold text-neutral-800 tracking-tight mt-0.5">
              CARGO EXPRESS &amp; CONTAINER FLEET SERVICE
            </p>
          </div>
          <div className="text-right">
            <span className="font-mono text-[9px] font-black uppercase bg-black text-white px-1.5 py-0.5 rounded-sm">
              {lr.paymentMode || "TBB"}
            </span>
          </div>
        </div>

        {/* Row 2: Massive Routing Header Box */}
        <div className="border-b-2 border-black py-2 bg-neutral-50 flex items-center justify-between px-2">
          <div>
            <span className="text-[10px] font-black uppercase text-neutral-600 block">
              Destination City
            </span>
            <div className="text-3xl font-black tracking-tight leading-none text-black flex items-baseline gap-1">
              <span>{destCode}</span>
              <span className="text-sm font-bold text-neutral-700">/ {lr.destinationCity}</span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[9px] font-bold text-neutral-600 block">Route Corridor</span>
            <div className="font-black text-xs font-mono flex items-center gap-1 justify-end">
              <span>{originCode}</span>
              <span>➔</span>
              <span className="underline">{destCode}</span>
            </div>
            <div className="mt-1">
              <span className="bg-black text-white text-[9px] font-black px-1.5 py-0.5 uppercase tracking-wider rounded-sm">
                DOOR DELIVERY
              </span>
            </div>
          </div>
        </div>

        {/* Row 3: Bilty / LR # & Giant Package Sequence */}
        <div className="grid grid-cols-2 border-b-2 border-black py-2 gap-2">
          <div className="border-r border-black pr-2">
            <span className="text-[9px] font-extrabold text-neutral-600 uppercase block">
              Bilty / LR Number
            </span>
            <span className="font-mono text-base font-black tracking-wider block">
              {lr.lrNumber}
            </span>
            <span className="font-mono text-[10px] text-neutral-700 block">
              Date: {new Date(lr.lrDate || lr.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
            </span>
          </div>
          <div className="pl-2 flex flex-col justify-center items-end text-right">
            <span className="text-[9px] font-black uppercase text-neutral-600 block">
              {isMaster ? "CONSOLIDATED" : "CARTON SERIAL"}
            </span>
            <span className="text-2xl font-black font-mono leading-none text-black">
              {isMaster ? "MASTER PALLET" : `BOX ${String(pkgIndex).padStart(2, "0")} / ${String(totalPackages).padStart(2, "0")}`}
            </span>
            <span className="text-[10px] font-bold font-mono text-neutral-700 mt-0.5">
              Wt: {singleWeight} Kg (Tot: {lr.totalChargedWeightKg || 0} Kg)
            </span>
          </div>
        </div>

        {/* Row 4: Scannable Code128 Barcode & 2D QR Code */}
        <div className="border-b-2 border-black py-2 flex items-center justify-between gap-2">
          <div className="flex-1 flex flex-col items-center justify-center">
            <svg ref={barcodeRef} className="w-full max-h-[56px]"></svg>
          </div>
          <div className="border-l border-neutral-300 pl-2 shrink-0 flex flex-col items-center">
            <QRCodeSVG value={qrData} size={58} level="M" />
            <span className="text-[8px] font-mono font-bold mt-0.5 text-neutral-600">SCAN POD</span>
          </div>
        </div>

        {/* Row 5: Consignee Delivery Address */}
        <div className="border-b-2 border-black py-1.5 text-left">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-black uppercase text-neutral-600">
              Deliver To (Consignee)
            </span>
            {lr.consignee?.phone && (
              <span className="font-mono text-[10px] font-bold">
                Ph: {lr.consignee.phone}
              </span>
            )}
          </div>
          <h3 className="text-sm font-black uppercase leading-tight truncate">
            {lr.consignee?.name || "Valued Consignee"}
          </h3>
          <p className="text-[10px] font-medium text-neutral-800 line-clamp-2 mt-0.5 leading-snug">
            {lr.consignee?.address
              ? [lr.consignee.address.street, lr.consignee.address.city, lr.consignee.address.state, lr.consignee.address.pincode].filter(Boolean).join(", ")
              : lr.deliveryAddress || lr.destinationCity}
          </p>
        </div>

        {/* Row 6: Shipper & Cargo Breakdown */}
        <div className="grid grid-cols-2 border-b-2 border-black py-1 text-[10px] gap-2">
          <div>
            <span className="text-[8px] font-bold text-neutral-600 uppercase block">Booked By (Consignor)</span>
            <span className="font-bold truncate block">{lr.consignor?.name || "Shipper"}</span>
          </div>
          <div className="text-right">
            <span className="text-[8px] font-bold text-neutral-600 uppercase block">Commodity Description</span>
            <span className="font-bold truncate block">{commodity}</span>
          </div>
        </div>

        {/* Row 7: Statutory & Handling Barcode Footer */}
        <div className="pt-1 flex items-center justify-between text-[9px] font-mono font-bold">
          <div>
            {lr.eWayBillNumber ? (
              <span>EWB: <strong>{lr.eWayBillNumber}</strong></span>
            ) : (
              <span>EWB: EXEMPT / LOCAL</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 uppercase tracking-wider text-[8px] font-black">
            <span>↑↑ THIS SIDE UP</span>
            <span>•</span>
            <span>FRAGILE</span>
          </div>
        </div>
      </div>
    );
  }

  // Profile 2: 3" x 2" (75mm x 50mm) - Compact Carton Label
  if (profile === "3x2") {
    return (
      <div className="barcode-label-3x2 w-[320px] h-[213px] bg-white border-2 border-black p-2 flex flex-col justify-between text-black font-sans box-border select-none mx-auto shadow-sm print:shadow-none print:m-0 print:border-black print:page-break-after-always">
        {/* Header */}
        <div className="border-b border-black pb-1 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase leading-none truncate max-w-[200px]">
            {companyName}
          </span>
          <span className="font-mono text-[9px] font-black uppercase bg-black text-white px-1 rounded-sm">
            {destCode}
          </span>
        </div>

        {/* Middle: LR #, Box # and Barcode */}
        <div className="flex items-center justify-between py-1">
          <div>
            <div className="font-mono text-xs font-black">{lr.lrNumber}</div>
            <div className="text-xs font-black mt-0.5">
              {isMaster ? "MASTER PALLET" : `BOX ${pkgIndex} OF ${totalPackages}`}
            </div>
            <div className="text-[9px] font-bold text-neutral-700 truncate max-w-[170px]">
              To: {lr.consignee?.name}
            </div>
          </div>
          <div className="shrink-0 pl-1">
            <QRCodeSVG value={qrData} size={46} level="M" />
          </div>
        </div>

        {/* Barcode SVG */}
        <div className="w-full flex justify-center border-t border-black pt-1">
          <svg ref={barcodeRef} className="w-full max-h-[42px]"></svg>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-[8px] font-mono font-bold border-t border-neutral-300 pt-0.5">
          <span>{lr.originCity} ➔ {lr.destinationCity}</span>
          <span>{singleWeight} KG</span>
        </div>
      </div>
    );
  }

  // Profile 3: A4 Sheet Grid Cell (2x2 or 4 labels per page)
  return (
    <div className="barcode-label-a4 border border-black p-3 bg-white text-black font-sans flex flex-col justify-between h-[340px] shadow-sm">
      <div className="border-b border-black pb-1 flex items-center justify-between">
        <h3 className="text-xs font-black uppercase">{companyName}</h3>
        <span className="font-mono font-black text-xs bg-black text-white px-1.5 py-0.5 rounded">
          {destCode}
        </span>
      </div>

      <div className="py-2 flex items-center justify-between">
        <div>
          <span className="text-[9px] font-bold text-neutral-500 uppercase block">LR / Bilty No</span>
          <span className="font-mono text-sm font-black">{lr.lrNumber}</span>
          <div className="text-lg font-black mt-1">
            {isMaster ? "MASTER PALLET" : `BOX ${pkgIndex} OF ${totalPackages}`}
          </div>
        </div>
        <QRCodeSVG value={qrData} size={60} level="M" />
      </div>

      <div className="py-1 flex justify-center">
        <svg ref={barcodeRef} className="w-full max-h-[48px]"></svg>
      </div>

      <div className="border-t border-black pt-1.5 text-[10px]">
        <div className="font-bold truncate">To: {lr.consignee?.name}</div>
        <div className="text-neutral-600 truncate">{lr.destinationCity} • {singleWeight} Kg</div>
      </div>
    </div>
  );
}

export function ConsignmentBarcodeModal({
  open,
  onOpenChange,
  lr,
  company,
  onOpenScanner,
}) {
  const [profile, setProfile] = useState("4x6"); // "4x6" | "3x2" | "a4"
  const [rangeMode, setRangeMode] = useState("ALL"); // "ALL" | "MASTER" | "CUSTOM"
  const [customStart, setCustomStart] = useState(1);
  const [customEnd, setCustomEnd] = useState(1);

  useEffect(() => {
    if (lr) {
      setCustomStart(1);
      setCustomEnd(lr.totalPackages || 1);
      setRangeMode("ALL");
    }
  }, [lr]);

  if (!lr) return null;

  const totalPkgs = Math.max(1, Number(lr.totalPackages) || 1);

  // Determine list of package indexes to render
  let packageIndexes = [];
  if (rangeMode === "ALL") {
    packageIndexes = Array.from({ length: totalPkgs }, (_, i) => i + 1);
  } else if (rangeMode === "MASTER") {
    packageIndexes = [1];
  } else if (rangeMode === "CUSTOM") {
    const s = Math.max(1, Math.min(customStart, totalPkgs));
    const e = Math.max(s, Math.min(customEnd, totalPkgs));
    packageIndexes = Array.from({ length: e - s + 1 }, (_, i) => s + i);
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-100 p-6 print:p-0 print:bg-white print:max-w-none print:max-h-none print:overflow-visible">
        {/* MODAL HEADER (Hidden on print) */}
        <DialogHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-300 print:hidden">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Barcode className="size-5 text-amber-600" />
              Thermal Cargo Label Engine &amp; Carton Barcode Generator
            </DialogTitle>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              LR #{lr.lrNumber} • {lr.originCity} ➔ {lr.destinationCity} • {totalPkgs} Cartons ({lr.totalChargedWeightKg || 0} Kg)
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onOpenScanner && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onOpenScanner(lr);
                }}
                className="text-xs font-bold border-indigo-300 text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                title="Open Dock Scanner to verify loaded boxes"
              >
                <ScanLine className="size-3.5 mr-1" />
                Dock Scanner
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={handlePrint}
              className="text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white shadow-sm"
              title="Print directly to Zebra, TSC, TVS or laser printer"
            >
              <Printer className="size-3.5 mr-1.5" />
              Print Stickers ({packageIndexes.length})
            </Button>
          </div>
        </DialogHeader>

        {/* CONTROLS TOOLBAR (Hidden on print) */}
        <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Profile Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Printer Format:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setProfile("4x6")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    profile === "4x6"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  4" x 6" (Standard Roll)
                </button>
                <button
                  type="button"
                  onClick={() => setProfile("3x2")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    profile === "3x2"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  3" x 2" (Compact)
                </button>
                <button
                  type="button"
                  onClick={() => setProfile("a4")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    profile === "a4"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  A4 Sticker Sheet (Grid)
                </button>
              </div>
            </div>

            {/* Print Range Selector */}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Print Range:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setRangeMode("ALL")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    rangeMode === "ALL"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  All ({totalPkgs})
                </button>
                <button
                  type="button"
                  onClick={() => setRangeMode("MASTER")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    rangeMode === "MASTER"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Master Pallet
                </button>
                <button
                  type="button"
                  onClick={() => setRangeMode("CUSTOM")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                    rangeMode === "CUSTOM"
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  Custom Range
                </button>
              </div>
            </div>
          </div>

          {rangeMode === "CUSTOM" && (
            <div className="flex items-center gap-3 pt-2 border-t border-slate-100 text-xs">
              <span className="font-bold text-slate-700">Specify Package Range:</span>
              <div className="flex items-center gap-2">
                <span>Box #</span>
                <Input
                  type="number"
                  min="1"
                  max={totalPkgs}
                  value={customStart}
                  onChange={(e) => setCustomStart(Number(e.target.value) || 1)}
                  className="w-16 h-8 text-xs font-mono font-bold"
                />
                <span>to</span>
                <Input
                  type="number"
                  min="1"
                  max={totalPkgs}
                  value={customEnd}
                  onChange={(e) => setCustomEnd(Number(e.target.value) || totalPkgs)}
                  className="w-16 h-8 text-xs font-mono font-bold"
                />
                <span className="text-slate-500 font-mono">
                  ({Math.max(1, customEnd - customStart + 1)} stickers)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* PRINTABLE CONTAINER */}
        <div id="printable-thermal-labels-area" className="py-2">
          {profile === "a4" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2 print:gap-4">
              {packageIndexes.map((idx) => (
                <BarcodeLabelCard
                  key={`a4-${idx}`}
                  lr={lr}
                  company={company}
                  pkgIndex={idx}
                  totalPackages={totalPkgs}
                  profile="a4"
                  isMaster={rangeMode === "MASTER"}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 print:block print:gap-0">
              {packageIndexes.map((idx) => (
                <div key={`roll-${idx}`} className="print:page-break-after-always">
                  <BarcodeLabelCard
                    lr={lr}
                    company={company}
                    pkgIndex={idx}
                    totalPackages={totalPkgs}
                    profile={profile}
                    isMaster={rangeMode === "MASTER"}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* THERMAL PRINT CSS INJECTION FOR ZERO-MARGIN CUTS */}
        <style jsx global>{`
          @media print {
            body {
              background: #ffffff !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            .print\\:page-break-after-always {
              page-break-after: always !important;
              break-after: page !important;
            }
            @page {
              size: ${profile === "4x6" ? "100mm 150mm" : profile === "3x2" ? "75mm 50mm" : "A4"};
              margin: 0mm;
            }
          }
        `}</style>
      </DialogContent>
    </Dialog>
  );
}

