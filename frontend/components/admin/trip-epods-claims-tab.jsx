"use client";

import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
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
  getPodCourierRegister,
  updatePhysicalPod,
} from "@/service/lr.service";
import { toast } from "sonner";
import {
  FileText,
  ShieldAlert,
  CheckCheck,
  Clock,
  Search,
  RefreshCw,
  ShieldCheck,
  Mail,
  PackageCheck,
  Send,
  Loader2,
} from "lucide-react";

const POD_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
];

const POD_STATUS_LABELS = {
  PENDING_FROM_DRIVER: {
    label: "Pending from Driver",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  RECEIVED_AT_HUB: {
    label: "Received at Hub",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  COURIER_DISPATCHED: {
    label: "Courier Dispatched",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  ACKNOWLEDGED_BY_CLIENT: {
    label: "Client Acknowledged",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export function TripEpodsClaimsTab({
  claimsStats,
  claimSearch,
  setClaimSearch,
  claimTypeFilter,
  setClaimTypeFilter,
  claimStatusFilter,
  setClaimStatusFilter,
  loadClaimsData,
  claimColumns,
  claimsList,
  claimsLoading,
}) {
  const user = useSelector(selectUser);
  const { hasLR } = useCompanyModules();
  const canViewPhysicalPod = hasLR && canAccessAdminPath(user, "/admin/lrs");
  const canUpdatePod = canViewPhysicalPod && POD_WRITE_ROLES.includes(user?.role);

  const [subTab, setSubTab] = useState("claims"); // "claims" | "pod_courier"

  // Physical POD Courier Register state
  const [podLrs, setPodLrs] = useState([]);
  const [podStats, setPodStats] = useState({
    totalDelivered: 0,
    pendingFromDriver: 0,
    receivedAtHub: 0,
    courierDispatched: 0,
    acknowledgedByClient: 0,
  });
  const [podLoading, setPodLoading] = useState(false);
  const [podSearch, setPodSearch] = useState("");
  const [podStatusFilter, setPodStatusFilter] = useState("ALL");

  // Update Modal
  const [editPodOpen, setEditPodOpen] = useState(false);
  const [selectedLr, setSelectedLr] = useState(null);
  const [podForm, setPodForm] = useState({
    status: "RECEIVED_AT_HUB",
    courierName: "",
    awbNumber: "",
    acknowledgedBy: "",
    remarks: "",
  });
  const [podSaving, setPodSaving] = useState(false);

  const loadPodRegister = async () => {
    try {
      setPodLoading(true);
      const res = await getPodCourierRegister({
        physicalPodStatus: podStatusFilter,
        search: podSearch,
      });
      if (res?.success) {
        setPodLrs(res.lrs || []);
        setPodStats(res.stats || {});
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load POD Courier Register");
    } finally {
      setPodLoading(false);
    }
  };

  useEffect(() => {
    if (subTab === "pod_courier") {
      loadPodRegister();
    }
  }, [subTab, podStatusFilter]);

  const handleOpenPodUpdate = (lr) => {
    const phys = lr.pod?.physicalPod || {};
    setSelectedLr(lr);
    setPodForm({
      status: phys.status || "RECEIVED_AT_HUB",
      courierName: phys.courierName || "",
      awbNumber: phys.awbNumber || "",
      acknowledgedBy: phys.acknowledgedBy || "",
      remarks: phys.remarks || "",
    });
    setEditPodOpen(true);
  };

  const handleSavePodUpdate = async (e) => {
    e.preventDefault();
    if (!selectedLr) return;
    setPodSaving(true);
    try {
      await updatePhysicalPod(selectedLr._id, podForm);
      toast.success(`Physical POD updated for ${selectedLr.lrNumber}`);
      setEditPodOpen(false);
      await loadPodRegister();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update Physical POD");
    } finally {
      setPodSaving(false);
    }
  };

  const podColumns = [
    {
      key: "lrNumber",
      label: "LR / Bilty & Date",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700 text-xs">{r.lrNumber}</span>
          {r.trackingId && (
            <span className="text-[10px] font-mono text-indigo-600">{r.trackingId}</span>
          )}
          <span className="text-[10px] text-slate-400">
            Del: {r.pod?.deliveredAt ? new Date(r.pod.deliveredAt).toLocaleDateString("en-IN") : "-"}
          </span>
        </div>
      ),
    },
    {
      key: "parties",
      label: "Shipper ➔ Consignee",
      render: (r) => (
        <div className="text-xs max-w-[220px]">
          <p className="font-bold text-slate-800 truncate">{r.consignor?.name || "-"}</p>
          <p className="text-[11px] text-slate-500 truncate">➔ {r.consignee?.name || "-"}</p>
          <span className="text-[10px] font-mono text-slate-400">
            {r.originCity} → {r.destinationCity} ({r.paymentMode})
          </span>
        </div>
      ),
    },
    {
      key: "courier",
      label: "Courier & AWB #",
      render: (r) => {
        const phys = r.pod?.physicalPod || {};
        return phys.courierName || phys.awbNumber ? (
          <div className="text-xs">
            <p className="font-bold text-slate-800">{phys.courierName || "Courier"}</p>
            <p className="font-mono text-[11px] text-indigo-700">AWB: {phys.awbNumber || "-"}</p>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">Not dispatched yet</span>
        );
      },
    },
    {
      key: "physicalPodStatus",
      label: "Hard-Copy POD Status",
      render: (r) => {
        const cfg =
          POD_STATUS_LABELS[r.physicalPodStatus] || POD_STATUS_LABELS.PENDING_FROM_DRIVER;
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border ${cfg.cls}`}
          >
            {cfg.label}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) =>
        canUpdatePod ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleOpenPodUpdate(r)}
            className="h-7 px-2.5 rounded-lg text-[11px] font-bold border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <Send className="size-3 mr-1" />
            Update POD
          </Button>
        ) : (
          <span className="text-[11px] text-slate-400">View Only</span>
        ),
    },
  ];

  return (
    <>
      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs mb-4">
        <button
          type="button"
          onClick={() => setSubTab("claims")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            subTab === "claims"
              ? "bg-slate-900 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <ShieldAlert className="size-3.5" />
          Claims &amp; Shortage Certificates
        </button>
        {canViewPhysicalPod && (
          <button
            type="button"
            onClick={() => setSubTab("pod_courier")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              subTab === "pod_courier"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Mail className="size-3.5" />
            Physical POD Courier Register
          </button>
        )}
      </div>

      {subTab === "pod_courier" ? (
        <div className="space-y-4">
          {/* POD Courier KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <span className="text-[11px] font-bold text-amber-800 uppercase">
                Pending from Driver
              </span>
              <div className="text-2xl font-black text-amber-900 mt-1">
                {podStats.pendingFromDriver || 0}
              </div>
              <span className="text-[11px] text-amber-700">Hard-copy POD not at hub</span>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
              <span className="text-[11px] font-bold text-blue-800 uppercase">
                Received at Hub
              </span>
              <div className="text-2xl font-black text-blue-900 mt-1">
                {podStats.receivedAtHub || 0}
              </div>
              <span className="text-[11px] text-blue-700">Ready to courier to client</span>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm">
              <span className="text-[11px] font-bold text-indigo-800 uppercase">
                Courier Dispatched
              </span>
              <div className="text-2xl font-black text-indigo-900 mt-1">
                {podStats.courierDispatched || 0}
              </div>
              <span className="text-[11px] text-indigo-700">In transit via DTDC / BlueDart</span>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <span className="text-[11px] font-bold text-emerald-800 uppercase">
                Client Acknowledged
              </span>
              <div className="text-2xl font-black text-emerald-900 mt-1">
                {podStats.acknowledgedByClient || 0}
              </div>
              <span className="text-[11px] text-emerald-700">Cleared for TBB payment</span>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-64">
                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search LR #, Party, or AWB #..."
                  value={podSearch}
                  onChange={(e) => setPodSearch(e.target.value)}
                  className="pl-8 h-9 rounded-xl text-xs"
                />
              </div>
              <select
                value={podStatusFilter}
                onChange={(e) => setPodStatusFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="ALL">All Physical POD Statuses</option>
                <option value="PENDING_FROM_DRIVER">Pending from Driver</option>
                <option value="RECEIVED_AT_HUB">Received at Hub</option>
                <option value="COURIER_DISPATCHED">Courier Dispatched</option>
                <option value="ACKNOWLEDGED_BY_CLIENT">Client Acknowledged</option>
              </select>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadPodRegister}
              className="rounded-xl text-xs font-bold h-9"
            >
              <RefreshCw className="size-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>

          <DataTable
            columns={podColumns}
            rows={podLrs}
            loading={podLoading}
            empty={
              <div className="py-10 text-center">
                <PackageCheck className="size-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No delivered LRs found</p>
                <p className="text-xs text-slate-400">
                  Delivered LRs appear here for physical hard-copy POD courier tracking.
                </p>
              </div>
            }
          />

          <Dialog open={editPodOpen} onOpenChange={setEditPodOpen}>
            <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
              <DialogHeader>
                <DialogTitle className="text-base font-bold">
                  Physical POD Courier — {selectedLr?.lrNumber}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSavePodUpdate} className="space-y-3 mt-3">
                <div>
                  <Label className="text-xs font-bold">Hard-Copy POD Status *</Label>
                  <select
                    value={podForm.status}
                    onChange={(e) => setPodForm({ ...podForm, status: e.target.value })}
                    className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="PENDING_FROM_DRIVER">Pending from Driver</option>
                    <option value="RECEIVED_AT_HUB">Received at Branch Hub</option>
                    <option value="COURIER_DISPATCHED">Dispatched via Courier to Client</option>
                    <option value="ACKNOWLEDGED_BY_CLIENT">Acknowledged by Client</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-bold">Courier Partner</Label>
                    <Input
                      placeholder="e.g. DTDC, BlueDart"
                      value={podForm.courierName}
                      onChange={(e) => setPodForm({ ...podForm, courierName: e.target.value })}
                      className="mt-1 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold">Courier AWB / Docket #</Label>
                    <Input
                      placeholder="e.g. D8849201"
                      value={podForm.awbNumber}
                      onChange={(e) =>
                        setPodForm({ ...podForm, awbNumber: e.target.value.toUpperCase() })
                      }
                      className="mt-1 rounded-xl text-xs font-mono uppercase"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-bold">Client Receiver / Ack By</Label>
                  <Input
                    placeholder="e.g. Accounts Desk - Mr. Verma"
                    value={podForm.acknowledgedBy}
                    onChange={(e) => setPodForm({ ...podForm, acknowledgedBy: e.target.value })}
                    className="mt-1 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold">Remarks</Label>
                  <Input
                    placeholder="Envelope / stamp notes"
                    value={podForm.remarks}
                    onChange={(e) => setPodForm({ ...podForm, remarks: e.target.value })}
                    className="mt-1 rounded-xl text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditPodOpen(false)}
                    className="rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={podSaving}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    {podSaving ? <Loader2 className="size-3.5 animate-spin mr-1" /> : null}
                    Save POD Status
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        <>
          {/* Claims KPI Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total e-POD Certificates
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <FileText className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {claimsStats.totalCertificates}
              </div>
              <span className="text-[11px] text-slate-400">Total SDC &amp; Demurrage records</span>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                  Reported / Under Review
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <ShieldAlert className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-rose-900 mt-2">
                {claimsStats.reportedPending}
              </div>
              <span className="text-[11px] text-rose-700">Active shortage &amp; damage claims</span>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Settled Claims
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <CheckCheck className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-900 mt-2">
                {claimsStats.settledCount}
              </div>
              <span className="text-[11px] text-emerald-700">Resolved &amp; reconciled</span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                  Total Claimed Value
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Clock className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-900 mt-2">
                ₹{Number(claimsStats.totalClaimedAmount || 0).toLocaleString("en-IN")}
              </div>
              <span className="text-[11px] text-amber-700">Gross reported discrepancy value</span>
            </div>
          </div>

          {/* Filter & Search Bar for Claims */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Certificate #, Trip #, LR #, or Party..."
                  value={claimSearch}
                  onChange={(e) => setClaimSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <select
                value={claimTypeFilter}
                onChange={(e) => setClaimTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Discrepancy Types</option>
                <option value="SHORTAGE">Missing Packages (Shortage)</option>
                <option value="DAMAGE">Damaged Cargo</option>
                <option value="SHORTAGE_AND_DAMAGE">Both Shortage &amp; Damage</option>
                <option value="DETENTION_HALTING">Detention &amp; Halting Demurrage</option>
              </select>

              <select
                value={claimStatusFilter}
                onChange={(e) => setClaimStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="REPORTED">Reported (Pending Verification)</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="SETTLED">Settled &amp; Closed</option>
              </select>
            </div>

            <Button
              variant="outline"
              onClick={loadClaimsData}
              className="rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 h-9"
            >
              <RefreshCw className="size-3.5 text-slate-500" />
              Refresh Claims
            </Button>
          </div>

          {/* Claims DataTable */}
          <DataTable
            columns={claimColumns}
            rows={claimsList}
            loading={claimsLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-10">
                <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <ShieldCheck className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">
                    No claims or discrepancy certificates found
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    When consignees report missing cartons, damage, or truck detention during unloading, formal certificates are issued here.
                  </p>
                </div>
              </div>
            }
          />
        </>
      )}
    </>
  );
}
