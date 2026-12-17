"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { QRCodeSVG } from "qrcode.react";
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
  QrCode,
  ShieldAlert,
  Clock,
  AlertTriangle,
  Truck,
  CheckCircle2,
  Search,
  RefreshCw,
  CalendarPlus,
  FileCheck2,
  Copy,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  getEwayBillRadar,
  updateEwayBillPartB,
  extendEwayBillValidity,
  generateInvoiceEInvoice,
  cancelInvoiceEInvoice,
} from "@/service/ewayBill.service";
import { getInvoices } from "@/service/account.service";

const STATUS_META = {
  EXPIRED: { label: "Expired", badge: "bg-rose-100 text-rose-800 border-rose-300" },
  CRITICAL_8H: { label: "Critical (<8h)", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  EXPIRING_24H: { label: "Expiring (<24h)", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  PART_B_PENDING: { label: "Part-B Pending", badge: "bg-orange-50 text-orange-800 border-orange-200" },
  EWB_MISSING: { label: "EWB Missing (≥₹50k)", badge: "bg-purple-50 text-purple-800 border-purple-200" },
  VALID: { label: "Valid", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

function formatCountdown(hoursLeft, expiry) {
  if (!expiry) return "No Expiry Set";
  if (hoursLeft === null || hoursLeft === undefined) return "-";
  if (hoursLeft < 0) {
    const absH = Math.abs(Math.round(hoursLeft));
    return absH >= 24 ? `Expired ${Math.floor(absH / 24)}d ${absH % 24}h ago` : `Expired ${absH}h ago`;
  }
  const totalH = Math.floor(hoursLeft);
  const mins = Math.round((hoursLeft - totalH) * 60);
  if (totalH >= 24) {
    const d = Math.floor(totalH / 24);
    const remH = totalH % 24;
    return `${d}d ${remH}h left`;
  }
  return `${totalH}h ${mins}m left`;
}

export default function EwayBillAndEInvoicePage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasEwayBill, hasBilling } = useCompanyModules();

  const isAllowed = hasEwayBill && canAccessAdminPath("/admin/trips/eway-bills", user);

  const [activeTab, setActiveTab] = useState("ewb");
  const [loading, setLoading] = useState(true);
  const [ewbRows, setEwbRows] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    expired: 0,
    critical8h: 0,
    expiring24h: 0,
    partBPending: 0,
    missingEwb: 0,
    valid: 0,
  });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Invoices for E-Invoice tab
  const [invoices, setInvoices] = useState([]);
  const [invSearch, setInvSearch] = useState("");
  const [generatingId, setGeneratingId] = useState(null);

  // Part-B / EWB Update Modal
  const [partBModalOpen, setPartBModalOpen] = useState(false);
  const [selectedLR, setSelectedLR] = useState(null);
  const [partBForm, setPartBForm] = useState({
    eWayBillNumber: "",
    eWayBillExpiry: "",
    vehicleNumber: "",
    reason: "",
  });
  const [savingPartB, setSavingPartB] = useState(false);

  // QR Preview Modal
  const [qrModalInvoice, setQrModalInvoice] = useState(null);

  const loadData = useCallback(async () => {
    if (!isAllowed) return;
    try {
      setLoading(true);
      const branchId = activeBranch?._id || undefined;
      const [radarRes, invRes] = await Promise.all([
        getEwayBillRadar({ branchId, filter: statusFilter, search }),
        hasBilling ? getInvoices({ branchId, limit: 150 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]);
      setEwbRows(radarRes?.data || []);
      setSummary(
        radarRes?.summary || {
          total: 0,
          expired: 0,
          critical8h: 0,
          expiring24h: 0,
          partBPending: 0,
          missingEwb: 0,
          valid: 0,
        }
      );
      setInvoices(invRes?.data || invRes?.invoices || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load E-Way Bill radar");
    } finally {
      setLoading(false);
    }
  }, [isAllowed, activeBranch?._id, statusFilter, search, hasBilling]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openPartBModal = (lr) => {
    setSelectedLR(lr);
    const expStr = lr.eWayBillExpiry
      ? new Date(lr.eWayBillExpiry).toISOString().slice(0, 16)
      : "";
    setPartBForm({
      eWayBillNumber: lr.eWayBillNumber || "",
      eWayBillExpiry: expStr,
      vehicleNumber: lr.eWayBillPartBVehicle || lr.tripId?.vehicleNumber || "",
      reason: "",
    });
    setPartBModalOpen(true);
  };

  const handleSavePartB = async (e) => {
    e.preventDefault();
    if (!selectedLR?._id) return;
    try {
      setSavingPartB(true);
      await updateEwayBillPartB(selectedLR._id, partBForm);
      toast.success(`Part-B & E-Way Bill updated for ${selectedLR.lrNumber}`);
      setPartBModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update Part-B");
    } finally {
      setSavingPartB(false);
    }
  };

  const handleExtend = async (lr, hours = 24) => {
    try {
      await extendEwayBillValidity(lr._id, { extendHours: hours });
      toast.success(`Validity extended by +${hours}h for ${lr.lrNumber}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to extend validity");
    }
  };

  const handleGenerateIrn = async (inv) => {
    try {
      setGeneratingId(inv._id);
      const res = await generateInvoiceEInvoice(inv._id);
      toast.success(res?.message || "GST E-Invoice IRN generated!");
      if (res?.data) setQrModalInvoice(res.data);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate IRN");
    } finally {
      setGeneratingId(null);
    }
  };

  const handleCancelIrn = async (inv) => {
    try {
      await cancelInvoiceEInvoice(inv._id, "Cancelled by transporter");
      toast.success("E-Invoice IRN cancelled");
      setQrModalInvoice(null);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel IRN");
    }
  };

  const filteredInvoices = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (!q) return true;
      return (
        String(inv.invoiceNumber || "").toLowerCase().includes(q) ||
        String(inv.customerSnapshot?.name || "").toLowerCase().includes(q) ||
        String(inv.customerSnapshot?.gstin || "").toLowerCase().includes(q) ||
        String(inv.eInvoice?.irn || "").toLowerCase().includes(q)
      );
    });
  }, [invoices, invSearch]);

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-2">
        <ShieldAlert className="size-8 mx-auto text-amber-600" />
        <h2 className="text-base font-extrabold text-slate-900">
          E-Way Bill &amp; GST E-Invoice Module Not Enabled
        </h2>
        <p className="text-xs text-slate-600">
          Contact your Company Admin or Super Admin to enable the <strong>EWAY_BILL</strong> module &amp;{" "}
          <strong>eway_bill</strong> permission.
        </p>
      </div>
    );
  }

  const ewbColumns = [
    {
      key: "lrNumber",
      label: "LR / Bilty & Route",
      render: (r) => (
        <div>
          <p className="font-mono font-black text-slate-900">{r.lrNumber}</p>
          <p className="text-[11px] text-slate-500">
            {r.originCity} → {r.destinationCity} • Value: ₹{Number(r.declaredValue || 0).toLocaleString("en-IN")}
          </p>
        </div>
      ),
    },
    {
      key: "eWayBillNumber",
      label: "E-Way Bill (EWB #)",
      render: (r) => (
        <div className="font-mono text-xs">
          <p className="font-bold text-slate-900">{r.eWayBillNumber || "Not Entered"}</p>
          <p className="text-[10px] text-slate-500">
            {r.eWayBillExpiry
              ? `Valid till: ${new Date(r.eWayBillExpiry).toLocaleString("en-IN")}`
              : "Expiry not set"}
          </p>
        </div>
      ),
    },
    {
      key: "partB",
      label: "Part-B Vehicle",
      render: (r) => (
        <div className="text-xs">
          {r.eWayBillPartBVehicle ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono font-bold text-emerald-700">
              <Truck className="size-3" /> {r.eWayBillPartBVehicle}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              Part-B Pending {r.tripId?.vehicleNumber ? `(${r.tripId.vehicleNumber})` : ""}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "countdown",
      label: "Validity Countdown",
      render: (r) => {
        const meta = STATUS_META[r.ewbStatus] || STATUS_META.VALID;
        return (
          <div className="space-y-1">
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
              {meta.label}
            </span>
            <p className="text-[11px] font-mono text-slate-600">
              {formatCountdown(r.hoursLeft, r.eWayBillExpiry)}
            </p>
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => openPartBModal(r)}
            className="h-7 px-2.5 text-[11px] font-bold"
          >
            Update Part-B
          </Button>
          {r.eWayBillNumber && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleExtend(r, 24)}
              title="Extend E-Way Bill validity by +24 hours"
              className="h-7 px-2 text-[11px] font-bold text-blue-700 border-blue-200 hover:bg-blue-50"
            >
              <CalendarPlus className="size-3 mr-1" /> +24h
            </Button>
          )}
        </div>
      ),
    },
  ];

  const invoiceColumns = [
    {
      key: "invoiceNumber",
      label: "Invoice # & Date",
      render: (inv) => (
        <div>
          <p className="font-mono font-black text-slate-900">{inv.invoiceNumber}</p>
          <p className="text-[11px] text-slate-500">
            {inv.invoiceDate ? new Date(inv.invoiceDate).toLocaleDateString("en-IN") : "-"}
          </p>
        </div>
      ),
    },
    {
      key: "party",
      label: "B2B Party & GSTIN",
      render: (inv) => (
        <div>
          <p className="font-bold text-slate-900 text-xs">{inv.customerSnapshot?.name || "-"}</p>
          <p className="text-[11px] font-mono text-slate-500">
            GSTIN: {inv.customerSnapshot?.gstin || "Missing (B2C / Unregistered)"}
          </p>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Invoice Value",
      render: (inv) => (
        <span className="font-mono font-black text-slate-900">
          ₹{Number(inv.netInvoiceAmount || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "irn",
      label: "E-Invoice (IRN) Status",
      render: (inv) => {
        const st = inv.eInvoice?.status || "NOT_GENERATED";
        if (st === "GENERATED") {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                <CheckCircle2 className="size-3" /> IRN Generated
              </span>
              <p className="text-[10px] font-mono text-slate-500">
                {inv.eInvoice.irn?.slice(0, 18)}...
              </p>
            </div>
          );
        }
        if (st === "CANCELLED") {
          return (
            <span className="inline-flex rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
              IRN Cancelled
            </span>
          );
        }
        return (
          <span className="inline-flex rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
            Not Generated
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (inv) => (
        <div className="flex items-center gap-1.5">
          {inv.eInvoice?.status === "GENERATED" ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setQrModalInvoice(inv)}
              className="h-7 px-2.5 text-[11px] font-bold text-indigo-700 border-indigo-200 hover:bg-indigo-50"
            >
              <QrCode className="size-3 mr-1" /> View QR &amp; IRN
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={generatingId === inv._id || inv.status === "CANCELLED" || !inv.customerSnapshot?.gstin}
              onClick={() => handleGenerateIrn(inv)}
              className="h-7 px-2.5 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500"
            >
              <FileCheck2 className="size-3 mr-1" />
              {generatingId === inv._id ? "Generating..." : "Generate IRN"}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <DashboardHero
        badge="GST COMPLIANCE • E-WAY BILL & E-INVOICE"
        title="E-Way Bill Validity & GST E-Invoice (IRN)"
        subtitle="Track E-Way Bill expiry countdowns, update Part-B vehicle numbers in transit, and generate NIC-standard IRN & Signed QR Codes on B2B Freight Invoices."
        stats={[
          { label: "TRACKED E-WAY BILLS", value: `${summary.total} LRs` },
          { label: "EXPIRED / <8H CRITICAL", value: `${summary.expired + summary.critical8h}` },
          { label: "PART-B PENDING", value: `${summary.partBPending}` },
          {
            label: "B2B IRN GENERATED",
            value: `${invoices.filter((i) => i.eInvoice?.status === "GENERATED").length}`,
          },
        ]}
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={loadData}
            className="h-9 bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs font-bold"
          >
            <RefreshCw className="size-3.5 mr-1.5" /> Refresh Radar
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="EXPIRED / CRITICAL (<8H)"
          value={summary.expired + summary.critical8h}
          hint="Immediate extension required"
          icon={AlertTriangle}
          tone="bg-rose-600 text-white"
        />
        <StatsCard
          title="EXPIRING IN 24 HOURS"
          value={summary.expiring24h}
          hint="Extend before GST penalty"
          icon={Clock}
          tone="bg-amber-500 text-white"
        />
        <StatsCard
          title="PART-B VEHICLE PENDING"
          value={summary.partBPending}
          hint="In-transit without Part-B"
          icon={Truck}
          tone="bg-orange-600 text-white"
        />
        <StatsCard
          title="MISSING EWB (≥₹50,000)"
          value={summary.missingEwb}
          hint="Mandatory GST threshold"
          icon={QrCode}
          tone="bg-indigo-600 text-white"
        />
      </div>

      {/* Short-Form Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-700">
        <span className="font-extrabold text-slate-900">Short-Form Guide:</span>
        <span><strong>EWB</strong> = E-Way Bill (Mandatory for goods value ≥ ₹50,000)</span>
        <span><strong>Part-B</strong> = Truck / Vehicle Number updated on E-Way Bill</span>
        <span><strong>IRN</strong> = 64-char Invoice Reference Number (GST E-Invoice)</span>
        <span><strong>Ack No</strong> = NIC Portal Acknowledgement Number</span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "ewb", label: `E-Way Bill & Part-B Radar (${summary.total})` },
          ...(hasBilling
            ? [{ id: "einvoice", label: `B2B GST E-Invoice IRN & QR (${invoices.length})` }]
            : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
              activeTab === t.id
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "ewb" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search LR #, E-Way Bill #, vehicle, city..."
                className="pl-8 h-9 text-xs bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "ALL", label: "All" },
                { key: "EXPIRED", label: "Expired" },
                { key: "CRITICAL_8H", label: "<8h Critical" },
                { key: "EXPIRING_24H", label: "<24h Expiring" },
                { key: "PART_B_PENDING", label: "Part-B Pending" },
                { key: "EWB_MISSING", label: "Missing EWB" },
                { key: "VALID", label: "Valid" },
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
            columns={ewbColumns}
            rows={ewbRows}
            loading={loading}
            exportFileName="eway-bill-radar"
            empty="Koi E-Way Bill ya ≥₹50,000 consignment pending nahi hai."
          />
        </div>
      )}

      {activeTab === "einvoice" && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={invSearch}
              onChange={(e) => setInvSearch(e.target.value)}
              placeholder="Search Invoice #, Party, GSTIN, IRN..."
              className="pl-8 h-9 text-xs bg-white"
            />
          </div>

          <DataTable
            columns={invoiceColumns}
            rows={filteredInvoices}
            loading={loading}
            exportFileName="gst-einvoices"
            empty="Koi Freight Invoice nahi mila."
          />
        </div>
      )}

      {/* UPDATE PART-B / EWB MODAL */}
      <Dialog open={partBModalOpen} onOpenChange={setPartBModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Update E-Way Bill &amp; Part-B ({selectedLR?.lrNumber})
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePartB} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>E-Way Bill Number (12-Digit EWB)</Label>
              <Input
                value={partBForm.eWayBillNumber}
                onChange={(e) => setPartBForm({ ...partBForm, eWayBillNumber: e.target.value })}
                placeholder="e.g. 741258963214"
              />
            </div>
            <div className="space-y-1">
              <Label>Part-B Vehicle / Truck Number *</Label>
              <Input
                required
                value={partBForm.vehicleNumber}
                onChange={(e) =>
                  setPartBForm({ ...partBForm, vehicleNumber: e.target.value.toUpperCase() })
                }
                placeholder="e.g. RJ14GB2742"
              />
            </div>
            <div className="space-y-1">
              <Label>E-Way Bill Validity Expiry Date &amp; Time</Label>
              <Input
                type="datetime-local"
                value={partBForm.eWayBillExpiry}
                onChange={(e) => setPartBForm({ ...partBForm, eWayBillExpiry: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Update Reason (e.g. Transshipment / Dispatch)</Label>
              <Input
                value={partBForm.reason}
                onChange={(e) => setPartBForm({ ...partBForm, reason: e.target.value })}
                placeholder="Vehicle assigned / transshipped at Jaipur Hub"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPartBModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPartB} className="bg-blue-600 hover:bg-blue-500">
                {savingPartB ? "Saving..." : "Save Part-B"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* VIEW QR & IRN MODAL */}
      <Dialog open={Boolean(qrModalInvoice)} onOpenChange={() => setQrModalInvoice(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              GST E-Invoice IRN &amp; QR Code ({qrModalInvoice?.invoiceNumber})
            </DialogTitle>
          </DialogHeader>
          {qrModalInvoice?.eInvoice && (
            <div className="space-y-4 text-xs">
              <div className="flex justify-center rounded-xl border border-slate-200 bg-white p-4">
                <QRCodeSVG
                  value={qrModalInvoice.eInvoice.qrPayload || qrModalInvoice.eInvoice.irn}
                  size={180}
                  level="M"
                />
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 font-mono text-[11px]">
                <div>
                  <span className="text-slate-500">IRN (Invoice Reference Number):</span>
                  <p className="font-bold text-slate-900 break-all">{qrModalInvoice.eInvoice.irn}</p>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ack No:</span>
                  <span className="font-bold text-slate-900">{qrModalInvoice.eInvoice.ackNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ack Date:</span>
                  <span className="font-bold text-slate-900">
                    {qrModalInvoice.eInvoice.ackDate
                      ? new Date(qrModalInvoice.eInvoice.ackDate).toLocaleString("en-IN")
                      : "-"}
                  </span>
                </div>
              </div>
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(qrModalInvoice.eInvoice.irn);
                    toast.success("IRN copied to clipboard!");
                  }}
                >
                  <Copy className="size-3.5 mr-1.5" /> Copy IRN
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  onClick={() => handleCancelIrn(qrModalInvoice)}
                >
                  <XCircle className="size-3.5 mr-1.5" /> Cancel IRN
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

