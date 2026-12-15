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
import {
  ScanLine,
  Barcode,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Truck,
  Package,
  Layers,
  ArrowRight,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { verifyLRBarcode } from "@/service/lr.service";
import { toast } from "sonner";

export function BarcodeScannerModal({
  open,
  onOpenChange,
  targetLR,
}) {
  const [scanInput, setScanInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastScanResult, setLastScanResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Map of verified packages: { [pkgNum]: { timestamp, barcode } }
  const [scannedMap, setScannedMap] = useState({});

  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setScanInput("");
      setLastScanResult(null);
      setErrorMsg("");
      setScannedMap({});
      setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 200);
    }
  }, [open, targetLR]);

  const totalExpectedPkgs = targetLR ? Math.max(1, targetLR.totalPackages || 1) : 0;
  const verifiedCount = Object.keys(scannedMap).length;
  const progressPercent = totalExpectedPkgs > 0 ? Math.round((verifiedCount / totalExpectedPkgs) * 100) : 0;

  const playBeep = (isSuccess) => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (isSuccess) {
        osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch A5 chime
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } else {
        osc.frequency.setValueAtTime(220, ctx.currentTime); // Low pitch warning buzz
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch (e) {
      // AudioContext not supported
    }
  };

  const handleScanSubmit = async (e) => {
    if (e) e.preventDefault();
    const barcode = scanInput.trim();
    if (!barcode) return;

    setLoading(true);
    setErrorMsg("");

    try {
      const res = await verifyLRBarcode(barcode);
      const v = res.verification;

      // Check if duplicate scan
      if (scannedMap[v.packageNumber]) {
        setErrorMsg(`Duplicate Scan: Box #${v.packageNumber} was already verified at ${new Date(scannedMap[v.packageNumber].timestamp).toLocaleTimeString()}`);
        playBeep(false);
      } else {
        // Successful verification
        setScannedMap((prev) => ({
          ...prev,
          [v.packageNumber]: {
            timestamp: new Date(),
            barcode,
          },
        }));
        setLastScanResult(v);
        playBeep(true);
        toast.success(`✓ Box ${v.packageNumber} of ${v.totalPackages} verified!`);
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Invalid barcode or LR not found";
      setErrorMsg(msg);
      playBeep(false);
      toast.error(msg);
    } finally {
      setLoading(false);
      setScanInput("");
      if (inputRef.current) inputRef.current.focus();
    }
  };

  const handleSimulateQuickScan = (pkgNum) => {
    const lrNo = targetLR?.lrNumber || "JPR/LR000426-27";
    const pad = String(pkgNum).padStart(2, "0");
    const barcode = `${lrNo}-P${pad}`;
    setScanInput(barcode);
    setTimeout(() => {
      // Call scan directly
      verifyLRBarcode(barcode)
        .then((res) => {
          const v = res.verification;
          if (scannedMap[v.packageNumber]) {
            setErrorMsg(`Duplicate Scan: Box #${v.packageNumber} was already scanned`);
            playBeep(false);
          } else {
            setScannedMap((prev) => ({
              ...prev,
              [v.packageNumber]: { timestamp: new Date(), barcode },
            }));
            setLastScanResult(v);
            playBeep(true);
            toast.success(`✓ Box ${v.packageNumber} of ${v.totalPackages} verified!`);
          }
          setScanInput("");
        })
        .catch((err) => {
          setErrorMsg(err?.response?.data?.message || "Scan failed");
          playBeep(false);
        });
    }, 50);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto bg-slate-50 p-6">
        <DialogHeader className="border-b border-slate-200 pb-3 flex flex-row items-center justify-between">
          <div>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <ScanLine className="size-5 text-indigo-600" />
              Warehouse Dock Scanner &amp; Carton Verification
            </DialogTitle>
            {targetLR && (
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                LR #{targetLR.lrNumber} • {targetLR.originCity} ➔ {targetLR.destinationCity} • Consignee: {targetLR.consignee?.name}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 text-xs flex items-center gap-1 font-bold"
            title="Toggle scanner audio chime"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="size-3.5 text-emerald-600" />
                <span>Audio ON</span>
              </>
            ) : (
              <>
                <VolumeX className="size-3.5 text-slate-400" />
                <span>Audio OFF</span>
              </>
            )}
          </button>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* SCANNER INPUT CARD */}
          <div className="bg-white p-4 rounded-2xl border-2 border-indigo-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                <Barcode className="size-4 text-indigo-600" />
                Scan Handheld Barcode Gun / Type Carton Code:
              </label>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                Plug-and-play with Zebra, Honeywell, TVS USB/Bluetooth Scanner
              </span>
            </div>

            <form onSubmit={handleScanSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  ref={inputRef}
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Scan barcode here (e.g. JPR/LR000426-27-P01) or press Enter..."
                  className="h-11 font-mono text-sm uppercase font-bold border-indigo-200 focus:ring-2 focus:ring-indigo-500 bg-indigo-50/30"
                  disabled={loading}
                />
                {loading && (
                  <div className="absolute right-3 top-3 text-xs font-bold text-indigo-600 animate-pulse">
                    Verifying...
                  </div>
                )}
              </div>
              <Button
                type="submit"
                disabled={loading || !scanInput.trim()}
                className="h-11 px-5 font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
              >
                Verify
              </Button>
            </form>

            {/* Quick Simulate Pills for User convenience */}
            {targetLR && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 font-bold">Quick Click to Simulate Scan:</span>
                {Array.from({ length: Math.min(8, totalExpectedPkgs) }, (_, i) => i + 1).map((p) => {
                  const isScanned = !!scannedMap[p];
                  return (
                    <button
                      key={`btn-pkg-${p}`}
                      type="button"
                      onClick={() => handleSimulateQuickScan(p)}
                      className={`px-2 py-0.5 rounded font-mono font-bold border transition ${
                        isScanned
                          ? "bg-emerald-100 border-emerald-300 text-emerald-800"
                          : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-indigo-50 hover:border-indigo-300"
                      }`}
                    >
                      {isScanned ? `✓ Box ${p}` : `Box ${p}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ERROR ALERT */}
          {errorMsg && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800 flex items-center gap-2 animate-in fade-in">
              <AlertTriangle className="size-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* VERIFICATION STATUS & PROGRESS BAR */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Cargo Verification Progress
                </span>
                <div className="text-lg font-black text-slate-900 mt-0.5">
                  {verifiedCount} of {totalExpectedPkgs} Cartons Verified
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black font-mono text-indigo-600">
                  {progressPercent}%
                </span>
                {verifiedCount === totalExpectedPkgs && totalExpectedPkgs > 0 && (
                  <span className="block text-[11px] font-bold text-emerald-600">
                    ✓ 100% COMPLETE
                  </span>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className={`h-full transition-all duration-300 ${
                  verifiedCount === totalExpectedPkgs && totalExpectedPkgs > 0
                    ? "bg-emerald-600"
                    : "bg-indigo-600"
                }`}
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>

            {/* Visual Box Grid */}
            <div className="pt-2">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-2">
                Carton Checklist Grid:
              </span>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {Array.from({ length: totalExpectedPkgs }, (_, i) => i + 1).map((pkgNum) => {
                  const isScanned = !!scannedMap[pkgNum];
                  return (
                    <div
                      key={`grid-${pkgNum}`}
                      className={`p-2 rounded-xl text-center border font-mono transition flex flex-col items-center justify-center ${
                        isScanned
                          ? "bg-emerald-50 border-emerald-400 text-emerald-900 shadow-sm scale-105"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      }`}
                    >
                      <span className="text-xs font-black">
                        #{String(pkgNum).padStart(2, "0")}
                      </span>
                      <span className="text-[9px] font-bold mt-0.5">
                        {isScanned ? "VERIFIED" : "PENDING"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* LAST SCANNED DETAILS CARD */}
          {lastScanResult && (
            <div className="bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-4 shadow-sm animate-in fade-in">
              <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-5 text-emerald-600" />
                  <span className="text-xs font-black uppercase text-emerald-950">
                    Recently Verified Carton
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-200 px-2 py-0.5 rounded">
                  Box {lastScanResult.packageNumber} of {lastScanResult.totalPackages}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mt-3">
                <div>
                  <span className="text-[10px] text-emerald-800 block">LR Number</span>
                  <span className="font-mono font-bold text-slate-900">{lastScanResult.lrNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-800 block">Corridor</span>
                  <span className="font-bold text-slate-900">
                    {lastScanResult.originCity} ➔ {lastScanResult.destinationCity}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-800 block">Consignee</span>
                  <span className="font-bold text-slate-900 truncate block">
                    {lastScanResult.consigneeName}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-800 block">Weight</span>
                  <span className="font-mono font-bold text-slate-900">{lastScanResult.weightKg} Kg</span>
                </div>
              </div>
            </div>
          )}

          {/* COMPLETION BANNER */}
          {verifiedCount === totalExpectedPkgs && totalExpectedPkgs > 0 && (
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-600 text-white p-4 flex items-center justify-between shadow-md">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm">
                  <CheckCircle2 className="size-6" />
                </div>
                <div>
                  <h4 className="text-sm font-black uppercase tracking-wide">
                    All {totalExpectedPkgs} Cartons 100% Accounted For!
                  </h4>
                  <p className="text-xs text-emerald-100">
                    Zero missing packages. Cargo is sealed and ready for truck dispatch.
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                onClick={() => onOpenChange(false)}
                className="bg-white text-emerald-900 hover:bg-emerald-50 font-bold text-xs"
              >
                Close &amp; Proceed
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

