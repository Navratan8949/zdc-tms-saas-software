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
  Users,
  Search,
  Building2,
  MapPin,
  Shield,
  Eye,
  Pencil,
  Power,
  Loader2,
  Mail,
  Phone,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import api from "@/service/api";
import { getUserById, updateUser, deleteUser } from "@/service/user.service";
import { toast } from "sonner";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";

const TMS_ROLES = [
  { value: "COMPANY_ADMIN", label: "Company Admin (Full Company Access)" },
  { value: "BRANCH_MANAGER", label: "Branch Manager (Branch Operations)" },
  { value: "BOOKING_OPERATOR", label: "Booking Operator (LR/Bilty Creator)" },
  { value: "DISPATCHER", label: "Dispatcher (Trips & Challans)" },
  { value: "ACCOUNTANT", label: "Accountant (Invoices & Settlements)" },
  { value: "FLEET_MANAGER", label: "Fleet Manager (Vehicles & Drivers)" },
];

export default function PlatformUsersPage() {
  const currentUser = useSelector(selectUser);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [includeInactive, setIncludeInactive] = useState(true);

  // View Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewUserData, setViewUserData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    role: "BOOKING_OPERATOR",
    isActive: true,
  });

  const loadUsers = async () => {
    try {
      setLoading(true);
      let url = `/super-admin/users?search=${encodeURIComponent(search)}`;
      if (roleFilter) url += `&role=${roleFilter}`;
      const res = await api.get(url);
      let list = res.data?.users || [];
      if (!includeInactive) {
        list = list.filter((u) => u.isActive !== false);
      }
      setUsers(list);
    } catch (err) {
      toast.error("Failed to load platform users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [search, roleFilter, includeInactive]);

  const handleOpenView = async (user) => {
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await getUserById(user._id);
      setViewUserData(res.user);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load user profile");
      setViewModalOpen(false);
    } finally {
      setViewLoading(false);
    }
  };

  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    setEditForm({
      fullName: user.fullName || "",
      phone: user.phone || "",
      role: user.role || "BOOKING_OPERATOR",
      isActive: user.isActive !== false,
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setEditSubmitting(true);
    try {
      await updateUser(selectedUser._id, editForm);
      toast.success(`User ${selectedUser.fullName} updated successfully!`);
      setEditModalOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update user");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (user) => {
    if (currentUser?._id === user._id) {
      toast.error("You cannot deactivate your own Super Admin account.");
      return;
    }

    const actionLabel = user.isActive !== false ? "deactivate" : "activate";
    if (
      !confirm(
        `Are you sure you want to ${actionLabel} access for ${user.fullName} (${user.email})?`
      )
    ) {
      return;
    }

    try {
      const res = await deleteUser(user._id);
      toast.success(res.message || "User status updated successfully.");
      loadUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update user status");
    }
  };

  const columns = [
    {
      key: "fullName",
      label: "Full Name & Email",
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs uppercase overflow-hidden">
            {r.avatar?.url ? (
              <img
                src={r.avatar.url}
                alt={r.fullName}
                className="size-full object-cover"
              />
            ) : (
              r.fullName?.charAt(0) || "U"
            )}
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-slate-900">{r.fullName}</span>
            <span className="text-xs text-slate-500">{r.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: "company",
      label: "Tenant Company",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">
            {r.companyId?.name || "Platform Super Admin"}
          </span>
          <span className="text-xs text-slate-500 font-mono">
            {r.phone || "-"}
          </span>
        </div>
      ),
    },
    {
      key: "role",
      label: "Assigned Role",
      render: (r) => (
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
          {r.role?.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "branches",
      label: "Assigned Branches",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.branchIds && r.branchIds.length > 0 ? (
            r.branchIds.map((b) => (
              <span
                key={b._id || b}
                className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700"
              >
                [{b.branchCode || "BR"}]
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">All / Unassigned</span>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Account Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive !== false ? "Active" : "Suspended"}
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
            title="View User Profile"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEdit(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Edit User Role & Details"
          >
            <Pencil className="size-4" />
          </Button>

          {r.role !== "SUPER_ADMIN" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleToggleStatus(r)}
              className={`h-8 w-8 p-0 ${
                r.isActive !== false
                  ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                  : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
              }`}
              title={r.isActive !== false ? "Deactivate User" : "Activate User"}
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
        title="Platform Staff & User Directory"
        description="Global cross-tenant oversight of company owners, branch managers, dispatchers, and accountants."
      />

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
            <Search className="size-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="">All Roles</option>
            <option value="COMPANY_ADMIN">Company Admin</option>
            <option value="BRANCH_MANAGER">Branch Manager</option>
            <option value="BOOKING_OPERATOR">Booking Operator</option>
            <option value="DISPATCHER">Dispatcher</option>
            <option value="ACCOUNTANT">Accountant</option>
            <option value="FLEET_MANAGER">Fleet Manager</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Show Deactivated / Suspended Users</span>
        </label>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={users}
          loading={loading}
          empty="No users found matching the query."
        />
      </div>

      {/* ================= VIEW USER PROFILE MODAL ================= */}
      <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Users className="size-5 text-blue-600" />
                Staff Operator Profile
              </span>
              {viewUserData?.isActive !== false ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
                  Active Account
                </span>
              ) : (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 border border-rose-200">
                  Suspended
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="size-8 animate-spin text-blue-600" />
            </div>
          ) : viewUserData ? (
            <div className="space-y-5 mt-4">
              {/* User Header Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {viewUserData.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    {viewUserData.email} • {viewUserData.phone || "No phone"}
                  </p>
                </div>
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">
                  {viewUserData.role?.replace(/_/g, " ")}
                </span>
              </div>

              {/* Tenant & Assigned Branches */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase">
                    <Building2 className="size-4 text-slate-400" /> Tenant Company
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {viewUserData.companyId?.name || "Platform Super Admin Organization"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Plan Tier: <span className="font-bold text-blue-600">{viewUserData.companyId?.plan || "ENTERPRISE"}</span>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 uppercase">
                    <MapPin className="size-4 text-slate-400" /> Assigned Branch Locations
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {viewUserData.branchIds && viewUserData.branchIds.length > 0 ? (
                      viewUserData.branchIds.map((b) => (
                        <span
                          key={b._id || b}
                          className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-800 border border-slate-200"
                        >
                          {b.name} [{b.branchCode}]
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        All Branches (Global Access)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Audit Meta */}
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-500 flex items-center justify-between">
                <span>Account Created:</span>
                <span className="font-mono text-slate-700">
                  {viewUserData.createdAt ? new Date(viewUserData.createdAt).toLocaleString("en-IN") : "N/A"}
                </span>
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

      {/* ================= EDIT USER MODAL ================= */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Edit User: {selectedUser?.fullName}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
            <div>
              <Label className="text-xs font-bold text-slate-700">Full Name</Label>
              <Input
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Phone Number</Label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Functional Role</Label>
              <select
                value={editForm.role}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
              >
                {TMS_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  disabled={currentUser?._id === selectedUser?._id}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Active Account Status</span>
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
