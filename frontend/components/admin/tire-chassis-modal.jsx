"use client";

import { useState, useEffect } from "react";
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
  Truck,
  Disc,
  Plus,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  X,
  Gauge,
  ArrowDownUp,
  Loader2,
  Calendar,
  Layers,
} from "lucide-react";
import { getVehicleTireLayout, fitTire, dismountTire, addTireInspection } from "@/service/tire.service";
import { toast } from "sonner";

export function TireChassisModal({ open, onOpenChange, vehicleNumber, vehicles = [], onTireChanged }) {
  const [activeVehNum, setActiveVehNum] = useState(vehicleNumber || "");
  const [loading, setLoading] = useState(true);
  const [layoutData, setLayoutData] = useState(null);

  useEffect(() => {
    if (vehicleNumber) {
      setActiveVehNum(vehicleNumber);
    }
  }, [vehicleNumber]);

  // Mount Modal State
  const [mountModalOpen, setMountModalOpen] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState("");
  const [selectedTireId, setSelectedTireId] = useState("");
  const [mountOdo, setMountOdo] = useState("");
  const [mountSubmitting, setMountSubmitting] = useState(false);

  // Dismount Modal State
  const [dismountModalOpen, setDismountModalOpen] = useState(false);
  const [dismountTargetTire, setDismountTargetTire] = useState(null);
  const [dismountOdo, setDismountOdo] = useState("");
  const [dismountReason, setDismountReason] = useState("Tire Rotation / Wear");
  const [dismountStatus, setDismountStatus] = useState("IN_STOCK");
  const [dismountTreadMm, setDismountTreadMm] = useState("");
  const [dismountSubmitting, setDismountSubmitting] = useState(false);

  // Quick Inspection Modal
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [inspectTargetTire, setInspectTargetTire] = useState(null);
  const [inspectTread, setInspectTread] = useState("");
  const [inspectPsi, setInspectPsi] = useState("110");
  const [inspectSubmitting, setInspectSubmitting] = useState(false);

  // Tire Rotation / Axle Swap Modal
  const [rotateModalOpen, setRotateModalOpen] = useState(false);
  const [rotateSourceTire, setRotateSourceTire] = useState(null);
  const [targetRotatePos, setTargetRotatePos] = useState("");
  const [rotateOdo, setRotateOdo] = useState("");
  const [rotateSubmitting, setRotateSubmitting] = useState(false);

  const AXLE_POSITIONS = [
    { code: "FL", label: "Front Left (Steer)" },
    { code: "FR", label: "Front Right (Steer)" },
    { code: "R1-LO", label: "Drive 1 Left Outer" },
    { code: "R1-LI", label: "Drive 1 Left Inner" },
    { code: "R1-RI", label: "Drive 1 Right Inner" },
    { code: "R1-RO", label: "Drive 1 Right Outer" },
    { code: "R2-LO", label: "Tag 2 Left Outer" },
    { code: "R2-LI", label: "Tag 2 Left Inner" },
    { code: "R2-RI", label: "Tag 2 Right Inner" },
    { code: "R2-RO", label: "Tag 2 Right Outer" },
    { code: "SP1", label: "Stepney / Spare Wheel" },
  ];

  const loadLayout = async () => {
    if (!activeVehNum) return;
    try {
      setLoading(true);
      const data = await getVehicleTireLayout(activeVehNum);
      setLayoutData(data);
    } catch (err) {
      toast.error("Failed to load truck tire layout");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && activeVehNum) {
      loadLayout();
    }
  }, [open, activeVehNum]);

  const handleOpenMount = (pos) => {
    setSelectedPosition(pos);
    setSelectedTireId("");
    setMountOdo("");
    setMountModalOpen(true);
  };

  const handleMountSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTireId) {
      toast.error("Please select an in-stock tire to fit");
      return;
    }
    setMountSubmitting(true);
    try {
      await fitTire(selectedTireId, {
        vehicleNumber: activeVehNum,
        position: selectedPosition,
        mountOdometer: Number(mountOdo) || 0,
      });
      toast.success(`Tire mounted at position ${selectedPosition} successfully!`);
      setMountModalOpen(false);
      loadLayout();
      if (onTireChanged) onTireChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to mount tire");
    } finally {
      setMountSubmitting(false);
    }
  };

  const handleOpenDismount = (tire) => {
    setDismountTargetTire(tire);
    setDismountOdo(String(tire.activeFitment?.mountOdometer || 0));
    setDismountTreadMm(String(tire.currentTreadMm || 12));
    setDismountReason("Wear / Scheduled Rotation");
    setDismountStatus("IN_STOCK");
    setDismountModalOpen(true);
  };

  const handleDismountSubmit = async (e) => {
    e.preventDefault();
    if (!dismountTargetTire) return;
    setDismountSubmitting(true);
    try {
      await dismountTire(dismountTargetTire._id, {
        dismountOdometer: Number(dismountOdo) || 0,
        dismountReason,
        newStatus: dismountStatus,
        currentTreadMm: Number(dismountTreadMm),
      });
      toast.success(`Tire ${dismountTargetTire.serialNumber} dismounted successfully!`);
      setDismountModalOpen(false);
      loadLayout();
      if (onTireChanged) onTireChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to dismount tire");
    } finally {
      setDismountSubmitting(false);
    }
  };

  const handleOpenInspect = (tire) => {
    setInspectTargetTire(tire);
    setInspectTread(String(tire.currentTreadMm || ""));
    setInspectPsi("110");
    setInspectModalOpen(true);
  };

  const handleInspectSubmit = async (e) => {
    e.preventDefault();
    if (!inspectTargetTire) return;
    setInspectSubmitting(true);
    try {
      await addTireInspection(inspectTargetTire._id, {
        treadDepthMm: Number(inspectTread),
        airPressurePsi: Number(inspectPsi),
        inspectorName: "Workshop Head",
      });
      toast.success(`Tread inspection saved for ${inspectTargetTire.serialNumber}!`);
      setInspectModalOpen(false);
      loadLayout();
      if (onTireChanged) onTireChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record inspection");
    } finally {
      setInspectSubmitting(false);
    }
  };

  const handleOpenRotate = (tire) => {
    setRotateSourceTire(tire);
    const otherPos = AXLE_POSITIONS.find((p) => p.code !== tire.activeFitment?.position);
    setTargetRotatePos(otherPos?.code || "R1-RO");
    setRotateOdo(String(tire.activeFitment?.mountOdometer || ""));
    setRotateModalOpen(true);
  };

  const handleRotateSubmit = async (e) => {
    e.preventDefault();
    if (!rotateSourceTire || !targetRotatePos) return;
    const fromPos = rotateSourceTire.activeFitment?.position;
    if (fromPos === targetRotatePos) {
      toast.error("Source and target positions cannot be the same");
      return;
    }
    setRotateSubmitting(true);
    try {
      const occupiedTire = layout[targetRotatePos];
      if (occupiedTire) {
        // Swap: dismount occupied tire, fit source tire to target, fit occupied tire to fromPos
        await dismountTire(occupiedTire._id, {
          dismountOdometer: Number(rotateOdo) || 0,
          dismountReason: `Axle Rotation Swap with ${rotateSourceTire.serialNumber}`,
          newStatus: "IN_STOCK",
          currentTreadMm: occupiedTire.currentTreadMm,
        });
        await fitTire(rotateSourceTire._id, {
          vehicleNumber: activeVehNum,
          position: targetRotatePos,
          mountOdometer: Number(rotateOdo) || 0,
        });
        await fitTire(occupiedTire._id, {
          vehicleNumber: activeVehNum,
          position: fromPos,
          mountOdometer: Number(rotateOdo) || 0,
        });
        toast.success(
          `Rotated & Swapped: ${rotateSourceTire.serialNumber} (${targetRotatePos}) ⇄ ${occupiedTire.serialNumber} (${fromPos})`
        );
      } else {
        // Direct move to empty slot
        await fitTire(rotateSourceTire._id, {
          vehicleNumber: activeVehNum,
          position: targetRotatePos,
          mountOdometer: Number(rotateOdo) || 0,
        });
        toast.success(
          `Rotated: ${rotateSourceTire.serialNumber} moved from ${fromPos} ➔ ${targetRotatePos}`
        );
      }
      setRotateModalOpen(false);
      loadLayout();
      if (onTireChanged) onTireChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to rotate tires");
    } finally {
      setRotateSubmitting(false);
    }
  };

  const layout = layoutData?.layout || {};
  const stockTires = layoutData?.availableStockTires || [];

  // Helper to render individual tire slot in the chassis
  const renderTireSlot = (pos, label) => {
    const tire = layout[pos];
    if (tire) {
      const isCritical = (tire.currentTreadMm || 0) <= 4.0;
      const isGood = (tire.currentTreadMm || 0) >= 8.0;

      return (
        <div className="relative group rounded-xl border border-slate-700 bg-slate-900/90 p-2.5 text-white shadow-md hover:border-blue-500 transition-all flex flex-col justify-between w-36 h-28">
          <div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-mono font-black text-blue-400 bg-blue-950/80 px-1.5 py-0.5 rounded border border-blue-800">
                {pos}
              </span>
              <span
                className={`font-mono font-bold px-1.5 py-0.5 rounded text-[9px] ${
                  isCritical
                    ? "bg-rose-950 text-rose-300 border border-rose-800 animate-pulse"
                    : isGood
                    ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                    : "bg-amber-950 text-amber-300 border border-amber-800"
                }`}
              >
                {tire.currentTreadMm} mm
              </span>
            </div>
            <div className="mt-1">
              <span className="font-mono font-black text-xs text-white block truncate">
                {tire.serialNumber}
              </span>
              <span className="text-[10px] text-slate-400 block truncate">
                {tire.brand} • {tire.size}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-[10px]">
            <span className="text-slate-400 font-mono">
              ₹{tire.costPerKm || 0}/km
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleOpenRotate(tire)}
                title="Rotate / Swap Axle Position"
                className="size-5 rounded bg-blue-950 hover:bg-blue-900 text-blue-300 flex items-center justify-center transition-colors border border-blue-800"
              >
                <ArrowDownUp className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => handleOpenInspect(tire)}
                title="Quick Inspect Tread / PSI"
                className="size-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors"
              >
                <Gauge className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => handleOpenDismount(tire)}
                title="Dismount Tire"
                className="size-5 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 flex items-center justify-center transition-colors border border-rose-800"
              >
                <X className="size-3" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Empty Slot
    return (
      <button
        type="button"
        onClick={() => handleOpenMount(pos)}
        className="w-36 h-28 rounded-xl border-2 border-dashed border-slate-700 bg-slate-900/40 hover:bg-blue-950/30 hover:border-blue-500/80 p-2 text-slate-400 hover:text-blue-300 transition-all flex flex-col items-center justify-center gap-1 group"
      >
        <span className="font-mono font-bold text-[10px] text-slate-500 group-hover:text-blue-400">
          [{pos}] {label}
        </span>
        <Plus className="size-4 text-slate-500 group-hover:text-blue-400" />
        <span className="text-[11px] font-bold">Mount Tire</span>
      </button>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-950 text-white border-slate-800 p-6">
          <DialogHeader className="border-b border-slate-800 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <DialogTitle className="text-lg font-black tracking-wide text-white flex items-center gap-2">
                  <Truck className="size-5 text-blue-400" />
                  Interactive Truck Chassis Tire Position Layout
                </DialogTitle>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
                  <span>Vehicle:</span>
                  {vehicles && vehicles.length > 0 ? (
                    <select
                      value={activeVehNum}
                      onChange={(e) => setActiveVehNum(e.target.value)}
                      className="bg-slate-900 text-xs font-mono font-black text-blue-400 border border-slate-700 rounded-lg px-2 py-0.5 focus:outline-none"
                    >
                      {vehicles.map((v) => (
                        <option key={v._id} value={v.vehicleNumber}>
                          {v.vehicleNumber} ({v.vehicleType})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <strong className="text-blue-400 font-mono text-sm">{activeVehNum}</strong>
                  )}
                  <span>• 10/14-Wheeler Axle Map</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-mono font-bold text-slate-300 border border-slate-700">
                  Mounted: <span className="text-blue-400">{layoutData?.mountedCount || 0} Tires</span>
                </span>
                <span className="rounded-full bg-emerald-950 px-3 py-1 text-xs font-mono font-bold text-emerald-300 border border-emerald-800">
                  Stock: {stockTires.length} Available
                </span>
              </div>
            </div>
          </DialogHeader>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="size-7 animate-spin text-blue-500" />
              <span className="text-xs font-medium">Loading chassis tire positions...</span>
            </div>
          ) : (
            <div className="py-4 space-y-6">
              {/* Visual Chassis Frame */}
              <div className="relative mx-auto max-w-xl rounded-2xl border-2 border-slate-800 bg-slate-900/60 p-6 shadow-2xl">
                {/* Truck Cabin Front Indicator */}
                <div className="flex items-center justify-center pb-4 border-b border-slate-800">
                  <div className="px-6 py-1.5 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-black uppercase tracking-widest flex items-center gap-2">
                    ▲ TRUCK CABIN / FRONT STEERING AXLE ▲
                  </div>
                </div>

                <div className="space-y-8 pt-6">
                  {/* AXLE 1: FRONT STEERING (FL, FR) */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                      Axle 1: Steer Wheels (Front)
                    </span>
                    <div className="flex items-center justify-between">
                      {renderTireSlot("FL", "Front Left")}
                      <div className="flex-1 border-t-4 border-dashed border-slate-700 mx-4 relative flex items-center justify-center">
                        <span className="absolute bg-slate-900 px-2 text-[9px] font-mono text-slate-400 uppercase">
                          Steer Axle
                        </span>
                      </div>
                      {renderTireSlot("FR", "Front Right")}
                    </div>
                  </div>

                  {/* AXLE 2: DRIVE AXLE 1 (DUAL WHEELS) */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                      Axle 2: Drive Axle 1 (Dual Wheels)
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        {renderTireSlot("R1-LO", "R1 Left Outer")}
                        {renderTireSlot("R1-LI", "R1 Left Inner")}
                      </div>
                      <div className="flex-1 border-t-4 border-slate-700 mx-2 relative flex items-center justify-center">
                        <span className="absolute bg-slate-900 px-2 text-[9px] font-mono text-blue-400 uppercase">
                          Differential
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {renderTireSlot("R1-RI", "R1 Right Inner")}
                        {renderTireSlot("R1-RO", "R1 Right Outer")}
                      </div>
                    </div>
                  </div>

                  {/* AXLE 3: TAG / LIFT AXLE 2 (DUAL WHEELS) */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                      Axle 3: Tag / Lift Axle 2 (Dual Wheels)
                    </span>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        {renderTireSlot("R2-LO", "R2 Left Outer")}
                        {renderTireSlot("R2-LI", "R2 Left Inner")}
                      </div>
                      <div className="flex-1 border-t-4 border-dashed border-slate-700 mx-2 relative flex items-center justify-center">
                        <span className="absolute bg-slate-900 px-2 text-[9px] font-mono text-slate-400 uppercase">
                          Tag Axle
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {renderTireSlot("R2-RI", "R2 Right Inner")}
                        {renderTireSlot("R2-RO", "R2 Right Outer")}
                      </div>
                    </div>
                  </div>

                  {/* STEPNEY / SPARE TIRE */}
                  <div className="border-t border-slate-800 pt-4 flex flex-col items-center">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Carrier: Stepney / Spare Wheel
                    </span>
                    {renderTireSlot("SP1", "Stepney 1")}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 1: MOUNT TIRE */}
      <Dialog open={mountModalOpen} onOpenChange={setMountModalOpen}>
        <DialogContent className="max-w-md bg-slate-900 text-white border-slate-800 p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Disc className="size-4 text-blue-400" />
              Mount Tire at Position [{selectedPosition}]
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleMountSubmit} className="space-y-4 pt-2">
            <div>
              <Label className="text-xs text-slate-300">Select Available Tire in Stock *</Label>
              {stockTires.length === 0 ? (
                <div className="p-3 bg-amber-950/60 border border-amber-800 text-amber-300 text-xs rounded-xl mt-1">
                  No tires available in stock! Please register a new tire in stock first.
                </div>
              ) : (
                <select
                  required
                  value={selectedTireId}
                  onChange={(e) => setSelectedTireId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="">Choose Tire from Stock ({stockTires.length})...</option>
                  {stockTires.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.serialNumber} - {t.brand} ({t.size}) • {t.currentTreadMm}mm • {t.stage}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <Label className="text-xs text-slate-300">Mount Odometer (KM)</Label>
              <Input
                type="number"
                placeholder="e.g. 145000"
                value={mountOdo}
                onChange={(e) => setMountOdo(e.target.value)}
                className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMountModalOpen(false)}
                className="text-xs border-slate-700 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={mountSubmitting || stockTires.length === 0}
                className="bg-blue-600 hover:bg-blue-500 text-xs font-bold"
              >
                {mountSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Mount Tire to Truck
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: DISMOUNT TIRE */}
      <Dialog open={dismountModalOpen} onOpenChange={setDismountModalOpen}>
        <DialogContent className="max-w-md bg-slate-900 text-white border-slate-800 p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Wrench className="size-4 text-rose-400" />
              Dismount Tire: {dismountTargetTire?.serialNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleDismountSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-slate-300">Dismount Odometer (KM) *</Label>
                <Input
                  required
                  type="number"
                  placeholder="e.g. 165000"
                  value={dismountOdo}
                  onChange={(e) => setDismountOdo(e.target.value)}
                  className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs text-slate-300">Current Tread (mm)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={dismountTreadMm}
                  onChange={(e) => setDismountTreadMm(e.target.value)}
                  className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs text-slate-300">Move Tire Status To</Label>
              <select
                value={dismountStatus}
                onChange={(e) => setDismountStatus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="IN_STOCK">Back to Workshop Stock (Usable)</option>
                <option value="IN_RETREADING">Send to Retreading Vendor</option>
                <option value="SCRAPPED">Scrap Yard (Dead Tire)</option>
              </select>
            </div>

            <div>
              <Label className="text-xs text-slate-300">Dismount Reason</Label>
              <Input
                value={dismountReason}
                onChange={(e) => setDismountReason(e.target.value)}
                placeholder="e.g. Tread worn out, Puncture repair, Rotation"
                className="mt-1 border-slate-700 bg-slate-800 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDismountModalOpen(false)}
                className="text-xs border-slate-700 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={dismountSubmitting}
                className="bg-rose-600 hover:bg-rose-500 text-xs font-bold"
              >
                {dismountSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Confirm Dismount
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: QUICK INSPECTION */}
      <Dialog open={inspectModalOpen} onOpenChange={setInspectModalOpen}>
        <DialogContent className="max-w-sm bg-slate-900 text-white border-slate-800 p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Gauge className="size-4 text-amber-400" />
              Quick Inspection: {inspectTargetTire?.serialNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleInspectSubmit} className="space-y-4 pt-2">
            <div>
              <Label className="text-xs text-slate-300">Tread Depth (mm) *</Label>
              <Input
                required
                type="number"
                step="0.1"
                placeholder="e.g. 9.5"
                value={inspectTread}
                onChange={(e) => setInspectTread(e.target.value)}
                className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
              />
            </div>

            <div>
              <Label className="text-xs text-slate-300">Air Pressure (PSI)</Label>
              <Input
                type="number"
                placeholder="110"
                value={inspectPsi}
                onChange={(e) => setInspectPsi(e.target.value)}
                className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInspectModalOpen(false)}
                className="text-xs border-slate-700 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={inspectSubmitting}
                className="bg-amber-600 hover:bg-amber-500 text-xs font-bold"
              >
                {inspectSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Save Inspection
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: ROTATE / SWAP TIRE */}
      <Dialog open={rotateModalOpen} onOpenChange={setRotateModalOpen}>
        <DialogContent className="max-w-md bg-slate-900 text-white border-slate-800 p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <ArrowDownUp className="size-4 text-blue-400" />
              Rotate / Swap Tire: {rotateSourceTire?.serialNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleRotateSubmit} className="space-y-4 pt-2">
            <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Current Position:</span>
                <span className="font-mono font-black text-amber-300">
                  [{rotateSourceTire?.activeFitment?.position}] {AXLE_POSITIONS.find(p => p.code === rotateSourceTire?.activeFitment?.position)?.label}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Tread Depth &amp; Brand:</span>
                <span className="font-mono text-slate-200">
                  {rotateSourceTire?.currentTreadMm} mm • {rotateSourceTire?.brand} ({rotateSourceTire?.size})
                </span>
              </div>
            </div>

            <div>
              <Label className="text-xs text-slate-300">Target Axle Position *</Label>
              <select
                required
                value={targetRotatePos}
                onChange={(e) => setTargetRotatePos(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white focus:outline-none font-mono"
              >
                {AXLE_POSITIONS.filter(p => p.code !== rotateSourceTire?.activeFitment?.position).map((pos) => {
                  const occ = layout[pos.code];
                  return (
                    <option key={pos.code} value={pos.code}>
                      [{pos.code}] {pos.label} {occ ? `(Occupied by ${occ.serialNumber} - Will Swap)` : "(Empty Slot)"}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <Label className="text-xs text-slate-300">Current Truck Odometer (KM)</Label>
              <Input
                type="number"
                placeholder="e.g. 135000"
                value={rotateOdo}
                onChange={(e) => setRotateOdo(e.target.value)}
                className="mt-1 border-slate-700 bg-slate-800 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRotateModalOpen(false)}
                className="text-xs border-slate-700 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={rotateSubmitting}
                className="bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                {rotateSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Confirm Axle Rotation / Swap
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

