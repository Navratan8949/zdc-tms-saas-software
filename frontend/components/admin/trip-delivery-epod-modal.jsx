"use client";

import { useState, useRef, useEffect } from "react";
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
  PackageCheck,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldAlert,
  FileText,
  PenTool,
  RotateCcw,
  ExternalLink,
  Loader2,
  Info,
} from "lucide-react";
import { uploadFile } from "@/service/upload.service";
import { toast } from "sonner";

export function TripDeliveryEpodModal({
  open,
  onOpenChange,
  trip,
  onDeliveryComplete,
}) {
  const [activeSubTab, setActiveSubTab] = useState("epod"); // "epod" | "claims" | "halting"
  const [submitting, setSubmitting] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);

  // Form State
  const [form, setForm] = useState({
    condition: "OK",
    receivedBy: "",
    receiverPhone: "",
    receiverDesignation: "Store Manager",
    podUrl: "",
    receiverStampUrl: "",
    receiverSignatureUrl: "",
    cargoPhotos: [],
    receiverRemarks: "",
    odometerEnd: 0,

    // Shortage & Damage Fields
    shortPackages: 0,
    damagedPackages: 0,
    damageSeverity: "NONE",
    shortageDetails: "",
    claimedAmount: 0,
    liabilityAssignedTo: "TRANSPORTER",

    // Halting Demurrage Fields
    reportingDate: "",
    releaseDate: "",
    freeHoursAllowed: 24,
    haltingRatePerDay: 1500,
  });

  // Canvas for Digital Signature Pad
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const stampInputRef = useRef(null);
  const podDocInputRef = useRef(null);

  // Initialize form when trip changes
  useEffect(() => {
    if (trip) {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 28 * 3600 * 1000); // 28 hours ago for default reporting
      
      const formatIsoForInput = (d) => {
        try {
          return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
        } catch (e) {
          return "";
        }
      };

      setForm({
        condition: "OK",
        receivedBy: trip.destinationContactPerson || trip.destinationContactName || "Ramesh Verma (Godown In-Charge)",
        receiverPhone: trip.destinationContactPhone || "9829012345",
        receiverDesignation: "Warehouse In-charge",
        podUrl: "",
        receiverStampUrl: "",
        receiverSignatureUrl: "",
        cargoPhotos: [],
        receiverRemarks: "Consignment verified and unloaded safely at destination godown.",
        odometerEnd: (trip.odometerStart || 0) + (trip.route?.distanceKm || 280),
        shortPackages: 0,
        damagedPackages: 0,
        damageSeverity: "NONE",
        shortageDetails: "",
        claimedAmount: 0,
        liabilityAssignedTo: trip.isMarketVehicle ? "MARKET_BROKER" : "TRANSPORTER",
        reportingDate: formatIsoForInput(yesterday),
        releaseDate: formatIsoForInput(now),
        freeHoursAllowed: 24,
        haltingRatePerDay: 1500,
      });
      setHasSignature(false);
      clearSignature();
    }
  }, [trip]);

  // Digital Signature Canvas Helpers
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.lineTo(x, y);
    ctx.strokeStyle = "#1e3a8a"; // Deep navy ink
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL("image/png");
      setForm((prev) => ({ ...prev, receiverSignatureUrl: dataUrl }));
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    setForm((prev) => ({ ...prev, receiverSignatureUrl: "" }));
  };

  // Upload Handlers
  const handleStampUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingStamp(true);
      const res = await uploadFile(file);
      setForm((prev) => ({ ...prev, receiverStampUrl: res.url || URL.createObjectURL(file) }));
      toast.success("Consignee Stamp / Seal attached successfully!");
    } catch (err) {
      toast.error("Failed to upload rubber stamp photo");
    } finally {
      setUploadingStamp(false);
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingDoc(true);
      const res = await uploadFile(file);
      setForm((prev) => ({ ...prev, podUrl: res.url || URL.createObjectURL(file) }));
      toast.success("Scanned POD Document attached successfully!");
    } catch (err) {
      toast.error("Failed to upload POD file");
    } finally {
      setUploadingDoc(false);
    }
  };

  // Live Halting Calculations
  const haltingStats = (() => {
    if (!form.reportingDate || !form.releaseDate) {
      return { totalHours: 0, haltingHours: 0, billableDays: 0, totalCharges: 0 };
    }
    const rep = new Date(form.reportingDate);
    const rel = new Date(form.releaseDate);
    if (rel <= rep) return { totalHours: 0, haltingHours: 0, billableDays: 0, totalCharges: 0 };

    const totalHours = Math.round(((rel.getTime() - rep.getTime()) / (1000 * 3600)) * 10) / 10;
    const extraHours = Math.max(0, totalHours - Number(form.freeHoursAllowed || 24));
    const billableDays = extraHours > 0 ? Math.ceil(extraHours / 24) : 0;
    const totalCharges = billableDays * Number(form.haltingRatePerDay || 1500);

    return { totalHours, haltingHours: extraHours, billableDays, totalCharges };
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.receivedBy.trim()) {
      toast.error("Receiver Name is mandatory for legal Proof of Delivery.");
      setActiveSubTab("epod");
      return;
    }

    try {
      setSubmitting(true);
      await onDeliveryComplete(form);
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.message || "Delivery confirmation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                <PackageCheck className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-extrabold text-slate-900">
                  Digital e-POD & Delivery Hub: #{trip?.tripNumber}
                </DialogTitle>
                <p className="text-xs text-slate-500 font-medium">
                  {trip?.originBranchId?.name || "Jaipur Hub"} ➔ {trip?.destinationCity || "Delhi NCR"} • {trip?.vehicleNumber} ({trip?.driverName})
                </p>
              </div>
            </div>

            {/* Condition Status Badge */}
            <span
              className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${
                form.condition === "OK"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200 animate-pulse"
              }`}
            >
              {form.condition === "OK" ? "🟢 Sound Delivery" : `⚠️ ${form.condition}`}
            </span>
          </div>

          {/* Sub Tabs */}
          <div className="flex items-center gap-2 mt-4 bg-slate-100/80 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSubTab("epod")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeSubTab === "epod"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <PenTool className="size-3.5" />
              1. e-POD & Signatures
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("claims")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeSubTab === "claims"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              } ${form.condition !== "OK" ? "text-rose-600 font-extrabold" : ""}`}
            >
              <ShieldAlert className="size-3.5" />
              2. Shortage & Damage {form.condition !== "OK" && "(Active)"}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab("halting")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeSubTab === "halting"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              } ${haltingStats.totalCharges > 0 ? "text-amber-600 font-extrabold" : ""}`}
            >
              <Clock className="size-3.5" />
              3. Detention & Halting {haltingStats.totalCharges > 0 && `(₹${haltingStats.totalCharges})`}
            </button>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto sleek-scrollbar py-4 space-y-4">
          {/* TAB 1: e-POD & DIGITAL SIGNATURES */}
          {activeSubTab === "epod" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Received By (Name) *</Label>
                  <Input
                    required
                    placeholder="e.g. Ramesh Verma"
                    value={form.receivedBy}
                    onChange={(e) => setForm({ ...form, receivedBy: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Receiver Contact Phone</Label>
                  <Input
                    placeholder="e.g. +91 9876543210"
                    value={form.receiverPhone}
                    onChange={(e) => setForm({ ...form, receiverPhone: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Receiver Designation</Label>
                  <Input
                    placeholder="Warehouse Manager / Receiver"
                    value={form.receiverDesignation}
                    onChange={(e) => setForm({ ...form, receiverDesignation: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
              </div>

              {/* Multi-Factor Verification: Stamp & Digital Signature Pad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {/* 1. Touch / Mouse Signature Pad */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <PenTool className="size-3.5 text-blue-600" />
                      Receiver Digital Signature
                    </Label>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                    >
                      <RotateCcw className="size-3" /> Clear
                    </button>
                  </div>
                  <div className="border-2 border-dashed border-slate-300 rounded-xl bg-white overflow-hidden relative cursor-crosshair">
                    <canvas
                      ref={canvasRef}
                      width={280}
                      height={120}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="w-full h-[120px] touch-none"
                    />
                    {!hasSignature && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-300 text-xs font-medium">
                        Sign here with touch or mouse
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Finger/stylus sign captured and timestamped on legal delivery certificate.
                  </p>
                </div>

                {/* 2. Rubber Stamp & POD Scanned Photo Upload */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3 space-y-3">
                  <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Upload className="size-3.5 text-emerald-600" />
                    Consignee Rubber Stamp / Seal
                  </Label>

                  <input
                    type="file"
                    ref={stampInputRef}
                    onChange={handleStampUpload}
                    accept="image/*"
                    className="hidden"
                  />

                  <div className="flex items-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => stampInputRef.current?.click()}
                      disabled={uploadingStamp}
                      className="rounded-xl border-slate-300 bg-white text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 h-9"
                    >
                      {uploadingStamp ? (
                        <Loader2 className="size-3.5 animate-spin text-emerald-600" />
                      ) : (
                        <Upload className="size-3.5 text-emerald-600" />
                      )}
                      {uploadingStamp ? "Uploading..." : "Upload Stamp Photo"}
                    </Button>

                    {form.receiverStampUrl && (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" /> Stamp Attached
                      </span>
                    )}
                  </div>

                  {/* Scanned Physical POD Document */}
                  <div className="pt-2 border-t border-slate-200">
                    <Label className="text-xs font-bold text-slate-800 block mb-1">
                      Scanned Physical Bilty / POD (Optional)
                    </Label>
                    <input
                      type="file"
                      ref={podDocInputRef}
                      onChange={handleDocUpload}
                      accept="image/*,application/pdf"
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => podDocInputRef.current?.click()}
                        disabled={uploadingDoc}
                        className="rounded-xl border-slate-300 bg-white text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 h-8"
                      >
                        {uploadingDoc ? (
                          <Loader2 className="size-3 animate-spin text-blue-600" />
                        ) : (
                          <FileText className="size-3 text-blue-600" />
                        )}
                        {uploadingDoc ? "Uploading..." : "Attach Document"}
                      </Button>
                      {form.podUrl && (
                        <a
                          href={form.podUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-blue-600 underline font-semibold flex items-center gap-1"
                        >
                          <ExternalLink className="size-3" /> View POD
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Remarks & Final Odometer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Delivery Remarks / Gate Pass Ref</Label>
                  <Input
                    placeholder="e.g. Unloaded at Gate 3 with zero handling damages"
                    value={form.receiverRemarks}
                    onChange={(e) => setForm({ ...form, receiverRemarks: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Unloading Odometer (KM)</Label>
                  <Input
                    type="number"
                    value={form.odometerEnd}
                    onChange={(e) => setForm({ ...form, odometerEnd: Number(e.target.value) })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SHORTAGE & DAMAGE CLAIMS */}
          {activeSubTab === "claims" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <Label className="text-xs font-bold text-slate-800">Delivery Cargo Condition *</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { val: "OK", label: "Sound & Complete", icon: "🟢", border: "border-emerald-300 bg-emerald-50/50 text-emerald-800" },
                    { val: "SHORTAGE", label: "Missing Pkgs", icon: "🟡", border: "border-amber-300 bg-amber-50/50 text-amber-800" },
                    { val: "DAMAGED", label: "Broken / Damaged", icon: "🔴", border: "border-rose-300 bg-rose-50/50 text-rose-800" },
                    { val: "SHORTAGE_AND_DAMAGED", label: "Both Issues", icon: "⚠️", border: "border-purple-300 bg-purple-50/50 text-purple-800" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setForm({ ...form, condition: opt.val })}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-left transition flex items-center gap-2 ${
                        form.condition === opt.val
                          ? `${opt.border} ring-2 ring-blue-500`
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{opt.icon}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {form.condition !== "OK" ? (
                <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-4">
                  <div className="flex items-center gap-2 text-rose-800 font-bold text-xs">
                    <ShieldAlert className="size-4 text-rose-600" />
                    Formal Shortage & Damage Certificate (SDC) will be auto-generated upon submission.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs font-bold text-slate-700">Missing Packages (Shortage)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={form.shortPackages}
                        onChange={(e) => setForm({ ...form, shortPackages: Number(e.target.value) })}
                        className="mt-1 text-xs rounded-xl border-rose-200 bg-white text-rose-700 font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-bold text-slate-700">Damaged Packages</Label>
                      <Input
                        type="number"
                        min="0"
                        value={form.damagedPackages}
                        onChange={(e) => setForm({ ...form, damagedPackages: Number(e.target.value) })}
                        className="mt-1 text-xs rounded-xl border-rose-200 bg-white text-rose-700 font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-bold text-slate-700">Damage Severity</Label>
                      <select
                        value={form.damageSeverity}
                        onChange={(e) => setForm({ ...form, damageSeverity: e.target.value })}
                        className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 font-semibold"
                      >
                        <option value="NONE">None</option>
                        <option value="MINOR_LEAKAGE">Minor Seal Leakage</option>
                        <option value="CARTON_CRUSHED">Carton Crushed / Torn</option>
                        <option value="WATER_DAMAGE">Rain / Water Moisture</option>
                        <option value="TOTAL_LOSS">Total Loss / Unusable</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs font-bold text-slate-700">Estimated Claim Value (₹)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={form.claimedAmount}
                        onChange={(e) => setForm({ ...form, claimedAmount: Number(e.target.value) })}
                        className="mt-1 text-xs rounded-xl border-slate-200 bg-white"
                        placeholder="Value claimed by consignee"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-bold text-slate-700">Liability Assigned To</Label>
                      <select
                        value={form.liabilityAssignedTo}
                        onChange={(e) => setForm({ ...form, liabilityAssignedTo: e.target.value })}
                        className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 font-semibold"
                      >
                        <option value="TRANSPORTER">Transporter Account (Company Loss)</option>
                        <option value="DRIVER">Driver Liability (Deduct from Salary)</option>
                        <option value="MARKET_BROKER">Market Fleet Broker (Deduct from LHA)</option>
                        <option value="CONSIGNOR_PACKAGING">Consignor Defective Packaging</option>
                        <option value="INSURANCE_CLAIM">Marine Transit Insurance Claim</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <Label className="text-xs font-bold text-slate-700">Discrepancy Details / Surveyor Notes *</Label>
                    <Input
                      required
                      placeholder="e.g. 2 bags found torn with grain leakage at corner of truck floor"
                      value={form.shortageDetails}
                      onChange={(e) => setForm({ ...form, shortageDetails: e.target.value })}
                      className="mt-1 text-xs rounded-xl border-rose-300 bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/40 space-y-2">
                  <CheckCircle2 className="size-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-extrabold text-emerald-900">100% Sound Delivery Acknowledged</p>
                  <p className="text-xs text-emerald-700 max-w-md mx-auto">
                    All packages received intact with no shortage or damage reported by consignee. No claim certificate will be generated.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DETENTION & HALTING DEMURRAGE */}
          {activeSubTab === "halting" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex items-start gap-3">
                <Info className="size-4 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-900 leading-relaxed">
                  Indian transport rules allow standard 24 hours free unloading time. Any waiting hours beyond this grace period automatically calculate billable demurrage/halting charges.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Vehicle Arrival at Godown (Reporting)</Label>
                  <Input
                    type="datetime-local"
                    value={form.reportingDate}
                    onChange={(e) => setForm({ ...form, reportingDate: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Unloading Completion (Release)</Label>
                  <Input
                    type="datetime-local"
                    value={form.releaseDate}
                    onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Free Grace Hours Allowed</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.freeHoursAllowed}
                    onChange={(e) => setForm({ ...form, freeHoursAllowed: Number(e.target.value) })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Halting Rate Per Day (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.haltingRatePerDay}
                    onChange={(e) => setForm({ ...form, haltingRatePerDay: Number(e.target.value) })}
                    className="mt-1 text-xs rounded-xl"
                  />
                </div>
              </div>

              {/* Real-time Halting Demurrage Calculation Card */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">Total Waiting at Godown:</span>
                  <span className="font-extrabold text-slate-900">{haltingStats.totalHours} Hours</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">Extra Hours (Beyond {form.freeHoursAllowed} hrs):</span>
                  <span className="font-extrabold text-amber-700">{haltingStats.haltingHours} Hours</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-semibold">Billable Halting Days:</span>
                  <span className="font-extrabold text-amber-800">{haltingStats.billableDays} Day(s)</span>
                </div>
                <div className="border-t border-amber-200/80 pt-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800">Total Demurrage Halting Bill:</span>
                  <span className="text-base font-black text-amber-700">
                    ₹{haltingStats.totalCharges.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-bold"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center gap-2 h-10 px-5"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <PackageCheck className="size-4" />
              )}
              {submitting ? "Recording e-POD..." : "Confirm Delivery & Issue e-POD"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
