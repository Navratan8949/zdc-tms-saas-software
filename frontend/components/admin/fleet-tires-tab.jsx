"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Disc,
  Truck,
  Plus,
  Search,
  Wrench,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Gauge,
  Layers,
  ArrowRight,
  TrendingDown,
  Clock,
  Loader2,
  DollarSign,
  Package,
} from "lucide-react";
import {
  getTires,
  createTire,
  sendTireToRetread,
  returnTireFromRetread,
  addTireInspection,
} from "@/service/tire.service";
import { TireChassisModal } from "@/components/admin/tire-chassis-modal";
import { toast } from "sonner";

export function FleetTiresTab({ activeBranch, vehicles = [] }) {
  const [tires, setTires] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stats, setStats] = useState({
    total: 0,
    inStock: 0,
    fitted: 0,
    inRetreading: 0,
    scrapped: 0,
    criticalTreadCount: 0,
  });

  // Chassis Visualizer Modal State
  const [chassisModalOpen, setChassisModalOpen] = useState(false);
  const [selectedVehicleForChassis, setSelectedVehicleForChassis] = useState("");

  useEffect(() => {
    if (!selectedVehicleForChassis && vehicles.length > 0) {
      const preferred = vehicles.find((v) => v.vehicleNumber === "RJ14-GB-2969") || vehicles[0];
      if (preferred) {
        setSelectedVehicleForChassis(preferred.vehicleNumber);
      }
    }
  }, [vehicles, selectedVehicleForChassis]);

  // Register New Tire Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    serialNumber: "",
    brand: "APOLLO",
    modelName: "EnduRace RD HD",
    size: "295/90 R20",
    constructionType: "RADIAL",
    initialTreadMm: 16.0,
    purchaseCost: 22500,
    purchaseVendor: "Apollo Tyres Authorized Commercial Dealer",
    purchaseInvoiceNumber: "",
    remarks: "",
  });

  // Retread Send Modal State
  const [sendRetreadOpen, setSendRetreadOpen] = useState(false);
  const [targetTireForRetread, setTargetTireForRetread] = useState(null);
  const [retreadVendor, setRetreadVendor] = useState("Apollo Retread Zone");
  const [retreadEstCost, setRetreadEstCost] = useState("4500");
  const [sendRetreadSubmitting, setSendRetreadSubmitting] = useState(false);

  // Retread Return Modal State
  const [returnRetreadOpen, setReturnRetreadOpen] = useState(false);
  const [returnRetreadSubmitting, setReturnRetreadSubmitting] = useState(false);
  const [returnCost, setReturnCost] = useState("4500");
  const [returnInvNo, setReturnInvNo] = useState("");
  const [returnTreadMm, setReturnTreadMm] = useState("14.0");

  const loadTires = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (activeBranch?._id) params.branchId = activeBranch._id;

      const data = await getTires(params);
      setTires(data.tires || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      toast.error("Failed to load fleet tires");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTires();
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [activeBranch?._id, statusFilter, search]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadTires();
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.serialNumber) {
      toast.error("Serial number is required");
      return;
    }
    setCreateSubmitting(true);
    try {
      await createTire({
        ...createForm,
        branchId: activeBranch?._id,
      });
      toast.success(`Tire ${createForm.serialNumber.toUpperCase()} added to inventory!`);
      setCreateModalOpen(false);
      setCreateForm({
        serialNumber: "",
        brand: "APOLLO",
        modelName: "EnduRace RD HD",
        size: "295/90 R20",
        constructionType: "RADIAL",
        initialTreadMm: 16.0,
        purchaseCost: 22500,
        purchaseVendor: "Apollo Tyres Commercial Dealer",
        purchaseInvoiceNumber: "",
        remarks: "",
      });
      loadTires();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register tire");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenSendRetread = (tire) => {
    setTargetTireForRetread(tire);
    setRetreadVendor("Apollo / MRF Retreading Center");
    setRetreadEstCost("4500");
    setSendRetreadOpen(true);
  };

  const handleSendRetreadSubmit = async (e) => {
    e.preventDefault();
    if (!targetTireForRetread) return;
    setSendRetreadSubmitting(true);
    try {
      await sendTireToRetread(targetTireForRetread._id, {
        vendorName: retreadVendor,
        estimatedCost: Number(retreadEstCost),
      });
      toast.success(`Tire ${targetTireForRetread.serialNumber} dispatched to retreader!`);
      setSendRetreadOpen(false);
      loadTires();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send tire to retread");
    } finally {
      setSendRetreadSubmitting(false);
    }
  };

  const handleOpenReturnRetread = (tire) => {
    setTargetTireForRetread(tire);
    setReturnCost("4500");
    setReturnInvNo(`RET-${Date.now().toString().slice(-5)}`);
    setReturnTreadMm("14.0");
    setReturnRetreadOpen(true);
  };

  const handleReturnRetreadSubmit = async (e) => {
    e.preventDefault();
    if (!targetTireForRetread) return;
    setReturnRetreadSubmitting(true);
    try {
      await returnTireFromRetread(targetTireForRetread._id, {
        retreadCost: Number(returnCost),
        invoiceNumber: returnInvNo,
        startingTreadMm: Number(returnTreadMm),
      });
      toast.success(`Tire ${targetTireForRetread.serialNumber} received back from retread!`);
      setReturnRetreadOpen(false);
      loadTires();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to receive tire from retread");
    } finally {
      setReturnRetreadSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Tire Lifecycle KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Tires</span>
            <Disc className="size-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-slate-900 font-mono">{stats.total}</span>
            <span className="text-[10px] text-slate-500 font-medium">all assets</span>
          </div>
        </div>

        <div
          onClick={() => {
            if (selectedVehicleForChassis) setChassisModalOpen(true);
          }}
          className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 shadow-sm cursor-pointer hover:bg-blue-100/60 transition-colors"
          title="Click to view visual truck chassis"
        >
          <div className="flex items-center justify-between text-blue-800">
            <span className="text-xs font-bold uppercase tracking-wider">Fitted on Trucks</span>
            <Truck className="size-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-blue-900 font-mono">{stats.fitted}</span>
            <span className="text-[10px] text-blue-700 font-medium">click to view chassis</span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-bold uppercase tracking-wider">In Godown Stock</span>
            <Package className="size-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-emerald-900 font-mono">{stats.inStock}</span>
            <span className="text-[10px] text-emerald-700 font-medium">ready to mount</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-bold uppercase tracking-wider">In Retreading</span>
            <RotateCcw className="size-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-amber-900 font-mono">{stats.inRetreading}</span>
            <span className="text-[10px] text-amber-700 font-medium">at vendor workshop</span>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-xs font-bold uppercase tracking-wider">Critical Tread (&lt;4mm)</span>
            <AlertTriangle className="size-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-rose-900 font-mono">{stats.criticalTreadCount}</span>
            <span className="text-[10px] text-rose-700 font-medium">scrap / retread alert</span>
          </div>
        </div>
      </div>

      {/* 2. Top Action & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tire serial #, brand, truck #..."
            className="pl-9 h-9 border-slate-200 text-xs shadow-sm bg-slate-50"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filter Pills */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            {["ALL", "FITTED", "IN_STOCK", "IN_RETREADING", "SCRAPPED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  statusFilter === st
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {st.replace("_", " ")}
              </button>
            ))}
          </div>

          {/* Open Visual Truck Chassis Button */}
          {vehicles.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
              <select
                value={selectedVehicleForChassis}
                onChange={(e) => setSelectedVehicleForChassis(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none px-2 py-1"
              >
                <option value="">Select Truck for Chassis Visualizer...</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v.vehicleNumber}>
                    {v.vehicleNumber} ({v.vehicleType})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                disabled={!selectedVehicleForChassis}
                onClick={() => setChassisModalOpen(true)}
                className="h-8 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-sm"
              >
                <Truck className="size-3.5 mr-1.5 text-blue-400" />
                View Chassis
              </Button>
            </div>
          )}

          <Button
            type="button"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="h-9 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
          >
            <Plus className="size-4 mr-1.5" />
            Register New Tire
          </Button>
        </div>
      </div>

      {/* 3. Tires Registry Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Tire Serial # &amp; Spec</th>
                <th className="py-3 px-4">Stage &amp; Status</th>
                <th className="py-3 px-4">Tread Depth (mm)</th>
                <th className="py-3 px-4">Current Fitment</th>
                <th className="py-3 px-4">Lifetime Mileage &amp; CPK</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 className="size-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Loading tire registry...
                  </td>
                </tr>
              ) : tires.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Disc className="size-10 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold">No tires found</p>
                    <p className="text-[11px] text-slate-400">Click &quot;Register New Tire&quot; to add tires to your workshop stock.</p>
                  </td>
                </tr>
              ) : (
                tires.map((tire) => {
                  const isCritical = (tire.currentTreadMm || 0) <= 4.0;
                  const isGood = (tire.currentTreadMm || 0) >= 8.0;

                  return (
                    <tr key={tire._id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Serial & Spec */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-black text-xs border border-slate-200">
                            <Disc className="size-4 text-slate-700" />
                          </div>
                          <div>
                            <span className="font-mono font-black text-slate-900 block text-xs">
                              {tire.serialNumber}
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {tire.brand} • {tire.size} ({tire.constructionType})
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Stage & Status */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold w-fit ${
                              tire.status === "FITTED"
                                ? "bg-blue-100 text-blue-800 border border-blue-300/60"
                                : tire.status === "IN_STOCK"
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300/60"
                                : tire.status === "IN_RETREADING"
                                ? "bg-amber-100 text-amber-800 border border-amber-300/60"
                                : "bg-rose-100 text-rose-800 border border-rose-300/60"
                            }`}
                          >
                            {tire.status.replace("_", " ")}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Stage: <strong>{tire.stage?.replace("_", " ") || "NEW"}</strong>
                          </span>
                        </div>
                      </td>

                      {/* Tread Depth */}
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span
                              className={`font-mono font-bold ${
                                isCritical ? "text-rose-600 font-black" : "text-slate-800"
                              }`}
                            >
                              {tire.currentTreadMm} mm
                            </span>
                            <span className="text-[10px] text-slate-400">Orig: {tire.initialTreadMm}mm</span>
                          </div>
                          <div className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isCritical
                                  ? "bg-rose-500"
                                  : isGood
                                  ? "bg-emerald-500"
                                  : "bg-amber-500"
                              }`}
                              style={{ width: `${Math.min(100, (tire.currentTreadMm / 16) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Current Fitment */}
                      <td className="py-3 px-4">
                        {tire.status === "FITTED" && tire.activeFitment?.vehicleNumber ? (
                          <div>
                            <span className="font-mono font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-xs">
                              {tire.activeFitment.vehicleNumber}
                            </span>
                            <span className="text-[11px] text-slate-600 block mt-1 font-mono">
                              Pos: <strong className="text-slate-900">{tire.activeFitment.position}</strong> • Since {tire.activeFitment.mountDate ? new Date(tire.activeFitment.mountDate).toLocaleDateString() : "-"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Not mounted (Godown)</span>
                        )}
                      </td>

                      {/* Lifetime Mileage & CPK */}
                      <td className="py-3 px-4">
                        <div>
                          <span className="font-mono font-black text-slate-900 text-xs block">
                            {(tire.lifetimeKm || 0).toLocaleString()} KM
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            CPK: <strong className="text-emerald-700">₹{tire.costPerKm || 0}</strong>/km
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {tire.status === "FITTED" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedVehicleForChassis(tire.activeFitment.vehicleNumber);
                                setChassisModalOpen(true);
                              }}
                              className="h-7 text-[11px] font-bold border-blue-200 text-blue-700 hover:bg-blue-50"
                            >
                              <Truck className="size-3 mr-1 text-blue-600" />
                              View on Truck
                            </Button>
                          ) : tire.status === "IN_STOCK" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenSendRetread(tire)}
                              className="h-7 text-[11px] font-bold border-amber-200 text-amber-800 hover:bg-amber-50"
                            >
                              <RotateCcw className="size-3 mr-1 text-amber-600" />
                              Send Retread
                            </Button>
                          ) : tire.status === "IN_RETREADING" ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleOpenReturnRetread(tire)}
                              className="h-7 text-[11px] font-bold bg-amber-600 hover:bg-amber-500 text-white"
                            >
                              <CheckCircle2 className="size-3 mr-1" />
                              Receive Retread
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: REGISTER NEW TIRE */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-lg bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black flex items-center gap-2 text-slate-900">
              <Disc className="size-5 text-blue-600" />
              Register New Tire in Workshop Stock
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Tire Serial Number *</Label>
                <Input
                  required
                  placeholder="e.g. APL-884920"
                  value={createForm.serialNumber}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, serialNumber: e.target.value.toUpperCase() })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Tire Brand *</Label>
                <select
                  value={createForm.brand}
                  onChange={(e) => setCreateForm({ ...createForm, brand: e.target.value })}
                  className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  <option value="APOLLO">Apollo Tyres</option>
                  <option value="MRF">MRF (Muscle Master)</option>
                  <option value="JK_TYRE">JK Tyre (Jet Xtra)</option>
                  <option value="CEAT">CEAT</option>
                  <option value="BRIDGESTONE">Bridgestone</option>
                  <option value="GOODYEAR">Goodyear</option>
                  <option value="MICHELIN">Michelin</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Tire Size</Label>
                <Input
                  value={createForm.size}
                  onChange={(e) => setCreateForm({ ...createForm, size: e.target.value })}
                  placeholder="295/90 R20"
                  className="mt-1 h-9 border-slate-200 text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Construction</Label>
                <select
                  value={createForm.constructionType}
                  onChange={(e) => setCreateForm({ ...createForm, constructionType: e.target.value })}
                  className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="RADIAL">Radial (Steel Belted)</option>
                  <option value="NYLON">Nylon (Bias)</option>
                  <option value="TUBELESS">Tubeless</option>
                  <option value="TUBE">Tube Type</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Initial Tread (mm)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={createForm.initialTreadMm}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, initialTreadMm: Number(e.target.value) })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Purchase Cost (₹)</Label>
                <Input
                  type="number"
                  placeholder="22500"
                  value={createForm.purchaseCost}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, purchaseCost: Number(e.target.value) })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Vendor / Dealer Name</Label>
                <Input
                  value={createForm.purchaseVendor}
                  onChange={(e) => setCreateForm({ ...createForm, purchaseVendor: e.target.value })}
                  placeholder="Apollo Commercial Dealer"
                  className="mt-1 h-9 border-slate-200 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createSubmitting}
                className="bg-blue-600 hover:bg-blue-500 text-xs font-bold"
              >
                {createSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Save Tire to Inventory
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: SEND TO RETREAD */}
      <Dialog open={sendRetreadOpen} onOpenChange={setSendRetreadOpen}>
        <DialogContent className="max-w-md bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-slate-900">
              <RotateCcw className="size-4 text-amber-600" />
              Send Tire {targetTireForRetread?.serialNumber} for Retreading
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSendRetreadSubmit} className="space-y-4 pt-2">
            <div>
              <Label className="text-xs font-bold text-slate-700">Retreading Workshop / Vendor *</Label>
              <Input
                required
                value={retreadVendor}
                onChange={(e) => setRetreadVendor(e.target.value)}
                placeholder="e.g. MRF Pretreads / Apollo Retread Hub"
                className="mt-1 h-9 border-slate-200 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Estimated Retread Cost (₹)</Label>
              <Input
                type="number"
                value={retreadEstCost}
                onChange={(e) => setRetreadEstCost(e.target.value)}
                placeholder="4500"
                className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSendRetreadOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={sendRetreadSubmitting}
                className="bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white"
              >
                {sendRetreadSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Dispatch to Retreader
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: RECEIVE BACK FROM RETREAD */}
      <Dialog open={returnRetreadOpen} onOpenChange={setReturnRetreadOpen}>
        <DialogContent className="max-w-md bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-slate-900">
              <CheckCircle2 className="size-4 text-emerald-600" />
              Receive Retreaded Tire: {targetTireForRetread?.serialNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleReturnRetreadSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Actual Retread Cost (₹) *</Label>
                <Input
                  required
                  type="number"
                  value={returnCost}
                  onChange={(e) => setReturnCost(e.target.value)}
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">New Restored Tread (mm) *</Label>
                <Input
                  required
                  type="number"
                  step="0.5"
                  value={returnTreadMm}
                  onChange={(e) => setReturnTreadMm(e.target.value)}
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Vendor Invoice / Slip Number</Label>
              <Input
                value={returnInvNo}
                onChange={(e) => setReturnInvNo(e.target.value)}
                placeholder="e.g. RET-98442"
                className="mt-1 h-9 border-slate-200 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReturnRetreadOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={returnRetreadSubmitting}
                className="bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                {returnRetreadSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Accept into Stock (Ready)
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* CHASSIS VISUALIZER MODAL */}
      <TireChassisModal
        open={chassisModalOpen}
        onOpenChange={setChassisModalOpen}
        vehicleNumber={selectedVehicleForChassis}
        vehicles={vehicles}
        onTireChanged={loadTires}
      />
    </div>
  );
}

