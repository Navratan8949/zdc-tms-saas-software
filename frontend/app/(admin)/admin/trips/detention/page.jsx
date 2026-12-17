"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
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
  Clock,
  Plus,
  Search,
  IndianRupee,
  Truck,
  Receipt,
  CheckCircle2,
  ShieldAlert,
  FileText,
  XCircle,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDetentionRecords,
  createDetentionRecord,
  updateDetentionRecord,
  addDetentionToInvoice,
  addDetentionToSettlement,
} from "@/service/detention.service";
import { getTrips } from "@/service/trip.service";
import { getParties } from "@/service/master.service";
import { getInvoices, getSettlements } from "@/service/account.service";

const STATUS_META = {
  OPEN: { label: "Waiting (Open)", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  APPROVED: { label: "Approved (Unbilled)", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  ADDED_TO_INVOICE: { label: "Billed to Invoice", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  ADDED_TO_SETTLEMENT: { label: "Added to Settlement", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  WAIVED: { label: "Waived", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};

const INITIAL_FORM = {
  tripId: "",
  partyId: "",
  vehicleNumber: "",
  pointType: "UNLOADING_POINT",
  locationCity: "",
  arrivedAt: "",
  releasedAt: "",
  freeHours: "24",
  ratePerDay: "1500",
  billingTarget: "PARTY_INVOICE",
  notes: "",
};

export default function DetentionHaltingPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasDetention, hasTrips, hasBilling, hasModule } = useCompanyModules();
  const hasSettlements = hasModule("BILLING_SETTLEMENTS");

  const isAllowed = hasDetention && canAccessAdminPath("/admin/trips/detention", user);

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    openCount: 0,
    approvedAmount: 0,
    billedAmount: 0,
    totalAmount: 0,
  });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Dropdown data
  const [trips, setTrips] = useState([]);
  const [parties, setParties] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [settlements, setSettlements] = useState([]);

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  // Link to Invoice / Settlement Modals
  const [invoiceTarget, setInvoiceTarget] = useState(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [settlementTarget, setSettlementTarget] = useState(null);
  const [selectedSettlementId, setSelectedSettlementId] = useState("");
  const [linking, setLinking] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAllowed) return;
    try {
      setLoading(true);
      const branchId = activeBranch?._id || undefined;
      const [detRes, tRes, pRes, iRes, sRes] = await Promise.all([
        getDetentionRecords({ branchId, status: statusFilter, search }),
        hasTrips ? getTrips({ branchId, limit: 100 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        getParties({ limit: 150 }).catch(() => ({ data: [] })),
        hasBilling ? getInvoices({ branchId, limit: 100 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
        hasSettlements ? getSettlements({ branchId, limit: 100 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]);
      setRecords(detRes?.data || []);
      setSummary(
        detRes?.summary || {
          openCount: 0,
          approvedAmount: 0,
          billedAmount: 0,
          totalAmount: 0,
        }
      );
      setTrips(tRes?.data || tRes?.trips || []);
      setParties(pRes?.data || pRes?.parties || []);
      setInvoices((iRes?.data || iRes?.invoices || []).filter((inv) => inv.status !== "CANCELLED"));
      setSettlements(
        (sRes?.data || sRes?.settlements || []).filter((s) => s.settlementStatus !== "CANCELLED")
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load detention records");
    } finally {
      setLoading(false);
    }
  }, [isAllowed, activeBranch?._id, statusFilter, search, hasTrips, hasBilling, hasSettlements]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const livePreview = useMemo(() => {
    if (!form.arrivedAt) {
      return { totalWaitHours: 0, chargeableHours: 0, chargeableDays: 0, totalAmount: 0 };
    }
    const start = new Date(form.arrivedAt);
    const end = form.releasedAt ? new Date(form.releasedAt) : new Date();
    const totalWaitHours = Math.max(
      0,
      Math.round(((end.getTime() - start.getTime()) / (1000 * 60 * 60)) * 10) / 10
    );
    const free = Math.max(0, Number(form.freeHours) || 0);
    const chargeableHours = Math.max(0, Math.round((totalWaitHours - free) * 10) / 10);
    const chargeableDays = chargeableHours > 0 ? Math.ceil(chargeableHours / 24) : 0;
    const rate = Math.max(0, Number(form.ratePerDay) || 0);
    return {
      totalWaitHours,
      chargeableHours,
      chargeableDays,
      totalAmount: Math.round(chargeableDays * rate),
    };
  }, [form]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      arrivedAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString().slice(0, 16),
    });
    setModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditing(r);
    setForm({
      tripId: r.tripId?._id || r.tripId || "",
      partyId: r.partyId?._id || r.partyId || "",
      vehicleNumber: r.vehicleNumber || "",
      pointType: r.pointType || "UNLOADING_POINT",
      locationCity: r.locationCity || "",
      arrivedAt: r.arrivedAt ? new Date(r.arrivedAt).toISOString().slice(0, 16) : "",
      releasedAt: r.releasedAt ? new Date(r.releasedAt).toISOString().slice(0, 16) : "",
      freeHours: String(r.freeHours ?? 24),
      ratePerDay: String(r.ratePerDay ?? 1500),
      billingTarget: r.billingTarget || "PARTY_INVOICE",
      notes: r.notes || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        branchId: activeBranch?._id || undefined,
        tripId: form.tripId || null,
        partyId: form.partyId || null,
        releasedAt: form.releasedAt || null,
        freeHours: Number(form.freeHours) || 0,
        ratePerDay: Number(form.ratePerDay) || 0,
      };
      if (editing?._id) {
        await updateDetentionRecord(editing._id, payload);
        toast.success("Detention record updated!");
      } else {
        await createDetentionRecord(payload);
        toast.success("Detention / halting log created!");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save detention record");
    } finally {
      setSaving(false);
    }
  };

  const handleAddToInvoice = async (e) => {
    e.preventDefault();
    if (!invoiceTarget?._id || !selectedInvoiceId) return;
    try {
      setLinking(true);
      const res = await addDetentionToInvoice(invoiceTarget._id, selectedInvoiceId);
      toast.success(res?.message || "Detention added to Party Invoice!");
      setInvoiceTarget(null);
      setSelectedInvoiceId("");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add to invoice");
    } finally {
      setLinking(false);
    }
  };

  const handleAddToSettlement = async (e) => {
    e.preventDefault();
    if (!settlementTarget?._id || !selectedSettlementId) return;
    try {
      setLinking(true);
      const res = await addDetentionToSettlement(settlementTarget._id, selectedSettlementId);
      toast.success(res?.message || "Detention added to Trip Settlement!");
      setSettlementTarget(null);
      setSelectedSettlementId("");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add to settlement");
    } finally {
      setLinking(false);
    }
  };

  const handleWaive = async (r) => {
    try {
      await updateDetentionRecord(r._id, { status: "WAIVED" });
      toast.success("Detention charge waived");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to waive");
    }
  };

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-2">
        <ShieldAlert className="size-8 mx-auto text-amber-600" />
        <h2 className="text-base font-extrabold text-slate-900">
          Detention &amp; Halting Module Not Enabled
        </h2>
        <p className="text-xs text-slate-600">
          Contact your Company Admin or Super Admin to enable the <strong>DETENTION</strong> module &amp;{" "}
          <strong>detention</strong> permission.
        </p>
      </div>
    );
  }

  const columns = [
    {
      key: "vehicle",
      label: "Truck & Point",
      render: (r) => (
        <div>
          <p className="font-mono font-black text-slate-900">{r.vehicleNumber}</p>
          <p className="text-[11px] text-slate-500">
            {r.pointType === "LOADING_POINT" ? "Loading Point" : "Unloading Point"}
            {r.locationCity ? ` • ${r.locationCity}` : ""}
            {r.tripId?.tripNumber ? ` • ${r.tripId.tripNumber}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "party",
      label: "Party / Consignor",
      render: (r) => (
        <span className="text-xs font-semibold text-slate-800">
          {r.partyId?.name || "Direct / General"}
        </span>
      ),
    },
    {
      key: "timing",
      label: "Wait & Chargeable Hours",
      render: (r) => (
        <div className="font-mono text-xs">
          <p className="font-bold text-slate-900">
            {r.totalWaitHours}h total ({r.chargeableHours}h chargeable)
          </p>
          <p className="text-[10px] text-slate-500">
            Free: {r.freeHours}h • Billed Days: {r.chargeableDays}d × ₹{r.ratePerDay}/day
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Detention Charge",
      render: (r) => (
        <span className="font-mono font-black text-slate-900">
          ₹{Number(r.totalAmount || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => {
        const meta = STATUS_META[r.status] || STATUS_META.OPEN;
        return (
          <div className="space-y-0.5">
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
              {meta.label}
            </span>
            {r.linkedInvoiceId?.invoiceNumber && (
              <p className="text-[10px] font-mono text-emerald-700">{r.linkedInvoiceId.invoiceNumber}</p>
            )}
            {r.linkedSettlementId?.settlementNumber && (
              <p className="text-[10px] font-mono text-indigo-700">
                {r.linkedSettlementId.settlementNumber}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => {
        const canBill = r.status === "OPEN" || r.status === "APPROVED";
        return (
          <div className="flex items-center gap-1">
            <Button
              size="icon-xs"
              variant="outline"
              onClick={() => openEditModal(r)}
              title="Edit / Release Truck"
            >
              <Pencil className="size-3.5 text-slate-600" />
            </Button>
            {canBill && r.totalAmount > 0 && (
              <>
                {hasBilling && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setInvoiceTarget(r);
                      setSelectedInvoiceId(invoices[0]?._id || "");
                    }}
                    title="Add Detention to Party Invoice"
                    className="h-7 px-2 text-[10px] font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  >
                    <Receipt className="size-3 mr-1" /> +Invoice
                  </Button>
                )}
                {hasSettlements && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSettlementTarget(r);
                      setSelectedSettlementId(settlements[0]?._id || "");
                    }}
                    title="Add Detention to Market/Trip Settlement"
                    className="h-7 px-2 text-[10px] font-bold text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                  >
                    <FileText className="size-3 mr-1" /> +Settlement
                  </Button>
                )}
              </>
            )}
            {canBill && (
              <Button
                size="icon-xs"
                variant="outline"
                onClick={() => handleWaive(r)}
                title="Waive Detention Charge"
              >
                <XCircle className="size-3.5 text-rose-500" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <DashboardHero
        badge="DETENTION • HALTING & DEMURRAGE TRACKER"
        title="Truck Detention, Halting & Demurrage"
        subtitle="Track loading/unloading point delays beyond free hours, calculate per-day halting charges automatically, and post directly to Party GST Invoices or Market Truck Settlements."
        stats={[
          { label: "OPEN WAITING TRUCKS", value: `${summary.openCount}` },
          { label: "UNBILLED APPROVED", value: `₹${summary.approvedAmount.toLocaleString("en-IN")}` },
          { label: "BILLED / SETTLED", value: `₹${summary.billedAmount.toLocaleString("en-IN")}` },
          { label: "TOTAL DETENTION", value: `₹${summary.totalAmount.toLocaleString("en-IN")}` },
        ]}
        actions={
          <Button
            size="sm"
            onClick={openCreateModal}
            className="h-9 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
          >
            <Plus className="size-3.5 mr-1.5" /> Log Detention / Halt
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="TRUCKS WAITING (OPEN)"
          value={summary.openCount}
          hint="Currently at loading/unloading point"
          icon={Truck}
          tone="bg-amber-500 text-white"
        />
        <StatsCard
          title="APPROVED (UNBILLED)"
          value={`₹${summary.approvedAmount.toLocaleString("en-IN")}`}
          hint="Ready to add to Invoice / Settlement"
          icon={Clock}
          tone="bg-blue-600 text-white"
        />
        <StatsCard
          title="ADDED TO INVOICES / SETTLEMENTS"
          value={`₹${summary.billedAmount.toLocaleString("en-IN")}`}
          hint="Posted to accounting"
          icon={CheckCircle2}
          tone="bg-emerald-600 text-white"
        />
        <StatsCard
          title="TOTAL DETENTION VALUE"
          value={`₹${summary.totalAmount.toLocaleString("en-IN")}`}
          hint="Excluding waived entries"
          icon={IndianRupee}
          tone="bg-indigo-600 text-white"
        />
      </div>

      {/* Formula Guide */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-700">
        <span className="font-extrabold text-slate-900">Calculation Formula:</span>
        <span><strong>Chargeable Hours</strong> = Total Wait Hours − Free Hours</span>
        <span><strong>Chargeable Days</strong> = Round Up (Chargeable Hours ÷ 24)</span>
        <span><strong>Detention Amount</strong> = Chargeable Days × Per-Day Rate (₹)</span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vehicle #, city, notes..."
            className="pl-8 h-9 text-xs bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "ALL", label: "All" },
            { key: "OPEN", label: "Open" },
            { key: "APPROVED", label: "Approved" },
            { key: "ADDED_TO_INVOICE", label: "Billed to Invoice" },
            { key: "ADDED_TO_SETTLEMENT", label: "Added to Settlement" },
            { key: "WAIVED", label: "Waived" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                statusFilter === f.key
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={records}
        loading={loading}
        exportFileName="detention-halting-log"
        empty="Abhi koi detention / halting record nahi hai. '+ Log Detention / Halt' par click karke add karein."
      />

      {/* CREATE / EDIT MODAL */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              {editing ? "Update / Release Detention" : "Log Truck Detention / Halting"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Link Trip (Optional)</Label>
                <select
                  value={form.tripId}
                  onChange={(e) => {
                    const t = trips.find((x) => x._id === e.target.value);
                    setForm({
                      ...form,
                      tripId: e.target.value,
                      vehicleNumber: t?.vehicleNumber || form.vehicleNumber,
                      locationCity: t?.destinationCity || form.locationCity,
                    });
                  }}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="">Select Trip...</option>
                  {trips.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tripNumber} ({t.vehicleNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Vehicle / Truck Number *</Label>
                <Input
                  required
                  value={form.vehicleNumber}
                  onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value.toUpperCase() })}
                  placeholder="e.g. RJ14GB2742"
                />
              </div>
              <div className="space-y-1">
                <Label>Point Type</Label>
                <select
                  value={form.pointType}
                  onChange={(e) => setForm({ ...form, pointType: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="LOADING_POINT">Loading Point</option>
                  <option value="UNLOADING_POINT">Unloading Point</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Location City</Label>
                <Input
                  value={form.locationCity}
                  onChange={(e) => setForm({ ...form, locationCity: e.target.value })}
                  placeholder="e.g. Mumbai / Bhiwandi"
                />
              </div>
              <div className="space-y-1">
                <Label>Party / Customer</Label>
                <select
                  value={form.partyId}
                  onChange={(e) => setForm({ ...form, partyId: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="">Select Party...</option>
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Billing Target</Label>
                <select
                  value={form.billingTarget}
                  onChange={(e) => setForm({ ...form, billingTarget: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="PARTY_INVOICE">Party Invoice</option>
                  <option value="MARKET_SETTLEMENT">Market Truck Settlement</option>
                  <option value="BOTH">Both</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Arrived Date &amp; Time *</Label>
                <Input
                  type="datetime-local"
                  required
                  value={form.arrivedAt}
                  onChange={(e) => setForm({ ...form, arrivedAt: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Released Date &amp; Time (Leave blank if still waiting)</Label>
                <Input
                  type="datetime-local"
                  value={form.releasedAt}
                  onChange={(e) => setForm({ ...form, releasedAt: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Free Hours Allowed</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.freeHours}
                  onChange={(e) => setForm({ ...form, freeHours: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Detention Rate (₹ / Day)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.ratePerDay}
                  onChange={(e) => setForm({ ...form, ratePerDay: e.target.value })}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between text-slate-600">
                <span>Total Wait Hours (Arrived → {form.releasedAt ? "Released" : "Now"}):</span>
                <span className="font-bold text-slate-900">{livePreview.totalWaitHours} hrs</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Chargeable Hours ({livePreview.totalWaitHours}h − {form.freeHours || 0}h Free):</span>
                <span className="font-bold text-slate-900">{livePreview.chargeableHours} hrs</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700 border-t border-slate-200 pt-1">
                <span>Detention ({livePreview.chargeableDays} days × ₹{form.ratePerDay || 0}/day):</span>
                <span>₹{livePreview.totalAmount.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-500">
                {saving ? "Saving..." : editing ? "Update Record" : "Save Detention"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADD TO PARTY INVOICE MODAL */}
      <Dialog open={Boolean(invoiceTarget)} onOpenChange={() => setInvoiceTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Add Detention (₹{invoiceTarget?.totalAmount?.toLocaleString("en-IN")}) to Invoice
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddToInvoice} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Select Party GST Invoice *</Label>
              <select
                required
                value={selectedInvoiceId}
                onChange={(e) => setSelectedInvoiceId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                <option value="">Choose Invoice...</option>
                {invoices.map((inv) => (
                  <option key={inv._id} value={inv._id}>
                    {inv.invoiceNumber} — {inv.customerSnapshot?.name} (₹{Number(inv.netInvoiceAmount || 0).toLocaleString("en-IN")})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setInvoiceTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={linking} className="bg-emerald-600 hover:bg-emerald-500">
                {linking ? "Adding..." : "Add to Invoice"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ADD TO TRIP SETTLEMENT MODAL */}
      <Dialog open={Boolean(settlementTarget)} onOpenChange={() => setSettlementTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Add Detention (₹{settlementTarget?.totalAmount?.toLocaleString("en-IN")}) to Settlement
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddToSettlement} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Select Trip / Market Settlement *</Label>
              <select
                required
                value={selectedSettlementId}
                onChange={(e) => setSelectedSettlementId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                <option value="">Choose Settlement...</option>
                {settlements.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.settlementNumber} — {s.tripNumber} ({s.vehicleNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSettlementTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={linking} className="bg-indigo-600 hover:bg-indigo-500">
                {linking ? "Adding..." : "Add to Settlement"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
