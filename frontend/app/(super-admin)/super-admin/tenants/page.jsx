"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { fetchUser, setUser } from "@/redux/features/userSlice";
import { DataTable } from "@/components/admin/data-table";
import { AdminPageHeader } from "@/components/admin/page-header";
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
  getAllCompanies,
  onboardCompany,
  changeCompanyStatus,
  getTenantById,
  updateTenantByAdmin,
} from "@/service/tenant.service";
import { toast } from "sonner";
import api from "@/service/api";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";
import {
  AVAILABLE_TMS_MODULES,
  ALL_MODULE_IDS,
  MODULE_PRESETS,
  AVAILABLE_STAFF_ROLES,
  ALL_STAFF_ROLE_IDS,
} from "@/lib/tms-modules";
import {
  Plus,
  Building2,
  ShieldAlert,
  CheckCircle,
  Loader2,
  Search,
  Eye,
  Pencil,
  Power,
  MapPin,
  Users,
  CreditCard,
  Truck,
  Boxes,
  Check,
  X,
  SlidersHorizontal,
  LogIn,
  ShieldCheck,
} from "lucide-react";

function ModuleSelectorSection({ selectedModules = [], onChange }) {
  const toggleModule = (id) => {
    if (selectedModules.includes(id)) {
      onChange(selectedModules.filter((m) => m !== id));
    } else {
      onChange([...selectedModules, id]);
    }
  };

  const applyPreset = (presetModules) => {
    onChange([...presetModules]);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
        <div>
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <SlidersHorizontal className="size-3.5 text-blue-600" />
            Client Active Modules & Features ({selectedModules.length} / {AVAILABLE_TMS_MODULES.length} Activated)
          </span>
          <p className="text-[11px] text-slate-500">
            Tick the modules this client has purchased. Unchecked modules will be hidden from their sidebar and blocked at API level.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => applyPreset(ALL_MODULE_IDS)}
            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition"
          >
            All ({ALL_MODULE_IDS.length})
          </button>
          <button
            type="button"
            onClick={() => applyPreset(MODULE_PRESETS.STANDARD_TRANSPORTER)}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            Standard ({MODULE_PRESETS.STANDARD_TRANSPORTER.length})
          </button>
          <button
            type="button"
            onClick={() => applyPreset(MODULE_PRESETS.BASIC_OPERATIONS)}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            Basic ({MODULE_PRESETS.BASIC_OPERATIONS.length})
          </button>
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 transition"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
        {AVAILABLE_TMS_MODULES.map((mod) => {
          const isChecked = selectedModules.includes(mod.id);
          return (
            <label
              key={mod.id}
              className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition text-xs select-none ${
                isChecked
                  ? "bg-white border-blue-400 shadow-xs text-slate-900 ring-1 ring-blue-400/20"
                  : "bg-slate-100/60 border-slate-200 text-slate-400 hover:bg-white"
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleModule(mod.id)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className={`font-bold ${isChecked ? "text-slate-900" : "text-slate-500"}`}>
                    {mod.label}
                  </span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                    isChecked ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"
                  }`}>
                    {mod.category}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 truncate mt-0.5">{mod.desc}</p>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function RoleSelectorSection({ selectedRoles = [], onChange }) {
  const toggleRole = (id) => {
    if (selectedRoles.includes(id)) {
      onChange(selectedRoles.filter((r) => r !== id));
    } else {
      onChange([...selectedRoles, id]);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
        <div>
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            Allowed Staff Roles ({selectedRoles.length} / {AVAILABLE_STAFF_ROLES.length} Enabled)
          </span>
          <p className="text-[11px] text-slate-500">
            Select which roles this company can create. Uncheck all for a Solo Owner (only Company Admin).
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChange([...ALL_STAFF_ROLE_IDS])}
            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition"
          >
            All ({ALL_STAFF_ROLE_IDS.length})
          </button>
          <button
            type="button"
            onClick={() => onChange(["BOOKING_OPERATOR", "DISPATCHER", "DRIVER"])}
            className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            Ops Only (3)
          </button>
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 transition"
          >
            Solo Owner (0)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {AVAILABLE_STAFF_ROLES.map((role) => {
          const isChecked = selectedRoles.includes(role.id);
          return (
            <label
              key={role.id}
              className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition text-xs select-none ${
                isChecked
                  ? "bg-white border-emerald-400 shadow-xs text-slate-900 ring-1 ring-emerald-400/20"
                  : "bg-slate-100/60 border-slate-200 text-slate-400 hover:bg-white"
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleRole(role.id)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <div className="flex-1 min-w-0">
                <span className={`font-bold block ${isChecked ? "text-slate-900" : "text-slate-500"}`}>
                  {role.label}
                </span>
                <p className="text-[10px] text-slate-500 truncate">{role.desc}</p>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export default function SuperAdminTenantsPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");

  const [plansList, setPlansList] = useState([]);
  const [verifyingTenantGst, setVerifyingTenantGst] = useState(false);
  const [kycModalResult, setKycModalResult] = useState(null);

  const handleVerifyTenantGst = async (formState, setFormState) => {
    const gstin = String(formState?.gstin || "").trim().toUpperCase();
    if (gstin.length !== 15) {
      toast.error("Please enter a 15-character GSTIN first");
      return;
    }
    setVerifyingTenantGst(true);
    try {
      const res = await api.post("/gst/verify", {
        gstin,
        businessName: formState.name,
      });
      const d = res.data?.data || {};
      setFormState((prev) => ({
        ...prev,
        gstin,
        name: prev.name || d.tradeName || d.legalName || "",
        legalName: prev.legalName || d.legalName || d.tradeName || "",
      }));
      toast.success(res.data?.message || "GSTIN verified!");
      setKycModalResult({
        type: "GST",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid GSTIN");
    } finally {
      setVerifyingTenantGst(false);
    }
  };

  // Onboard Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    legalName: "",
    gstin: "",
    pan: "",
    email: "",
    phone: "",
    plan: "3_MONTHS",
    enabledModules: [...ALL_MODULE_IDS],
    ownerName: "",
    ownerEmail: "",
    ownerPassword: "",
    ownerPhone: "",
    branchName: "Head Office",
    branchCode: "HQ",
    enabledModules: [...ALL_MODULE_IDS],
    enabledRoles: [...ALL_STAFF_ROLE_IDS],
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
  });

  // Edit Tenant Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    legalName: "",
    email: "",
    phone: "",
    gstin: "",
    pan: "",
    plan: "3_MONTHS",
    enabledModules: [...ALL_MODULE_IDS],
    enabledRoles: [...ALL_STAFF_ROLE_IDS],
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
  });

  const applyPlanSelection = (planId, prev, preserveModules = false) => {
    const matched = plansList.find((p) => p.planId === planId);
    const fallbackModules = [...ALL_MODULE_IDS];
    const fallbackLimits = { maxBranches: 20, maxUsers: 100, maxVehicles: 200 };

    return {
      ...prev,
      plan: planId,
      enabledModules: preserveModules && Array.isArray(prev.enabledModules) && prev.enabledModules.length > 0
        ? prev.enabledModules
        : Array.isArray(matched?.enabledModules) && matched.enabledModules.length > 0
        ? [...matched.enabledModules]
        : fallbackModules,
      limits: matched?.limits ? { ...matched.limits } : fallbackLimits,
    };
  };

  // View Details Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewTenantData, setViewTenantData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const loadTenants = async () => {
    try {
      setLoading(true);
      const res = await getAllCompanies({ search, plan: planFilter });
      setTenants(res.companies || res.data || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load tenants");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenants();
  }, [search, planFilter]);

  useEffect(() => {
    api
      .get("/super-admin/plans")
      .then((res) => setPlansList(res.data?.plans || []))
      .catch(() => {});
  }, []);

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onboardCompany(form);
      toast.success("Transport Company onboarded successfully!");
      setModalOpen(false);
      setForm({
        name: "",
        legalName: "",
        gstin: "",
        pan: "",
        email: "",
        phone: "",
        plan: "BASIC",
        ownerName: "",
        ownerEmail: "",
        ownerPassword: "",
        ownerPhone: "",
        branchName: "Head Office",
        branchCode: "HQ",
        limits: { maxBranches: 2, maxUsers: 10, maxVehicles: 15 },
      });
      loadTenants();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to onboard company");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (tenant) => {
    setSelectedTenant(tenant);
    setEditForm({
      name: tenant.name || "",
      legalName: tenant.legalName || "",
      email: tenant.email || "",
      phone: tenant.phone || "",
      gstin: tenant.gstin || "",
      pan: tenant.pan || "",
      plan: tenant.plan || "BASIC",
      enabledModules:
        Array.isArray(tenant.enabledModules) && tenant.enabledModules.length > 0
          ? tenant.enabledModules
          : [...ALL_MODULE_IDS],
      enabledRoles: Array.isArray(tenant.enabledRoles)
        ? tenant.enabledRoles
        : [...ALL_STAFF_ROLE_IDS],
      limits: {
        maxBranches: tenant.limits?.maxBranches || 2,
        maxUsers: tenant.limits?.maxUsers || 10,
        maxVehicles: tenant.limits?.maxVehicles || 15,
      },
    });
    setEditModalOpen(true);
  };

  const handleUpdateTenant = async (e) => {
    e.preventDefault();
    if (!selectedTenant) return;
    setEditSubmitting(true);
    try {
      await updateTenantByAdmin(selectedTenant._id, editForm);
      toast.success("Tenant configuration & quotas updated successfully!");
      setEditModalOpen(false);
      loadTenants();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update tenant");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleOpenView = async (tenant) => {
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await getTenantById(tenant._id);
      setViewTenantData(res);
    } catch (err) {
      toast.error("Failed to load tenant details");
    } finally {
      setViewLoading(false);
    }
  };

  const handleToggleStatus = async (tenant) => {
    const nextStatus = tenant.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (!confirm(`Are you sure you want to change status of ${tenant.name} to ${nextStatus}?`)) return;

    try {
      await changeCompanyStatus(tenant._id, nextStatus);
      toast.success(`Company status updated to ${nextStatus}`);
      loadTenants();
    } catch (err) {
      toast.error("Failed to change status");
    }
  };

  const columns = [
    {
      key: "name",
      label: "Company / Transporter",
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 overflow-hidden p-0.5">
            {r.logo?.url ? (
              <img
                src={r.logo.url}
                alt={r.name}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <Building2 className="size-4 text-slate-400" />
            )}
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-slate-900">{r.name}</span>
            <span className="text-xs text-slate-500">
              {r.email} • {r.phone}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "gstin",
      label: "GSTIN / PAN",
      render: (r) => (
        <span className="font-mono text-xs text-slate-700">
          {r.gstin || r.pan || "N/A"}
        </span>
      ),
    },
    {
      key: "plan",
      label: "Subscription Plan",
      render: (r) => (
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
          {r.plan}
        </span>
      ),
    },
    {
      key: "enabledModules",
      label: "Active Features",
      render: (r) => {
        const count = r.enabledModules?.length || 0;
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            <Boxes className="size-3 text-blue-600" />
            {count} / {AVAILABLE_TMS_MODULES.length} Modules
          </span>
        );
      },
    },
    {
      key: "limits",
      label: "Quotas (Branches / Users)",
      render: (r) => (
        <span className="text-xs text-slate-600 font-medium">
          Max {r.limits?.maxBranches || 2} Branches • Max {r.limits?.maxUsers || 10} Users
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.status === "ACTIVE"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.status === "ACTIVE" ? (
            <CheckCircle className="size-3" />
          ) : (
            <ShieldAlert className="size-3" />
          )}
          {r.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {/* View Details */}
          <button
            onClick={() => handleOpenView(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="View Tenant Profile"
          >
            <Eye className="size-3.5" />
          </button>

          {/* Edit Tenant & Quotas */}
          <button
            onClick={() => handleOpenEdit(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition"
            title="Edit Tenant & Quotas"
          >
            <Pencil className="size-3.5" />
          </button>

          {/* Login as Tenant (Support Impersonation) */}
          <button
            onClick={async () => {
              try {
                const res = await api.post(`/super-admin/impersonate/${r._id}`);
                const { token, user: targetUser, message } = res.data;
                if (typeof window !== "undefined") {
                  const currentSaToken = sessionStorage.getItem("token");
                  if (currentSaToken) {
                    sessionStorage.setItem("sa_return_token", currentSaToken);
                  }
                  sessionStorage.setItem("token", token);
                }
                dispatch(setUser({ user: targetUser, token }));
                await dispatch(fetchUser()).unwrap();
                toast.success(message || `Entered ${r.name} workspace`);
                router.push("/admin");
              } catch (err) {
                toast.error(err?.response?.data?.message || "Could not impersonate tenant");
              }
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white transition"
            title="Login as Tenant Admin (Support Access)"
          >
            <LogIn className="size-3.5" />
          </button>

          {/* Toggle Suspend / Activate */}
          <button
            onClick={() => handleToggleStatus(r)}
            className={`flex size-7 items-center justify-center rounded-lg border transition ${
              r.status === "ACTIVE"
                ? "border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-100"
                : "border-emerald-200 bg-emerald-50/50 text-emerald-600 hover:bg-emerald-100"
            }`}
            title={r.status === "ACTIVE" ? "Suspend Account" : "Activate Account"}
          >
            <Power className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Transporter Tenant Management"
        description="Onboard new goods transport companies, assign subscription quotas, and manage tenant lifecycles."
        action={
          <Button
            onClick={() => setModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2 shadow-md shadow-blue-600/20"
          >
            <Plus className="size-4" />
            Onboard Transport Company
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
          <Search className="size-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by company name, email, GSTIN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
          />
        </div>

        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
        >
          <option value="">All Subscription Plans</option>
          <option value="TRIAL">TRIAL (14 Days)</option>
          <option value="3_MONTHS">3 Months Plan</option>
          <option value="6_MONTHS">6 Months Plan</option>
          <option value="12_MONTHS">12 Months (1 Year)</option>
        </select>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={tenants}
          loading={loading}
          empty="No transport company tenants registered yet."
        />
      </div>

      {/* ONBOARD MODAL */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <Building2 className="size-5 text-blue-600" />
              Onboard Transport Company Tenant
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleOnboardSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Company Legal Name *</Label>
                <Input
                  required
                  placeholder="e.g. Jaipur Golden Logistics Ltd"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">GSTIN *</Label>
                <div className="flex gap-1.5">
                  <Input
                    required
                    minLength={15}
                    maxLength={15}
                    placeholder="27AAPFU0939F1ZV"
                    value={form.gstin}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="border-slate-200 text-slate-900 uppercase font-mono flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingTenantGst || (form.gstin || "").length !== 15}
                    onClick={() => handleVerifyTenantGst(form, setForm)}
                    className="border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingTenantGst ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Company Email *</Label>
                <Input
                  required
                  type="email"
                  placeholder="contact@transporter.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Company Phone *</Label>
                <Input
                  required
                  placeholder="0141234567"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Head Office Branch Code *</Label>
                <Input
                  required
                  maxLength={5}
                  placeholder="e.g. JPR or DEL"
                  value={form.branchCode}
                  onChange={(e) => setForm({ ...form, branchCode: e.target.value.toUpperCase() })}
                  className="border-slate-200 text-slate-900 uppercase font-mono"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-bold text-slate-700">Subscription Tier *</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  value={form.plan}
                  onChange={(e) => setForm((prev) => applyPlanSelection(e.target.value, prev))}
                >
                  {plansList.length > 0 ? (
                    plansList.map((p) => (
                      <option key={p.planId} value={p.planId}>
                        {p.name} ({p.durationDays || 90} Days • Custom Client Permissions)
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="TRIAL">14-Day Free Trial (14 Days)</option>
                      <option value="3_MONTHS">3 Months Plan (90 Days)</option>
                      <option value="6_MONTHS">6 Months Plan (180 Days)</option>
                      <option value="12_MONTHS">12 Months / 1 Year Plan (365 Days)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Modular Features Gating Selection */}
            <ModuleSelectorSection
              selectedModules={form.enabledModules || ALL_MODULE_IDS}
              onChange={(mods) => setForm({ ...form, enabledModules: mods })}
            />

            {/* Allowed Staff Roles Selection */}
            <RoleSelectorSection
              selectedRoles={form.enabledRoles ?? ALL_STAFF_ROLE_IDS}
              onChange={(roles) => setForm({ ...form, enabledRoles: roles })}
            />

            <div className="border-t border-slate-100 pt-3">
              <h4 className="text-xs font-extrabold text-blue-700 uppercase tracking-wider mb-3">
                Owner / Transporter Admin Credentials
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Owner Full Name *</Label>
                  <Input
                    required
                    placeholder="Ramesh Sharma"
                    value={form.ownerName}
                    onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                    className="border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Owner Email *</Label>
                  <Input
                    required
                    type="email"
                    placeholder="owner@transporter.com"
                    value={form.ownerEmail}
                    onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                    className="border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Owner Phone</Label>
                  <Input
                    placeholder="9876543210"
                    value={form.ownerPhone}
                    onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })}
                    className="border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Temporary Password *</Label>
                  <Input
                    required
                    type="password"
                    placeholder="••••••••••••"
                    value={form.ownerPassword}
                    onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                    className="border-slate-200 text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="border-slate-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Onboarding Tenant...
                  </>
                ) : (
                  "Complete Onboarding"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT TENANT & QUOTAS MODAL */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Pencil className="size-5 text-indigo-600" />
              Edit Tenant & Subscription Features
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateTenant} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Company Name *</Label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Email Address *</Label>
                <Input
                  required
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Phone *</Label>
                <Input
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Subscription Tier *</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  value={editForm.plan}
                  onChange={(e) => setEditForm((prev) => applyPlanSelection(e.target.value, prev, true))}
                >
                  {plansList.length > 0 ? (
                    plansList.map((p) => (
                      <option key={p.planId} value={p.planId}>
                        {p.planId} — {p.name} ({p.durationDays || 90} Days)
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="TRIAL">TRIAL (14 Days)</option>
                      <option value="3_MONTHS">3_MONTHS (3 Months)</option>
                      <option value="6_MONTHS">6_MONTHS (6 Months)</option>
                      <option value="12_MONTHS">12_MONTHS (12 Months / 1 Year)</option>
                    </>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">GSTIN</Label>
                <div className="flex gap-1.5">
                  <Input
                    maxLength={15}
                    value={editForm.gstin}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="border-slate-200 uppercase font-mono flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingTenantGst || (editForm.gstin || "").length !== 15}
                    onClick={() => handleVerifyTenantGst(editForm, setEditForm)}
                    className="border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingTenantGst ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Custom Quotas Configuration */}
            <div className="border-t border-slate-100 pt-3">
              <h4 className="text-xs font-extrabold text-indigo-700 uppercase tracking-wider mb-2">
                Custom Resource Quotas
              </h4>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Max Branches</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editForm.limits.maxBranches}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: { ...editForm.limits, maxBranches: Number(e.target.value) },
                      })
                    }
                    className="border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Max Users</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editForm.limits.maxUsers}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: { ...editForm.limits, maxUsers: Number(e.target.value) },
                      })
                    }
                    className="border-slate-200"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Max Vehicles</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editForm.limits.maxVehicles}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        limits: { ...editForm.limits, maxVehicles: Number(e.target.value) },
                      })
                    }
                    className="border-slate-200"
                  />
                </div>
              </div>
            </div>

            {/* Modular Features Gating Selection */}
            <ModuleSelectorSection
              selectedModules={editForm.enabledModules}
              onChange={(mods) => setEditForm({ ...editForm, enabledModules: mods })}
            />

            {/* Allowed Staff Roles Selection */}
            <RoleSelectorSection
              selectedRoles={editForm.enabledRoles ?? ALL_STAFF_ROLE_IDS}
              onChange={(roles) => setEditForm({ ...editForm, enabledRoles: roles })}
            />

            <div className="flex justify-end gap-3 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditModalOpen(false)}
                className="border-slate-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={editSubmitting}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                {editSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* VIEW DETAILS MODAL */}
      <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Eye className="size-5 text-blue-600" />
              Tenant 360° Comprehensive Profile
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="size-6 animate-spin text-blue-600" />
              <span>Fetching tenant ecosystem...</span>
            </div>
          ) : viewTenantData?.company ? (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-full bg-blue-100 text-blue-800 px-3 py-0.5 font-bold">
                    {viewTenantData.company.plan} PLAN
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      viewTenantData.company.status === "ACTIVE"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {viewTenantData.company.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {viewTenantData.company.name}
                </h3>
                <p className="text-slate-500">{viewTenantData.company.email} • {viewTenantData.company.phone}</p>
              </div>

              {/* Quotas & Limits */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-blue-50/60 p-3 border border-blue-100">
                  <div className="text-base font-bold text-blue-700">
                    {viewTenantData.branches?.length || 0} / {viewTenantData.company.limits?.maxBranches || 2}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500 mt-0.5">Branches Used</div>
                </div>

                <div className="rounded-lg bg-indigo-50/60 p-3 border border-indigo-100">
                  <div className="text-base font-bold text-indigo-700">
                    {viewTenantData.users?.length || 0} / {viewTenantData.company.limits?.maxUsers || 10}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500 mt-0.5">Staff Active</div>
                </div>

                <div className="rounded-lg bg-emerald-50/60 p-3 border border-emerald-100">
                  <div className="text-base font-bold text-emerald-700">
                    {viewTenantData.company.limits?.maxVehicles || 15}
                  </div>
                  <div className="text-[10px] uppercase font-bold text-slate-500 mt-0.5">Max Vehicles</div>
                </div>
              </div>

              {/* Registered Branches Preview */}
              <div className="border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-800 block mb-2">Registered Branches</span>
                <div className="space-y-1.5">
                  {viewTenantData.branches?.map((b) => (
                    <div key={b._id} className="flex justify-between items-center rounded-lg bg-slate-50 p-2 border border-slate-100">
                      <div>
                        <span className="font-mono font-bold text-blue-700 mr-2">[{b.branchCode}]</span>
                        <span className="font-semibold">{b.name}</span>
                        {b.isHeadOffice && <span className="ml-2 text-[10px] font-bold text-amber-700">HEAD OFFICE</span>}
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">{b.phone}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Activated Modules Preview */}
              <div className="border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-800 block mb-2 flex items-center justify-between">
                  <span>Activated Modules &amp; Feature Access</span>
                  <span className="text-[11px] text-blue-600 font-semibold">
                    {viewTenantData.company.enabledModules?.length || 0} / {AVAILABLE_TMS_MODULES.length} Enabled
                  </span>
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {AVAILABLE_TMS_MODULES.map((mod) => {
                    const isEnabled = viewTenantData.company.enabledModules?.includes(mod.id);
                    return (
                      <div
                        key={mod.id}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border ${
                          isEnabled
                            ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                            : "bg-slate-100/50 border-slate-200 text-slate-400 line-through"
                        }`}
                      >
                        {isEnabled ? (
                          <Check className="size-3 text-emerald-600 shrink-0" />
                        ) : (
                          <X className="size-3 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{mod.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setViewModalOpen(false)}
                  className="bg-slate-900 text-white font-bold"
                >
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </div>
  );
}
