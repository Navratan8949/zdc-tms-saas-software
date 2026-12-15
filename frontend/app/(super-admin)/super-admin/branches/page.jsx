"use client";
import { useState, useEffect } from "react";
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
  MapPin,
  Search,
  Building2,
  Phone,
  Mail,
  Eye,
  Pencil,
  Power,
  Loader2,
  CheckCircle2,
  FileText,
  ShieldCheck,
} from "lucide-react";
import api from "@/service/api";
import { getBranchById, updateBranch, deleteBranch } from "@/service/branch.service";
import { toast } from "sonner";

export default function PlatformBranchesPage() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);

  // View Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewBranchData, setViewBranchData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    email: "",
    gstin: "",
    isActive: true,
    address: { street: "", city: "", state: "", pincode: "" },
  });

  const loadBranches = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/super-admin/branches?search=${encodeURIComponent(search)}`);
      let list = res.data?.branches || [];
      if (!includeInactive) {
        list = list.filter((b) => b.isActive !== false);
      }
      setBranches(list);
    } catch (err) {
      toast.error("Failed to load platform branches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, [search, includeInactive]);

  const handleOpenView = async (branch) => {
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await getBranchById(branch._id);
      setViewBranchData(res);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load branch details");
      setViewModalOpen(false);
    } finally {
      setViewLoading(false);
    }
  };

  const handleOpenEdit = (branch) => {
    setSelectedBranch(branch);
    setEditForm({
      name: branch.name || "",
      phone: branch.phone || "",
      email: branch.email || "",
      gstin: branch.gstin || "",
      isActive: branch.isActive !== false,
      address: {
        street: branch.address?.street || "",
        city: branch.address?.city || branch.city || "",
        state: branch.address?.state || branch.state || "",
        pincode: branch.address?.pincode || "",
      },
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBranch) return;
    setEditSubmitting(true);
    try {
      await updateBranch(selectedBranch._id, editForm);
      toast.success(`Branch [${selectedBranch.branchCode}] updated successfully!`);
      setEditModalOpen(false);
      loadBranches();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update branch");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (branch) => {
    const actionLabel = branch.isActive !== false ? "deactivate" : "activate";
    if (
      !confirm(
        `Are you sure you want to ${actionLabel} branch [${branch.branchCode}] ${branch.name}?`
      )
    ) {
      return;
    }

    try {
      const res = await deleteBranch(branch._id);
      toast.success(res.message || `Branch status changed successfully.`);
      loadBranches();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update branch status");
    }
  };

  const columns = [
    {
      key: "name",
      label: "Branch & Code",
      render: (r) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">{r.name}</span>
            {r.isHeadOffice && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                HQ
              </span>
            )}
          </div>
          <span className="font-mono text-xs text-blue-600 font-bold">
            [{r.branchCode}]
          </span>
        </div>
      ),
    },
    {
      key: "company",
      label: "Tenant Company",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">
            {r.companyId?.name || "Global / Unassigned"}
          </span>
          <span className="text-xs text-slate-500">
            Plan: {r.companyId?.plan || "N/A"}
          </span>
        </div>
      ),
    },
    {
      key: "location",
      label: "City & Location",
      render: (r) => {
        const city = r.address?.city || r.city || "";
        const state = r.address?.state || r.state || "";
        const street = r.address?.street || "";
        const locationText = [city, state].filter(Boolean).join(", ") || street || "Main Branch";
        return (
          <span className="text-xs text-slate-700 font-medium">
            {locationText}
          </span>
        );
      },
    },
    {
      key: "contact",
      label: "Contact Details",
      render: (r) => (
        <div className="flex flex-col text-xs text-slate-600">
          <span>{r.phone || "-"}</span>
          <span className="text-slate-400">{r.email || "-"}</span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Branch Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive !== false ? "Active Hub" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenView(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View Branch 360° Profile"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEdit(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Edit Branch Settings"
          >
            <Pencil className="size-4" />
          </Button>

          {!r.isHeadOffice && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleToggleStatus(r)}
              className={`h-8 w-8 p-0 ${
                r.isActive !== false
                  ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                  : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
              }`}
              title={r.isActive !== false ? "Deactivate Branch" : "Activate Branch"}
            >
              <Power className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Platform Transport Branches"
        description="Comprehensive directory of all booking branches, transport hubs, and local offices across tenants."
      />

      {/* Filter and Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <div className="flex items-center gap-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
            <Search className="size-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by branch name, code, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Show Deactivated / Inactive Branches</span>
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={branches}
          loading={loading}
          empty="No branches registered on the platform yet."
        />
      </div>

      {/* ================= VIEW 360° BRANCH DETAILS MODAL ================= */}
      <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Building2 className="size-5 text-blue-600" />
                Branch 360° Profile & Document Engine
              </span>
              {viewBranchData?.branch?.isActive !== false ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                  Active
                </span>
              ) : (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 border border-rose-200">
                  Deactivated
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="size-8 animate-spin text-blue-600" />
            </div>
          ) : viewBranchData?.branch ? (
            <div className="space-y-6 mt-4">
              {/* Branch & Tenant Summary Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {viewBranchData.branch.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tenant:{" "}
                      <span className="font-semibold text-slate-800">
                        {viewBranchData.branch.companyId?.name || "Global / Unassigned"}
                      </span>{" "}
                      • Plan:{" "}
                      <span className="font-semibold text-blue-700">
                        {viewBranchData.branch.companyId?.plan || "N/A"}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-mono font-bold text-blue-800">
                      CODE: {viewBranchData.branch.branchCode}
                    </span>
                    {viewBranchData.branch.isHeadOffice && (
                      <p className="text-[11px] font-semibold text-amber-600 mt-1">
                        ★ Primary Head Office
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Physical Address & Contact Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase">
                    <MapPin className="size-4 text-slate-400" /> Physical Location
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {viewBranchData.branch.address?.street || "No street address"}
                    <br />
                    {viewBranchData.branch.address?.city || viewBranchData.branch.city || "City N/A"},{" "}
                    {viewBranchData.branch.address?.state || viewBranchData.branch.state || "State N/A"} -{" "}
                    {viewBranchData.branch.address?.pincode || "Pincode N/A"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase">
                    <Phone className="size-4 text-slate-400" /> Contacts & Tax ID
                  </div>
                  <div className="text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="text-slate-400">Phone:</span>{" "}
                      <span className="font-medium">{viewBranchData.branch.phone || "Not configured"}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">Email:</span>{" "}
                      <span className="font-medium">{viewBranchData.branch.email || "Not configured"}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">GSTIN:</span>{" "}
                      <span className="font-mono font-medium">{viewBranchData.branch.gstin || "Not provided"}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Document Numbering Series */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase">
                  <FileText className="size-4 text-blue-600" /> Atomic Sequential Series Counters
                </div>
                {viewBranchData.series && viewBranchData.series.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {viewBranchData.series.map((s) => (
                      <div
                        key={s._id}
                        className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-center"
                      >
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          {s.docType}
                        </span>
                        <span className="text-sm font-mono font-bold text-slate-900">
                          {s.prefix}
                          {s.currentSeq}
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          Pad: {s.padding} digits
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Numbering series records not initialized.
                  </p>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setViewModalOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold text-slate-700"
                >
                  Close Profile
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ================= EDIT BRANCH MODAL ================= */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Edit Branch: [{selectedBranch?.branchCode}] {selectedBranch?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
            <div>
              <Label className="text-xs font-bold text-slate-700">Branch Name</Label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Phone Number</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Email Address</Label>
                <Input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Branch GSTIN</Label>
              <Input
                value={editForm.gstin}
                onChange={(e) => setEditForm({ ...editForm, gstin: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono uppercase"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Street Address</Label>
              <Input
                value={editForm.address.street}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    address: { ...editForm.address, street: e.target.value },
                  })
                }
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">City</Label>
                <Input
                  value={editForm.address.city}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      address: { ...editForm.address, city: e.target.value },
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">State</Label>
                <Input
                  value={editForm.address.state}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      address: { ...editForm.address, state: e.target.value },
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Pincode</Label>
                <Input
                  value={editForm.address.pincode}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      address: { ...editForm.address, pincode: e.target.value },
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  disabled={selectedBranch?.isHeadOffice}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Active Branch Status</span>
              </label>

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
                    "Save Changes"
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
