"use client";
import { useState, useEffect } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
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
  getBranches,
  createBranch,
  updateBranch,
  deleteBranch,
  getBranchById,
} from "@/service/branch.service";
import { toast } from "sonner";
import {
  Plus,
  MapPin,
  Building,
  Loader2,
  CheckCircle2,
  Eye,
  Pencil,
  Trash2,
  Power,
  Search,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch, setActiveBranch } from "@/redux/features/branchSlice";

export default function BranchesPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    branchCode: "",
    phone: "",
    email: "",
    gstin: "",
    address: { street: "", city: "", state: "", pincode: "" },
  });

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

  // View Details Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewBranchData, setViewBranchData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const loadBranches = async () => {
    try {
      setLoading(true);
      const res = await getBranches({ includeInactive });
      setBranches(res.branches || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load branches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, [includeInactive]);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    try {
      await createBranch(createForm);
      toast.success("Branch created successfully with atomic numbering initialized!");
      setCreateModalOpen(false);
      setCreateForm({
        name: "",
        branchCode: "",
        phone: "",
        email: "",
        gstin: "",
        address: { street: "", city: "", state: "", pincode: "" },
      });
      loadBranches();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create branch");
    } finally {
      setCreateSubmitting(false);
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
        city: branch.address?.city || "",
        state: branch.address?.state || "",
        pincode: branch.address?.pincode || "",
      },
    });
    setEditModalOpen(true);
  };

  const handleUpdateBranch = async (e) => {
    e.preventDefault();
    if (!selectedBranch) return;
    setEditSubmitting(true);
    try {
      await updateBranch(selectedBranch._id, editForm);
      toast.success("Branch details updated successfully!");
      setEditModalOpen(false);
      loadBranches();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update branch");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleOpenView = async (branch) => {
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await getBranchById(branch._id);
      setViewBranchData(res);
    } catch (err) {
      toast.error("Failed to fetch branch details");
    } finally {
      setViewLoading(false);
    }
  };

  const handleDeactivate = async (branch) => {
    if (branch.isHeadOffice) {
      toast.error("Cannot deactivate Head Office branch.");
      return;
    }
    const actionName = branch.isActive !== false ? "deactivate" : "reactivate";
    if (!confirm(`Are you sure you want to ${actionName} branch [${branch.branchCode}]?`)) {
      return;
    }
    try {
      if (branch.isActive !== false) {
        await deleteBranch(branch._id);
        toast.success(`Branch [${branch.branchCode}] deactivated successfully.`);
      } else {
        await updateBranch(branch._id, { isActive: true });
        toast.success(`Branch [${branch.branchCode}] reactivated successfully.`);
      }
      loadBranches();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  const filteredBranches = branches.filter((b) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      b.name?.toLowerCase().includes(q) ||
      b.branchCode?.toLowerCase().includes(q) ||
      b.phone?.includes(q) ||
      b.address?.city?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      key: "branchCode",
      label: "Code",
      render: (r) => (
        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          [{r.branchCode}]
        </span>
      ),
    },
    {
      key: "name",
      label: "Branch Name & Type",
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">{r.name}</span>
          {r.isHeadOffice && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-700 border border-amber-200 uppercase">
              Head Office
            </span>
          )}
        </div>
      ),
    },
    {
      key: "location",
      label: "City / Location",
      render: (r) => {
        const city = r.address?.city || "";
        const state = r.address?.state || "";
        return (
          <span className="text-xs text-slate-700">
            {[city, state].filter(Boolean).join(", ") || r.address?.street || "Main Office"}
          </span>
        );
      },
    },
    {
      key: "phone",
      label: "Contact",
      render: (r) => (
        <div className="text-xs text-slate-600">
          <div>{r.phone}</div>
          <div className="text-slate-400">{r.email || "-"}</div>
        </div>
      ),
    },
    {
      key: "gstin",
      label: "Branch GSTIN",
      render: (r) => (
        <span className="font-mono text-xs text-slate-700">
          {r.gstin || "Default Company GST"}
        </span>
      ),
    },
    {
      key: "isActive",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          <CheckCircle2 className="size-3" />
          {r.isActive !== false ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {/* Switch Active Branch */}
          {r._id === activeBranch?._id ? (
            <span className="flex h-7 items-center gap-1 rounded-lg bg-emerald-50 px-2 text-[10px] font-extrabold text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="size-3" /> ACTIVE
            </span>
          ) : (
            <button
              onClick={() => {
                dispatch(setActiveBranch(r));
                toast.success(`Active branch switched to: [${r.branchCode}] ${r.name}`);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-[10px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white transition"
              title="Switch to this Branch"
            >
              <MapPin className="size-3" /> Switch
            </button>
          )}

          {/* View Details */}
          <button
            onClick={() => handleOpenView(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="View Branch Details"
          >
            <Eye className="size-3.5" />
          </button>

          {/* Edit Branch */}
          <button
            onClick={() => handleOpenEdit(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition"
            title="Edit Branch"
          >
            <Pencil className="size-3.5" />
          </button>

          {/* Toggle / Deactivate */}
          {!r.isHeadOffice && (
            <button
              onClick={() => handleDeactivate(r)}
              className={`flex size-7 items-center justify-center rounded-lg border transition ${
                r.isActive !== false
                  ? "border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-100"
                  : "border-emerald-200 bg-emerald-50/50 text-emerald-600 hover:bg-emerald-100"
              }`}
              title={r.isActive !== false ? "Deactivate Branch" : "Reactivate Branch"}
            >
              <Power className="size-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const maxBranches = user?.companyId?.limits?.maxBranches || 2;
  const isQuotaReached = branches.filter((b) => b.isActive !== false).length >= maxBranches;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Branches & Hubs Management"
        description={`Current Active Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • Multi-branch freight network, city offices, GSTIN, and independent sequential document series.`}
        action={
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={isQuotaReached}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2 shadow-md shadow-blue-600/20"
          >
            <Plus className="size-4" />
            Add Branch
          </Button>
        }
      />

      {/* Quota Progress Banner */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <MapPin className="size-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Subscription Plan Branch Quota
              </p>
              <p className="text-[11px] text-slate-500">
                You have configured {branches.filter((b) => b.isActive !== false).length} of {maxBranches} allowed branches
                on your {user?.companyId?.plan || "BASIC"} plan.
              </p>
            </div>
          </div>
          {isQuotaReached && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 self-start sm:self-auto">
              Plan Limit Reached
            </span>
          )}
        </div>
      </div>

      {/* Search & Inactive Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
          <Search className="size-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by branch name, code, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Show Deactivated Branches
          </label>

          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={isQuotaReached}
            className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
          >
            <Plus className="size-4" /> Add Branch
          </Button>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        columns={columns}
        rows={filteredBranches}
        loading={loading}
        empty={
          <div className="flex flex-col items-center justify-center gap-3 py-6">
            <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <MapPin className="size-6" />
            </div>
            <div className="text-center">
              <p className="font-bold text-slate-800 text-sm">No branches configured yet</p>
              <p className="text-xs text-slate-400 mt-0.5">Set up your branch hubs, city offices, and booking points to start operations.</p>
            </div>
            <Button
              onClick={() => setCreateModalOpen(true)}
              disabled={isQuotaReached}
              className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-1.5"
            >
              <Plus className="size-4" /> Add Branch
            </Button>
          </div>
        }
      />

      {/* CREATE MODAL */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-lg bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <MapPin className="size-5 text-blue-600" />
              Add Transport Branch / Hub
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateBranch} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Branch Name *</Label>
                <Input
                  required
                  placeholder="e.g. Mumbai Transport Hub"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Branch Code *</Label>
                <Input
                  required
                  maxLength={5}
                  placeholder="e.g. MUM"
                  value={createForm.branchCode}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      branchCode: e.target.value.toUpperCase(),
                    })
                  }
                  className="border-slate-200 uppercase font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Branch Phone *</Label>
                <Input
                  required
                  placeholder="0221234567"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Branch Email</Label>
                <Input
                  type="email"
                  placeholder="mumbai@transporter.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">City</Label>
                <Input
                  placeholder="e.g. Mumbai"
                  value={createForm.address.city}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      address: { ...createForm.address, city: e.target.value },
                    })
                  }
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">State</Label>
                <Input
                  placeholder="e.g. Maharashtra"
                  value={createForm.address.state}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      address: { ...createForm.address, state: e.target.value },
                    })
                  }
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Full Address</Label>
              <Input
                placeholder="Plot 42, Transport Nagar, Vashi"
                value={createForm.address.street}
                onChange={(e) =>
                  setCreateForm({
                    ...createForm,
                    address: { ...createForm.address, street: e.target.value },
                  })
                }
                className="border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Branch GSTIN (Optional)</Label>
              <Input
                placeholder="27ABCDE1234F1Z5"
                value={createForm.gstin}
                onChange={(e) =>
                  setCreateForm({ ...createForm, gstin: e.target.value.toUpperCase() })
                }
                className="border-slate-200 uppercase font-mono"
              />
            </div>

            <div className="rounded-xl bg-blue-50/60 p-3 text-xs text-blue-800 border border-blue-200">
              ⚡ <strong>Zero-Duplicate Engine:</strong> Creating this branch will automatically initialize dedicated atomic numbering series for <strong>Booking (BK)</strong>, <strong>Lorry Receipt (LR)</strong>, <strong>Trip Sheet (TRIP)</strong>, and <strong>Customer Invoices (INV)</strong>.
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="border-slate-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSubmitting}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                {createSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Initializing Branch...
                  </>
                ) : (
                  "Create Branch Hub"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT MODAL */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-lg bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Pencil className="size-5 text-indigo-600" />
              Edit Branch: [{selectedBranch?.branchCode}] {selectedBranch?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateBranch} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Branch Name *</Label>
              <Input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Phone *</Label>
                <Input
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Email</Label>
                <Input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">City</Label>
                <Input
                  value={editForm.address.city}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      address: { ...editForm.address, city: e.target.value },
                    })
                  }
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">State</Label>
                <Input
                  value={editForm.address.state}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      address: { ...editForm.address, state: e.target.value },
                    })
                  }
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Street Address</Label>
              <Input
                value={editForm.address.street}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    address: { ...editForm.address, street: e.target.value },
                  })
                }
                className="border-slate-200"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Branch GSTIN</Label>
              <Input
                value={editForm.gstin}
                onChange={(e) =>
                  setEditForm({ ...editForm, gstin: e.target.value.toUpperCase() })
                }
                className="border-slate-200 uppercase font-mono"
              />
            </div>

            {!selectedBranch?.isHeadOffice && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="editIsActive"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                <Label htmlFor="editIsActive" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Branch is Active & Accepting Bookings
                </Label>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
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
                    Saving...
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
        <DialogContent className="max-w-lg bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Eye className="size-5 text-blue-600" />
              Branch 360° Profile & Document Series
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="size-6 animate-spin text-blue-600" />
              <span>Loading branch specifications...</span>
            </div>
          ) : viewBranchData?.branch ? (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-sm font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                    [{viewBranchData.branch.branchCode}]
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      viewBranchData.branch.isActive !== false
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {viewBranchData.branch.isActive !== false ? "Active Hub" : "Inactive"}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {viewBranchData.branch.name}
                </h3>
                {viewBranchData.branch.isHeadOffice && (
                  <span className="text-[10px] uppercase font-bold text-amber-700">
                    Primary Head Office
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-slate-700">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Phone</span>
                  <span className="font-semibold">{viewBranchData.branch.phone || "-"}</span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Email</span>
                  <span className="font-semibold">{viewBranchData.branch.email || "-"}</span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">City & State</span>
                  <span className="font-semibold">
                    {[viewBranchData.branch.address?.city, viewBranchData.branch.address?.state].filter(Boolean).join(", ") || "-"}
                  </span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Branch GSTIN</span>
                  <span className="font-mono font-semibold">{viewBranchData.branch.gstin || "Default Company GST"}</span>
                </div>
              </div>

              {/* Numbering Series */}
              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center gap-1.5 mb-2 font-bold text-slate-900">
                  <FileText className="size-4 text-blue-600" />
                  <span>Initialized Atomic Document Series</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {viewBranchData.series?.map((s) => (
                    <div key={s._id} className="rounded-lg bg-slate-50 p-2 border border-slate-200/80">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-800">{s.docType}</span>
                        <span className="font-mono text-[11px] text-blue-700 font-black">
                          #{s.currentNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        Prefix: {s.prefix}
                      </div>
                    </div>
                  ))}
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
    </div>
  );
}
