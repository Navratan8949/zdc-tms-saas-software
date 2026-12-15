"use client";
import { useState, useEffect } from "react";
import {
  CreditCard,
  Check,
  Zap,
  Building2,
  Users,
  Truck,
  Pencil,
  Plus,
  Trash2,
  Power,
  Loader2,
  X,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import api from "@/service/api";
import { toast } from "sonner";
import {
  AVAILABLE_TMS_MODULES,
  ALL_MODULE_IDS,
  MODULE_PRESETS,
} from "@/lib/tms-modules";

function PlanModuleSelector({ selected = [], onChange }) {
  const toggle = (id) => {
    onChange(
      selected.includes(id)
        ? selected.filter((m) => m !== id)
        : [...selected, id]
    );
  };
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <span className="text-xs font-bold text-slate-800">
          Included Modules ({selected.length} / {AVAILABLE_TMS_MODULES.length})
        </span>
        <div className="flex items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => onChange([...ALL_MODULE_IDS])}
            className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-bold text-blue-700"
          >
            All ({ALL_MODULE_IDS.length})
          </button>
          <button
            type="button"
            onClick={() => onChange([...MODULE_PRESETS.STANDARD_TRANSPORTER])}
            className="rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700"
          >
            Standard ({MODULE_PRESETS.STANDARD_TRANSPORTER.length})
          </button>
          <button
            type="button"
            onClick={() => onChange([...MODULE_PRESETS.BASIC_OPERATIONS])}
            className="rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700"
          >
            Basic ({MODULE_PRESETS.BASIC_OPERATIONS.length})
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
        {AVAILABLE_TMS_MODULES.map((mod) => {
          const checked = selected.includes(mod.id);
          return (
            <label
              key={mod.id}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer transition ${
                checked
                  ? "border-blue-300 bg-white text-slate-900 font-semibold"
                  : "border-slate-200/70 bg-slate-100/50 text-slate-500"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(mod.id)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span className="truncate">{mod.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export default function SuperAdminPlansPage() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  // Edit Plan State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    pricePerMonth: 0,
    limits: { maxBranches: 2, maxUsers: 10, maxVehicles: 15 },
    features: [],
    enabledModules: [...MODULE_PRESETS.BASIC_OPERATIONS],
    newFeature: "",
    isPopular: false,
    isActive: true,
  });

  // Create Plan State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    planId: "",
    name: "",
    description: "",
    pricePerMonth: 4999,
    limits: { maxBranches: 3, maxUsers: 15, maxVehicles: 25 },
    features: ["Standard LR Generation", "Dispatch Management", "Email Support"],
    enabledModules: [...MODULE_PRESETS.STANDARD_TRANSPORTER],
    newFeature: "",
    isPopular: false,
  });

  const loadPlans = async () => {
    try {
      setLoading(true);
      const res = await api.get("/super-admin/plans");
      setPlans(res.data?.plans || []);
    } catch (err) {
      toast.error("Failed to load plans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleOpenEdit = (plan) => {
    setSelectedPlan(plan);
    setEditForm({
      name: plan.name || "",
      description: plan.description || "",
      pricePerMonth: plan.pricePerMonth || 0,
      limits: {
        maxBranches: plan.limits?.maxBranches || 2,
        maxUsers: plan.limits?.maxUsers || 10,
        maxVehicles: plan.limits?.maxVehicles || 15,
      },
      features: [...(plan.features || [])],
      enabledModules:
        Array.isArray(plan.enabledModules) && plan.enabledModules.length > 0
          ? [...plan.enabledModules]
          : [...MODULE_PRESETS.BASIC_OPERATIONS],
      newFeature: "",
      isPopular: !!plan.isPopular,
      isActive: plan.isActive !== false,
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setEditSubmitting(true);
    try {
      await api.put(`/super-admin/plans/${selectedPlan._id}`, {
        name: editForm.name,
        description: editForm.description,
        pricePerMonth: Number(editForm.pricePerMonth),
        limits: editForm.limits,
        features: editForm.features,
        enabledModules: editForm.enabledModules,
        isPopular: editForm.isPopular,
        isActive: editForm.isActive,
      });
      toast.success(`Plan '${editForm.name}' updated successfully!`);
      setEditModalOpen(false);
      loadPlans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update plan");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.planId.trim() || !createForm.name.trim()) {
      toast.error("Plan ID and Name are required.");
      return;
    }
    setCreateSubmitting(true);
    try {
      await api.post("/super-admin/plans", {
        planId: createForm.planId.toUpperCase().trim(),
        name: createForm.name.trim(),
        description: createForm.description.trim(),
        pricePerMonth: Number(createForm.pricePerMonth),
        limits: createForm.limits,
        features: createForm.features,
        enabledModules: createForm.enabledModules,
        isPopular: createForm.isPopular,
      });
      toast.success(`Plan '${createForm.name}' created successfully!`);
      setCreateModalOpen(false);
      setCreateForm({
        planId: "",
        name: "",
        description: "",
        pricePerMonth: 4999,
        limits: { maxBranches: 3, maxUsers: 15, maxVehicles: 25 },
        features: ["Standard LR Generation", "Dispatch Management", "Email Support"],
        newFeature: "",
        isPopular: false,
      });
      loadPlans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create plan");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleDeletePlan = async (plan) => {
    const isCore = ["TRIAL", "3_MONTHS", "6_MONTHS", "12_MONTHS"].includes(
      plan.planId
    );
    const msg = isCore
      ? `Toggle active status for core plan '${plan.name}'?`
      : `Delete custom plan '${plan.name}' permanently?`;

    if (!confirm(msg)) return;

    try {
      const res = await api.delete(`/super-admin/plans/${plan._id}`);
      toast.success(res.data?.message || "Plan updated successfully");
      loadPlans();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete plan");
    }
  };

  const addFeatureToEdit = () => {
    if (!editForm.newFeature.trim()) return;
    setEditForm({
      ...editForm,
      features: [...editForm.features, editForm.newFeature.trim()],
      newFeature: "",
    });
  };

  const removeFeatureFromEdit = (index) => {
    setEditForm({
      ...editForm,
      features: editForm.features.filter((_, i) => i !== index),
    });
  };

  const addFeatureToCreate = () => {
    if (!createForm.newFeature.trim()) return;
    setCreateForm({
      ...createForm,
      features: [...createForm.features, createForm.newFeature.trim()],
      newFeature: "",
    });
  };

  const removeFeatureFromCreate = (index) => {
    setCreateForm({
      ...createForm,
      features: createForm.features.filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">
            SaaS Subscription Plans & Quotas
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Define transporter subscription pricing, branch limits, operator quotas, and enabled modules.
          </p>
        </div>
        <Button
          onClick={() => setCreateModalOpen(true)}
          className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2"
        >
          <Plus className="size-4" /> Create Custom Plan
        </Button>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-8 animate-spin text-blue-600" />
        </div>
      ) : (
        /* Plans Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((p) => {
            const isPro = p.isPopular;
            const isInactive = p.isActive === false;

            return (
              <div
                key={p._id || p.planId}
                className={`relative flex flex-col justify-between rounded-3xl border p-6 transition-all shadow-sm ${
                  isInactive
                    ? "opacity-60 bg-slate-50 border-slate-200"
                    : isPro
                    ? "border-indigo-400 bg-gradient-to-b from-indigo-50/50 via-white to-white ring-2 ring-indigo-500/20 shadow-md"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                {isPro && !isInactive && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-white shadow-md flex items-center gap-1">
                    <Sparkles className="size-3" /> Most Popular
                  </div>
                )}

                {isInactive && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-rose-600 px-3.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-white shadow-md">
                    Inactive Tier
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-black text-slate-900">{p.name}</h3>
                      <span className="font-mono text-[11px] font-bold text-blue-600">
                        [{p.planId}]
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        !isInactive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {!isInactive ? "Active" : "Disabled"}
                    </span>
                  </div>

                  {p.description && (
                    <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                      {p.description}
                    </p>
                  )}

                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">
                      {p.pricePerMonth === 0 ? "Free" : `₹${p.pricePerMonth.toLocaleString()}`}
                    </span>
                    {p.pricePerMonth > 0 && (
                      <span className="text-xs text-slate-500 font-medium">/ month</span>
                    )}
                  </div>

                  {/* Quota Limits Box */}
                  <div className="mt-6 space-y-2.5 border-y border-slate-100 py-4 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-2">
                        <Building2 className="size-4 text-indigo-600" /> Max Branches
                      </span>
                      <span className="font-bold text-slate-900 font-mono">
                        {p.limits?.maxBranches || 2}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-2">
                        <Users className="size-4 text-blue-600" /> Max Staff Users
                      </span>
                      <span className="font-bold text-slate-900 font-mono">
                        {p.limits?.maxUsers || 10}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600">
                      <span className="flex items-center gap-2">
                        <Truck className="size-4 text-emerald-600" /> Max Vehicles
                      </span>
                      <span className="font-bold text-slate-900 font-mono">
                        {p.limits?.maxVehicles || 15}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-600 pt-1">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-blue-600" /> Modules Included
                      </span>
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-blue-700 font-mono">
                        {p.enabledModules?.length || 0} / {AVAILABLE_TMS_MODULES.length}
                      </span>
                    </div>
                  </div>

                  {/* Features List */}
                  <div className="mt-5 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                      Included Capabilities
                    </p>
                    {p.features?.map((f, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span className="leading-tight">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Plan Card Actions */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenEdit(p)}
                    className="flex-1 rounded-xl text-xs font-bold border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-blue-600 flex items-center justify-center gap-1.5"
                  >
                    <Pencil className="size-3.5" /> Edit Plan
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeletePlan(p)}
                    className="h-9 w-9 p-0 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    title={
                      ["TRIAL", "3_MONTHS", "6_MONTHS", "12_MONTHS"].includes(p.planId)
                        ? "Toggle Plan Status"
                        : "Delete Plan"
                    }
                  >
                    {["TRIAL", "3_MONTHS", "6_MONTHS", "12_MONTHS"].includes(p.planId) ? (
                      <Power className="size-4" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= EDIT PLAN MODAL ================= */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-indigo-600" />
              Edit Subscription Plan: {selectedPlan?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Plan Display Name</Label>
                <Input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Monthly Price (₹ INR)
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={editForm.pricePerMonth}
                  onChange={(e) =>
                    setEditForm({ ...editForm, pricePerMonth: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Description</Label>
              <Input
                value={editForm.description}
                onChange={(e) =>
                  setEditForm({ ...editForm, description: e.target.value })
                }
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                placeholder="Brief summary of target customer segment..."
              />
            </div>

            {/* Quota Limits */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Resource Quota Caps
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] text-slate-600">Max Branches</Label>
                  <Input
                    type="number"
                    min="1"
                    value={editForm.limits.maxBranches}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: {
                          ...editForm.limits,
                          maxBranches: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Max Staff Users</Label>
                  <Input
                    type="number"
                    min="1"
                    value={editForm.limits.maxUsers}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: {
                          ...editForm.limits,
                          maxUsers: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Max Vehicles</Label>
                  <Input
                    type="number"
                    min="1"
                    value={editForm.limits.maxVehicles}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: {
                          ...editForm.limits,
                          maxVehicles: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Features Editor */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                Included Features & Capabilities
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  value={editForm.newFeature}
                  onChange={(e) =>
                    setEditForm({ ...editForm, newFeature: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addFeatureToEdit();
                    }
                  }}
                  placeholder="e.g. Real-time GPS Tracking, Automated WhatsApp Alerts"
                  className="rounded-xl border-slate-200 bg-white text-xs"
                />
                <Button
                  type="button"
                  onClick={addFeatureToEdit}
                  className="rounded-xl bg-slate-900 text-white text-xs font-bold px-3 shrink-0"
                >
                  Add
                </Button>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto mt-2">
                {editForm.features.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-800"
                  >
                    <span>{f}</span>
                    <button
                      type="button"
                      onClick={() => removeFeatureFromEdit(i)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <PlanModuleSelector
              selected={editForm.enabledModules}
              onChange={(mods) => setEditForm({ ...editForm, enabledModules: mods })}
            />

            {/* Checkbox Toggles */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isPopular}
                    onChange={(e) =>
                      setEditForm({ ...editForm, isPopular: e.target.checked })
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Popular Badge</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.isActive}
                    onChange={(e) =>
                      setEditForm({ ...editForm, isActive: e.target.checked })
                    }
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Active Tier</span>
                </label>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditModalOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {editSubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Save Plan"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= CREATE CUSTOM PLAN MODAL ================= */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Plus className="size-5 text-blue-600" />
              Create Custom SaaS Plan Tier
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Plan Identifier Code (Unique)
                </Label>
                <Input
                  required
                  placeholder="e.g. ENTERPRISE_PLUS"
                  value={createForm.planId}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      planId: e.target.value.toUpperCase().replace(/\s+/g, "_"),
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono uppercase"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Display Name</Label>
                <Input
                  required
                  placeholder="e.g. Enterprise Custom"
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, name: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Monthly Price (₹ INR)
                </Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={createForm.pricePerMonth}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, pricePerMonth: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Description</Label>
                <Input
                  placeholder="Brief description..."
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, description: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            {/* Quota Limits */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Resource Quota Caps
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] text-slate-600">Max Branches</Label>
                  <Input
                    type="number"
                    min="1"
                    value={createForm.limits.maxBranches}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        limits: {
                          ...createForm.limits,
                          maxBranches: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Max Staff Users</Label>
                  <Input
                    type="number"
                    min="1"
                    value={createForm.limits.maxUsers}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        limits: {
                          ...createForm.limits,
                          maxUsers: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Max Vehicles</Label>
                  <Input
                    type="number"
                    min="1"
                    value={createForm.limits.maxVehicles}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        limits: {
                          ...createForm.limits,
                          maxVehicles: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Features Editor */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                Included Features & Capabilities
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  value={createForm.newFeature}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, newFeature: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addFeatureToCreate();
                    }
                  }}
                  placeholder="e.g. Dedicated Account Manager, 24x7 SLA"
                  className="rounded-xl border-slate-200 bg-white text-xs"
                />
                <Button
                  type="button"
                  onClick={addFeatureToCreate}
                  className="rounded-xl bg-slate-900 text-white text-xs font-bold px-3 shrink-0"
                >
                  Add
                </Button>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto mt-2">
                {createForm.features.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-800"
                  >
                    <span>{f}</span>
                    <button
                      type="button"
                      onClick={() => removeFeatureFromCreate(i)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <PlanModuleSelector
              selected={createForm.enabledModules}
              onChange={(mods) => setCreateForm({ ...createForm, enabledModules: mods })}
            />

            {/* Checkbox Toggles */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createForm.isPopular}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, isPopular: e.target.checked })
                  }
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Set as Popular Tier</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createSubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {createSubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Create Plan"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
