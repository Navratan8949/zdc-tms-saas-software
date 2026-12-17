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
  FileSpreadsheet,
  Plus,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  ShieldAlert,
  XCircle,
  Scale,
} from "lucide-react";
import { toast } from "sonner";
import {
  getCreditDebitNotes,
  createCreditDebitNote,
  cancelCreditDebitNote,
} from "@/service/note.service";
import { getInvoices } from "@/service/account.service";

const REASON_LABELS = {
  WEIGHT_DIFFERENCE: "Weight Difference",
  RATE_CORRECTION: "Freight Rate Correction",
  SHORT_DELIVERY_CLAIM: "Short Delivery Claim",
  DAMAGE_CLAIM: "Damage / Leakage Claim",
  DETENTION_ADJUSTMENT: "Detention / Halting Adjustment",
  OTHER: "Other Adjustment",
};

export default function CreditDebitNotesPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasCreditDebitNotes } = useCompanyModules();

  const isAllowed =
    hasCreditDebitNotes && canAccessAdminPath("/admin/accounts/notes", user);

  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({
    creditCount: 0,
    creditTotal: 0,
    debitCount: 0,
    debitTotal: 0,
  });
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Issue Note Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    noteType: "CREDIT_NOTE",
    invoiceId: "",
    noteDate: new Date().toISOString().slice(0, 10),
    reasonCategory: "RATE_CORRECTION",
    reasonDetails: "",
    taxableAmount: "",
  });

  const loadData = useCallback(async () => {
    if (!isAllowed) return;
    try {
      setLoading(true);
      const branchId = activeBranch?._id || undefined;
      const [notesRes, invRes] = await Promise.all([
        getCreditDebitNotes({ branchId, noteType: typeFilter, search }),
        getInvoices({ branchId, limit: 150 }).catch(() => ({ data: [] })),
      ]);
      setNotes(notesRes?.data || []);
      setSummary(
        notesRes?.summary || {
          creditCount: 0,
          creditTotal: 0,
          debitCount: 0,
          debitTotal: 0,
        }
      );
      setInvoices((invRes?.data || invRes?.invoices || []).filter((i) => i.status !== "CANCELLED"));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load Credit/Debit Notes");
    } finally {
      setLoading(false);
    }
  }, [isAllowed, activeBranch?._id, typeFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv._id === form.invoiceId) || null,
    [invoices, form.invoiceId]
  );

  const noteCalc = useMemo(() => {
    const taxable = Math.max(0, Number(form.taxableAmount) || 0);
    if (!selectedInvoice) {
      return { taxable, gstType: "RCM", gstRate: 0, gstAmt: 0, netAmt: taxable };
    }
    const gstType = selectedInvoice.gstDetails?.gstType || "RCM";
    const gstRate = Number(selectedInvoice.gstDetails?.gstRatePercent || 5);
    const gstAmt = gstType === "FORWARD_CHARGE" ? Math.round(taxable * (gstRate / 100)) : 0;
    return {
      taxable,
      gstType,
      gstRate,
      gstAmt,
      netAmt: Math.round(taxable + gstAmt),
    };
  }, [form.taxableAmount, selectedInvoice]);

  const openIssueModal = (defaultType = "CREDIT_NOTE") => {
    setForm({
      noteType: defaultType,
      invoiceId: invoices[0]?._id || "",
      noteDate: new Date().toISOString().slice(0, 10),
      reasonCategory: "RATE_CORRECTION",
      reasonDetails: "",
      taxableAmount: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.invoiceId || Number(form.taxableAmount) <= 0) {
      toast.error("Please select an invoice and enter amount > 0");
      return;
    }
    try {
      setSaving(true);
      const res = await createCreditDebitNote(form);
      toast.success(res?.message || "Note issued!");
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to issue note");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelNote = async (note) => {
    try {
      await cancelCreditDebitNote(note._id, "Cancelled from Credit/Debit Notes register");
      toast.success(`${note.noteNumber} cancelled & invoice balance restored`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel note");
    }
  };

  if (!isAllowed) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center space-y-2">
        <ShieldAlert className="size-8 mx-auto text-amber-600" />
        <h2 className="text-base font-extrabold text-slate-900">
          Credit &amp; Debit Notes Module Not Enabled
        </h2>
        <p className="text-xs text-slate-600">
          Contact your Company Admin or Super Admin to enable{" "}
          <strong>CREDIT_DEBIT_NOTES</strong> &amp; <strong>credit_debit_notes</strong> permission.
        </p>
      </div>
    );
  }

  const columns = [
    {
      key: "noteNumber",
      label: "Note # & Type",
      render: (n) => (
        <div>
          <p className="font-mono font-black text-slate-900">{n.noteNumber}</p>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold mt-0.5 ${
              n.noteType === "CREDIT_NOTE"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {n.noteType === "CREDIT_NOTE" ? (
              <ArrowDownLeft className="size-2.5" />
            ) : (
              <ArrowUpRight className="size-2.5" />
            )}
            {n.noteType === "CREDIT_NOTE" ? "Credit Note (CN)" : "Debit Note (DN)"}
          </span>
        </div>
      ),
    },
    {
      key: "invoice",
      label: "Against Invoice & Party",
      render: (n) => (
        <div>
          <p className="font-mono font-bold text-slate-900 text-xs">{n.invoiceNumber}</p>
          <p className="text-[11px] text-slate-500">
            {n.customerSnapshot?.name}
            {n.customerSnapshot?.gstin ? ` • ${n.customerSnapshot.gstin}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      label: "Reason",
      render: (n) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">
            {REASON_LABELS[n.reasonCategory] || n.reasonCategory}
          </p>
          {n.reasonDetails && <p className="text-[11px] text-slate-500">{n.reasonDetails}</p>}
        </div>
      ),
    },
    {
      key: "amount",
      label: "Taxable + GST = Net",
      render: (n) => (
        <div className="font-mono text-xs">
          <p className="font-black text-slate-900">
            ₹{Number(n.netNoteAmount || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[10px] text-slate-500">
            Base ₹{Number(n.taxableAmount || 0).toLocaleString("en-IN")} + GST ₹
            {Number(n.gstDetails?.totalGstAmount || 0).toLocaleString("en-IN")}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (n) => (
        <span
          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
            n.status === "ISSUED"
              ? "bg-blue-50 text-blue-700 border-blue-200"
              : "bg-slate-100 text-slate-500 border-slate-200"
          }`}
        >
          {n.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (n) =>
        n.status === "ISSUED" ? (
          <Button
            size="icon-xs"
            variant="outline"
            onClick={() => handleCancelNote(n)}
            title="Cancel Note & Reverse Invoice Balance"
          >
            <XCircle className="size-3.5 text-rose-500" />
          </Button>
        ) : (
          <span className="text-[10px] text-slate-400">Cancelled</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <DashboardHero
        badge="GST CDNR • CREDIT & DEBIT NOTES"
        title="GST Credit Notes & Debit Notes"
        subtitle="Issue Credit/Debit Notes against Freight Invoices for weight differences, rate corrections, or short-delivery claims — automatically adjusted in GSTR-1 (CDNR) and Party Ledgers."
        stats={[
          { label: "CREDIT NOTES (CN)", value: `${summary.creditCount}` },
          { label: "CREDIT VALUE", value: `₹${summary.creditTotal.toLocaleString("en-IN")}` },
          { label: "DEBIT NOTES (DN)", value: `${summary.debitCount}` },
          { label: "DEBIT VALUE", value: `₹${summary.debitTotal.toLocaleString("en-IN")}` },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => openIssueModal("CREDIT_NOTE")}
              className="h-9 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs"
            >
              <Plus className="size-3.5 mr-1" /> Issue Credit Note
            </Button>
            <Button
              size="sm"
              onClick={() => openIssueModal("DEBIT_NOTE")}
              className="h-9 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
            >
              <Plus className="size-3.5 mr-1" /> Issue Debit Note
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="CREDIT NOTES ISSUED"
          value={summary.creditCount}
          hint="Reduces party receivable & GSTR-1"
          icon={ArrowDownLeft}
          tone="bg-emerald-600 text-white"
        />
        <StatsCard
          title="TOTAL CREDIT VALUE"
          value={`₹${summary.creditTotal.toLocaleString("en-IN")}`}
          hint="Adjusted in Party Ledger"
          icon={IndianRupee}
          tone="bg-teal-600 text-white"
        />
        <StatsCard
          title="DEBIT NOTES ISSUED"
          value={summary.debitCount}
          hint="Increases party receivable & GSTR-1"
          icon={ArrowUpRight}
          tone="bg-amber-500 text-white"
        />
        <StatsCard
          title="NET CDNR IMPACT"
          value={`₹${(summary.debitTotal - summary.creditTotal).toLocaleString("en-IN")}`}
          hint="Debit minus Credit"
          icon={Scale}
          tone="bg-indigo-600 text-white"
        />
      </div>

      {/* Short-Form & Accounting Guide */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-700">
        <span className="font-extrabold text-slate-900">Short-Form &amp; Accounting Guide:</span>
        <span><strong className="text-emerald-700">CN (Credit Note)</strong> = Party ka bill kam karna (Shortage / Rate reduction)</span>
        <span><strong className="text-amber-700">DN (Debit Note)</strong> = Party ka bill badhana (Extra weight / Rate increase)</span>
        <span><strong>CDNR</strong> = GSTR-1 Credit/Debit Note Register (auto-synced)</span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search CN/DN #, Invoice #, party, reason..."
            className="pl-8 h-9 text-xs bg-white"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {[
            { key: "ALL", label: "All Notes" },
            { key: "CREDIT_NOTE", label: "Credit Notes (CN)" },
            { key: "DEBIT_NOTE", label: "Debit Notes (DN)" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTypeFilter(f.key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                typeFilter === f.key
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
        rows={notes}
        loading={loading}
        exportFileName="gst-credit-debit-notes"
        empty="Abhi koi Credit ya Debit Note issue nahi hua hai."
      />

      {/* ISSUE CREDIT / DEBIT NOTE MODAL */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">
              Issue {form.noteType === "CREDIT_NOTE" ? "GST Credit Note (CN)" : "GST Debit Note (DN)"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Note Type *</Label>
                <select
                  value={form.noteType}
                  onChange={(e) => setForm({ ...form, noteType: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  <option value="CREDIT_NOTE">Credit Note (Reduce Bill)</option>
                  <option value="DEBIT_NOTE">Debit Note (Increase Bill)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Note Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.noteDate}
                  onChange={(e) => setForm({ ...form, noteDate: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Against Freight Invoice *</Label>
              <select
                required
                value={form.invoiceId}
                onChange={(e) => setForm({ ...form, invoiceId: e.target.value })}
                className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
              >
                <option value="">Select Invoice...</option>
                {invoices.map((inv) => (
                  <option key={inv._id} value={inv._id}>
                    {inv.invoiceNumber} — {inv.customerSnapshot?.name} (Bal: ₹
                    {Number(inv.balanceDue || 0).toLocaleString("en-IN")})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Reason Category</Label>
                <select
                  value={form.reasonCategory}
                  onChange={(e) => setForm({ ...form, reasonCategory: e.target.value })}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-semibold"
                >
                  {Object.entries(REASON_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Adjustment Base Amount (₹) *</Label>
                <Input
                  type="number"
                  min="1"
                  required
                  value={form.taxableAmount}
                  onChange={(e) => setForm({ ...form, taxableAmount: e.target.value })}
                  placeholder="e.g. 2500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Remarks / Weight or Rate Details</Label>
              <Input
                value={form.reasonDetails}
                onChange={(e) => setForm({ ...form, reasonDetails: e.target.value })}
                placeholder="e.g. 400 kg weight difference on LR #102"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between text-slate-600">
                <span>Base Adjustment:</span>
                <span className="font-bold text-slate-900">₹{noteCalc.taxable.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST ({noteCalc.gstType} {noteCalc.gstType === "FORWARD_CHARGE" ? `${noteCalc.gstRate}%` : "0%"}):</span>
                <span className="font-bold text-slate-900">₹{noteCalc.gstAmt.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between font-bold text-indigo-700 border-t border-slate-200 pt-1">
                <span>Net {form.noteType === "CREDIT_NOTE" ? "Credit" : "Debit"} Note Amount:</span>
                <span>₹{noteCalc.netAmt.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-500">
                {saving ? "Issuing..." : "Issue Note"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

