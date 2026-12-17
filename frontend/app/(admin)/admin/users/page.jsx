"use client";
import { useState, useEffect, useMemo } from "react";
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
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getUserById,
} from "@/service/user.service";
import { getBranches } from "@/service/branch.service";
import { toast } from "sonner";
import {
  Plus,
  Users,
  UserCheck,
  Loader2,
  Eye,
  Pencil,
  Power,
  Trash2,
  Search,
  Shield,
  ShieldCheck,
  MapPin,
  CheckCircle2,
  Package,
  FileText,
  Truck,
  Car,
  Receipt,
  WalletCards,
  Database,
  Settings,
  RotateCcw,
  Check,
  X,
} from "lucide-react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import {
  TMS_MODULE_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_TO_COMPANY_MODULE,
  hasCompanyModule,
} from "@/lib/admin-permissions";
import { formatPlanLabel } from "@/lib/tms-modules";

const TMS_STAFF_ROLES = [
  { value: "BRANCH_MANAGER", label: "Branch Manager" },
  { value: "BOOKING_OPERATOR", label: "Booking Operator (LR / Bilty)" },
  { value: "DISPATCHER", label: "Operations & Dispatcher" },
  { value: "ACCOUNTANT", label: "Accountant (Billing & Receipts)" },
  { value: "FLEET_MANAGER", label: "Fleet Manager (Vehicles & Drivers)" },
  { value: "INVENTORY_MANAGER", label: "Inventory / Workshop Manager" },
  { value: "HR_MANAGER", label: "HR / Staff Manager" },
  { value: "DRIVER", label: "Driver (Web Portal)" },
];

const MODULE_ICONS = {
  bookings: Package,
  quotations: FileText,
  lrs: FileText,
  trips: Truck,
  fleet: Car,
  invoices: Receipt,
  accounts: Receipt,
  expenses: WalletCards,
  masters: Database,
  branches: MapPin,
  staff: Users,
  hr: UserCheck,
  reports: Shield,
  subscription: WalletCards,
  settings: Settings,
};

const getModuleIcon = (id = "") => {
  if (MODULE_ICONS[id]) return MODULE_ICONS[id];
  const prefix = id.split("_")[0];
  return MODULE_ICONS[prefix] || Package;
};

export default function UsersPage() {
  const currentUser = useSelector(selectUser);
  const companyModules = currentUser?.companyId?.enabledModules || [];
  const companyEnabledRoles = currentUser?.companyId?.enabledRoles;
  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";

  const allowedStaffRoles = useMemo(() => {
    if (isSuperAdmin || !Array.isArray(companyEnabledRoles)) {
      return TMS_STAFF_ROLES;
    }
    return TMS_STAFF_ROLES.filter((r) => companyEnabledRoles.includes(r.value));
  }, [isSuperAdmin, companyEnabledRoles]);

  const isSoloOwnerMode = !isSuperAdmin && allowedStaffRoles.length === 0;

  const allowedPermissions = useMemo(() => {
    return TMS_MODULE_PERMISSIONS.filter((mod) => {
      if (isSuperAdmin) return true;
      if (!companyModules.length) return true;
      const reqMod = PERMISSION_TO_COMPANY_MODULE[mod.id];
      return !reqMod || hasCompanyModule(companyModules, reqMod);
    });
  }, [currentUser, companyModules, isSuperAdmin]);

  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    role: "BOOKING_OPERATOR",
    branchIds: [],
    permissions: (DEFAULT_ROLE_PERMISSIONS["BOOKING_OPERATOR"] || []).filter((p) => {
      const reqMod = PERMISSION_TO_COMPANY_MODULE[p];
      return !reqMod || companyModules.includes(reqMod);
    }),
  });

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    role: "BOOKING_OPERATOR",
    branchIds: [],
    permissions: [],
    isActive: true,
  });

  // View Details Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewUserData, setViewUserData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [resUsers, resBranches] = await Promise.all([
        getUsers(),
        getBranches(),
      ]);
      setUsers(resUsers.users || []);
      setBranches(resBranches.branches || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load staff list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateRoleChange = (newRole) => {
    setCreateForm((prev) => ({
      ...prev,
      role: newRole,
      permissions: DEFAULT_ROLE_PERMISSIONS[newRole] || [],
    }));
  };

  const toggleCreatePermission = (permId) => {
    setCreateForm((prev) => {
      const exists = prev.permissions.includes(permId);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((p) => p !== permId)
          : [...prev.permissions, permId],
      };
    });
  };

  const setAllCreatePermissions = (enableAll) => {
    setCreateForm((prev) => ({
      ...prev,
      permissions: enableAll ? allowedPermissions.map((m) => m.id) : [],
    }));
  };

  const resetCreatePermissions = () => {
    setCreateForm((prev) => ({
      ...prev,
      permissions: (DEFAULT_ROLE_PERMISSIONS[prev.role] || []).filter((p) => {
        const reqMod = PERMISSION_TO_COMPANY_MODULE[p];
        return !reqMod || hasCompanyModule(companyModules, reqMod);
      }),
    }));
  };

  const [createdCredentials, setCreatedCredentials] = useState(null);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    const credsSnapshot = {
      fullName: createForm.fullName,
      email: createForm.email,
      password: createForm.password,
      role: createForm.role,
    };
    try {
      await createUser(createForm);
      toast.success("Staff member created successfully!");
      setCreateModalOpen(false);
      setCreatedCredentials(credsSnapshot);
      setCreateForm({
        fullName: "",
        email: "",
        phone: "",
        password: "",
        role: "BOOKING_OPERATOR",
        branchIds: [],
        permissions: (DEFAULT_ROLE_PERMISSIONS["BOOKING_OPERATOR"] || []).filter((p) => {
          const reqMod = PERMISSION_TO_COMPANY_MODULE[p];
          return !reqMod || hasCompanyModule(companyModules, reqMod);
        }),
      });
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create user");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenEdit = (user) => {
    setSelectedUser(user);
    const assignedIds = (user.branchIds || []).map((b) => (b._id ? b._id : b));
    const userPerms =
      Array.isArray(user.permissions) && user.permissions.length > 0
        ? user.permissions
        : DEFAULT_ROLE_PERMISSIONS[user.role] || [];
    setEditForm({
      fullName: user.fullName || "",
      phone: user.phone || "",
      role: user.role || "BOOKING_OPERATOR",
      branchIds: assignedIds,
      permissions: userPerms,
      isActive: user.isActive !== false,
    });
    setEditModalOpen(true);
  };

  const handleEditRoleChange = (newRole) => {
    setEditForm((prev) => ({
      ...prev,
      role: newRole,
      permissions: DEFAULT_ROLE_PERMISSIONS[newRole] || [],
    }));
  };

  const toggleEditPermission = (permId) => {
    setEditForm((prev) => {
      const exists = prev.permissions.includes(permId);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((p) => p !== permId)
          : [...prev.permissions, permId],
      };
    });
  };

  const setAllEditPermissions = (enableAll) => {
    setEditForm((prev) => ({
      ...prev,
      permissions: enableAll ? allowedPermissions.map((m) => m.id) : [],
    }));
  };

  const resetEditPermissions = () => {
    setEditForm((prev) => ({
      ...prev,
      permissions: (DEFAULT_ROLE_PERMISSIONS[prev.role] || []).filter((p) => {
        const reqMod = PERMISSION_TO_COMPANY_MODULE[p];
        return !reqMod || companyModules.includes(reqMod);
      }),
    }));
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setEditSubmitting(true);
    try {
      await updateUser(selectedUser._id, editForm);
      toast.success("Staff member updated successfully!");
      setEditModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update user");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleOpenView = async (user) => {
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await getUserById(user._id);
      setViewUserData(res.user);
    } catch (err) {
      toast.error("Failed to load user details");
    } finally {
      setViewLoading(false);
    }
  };

  const handleToggleActive = async (user) => {
    if (user._id === currentUser?._id) {
      toast.error("You cannot deactivate your own account.");
      return;
    }
    const nextState = !user.isActive;
    const actionText = nextState ? "reactivate" : "deactivate";
    if (!confirm(`Are you sure you want to ${actionText} ${user.fullName}?`)) return;

    try {
      await updateUser(user._id, { isActive: nextState });
      toast.success(
        `User ${user.fullName} ${nextState ? "reactivated" : "deactivated"} successfully!`
      );
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  const handleDeleteUser = async (user) => {
    if (user._id === currentUser?._id) {
      toast.error("You cannot delete your own account.");
      return;
    }
    if (!confirm(`Are you sure you want to remove staff member ${user.fullName}?`)) return;

    try {
      await deleteUser(user._id);
      toast.success(`Staff member ${user.fullName} deactivated.`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.fullName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.phone?.includes(q)
    );
  });

  const columns = [
    {
      key: "fullName",
      label: "Name & Contact",
      render: (r) => (
        <div className="flex items-center gap-3">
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
            <span className="text-xs text-slate-500">
              {r.email} • {r.phone || "-"}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      label: "Role",
      render: (r) => (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 border border-slate-200">
          {r.role?.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "permissions",
      label: "Allowed Modules (Sidebar)",
      render: (r) => {
        const perms =
          Array.isArray(r.permissions) && r.permissions.length > 0
            ? r.permissions
            : DEFAULT_ROLE_PERMISSIONS[r.role] || [];
        return (
          <div className="flex flex-col gap-1 max-w-[240px]">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                {r.role === "COMPANY_ADMIN"
                  ? `Full Admin (${perms.length} Pages)`
                  : `${perms.length} Pages Active`}
              </span>
              {perms.some((p) => p === "expenses" || p.startsWith("expenses_")) && (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Expenses
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {perms.slice(0, 4).map((p) => {
                const m = TMS_MODULE_PERMISSIONS.find((item) => item.id === p);
                return (
                  <span
                    key={p}
                    className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200"
                  >
                    {m ? m.label.split(" ")[0] : p}
                  </span>
                );
              })}
              {perms.length > 4 && (
                <span className="text-[10px] font-bold text-slate-400 self-center">
                  +{perms.length - 4} more
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "branches",
      label: "Assigned Branches",
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.role === "COMPANY_ADMIN" ? (
            <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 border border-indigo-200">
              All Branches (Owner)
            </span>
          ) : r.branchIds && r.branchIds.length > 0 ? (
            r.branchIds.map((b) => (
              <span
                key={b._id || b}
                className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200"
              >
                [{b.branchCode || b.name || "Branch"}]
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">All / Company-wide</span>
          )}
        </div>
      ),
    },
    {
      key: "isActive",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive ? "Active" : "Deactivated"}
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
            title="View User Details"
          >
            <Eye className="size-3.5" />
          </button>

          {/* Edit User */}
          <button
            onClick={() => handleOpenEdit(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition"
            title="Edit User & Permissions"
          >
            <Pencil className="size-3.5" />
          </button>

          {/* Toggle Active / Deactivate */}
          {r._id !== currentUser?._id && (
            <button
              onClick={() => handleToggleActive(r)}
              className={`flex size-7 items-center justify-center rounded-lg border transition ${
                r.isActive
                  ? "border-amber-200 bg-amber-50/50 text-amber-600 hover:bg-amber-100"
                  : "border-emerald-200 bg-emerald-50/50 text-emerald-600 hover:bg-emerald-100"
              }`}
              title={r.isActive ? "Deactivate Access" : "Activate Access"}
            >
              <Power className="size-3.5" />
            </button>
          )}

          {/* Delete User */}
          {r._id !== currentUser?._id && (
            <button
              onClick={() => handleDeleteUser(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/50 text-rose-600 hover:bg-rose-100 transition"
              title="Delete Staff Member"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const maxUsers = currentUser?.companyId?.limits?.maxUsers || 10;
  const isQuotaReached = users.length >= maxUsers;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Staff & Operator Management"
        description="Create and manage your transport booking operators, dispatchers, accountants, and branch staff with precise module access control."
        action={
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={isQuotaReached}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2 shadow-md shadow-blue-600/20"
          >
            <Plus className="size-4" />
            Add Staff Member
          </Button>
        }
      />

      {/* Quota Progress Banner */}
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Users className="size-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Staff User Allocation Quota
              </p>
              <p className="text-[11px] text-slate-500">
                You have {users.length} of {maxUsers} allowed operators configured on your{" "}
                {formatPlanLabel(currentUser?.companyId?.plan)}.
              </p>
            </div>
          </div>
          {isQuotaReached && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 self-start sm:self-auto">
              Staff Quota Reached
            </span>
          )}
        </div>
      </div>

      {isSoloOwnerMode && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex items-center gap-3 text-xs text-amber-900">
          <Shield className="size-5 text-amber-600 shrink-0" />
          <div>
            <p className="font-extrabold">Solo Owner Mode Active</p>
            <p className="text-[11px] text-amber-800">
              Your company plan is configured for Solo Owner operation (no additional staff roles like Accountant, Dispatcher, or Branch Manager are enabled). Contact Super Admin if you want to enable staff roles.
            </p>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
            <Search className="size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search staff by name, email, phone..."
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
            {allowedStaffRoles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <Button
          onClick={() => {
            if (isSoloOwnerMode) {
              toast.error("Solo Owner Mode: No staff roles enabled. Contact Super Admin.");
              return;
            }
            if (allowedStaffRoles[0] && !allowedStaffRoles.some((r) => r.value === createForm.role)) {
              setCreateForm((prev) => ({ ...prev, role: allowedStaffRoles[0].value }));
            }
            setCreateModalOpen(true);
          }}
          disabled={isQuotaReached || isSoloOwnerMode}
          className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
        >
          <Plus className="size-4" /> Add Staff Member
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={filteredUsers}
          loading={loading}
          empty={
            <div className="flex flex-col items-center justify-center gap-3 py-6">
              <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                <Users className="size-6" />
              </div>
              <div className="text-center">
                <p className="font-bold text-slate-800 text-sm">
                  No staff operators configured yet
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add booking clerks, dispatchers, accountants, and branch managers with dynamic RBAC permissions.
                </p>
              </div>
              <Button
                onClick={() => setCreateModalOpen(true)}
                disabled={isQuotaReached}
                className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-1.5"
              >
                <Plus className="size-4" /> Add Staff Member
              </Button>
            </div>
          }
        />
      </div>

      {/* CREATE MODAL */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <UserCheck className="size-5 text-blue-600" />
              Add Staff Operator
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateUser} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Full Name *</Label>
              <Input
                required
                placeholder="Ramesh Kumar"
                value={createForm.fullName}
                onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                className="border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Email Address *</Label>
                <Input
                  required
                  type="email"
                  placeholder="ramesh@transporter.com"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Phone</Label>
                <Input
                  placeholder="9876543210"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Temporary Password *</Label>
                <Input
                  required
                  type="password"
                  placeholder="••••••••••••"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">TMS Functional Role *</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  value={createForm.role}
                  onChange={(e) => handleCreateRoleChange(e.target.value)}
                >
                  {allowedStaffRoles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Branch Assignment Checkboxes */}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                Assigned Branch(es)
              </Label>
              <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1.5 bg-slate-50">
                {branches.length === 0 ? (
                  <p className="text-xs text-slate-400">No branches configured yet</p>
                ) : (
                  branches.map((b) => (
                    <label key={b._id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.branchIds.includes(b._id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCreateForm({
                              ...createForm,
                              branchIds: [...createForm.branchIds, b._id],
                            });
                          } else {
                            setCreateForm({
                              ...createForm,
                              branchIds: createForm.branchIds.filter((id) => id !== b._id),
                            });
                          }
                        }}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>[{b.branchCode}] {b.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Feature & Module Access Delegation Checklist */}
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div>
                  <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="size-4 text-blue-600" />
                    Feature & Module Access Delegation
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Only checked modules will appear in this operator&apos;s sidebar navigation.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAllCreatePermissions(true)}
                    className="px-2 py-0.5 rounded text-blue-600 hover:bg-blue-50 font-semibold"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setAllCreatePermissions(false)}
                    className="px-2 py-0.5 rounded text-slate-600 hover:bg-slate-100 font-semibold"
                  >
                    Clear All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={resetCreatePermissions}
                    className="px-2 py-0.5 rounded text-indigo-600 hover:bg-indigo-50 font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="size-3" />
                    Role Defaults
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1.5 rounded-xl border border-slate-200 bg-slate-50/70">
                {allowedPermissions.map((mod) => {
                  const isChecked = createForm.permissions.includes(mod.id);
                  const Icon = getModuleIcon(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition text-left select-none ${
                        isChecked
                          ? "bg-blue-50/80 border-blue-300 shadow-xs"
                          : "bg-white border-slate-200 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleCreatePermission(mod.id)}
                        className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Icon className={`size-3.5 shrink-0 ${isChecked ? "text-blue-600 font-bold" : "text-slate-400"}`} />
                          <span className={`text-xs font-bold leading-tight ${isChecked ? "text-slate-900" : "text-slate-600"}`}>
                            {mod.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {mod.desc}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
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
                    Creating User...
                  </>
                ) : (
                  "Create Staff User"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT MODAL */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Pencil className="size-5 text-indigo-600" />
              Edit Staff & Feature Access: {selectedUser?.fullName}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateUser} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Full Name *</Label>
                <Input
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="border-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">Phone Number</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="border-slate-200"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">TMS Functional Role *</Label>
              {selectedUser?.role === "COMPANY_ADMIN" ? (
                <div className="flex h-10 w-full items-center justify-between rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800">
                  <span>Company Owner / Admin (Full Workspace Access)</span>
                  <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px]">PROTECTED</span>
                </div>
              ) : (
                <select
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  value={editForm.role}
                  onChange={(e) => handleEditRoleChange(e.target.value)}
                >
                  {allowedStaffRoles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedUser?.role === "COMPANY_ADMIN" ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-blue-600" />
                  Unrestricted Owner Privileges
                </p>
                <p className="text-[11px] text-blue-800">
                  As the Company Owner, this account automatically has full access to{" "}
                  <strong>all branches</strong> and <strong>all active plan modules</strong>. Branch
                  &amp; module delegation only applies to staff operators.
                </p>
              </div>
            ) : (
              <>
                {/* Branch Assignment Checkboxes */}
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-700">
                    Assigned Branch(es)
                  </Label>
                  <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1.5 bg-slate-50">
                    {branches.length === 0 ? (
                      <p className="text-xs text-slate-400">No branches configured yet</p>
                    ) : (
                      branches.map((b) => (
                        <label key={b._id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editForm.branchIds.includes(b._id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setEditForm({
                                  ...editForm,
                                  branchIds: [...editForm.branchIds, b._id],
                                });
                              } else {
                                setEditForm({
                                  ...editForm,
                                  branchIds: editForm.branchIds.filter((id) => id !== b._id),
                                });
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600"
                          />
                          <span>[{b.branchCode}] {b.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                {/* Feature & Module Access Delegation Checklist */}
                <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div>
                  <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="size-4 text-indigo-600" />
                    Feature & Module Access Delegation
                  </Label>
                  <p className="text-[11px] text-slate-500">
                    Control which modules appear in this user&apos;s sidebar navigation.
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAllEditPermissions(true)}
                    className="px-2 py-0.5 rounded text-blue-600 hover:bg-blue-50 font-semibold"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setAllEditPermissions(false)}
                    className="px-2 py-0.5 rounded text-slate-600 hover:bg-slate-100 font-semibold"
                  >
                    Clear All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={resetEditPermissions}
                    className="px-2 py-0.5 rounded text-indigo-600 hover:bg-indigo-50 font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="size-3" />
                    Role Defaults
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1.5 rounded-xl border border-slate-200 bg-slate-50/70">
                {allowedPermissions.map((mod) => {
                  const isChecked = editForm.permissions.includes(mod.id);
                  const Icon = getModuleIcon(mod.id);
                  return (
                    <label
                      key={mod.id}
                      className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition text-left select-none ${
                        isChecked
                          ? "bg-indigo-50/80 border-indigo-300 shadow-xs"
                          : "bg-white border-slate-200 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleEditPermission(mod.id)}
                        className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Icon className={`size-3.5 shrink-0 ${isChecked ? "text-indigo-600 font-bold" : "text-slate-400"}`} />
                          <span className={`text-xs font-bold leading-tight ${isChecked ? "text-slate-900" : "text-slate-600"}`}>
                            {mod.label}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">
                          {mod.desc}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
              </>
            )}

            {selectedUser?._id !== currentUser?._id && (
              <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                <input
                  type="checkbox"
                  id="userActiveToggle"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                <Label htmlFor="userActiveToggle" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Account is Active & Permitted to Login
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
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Eye className="size-5 text-blue-600" />
              Staff Operator Profile & Module Access
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-sm text-slate-500 gap-2">
              <Loader2 className="size-6 animate-spin text-blue-600" />
              <span>Loading staff details...</span>
            </div>
          ) : viewUserData ? (
            <div className="space-y-4 pt-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 font-bold">
                    {viewUserData.role?.replace(/_/g, " ")}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      viewUserData.isActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {viewUserData.isActive ? "Active Account" : "Deactivated"}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {viewUserData.fullName}
                </h3>
                <p className="text-slate-500">{viewUserData.email}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-slate-700">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Phone
                  </span>
                  <span className="font-semibold">{viewUserData.phone || "-"}</span>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Joined Date
                  </span>
                  <span className="font-semibold">
                    {new Date(viewUserData.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              {/* Mapped Branches */}
              <div className="border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-800 block mb-2">Mapped Branches</span>
                <div className="flex flex-wrap gap-1.5">
                  {viewUserData.branchIds?.length > 0 ? (
                    viewUserData.branchIds.map((b) => (
                      <span
                        key={b._id}
                        className="rounded-md bg-blue-50 border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700"
                      >
                        [{b.branchCode}] {b.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">All / Company-wide Access</span>
                  )}
                </div>
              </div>

              {/* Module Permissions Delegation */}
              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-800">
                    Sidebar Module Access (
                    {(Array.isArray(viewUserData.permissions) && viewUserData.permissions.length > 0
                      ? viewUserData.permissions
                      : DEFAULT_ROLE_PERMISSIONS[viewUserData.role] || []
                    ).length}{" "}
                    Enabled)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {allowedPermissions.map((mod) => {
                    const activePerms =
                      Array.isArray(viewUserData.permissions) && viewUserData.permissions.length > 0
                        ? viewUserData.permissions
                        : DEFAULT_ROLE_PERMISSIONS[viewUserData.role] || [];
                    const isGranted = activePerms.includes(mod.id);
                    const Icon = getModuleIcon(mod.id);

                    return (
                      <div
                        key={mod.id}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs ${
                          isGranted
                            ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                            : "bg-slate-50 border-slate-200 text-slate-400 opacity-60"
                        }`}
                      >
                        {isGranted ? (
                          <Check className="size-3.5 text-emerald-600 shrink-0 font-bold" />
                        ) : (
                          <X className="size-3.5 text-slate-400 shrink-0" />
                        )}
                        <Icon className="size-3.5 shrink-0" />
                        <span className="font-semibold truncate">{mod.label}</span>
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

      {/* ================= CREATED STAFF LOGIN CREDENTIALS MODAL ================= */}
      <Dialog
        open={Boolean(createdCredentials)}
        onOpenChange={(v) => {
          if (!v) setCreatedCredentials(null);
        }}
      >
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-emerald-700">
              Staff Login Credentials Ready
            </DialogTitle>
          </DialogHeader>
          {createdCredentials && (
            <div className="space-y-3 mt-2 text-xs">
              <p className="text-slate-600">
                Share these credentials with <strong>{createdCredentials.fullName}</strong> (
                <span className="font-mono">{createdCredentials.role}</span>) so they can sign in
                at <code>/login</code>:
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">Login Email:</span>
                  <span className="font-bold text-slate-900">{createdCredentials.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Password:</span>
                  <span className="font-bold text-slate-900">{createdCredentials.password}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Portal URL:</span>
                  <span className="font-bold text-blue-700">
                    {typeof window !== "undefined" ? `${window.location.origin}/login` : "/login"}
                  </span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const url =
                      typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";
                    const text = `TMS Login Credentials for ${createdCredentials.fullName}\nRole: ${createdCredentials.role}\nPortal: ${url}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.password}`;
                    navigator.clipboard?.writeText(text);
                    toast.success("Login credentials copied to clipboard!");
                  }}
                  className="rounded-xl text-xs font-bold"
                >
                  Copy Credentials
                </Button>
                <Button
                  type="button"
                  onClick={() => setCreatedCredentials(null)}
                  className="rounded-xl bg-slate-900 text-white text-xs font-bold"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
