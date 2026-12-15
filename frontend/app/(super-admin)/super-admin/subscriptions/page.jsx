"use client";
import { useState, useEffect } from "react";
import { DataTable } from "@/components/admin/data-table";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatsCard } from "@/components/admin/stats-card";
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
  Receipt,
  DollarSign,
  TrendingUp,
  Building2,
  CheckCircle2,
  Pencil,
  Power,
  Eye,
  Loader2,
  Search,
} from "lucide-react";
import api from "@/service/api";
import { updateTenantByAdmin, changeCompanyStatus } from "@/service/tenant.service";
import { toast } from "sonner";

export default function PlatformSubscriptionsPage() {
  const [data, setData] = useState({ totalMRR: 0, subscriptions: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Edit Subscription Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedSub, setSelectedSub] = useState(null);
  const [editForm, setEditForm] = useState({
    plan: "BASIC",
    limits: { maxBranches: 2, maxUsers: 10, maxVehicles: 15 },
  });

  // View Subscription Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewSubData, setViewSubData] = useState(null);

  const loadSubscriptions = async () => {
    try {
      setLoading(true);
      const res = await api.get("/super-admin/subscriptions");
      setData(res.data || { totalMRR: 0, subscriptions: [] });
    } catch (err) {
      toast.error("Failed to load platform subscriptions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const handleOpenEdit = (sub) => {
    setSelectedSub(sub);
    setEditForm({
      plan: sub.plan || "BASIC",
      limits: {
        maxBranches: sub.branchUsage?.max || 2,
        maxUsers: sub.userUsage?.max || 10,
        maxVehicles: sub.limits?.maxVehicles || 15,
      },
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSub) return;
    setEditSubmitting(true);
    try {
      await updateTenantByAdmin(selectedSub._id, {
        plan: editForm.plan,
        limits: editForm.limits,
      });
      toast.success(`Subscription updated for ${selectedSub.name}`);
      setEditModalOpen(false);
      loadSubscriptions();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update subscription");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (sub) => {
    const nextStatus = sub.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (
      !confirm(
        `Are you sure you want to change status of ${sub.name} to ${nextStatus}?`
      )
    ) {
      return;
    }

    try {
      await changeCompanyStatus(sub._id, nextStatus);
      toast.success(`Subscription status changed to ${nextStatus}`);
      loadSubscriptions();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to change status");
    }
  };

  const filteredSubscriptions = (data.subscriptions || []).filter(
    (s) =>
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.email?.toLowerCase().includes(search.toLowerCase()) ||
      s.plan?.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: "name",
      label: "Transporter Company",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">{r.name}</span>
          <span className="text-xs text-slate-500 font-mono">{r.email}</span>
        </div>
      ),
    },
    {
      key: "plan",
      label: "Active Plan",
      render: (r) => (
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
          {r.plan}
        </span>
      ),
    },
    {
      key: "mrr",
      label: "Monthly Billing (MRR)",
      render: (r) => (
        <span className="font-mono font-bold text-xs text-slate-900">
          ₹{r.mrr.toLocaleString()}/mo
        </span>
      ),
    },
    {
      key: "branchUsage",
      label: "Branch Quota Usage",
      render: (r) => (
        <div className="flex flex-col gap-1 w-32">
          <div className="flex justify-between text-xs text-slate-600 font-medium">
            <span>{r.branchUsage?.current} used</span>
            <span className="text-slate-400">max {r.branchUsage?.max}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600"
              style={{
                width: `${Math.min(
                  100,
                  ((r.branchUsage?.current || 0) / (r.branchUsage?.max || 1)) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      ),
    },
    {
      key: "userUsage",
      label: "User Quota Usage",
      render: (r) => (
        <div className="flex flex-col gap-1 w-32">
          <div className="flex justify-between text-xs text-slate-600 font-medium">
            <span>{r.userUsage?.current} used</span>
            <span className="text-slate-400">max {r.userUsage?.max}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600"
              style={{
                width: `${Math.min(
                  100,
                  ((r.userUsage?.current || 0) / (r.userUsage?.max || 1)) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Subscription Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.status === "ACTIVE"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.status}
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
            onClick={() => {
              setViewSubData(r);
              setViewModalOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View Subscription Details"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEdit(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Modify Subscription & Quotas"
          >
            <Pencil className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggleStatus(r)}
            className={`h-8 w-8 p-0 ${
              r.status === "ACTIVE"
                ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
            }`}
            title={r.status === "ACTIVE" ? "Suspend Subscription" : "Activate Subscription"}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Tenant Subscriptions & MRR"
        description="Monitor Monthly Recurring Revenue (MRR), subscription renewals, and resource quota consumption."
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <StatsCard
          label="Total Monthly Revenue"
          value={loading ? "..." : `₹${(data.totalMRR || 0).toLocaleString()}`}
          hint="Active SaaS Subscriptions"
          icon={Receipt}
          tone="bg-blue-600 text-white"
        />

        <StatsCard
          label="Subscribed Tenants"
          value={loading ? "..." : data.subscriptions?.length || 0}
          hint="Paying Transporter Accounts"
          icon={Building2}
          tone="bg-indigo-600 text-white"
        />

        <StatsCard
          label="Average Revenue Per User"
          value={
            loading || !data.subscriptions?.length
              ? "..."
              : `₹${Math.round(data.totalMRR / data.subscriptions.length).toLocaleString()}`
          }
          hint="ARPU across active companies"
          icon={TrendingUp}
          tone="bg-emerald-600 text-white"
        />
      </div>

      {/* Search Filter */}
      <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
        <Search className="size-4 text-slate-400 shrink-0" />
        <input
          type="text"
          placeholder="Search by company name, email, or plan..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          rows={filteredSubscriptions}
          loading={loading}
          empty="No tenant subscriptions recorded."
        />
      </div>

      {/* ================= VIEW SUBSCRIPTION MODAL ================= */}
      <Dialog open={viewModalOpen} onOpenChange={setViewModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Receipt className="size-5 text-blue-600" />
              Subscription Details: {viewSubData?.name}
            </DialogTitle>
          </DialogHeader>

          {viewSubData && (
            <div className="space-y-4 mt-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subscription Tier:</span>
                  <span className="font-bold text-blue-700 font-mono">
                    {viewSubData.plan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Monthly Billing:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    ₹{viewSubData.mrr?.toLocaleString()} / mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status:</span>
                  <span
                    className={`font-bold ${
                      viewSubData.status === "ACTIVE"
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {viewSubData.status}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <p className="font-bold text-slate-900 uppercase">Quota Allocations</p>
                <div className="flex justify-between">
                  <span className="text-slate-500">Branches Configured:</span>
                  <span className="font-bold text-slate-800">
                    {viewSubData.branchUsage?.current} / {viewSubData.branchUsage?.max}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Staff Accounts:</span>
                  <span className="font-bold text-slate-800">
                    {viewSubData.userUsage?.current} / {viewSubData.userUsage?.max}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setViewModalOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold text-slate-700"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ================= EDIT SUBSCRIPTION & QUOTAS MODAL ================= */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Modify Subscription: {selectedSub?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
            <div>
              <Label className="text-xs font-bold text-slate-700">Subscription Plan</Label>
              <select
                value={editForm.plan}
                onChange={(e) => setEditForm({ ...editForm, plan: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="TRIAL">TRIAL (Free - 14 Days)</option>
                <option value="BASIC">BASIC (₹2,999/mo)</option>
                <option value="PROFESSIONAL">PROFESSIONAL (₹6,999/mo)</option>
                <option value="ENTERPRISE">ENTERPRISE (₹14,999/mo)</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Adjust Custom Quotas
              </p>
              <div className="grid grid-cols-3 gap-2">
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
                  <Label className="text-[11px] text-slate-600">Max Staff</Label>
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

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                  "Save Subscription"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
