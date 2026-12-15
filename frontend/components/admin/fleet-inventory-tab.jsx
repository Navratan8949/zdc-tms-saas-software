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
  Boxes,
  Plus,
  Search,
  Truck,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Package,
  Layers,
  Wrench,
  Loader2,
  Calendar,
  History,
  CheckCircle2,
  AlertCircle,
  FileText,
} from "lucide-react";
import {
  getSpareParts,
  createSparePart,
  recordStockInward,
  issuePartToVehicle,
} from "@/service/inventory.service";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "ALL", label: "All Categories" },
  { value: "LUBRICANTS_OIL", label: "Lubricants & Engine Oil" },
  { value: "FILTERS", label: "Filters (Diesel, Oil, Air)" },
  { value: "BRAKES", label: "Brake Lining & Drums" },
  { value: "ELECTRICAL", label: "Electrical & Lights" },
  { value: "SUSPENSION_CHASSIS", label: "Suspension & Springs" },
  { value: "PNEUMATICS", label: "Air Pipes & Valves" },
  { value: "GENERAL_HARDWARE", label: "General Hardware" },
];

export function FleetInventoryTab({ activeBranch, vehicles = [] }) {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stats, setStats] = useState({
    totalSkus: 0,
    totalInventoryValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });

  // Modal 1: Create Part SKU State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    partNumber: "",
    name: "",
    category: "LUBRICANTS_OIL",
    brandOrOem: "Castrol Commercial",
    unit: "LITRES",
    initialStock: 20,
    minReorderLevel: 10,
    unitCost: 350,
    storageBin: "Rack A-1 (Oil Bay)",
  });

  // Modal 2: Stock Inward (Purchase / GRN) State
  const [inwardModalOpen, setInwardModalOpen] = useState(false);
  const [targetPartForInward, setTargetPartForInward] = useState(null);
  const [inwardQty, setInwardQty] = useState("");
  const [inwardRate, setInwardRate] = useState("");
  const [inwardSupplier, setInwardSupplier] = useState("");
  const [inwardInvoiceNo, setInwardInvoiceNo] = useState("");
  const [inwardRemarks, setInwardRemarks] = useState("Workshop replenishment");
  const [inwardSubmitting, setInwardSubmitting] = useState(false);

  // Modal 3: Issue to Vehicle State
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [targetPartForIssue, setTargetPartForIssue] = useState(null);
  const [issueVehicleNumber, setIssueVehicleNumber] = useState("");
  const [issueQty, setIssueQty] = useState("1");
  const [issueMechanic, setIssueMechanic] = useState("Workshop Technician");
  const [issueJobCard, setIssueJobCard] = useState("");
  const [issueRemarks, setIssueRemarks] = useState("Routine service maintenance");
  const [issueSubmitting, setIssueSubmitting] = useState(false);

  // Modal 4: Stock Ledger History State
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [selectedPartForLedger, setSelectedPartForLedger] = useState(null);

  const loadParts = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (selectedCategory !== "ALL") params.category = selectedCategory;
      if (lowStockOnly) params.lowStockOnly = true;
      if (activeBranch?._id) params.branchId = activeBranch._id;

      const data = await getSpareParts(params);
      setParts(data.parts || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      toast.error("Failed to load workshop inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadParts();
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [activeBranch?._id, selectedCategory, lowStockOnly, search]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadParts();
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.partNumber || !createForm.name) {
      toast.error("Part number and name are required");
      return;
    }
    setCreateSubmitting(true);
    try {
      await createSparePart({
        ...createForm,
        branchId: activeBranch?._id,
      });
      toast.success(`Part SKU ${createForm.partNumber.toUpperCase()} added to inventory!`);
      setCreateModalOpen(false);
      setCreateForm({
        partNumber: "",
        name: "",
        category: "LUBRICANTS_OIL",
        brandOrOem: "Castrol Commercial",
        unit: "LITRES",
        initialStock: 20,
        minReorderLevel: 10,
        unitCost: 350,
        storageBin: "Rack A-1 (Oil Bay)",
      });
      loadParts();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add part");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenInward = (part) => {
    setTargetPartForInward(part);
    setInwardQty("10");
    setInwardRate(String(part.unitCost || ""));
    setInwardSupplier("Authorized Commercial Spares Distributor");
    setInwardInvoiceNo(`INV-${Date.now().toString().slice(-5)}`);
    setInwardRemarks("Godown Stock Replenishment");
    setInwardModalOpen(true);
  };

  const handleInwardSubmit = async (e) => {
    e.preventDefault();
    if (!targetPartForInward) return;
    setInwardSubmitting(true);
    try {
      await recordStockInward(targetPartForInward._id, {
        quantity: Number(inwardQty),
        unitRate: Number(inwardRate),
        supplierName: inwardSupplier,
        invoiceNumber: inwardInvoiceNo,
        remarks: inwardRemarks,
      });
      toast.success(`Inward of ${inwardQty} ${targetPartForInward.unit} recorded!`);
      setInwardModalOpen(false);
      loadParts();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record inward");
    } finally {
      setInwardSubmitting(false);
    }
  };

  const handleOpenIssue = (part) => {
    setTargetPartForIssue(part);
    setIssueVehicleNumber(vehicles[0]?.vehicleNumber || "");
    setIssueQty("1");
    setIssueMechanic("Raju Workshop Head");
    setIssueJobCard(`JOB-${Date.now().toString().slice(-4)}`);
    setIssueRemarks("Vehicle Scheduled Service Consumption");
    setIssueModalOpen(true);
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    if (!targetPartForIssue || !issueVehicleNumber) {
      toast.error("Vehicle number is required");
      return;
    }
    setIssueSubmitting(true);
    try {
      await issuePartToVehicle(targetPartForIssue._id, {
        quantity: Number(issueQty),
        vehicleNumber: issueVehicleNumber,
        jobCardNumber: issueJobCard,
        mechanicName: issueMechanic,
        remarks: issueRemarks,
      });
      toast.success(`Issued ${issueQty} ${targetPartForIssue.unit} to truck ${issueVehicleNumber}!`);
      setIssueModalOpen(false);
      loadParts();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to issue part");
    } finally {
      setIssueSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Inventory KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Spare SKUs</span>
            <Boxes className="size-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-slate-900 font-mono">{stats.totalSkus}</span>
            <span className="text-[10px] text-slate-500 font-medium">catalogue items</span>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-bold uppercase tracking-wider">Inventory Value</span>
            <Package className="size-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-emerald-900 font-mono">
              ₹{(stats.totalInventoryValue || 0).toLocaleString("en-IN")}
            </span>
            <span className="text-[10px] text-emerald-700 font-medium">stock valuation</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-bold uppercase tracking-wider">Low Stock Alerts</span>
            <AlertTriangle className="size-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-amber-900 font-mono">{stats.lowStockCount}</span>
            <span className="text-[10px] text-amber-700 font-medium">below reorder level</span>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-rose-800">
            <span className="text-xs font-bold uppercase tracking-wider">Out of Stock</span>
            <AlertCircle className="size-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-rose-900 font-mono">{stats.outOfStockCount}</span>
            <span className="text-[10px] text-rose-700 font-medium">immediate purchase req.</span>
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
            placeholder="Search part #, name, brand, bin..."
            className="pl-9 h-9 border-slate-200 text-xs shadow-sm bg-slate-50"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 shadow-sm focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Low Stock Toggle */}
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200/80 px-3 py-1.5 rounded-xl cursor-pointer select-none border border-slate-200 transition-colors">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded text-amber-600 focus:ring-amber-500"
            />
            <span>Low Stock Only</span>
          </label>

          <Button
            type="button"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="h-9 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
          >
            <Plus className="size-4 mr-1.5" />
            Add New Part SKU
          </Button>
        </div>
      </div>

      {/* 3. Parts Inventory Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Part SKU &amp; Description</th>
                <th className="py-3 px-4">Category &amp; OEM Brand</th>
                <th className="py-3 px-4">Storage Bin</th>
                <th className="py-3 px-4">Current Stock</th>
                <th className="py-3 px-4">Unit Cost &amp; Valuation</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Loader2 className="size-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Loading workshop inventory...
                  </td>
                </tr>
              ) : parts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <Boxes className="size-10 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold">No spare parts found</p>
                    <p className="text-[11px] text-slate-400">Add engine oil, filters, and brake parts to track workshop consumption.</p>
                  </td>
                </tr>
              ) : (
                parts.map((part) => {
                  const isLow = (part.currentStock || 0) <= (part.minReorderLevel || 5);
                  const isOut = (part.currentStock || 0) <= 0;
                  const totalVal = (part.currentStock || 0) * (part.unitCost || 0);

                  return (
                    <tr key={part._id} className="hover:bg-slate-50/80 transition-colors">
                      {/* SKU & Name */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-black text-xs border border-slate-200">
                            <Boxes className="size-4 text-slate-700" />
                          </div>
                          <div>
                            <span className="font-mono font-black text-slate-900 block text-xs">
                              {part.partNumber}
                            </span>
                            <span className="text-[11px] text-slate-600 font-bold block max-w-xs truncate">
                              {part.name}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category & Brand */}
                      <td className="py-3 px-4">
                        <div>
                          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-200">
                            {part.category?.replace("_", " ")}
                          </span>
                          <span className="text-[11px] text-slate-500 block mt-1">
                            Brand: {part.brandOrOem || "Generic OEM"}
                          </span>
                        </div>
                      </td>

                      {/* Storage Bin */}
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                          {part.storageBin || "Rack A-1"}
                        </span>
                      </td>

                      {/* Stock Level */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono font-black text-sm ${
                                isOut
                                  ? "text-rose-600"
                                  : isLow
                                  ? "text-amber-600"
                                  : "text-emerald-700"
                              }`}
                            >
                              {part.currentStock} {part.unit}
                            </span>
                            {isOut ? (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-black text-rose-800 border border-rose-300">
                                OUT OF STOCK
                              </span>
                            ) : isLow ? (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 border border-amber-300">
                                LOW STOCK
                              </span>
                            ) : null}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">
                            Min Reorder Level: {part.minReorderLevel} {part.unit}
                          </span>
                        </div>
                      </td>

                      {/* Unit Cost & Total Value */}
                      <td className="py-3 px-4">
                        <div>
                          <span className="font-mono font-black text-slate-900 text-xs block">
                            ₹{(part.unitCost || 0).toLocaleString("en-IN")}/{part.unit}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            Valuation: <strong>₹{totalVal.toLocaleString("en-IN")}</strong>
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenInward(part)}
                            className="h-7 text-[11px] font-bold border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          >
                            <ArrowDownRight className="size-3 mr-1 text-emerald-600" />
                            Inward +
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            disabled={part.currentStock <= 0}
                            onClick={() => handleOpenIssue(part)}
                            className="h-7 text-[11px] font-bold bg-blue-600 hover:bg-blue-500 text-white disabled:bg-slate-300"
                          >
                            <ArrowUpRight className="size-3 mr-1" />
                            Issue to Truck ➔
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedPartForLedger(part);
                              setLedgerModalOpen(true);
                            }}
                            title="View Stock Ledger History"
                            className="h-7 size-7 p-0 text-slate-500 hover:text-slate-900"
                          >
                            <History className="size-3.5" />
                          </Button>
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

      {/* MODAL 1: ADD NEW PART SKU */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-lg bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black flex items-center gap-2 text-slate-900">
              <Boxes className="size-5 text-blue-600" />
              Add New Spare Part / Lubricant to Catalogue
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Part SKU / Code *</Label>
                <Input
                  required
                  placeholder="e.g. CAS-15W40-20L"
                  value={createForm.partNumber}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, partNumber: e.target.value.toUpperCase() })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Category *</Label>
                <select
                  value={createForm.category}
                  onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                  className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
                >
                  {CATEGORIES.filter((c) => c.value !== "ALL").map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Part Description / Name *</Label>
              <Input
                required
                placeholder="e.g. Castrol CRB Turbomax 15W-40 CI-4 Diesel Engine Oil 20L Bucket"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                className="mt-1 h-9 border-slate-200 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">OEM Brand</Label>
                <Input
                  value={createForm.brandOrOem}
                  onChange={(e) => setCreateForm({ ...createForm, brandOrOem: e.target.value })}
                  placeholder="e.g. Castrol / Tata"
                  className="mt-1 h-9 border-slate-200 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Unit of Measure</Label>
                <select
                  value={createForm.unit}
                  onChange={(e) => setCreateForm({ ...createForm, unit: e.target.value })}
                  className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="LITRES">Litres (L)</option>
                  <option value="PCS">Pieces (Pcs)</option>
                  <option value="SETS">Sets</option>
                  <option value="KGS">Kilograms (Kg)</option>
                  <option value="BOXES">Boxes</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Storage Bin</Label>
                <Input
                  value={createForm.storageBin}
                  onChange={(e) => setCreateForm({ ...createForm, storageBin: e.target.value })}
                  placeholder="Rack A-1"
                  className="mt-1 h-9 border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Opening Stock</Label>
                <Input
                  type="number"
                  value={createForm.initialStock}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, initialStock: Number(e.target.value) })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Min Reorder Level</Label>
                <Input
                  type="number"
                  value={createForm.minReorderLevel}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, minReorderLevel: Number(e.target.value) })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Unit Cost (₹)</Label>
                <Input
                  type="number"
                  value={createForm.unitCost}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, unitCost: Number(e.target.value) })
                  }
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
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
                Save Part SKU
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: STOCK INWARD (GRN PURCHASE) */}
      <Dialog open={inwardModalOpen} onOpenChange={setInwardModalOpen}>
        <DialogContent className="max-w-md bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-slate-900">
              <ArrowDownRight className="size-4 text-emerald-600" />
              Stock Inward: {targetPartForInward?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleInwardSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Quantity Inward *</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  value={inwardQty}
                  onChange={(e) => setInwardQty(e.target.value)}
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
                <span className="text-[10px] text-slate-500 font-mono">Unit: {targetPartForInward?.unit}</span>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Unit Purchase Rate (₹)</Label>
                <Input
                  type="number"
                  value={inwardRate}
                  onChange={(e) => setInwardRate(e.target.value)}
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Supplier / Vendor Name</Label>
              <Input
                value={inwardSupplier}
                onChange={(e) => setInwardSupplier(e.target.value)}
                placeholder="e.g. Authorized Automobile Spares Hub"
                className="mt-1 h-9 border-slate-200 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Purchase Invoice / Bill Number</Label>
              <Input
                value={inwardInvoiceNo}
                onChange={(e) => setInwardInvoiceNo(e.target.value)}
                placeholder="e.g. BILL-98214"
                className="mt-1 h-9 border-slate-200 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInwardModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={inwardSubmitting}
                className="bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                {inwardSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Accept Stock Inward
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: ISSUE PART TO VEHICLE */}
      <Dialog open={issueModalOpen} onOpenChange={setIssueModalOpen}>
        <DialogContent className="max-w-md bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-slate-900">
              <ArrowUpRight className="size-4 text-blue-600" />
              Issue to Truck: {targetPartForIssue?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleIssueSubmit} className="space-y-4 pt-2">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs flex items-center justify-between">
              <span className="text-slate-500">Available Stock in Godown:</span>
              <span className="font-mono font-black text-slate-900 text-sm">
                {targetPartForIssue?.currentStock} {targetPartForIssue?.unit}
              </span>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Target Fleet Truck *</Label>
              <select
                required
                value={issueVehicleNumber}
                onChange={(e) => setIssueVehicleNumber(e.target.value)}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-900"
              >
                <option value="">Select Vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v.vehicleNumber}>
                    {v.vehicleNumber} ({v.vehicleType})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Quantity to Issue *</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  max={targetPartForIssue?.currentStock || 1}
                  value={issueQty}
                  onChange={(e) => setIssueQty(e.target.value)}
                  className="mt-1 h-9 border-slate-200 text-xs font-mono font-bold"
                />
                <span className="text-[10px] text-slate-500 font-mono">Unit: {targetPartForIssue?.unit}</span>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Workshop Job Card #</Label>
                <Input
                  value={issueJobCard}
                  onChange={(e) => setIssueJobCard(e.target.value)}
                  placeholder="JOB-8921"
                  className="mt-1 h-9 border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Mechanic / Technician Name</Label>
              <Input
                value={issueMechanic}
                onChange={(e) => setIssueMechanic(e.target.value)}
                placeholder="Raju Head Mechanic"
                className="mt-1 h-9 border-slate-200 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIssueModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={issueSubmitting || (targetPartForIssue?.currentStock || 0) <= 0}
                className="bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                {issueSubmitting ? <Loader2 className="size-3.5 mr-1.5 animate-spin" /> : null}
                Confirm Issue &amp; Deduct Stock
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 4: STOCK LEDGER TRANSACTION HISTORY */}
      <Dialog open={ledgerModalOpen} onOpenChange={setLedgerModalOpen}>
        <DialogContent className="max-w-2xl bg-white p-6 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-black flex items-center gap-2 text-slate-900">
              <History className="size-5 text-blue-600" />
              Stock Ledger: {selectedPartForLedger?.name} ({selectedPartForLedger?.partNumber})
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <span>Current In-Stock Balance:</span>
              <span className="font-mono font-black text-blue-700 text-sm">
                {selectedPartForLedger?.currentStock} {selectedPartForLedger?.unit}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Quantity</th>
                    <th className="py-2.5 px-3">Balance After</th>
                    <th className="py-2.5 px-3">Truck / Party</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!selectedPartForLedger?.stockLedger || selectedPartForLedger.stockLedger.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    selectedPartForLedger.stockLedger.map((tx, idx) => (
                      <tr key={tx._id || idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {new Date(tx.date).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              tx.transactionType === "INWARD_PURCHASE"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {tx.transactionType?.replace("_", " ")}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold">
                          {tx.transactionType === "INWARD_PURCHASE" ? `+${tx.quantity}` : `-${tx.quantity}`}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">
                          {tx.balanceAfter}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {tx.vehicleNumber ? (
                            <span className="font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                              {tx.vehicleNumber}
                            </span>
                          ) : (
                            tx.partyName || "-"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

