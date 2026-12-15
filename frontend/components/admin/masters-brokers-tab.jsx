"use client";

import { useState, useEffect } from "react";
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
  Handshake,
  Search,
  Plus,
  Eye,
  Pencil,
  Power,
  Loader2,
  Phone,
  CreditCard,
  Building2,
  ShieldCheck,
  CheckCircle2,
  FileText,
  AlertCircle,
  ExternalLink,
  DollarSign,
  Truck,
  MapPin,
  Calendar,
} from "lucide-react";
import {
  getBrokers,
  getBrokerById,
  createBroker,
  updateBroker,
  deleteBroker,
  getBrokerLedger,
} from "@/service/broker.service";
import { toast } from "sonner";
import api from "@/service/api";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";

export function MastersBrokersTab() {
  const [verifyingBrokerPan, setVerifyingBrokerPan] = useState(false);
  const [verifyingBrokerBank, setVerifyingBrokerBank] = useState(false);
  const [kycModalResult, setKycModalResult] = useState(null);

  const handleVerifyBrokerBank = async (bankDetails, applyUpdate) => {
    const accountNumber = String(bankDetails?.accountNumber || "").trim();
    const ifsc = String(bankDetails?.ifscCode || "").trim().toUpperCase();
    if (!accountNumber || ifsc.length !== 11) {
      toast.error("Enter valid Account Number and 11-character IFSC Code first");
      return;
    }
    setVerifyingBrokerBank(true);
    try {
      const res = await api.post("/gst/verify-bank", { accountNumber, ifsc });
      const d = res.data?.data || {};
      applyUpdate(d);
      toast.success(res.data?.message || "Bank Account verified!");
      setKycModalResult({
        type: "BANK",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid Bank Account / IFSC");
    } finally {
      setVerifyingBrokerBank(false);
    }
  };

  const handleVerifyBrokerPan = async () => {
    const pan = String(brokerForm?.pan || "").trim().toUpperCase();
    if (pan.length !== 10) {
      toast.error("Please enter a 10-character PAN first");
      return;
    }
    setVerifyingBrokerPan(true);
    try {
      const res = await api.post("/gst/verify-pan", {
        pan,
        name: brokerForm.name,
      });
      const d = res.data?.data || {};
      setBrokerForm((prev) => ({
        ...prev,
        pan,
        name: prev.name || d.registeredName || "",
      }));
      toast.success(res.data?.message || "Broker PAN verified!");
      setKycModalResult({
        type: "PAN",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid PAN");
    } finally {
      setVerifyingBrokerPan(false);
    }
  };
  const [brokers, setBrokers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tdsFilter, setTdsFilter] = useState("ALL");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [stats, setStats] = useState({
    totalBrokers: 0,
    totalAgreedFreight: 0,
    totalPaid: 0,
    totalBalanceDue: 0,
  });

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [brokerForm, setBrokerForm] = useState({
    name: "",
    contactPerson: "",
    phone: "",
    altPhone: "",
    email: "",
    pan: "",
    gstin: "",
    tdsCategory: "INDIVIDUAL_1PCT",
    customTdsRate: 1,
    has10TruckDeclaration: false,
    declarationDocUrl: "",
    bankDetails: {
      accountHolderName: "",
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      upiId: "",
    },
    address: {
      street: "",
      city: "",
      state: "",
      pincode: "",
    },
    preferredRoutes: "",
    notes: "",
  });

  // Edit Modal
  const [editOpen, setEditOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedBroker, setSelectedBroker] = useState(null);

  // View / Statement Modal
  const [viewOpen, setViewOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerData, setLedgerData] = useState(null);

  const loadBrokersList = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (tdsFilter !== "ALL") params.tdsCategory = tdsFilter;
      if (includeInactive) params.isActive = "ALL";

      const res = await getBrokers(params);
      setBrokers(res.brokers || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load brokers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrokersList();
  }, [tdsFilter, includeInactive]);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadBrokersList();
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Auto-suggest TDS Rate when PAN changes
  const handlePanChange = (panVal, isEdit = false) => {
    const clean = panVal.toUpperCase().trim();
    let autoCategory = "INDIVIDUAL_1PCT";
    let autoRate = 1;

    if (clean.length >= 4) {
      const fourthChar = clean[3];
      if (fourthChar !== "P" && fourthChar !== "H") {
        autoCategory = "COMPANY_2PCT";
        autoRate = 2;
      }
    }

    if (isEdit) {
      setSelectedBroker((prev) => ({
        ...prev,
        pan: clean,
        tdsCategory: prev.has10TruckDeclaration ? "EXEMPT_DECLARATION_0PCT" : autoCategory,
        tdsRate: prev.has10TruckDeclaration ? 0 : autoRate,
      }));
    } else {
      setBrokerForm((prev) => ({
        ...prev,
        pan: clean,
        tdsCategory: prev.has10TruckDeclaration ? "EXEMPT_DECLARATION_0PCT" : autoCategory,
        customTdsRate: prev.has10TruckDeclaration ? 0 : autoRate,
      }));
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    try {
      const payload = {
        ...brokerForm,
        preferredRoutes: brokerForm.preferredRoutes
          ? brokerForm.preferredRoutes.split(",").map((r) => r.trim()).filter(Boolean)
          : [],
      };
      await createBroker(payload);
      toast.success(`Broker '${brokerForm.name}' created successfully!`);
      setCreateOpen(false);
      setBrokerForm({
        name: "",
        contactPerson: "",
        phone: "",
        altPhone: "",
        email: "",
        pan: "",
        gstin: "",
        tdsCategory: "INDIVIDUAL_1PCT",
        customTdsRate: 1,
        has10TruckDeclaration: false,
        declarationDocUrl: "",
        bankDetails: {
          accountHolderName: "",
          bankName: "",
          accountNumber: "",
          ifscCode: "",
          upiId: "",
        },
        address: { street: "", city: "", state: "", pincode: "" },
        preferredRoutes: "",
        notes: "",
      });
      loadBrokersList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create broker");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenEdit = (b) => {
    setSelectedBroker({
      ...b,
      preferredRoutesStr: (b.preferredRoutes || []).join(", "),
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBroker) return;
    setEditSubmitting(true);
    try {
      const payload = {
        ...selectedBroker,
        preferredRoutes: selectedBroker.preferredRoutesStr
          ? selectedBroker.preferredRoutesStr.split(",").map((r) => r.trim()).filter(Boolean)
          : [],
      };
      await updateBroker(selectedBroker._id, payload);
      toast.success(`Broker '${selectedBroker.name}' updated!`);
      setEditOpen(false);
      loadBrokersList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update broker");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (b) => {
    const action = b.isActive !== false ? "deactivate" : "activate";
    if (!confirm(`Are you sure you want to ${action} broker '${b.name}'?`)) return;
    try {
      const res = await deleteBroker(b._id);
      toast.success(res.message || "Broker status updated");
      loadBrokersList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  const handleOpenView = async (b) => {
    setViewData(b);
    setViewOpen(true);
    setLedgerLoading(true);
    try {
      const [fullBroker, ledger] = await Promise.all([
        getBrokerById(b._id),
        getBrokerLedger(b._id),
      ]);
      setViewData(fullBroker.broker || b);
      setLedgerData(ledger);
    } catch (err) {
      console.error(err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const renderFirmCol = (row) => (
    <div>
      <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
        <Handshake className="size-3.5 text-blue-600 shrink-0" />
        {row.name}
      </div>
      {row.contactPerson && (
        <div className="text-[11px] text-slate-500 font-medium">
          Attn: {row.contactPerson}
        </div>
      )}
      {row.address?.city && (
        <div className="text-[10px] text-slate-400">
          {row.address.city}, {row.address.state || "India"}
        </div>
      )}
    </div>
  );

  const renderPhoneCol = (row) => (
    <div>
      <a
        href={`https://wa.me/91${row.phone?.replace(/[^0-9]/g, "").slice(-10)}`}
        target="_blank"
        rel="noreferrer"
        className="font-mono text-xs font-bold text-blue-700 hover:underline flex items-center gap-1"
      >
        <Phone className="size-3 text-emerald-600" />
        {row.phone}
      </a>
      {row.altPhone && (
        <span className="font-mono text-[10px] text-slate-400 block">
          Alt: {row.altPhone}
        </span>
      )}
    </div>
  );

  const renderPanCol = (row) => (
    <div>
      <span className="font-mono text-xs font-bold uppercase text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
        {row.pan}
      </span>
      <div className="mt-1">
        {row.tdsCategory === "EXEMPT_DECLARATION_0PCT" || row.has10TruckDeclaration ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
            0% Exempt (10-Trucks)
          </span>
        ) : row.tdsCategory === "COMPANY_2PCT" ? (
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800 border border-indigo-200">
            2% TDS (Firm/Co)
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
            1% TDS (Indiv/HUF)
          </span>
        )}
      </div>
    </div>
  );

  const renderBankCol = (row) => {
    const bd = row.bankDetails || {};
    if (!bd.accountNumber && !bd.upiId) {
      return (
        <span className="text-[11px] text-slate-400 italic">Bank info not added</span>
      );
    }
    return (
      <div className="text-xs">
        {bd.bankName && (
          <div className="font-bold text-slate-800 flex items-center gap-1">
            <Building2 className="size-3 text-slate-500" />
            {bd.bankName}
          </div>
        )}
        {bd.accountNumber && (
          <div className="font-mono text-[11px] text-slate-600">
            A/C: •••• {bd.accountNumber.slice(-4)}
          </div>
        )}
        {bd.ifscCode && (
          <div className="font-mono text-[10px] text-blue-600 uppercase font-semibold">
            IFSC: {bd.ifscCode}
          </div>
        )}
        {bd.upiId && (
          <div className="font-mono text-[10px] text-emerald-700">
            UPI: {bd.upiId}
          </div>
        )}
      </div>
    );
  };

  const renderAgreedTotalCol = (row) => (
    <div className="text-right">
      <div className="font-bold text-slate-900">
        ₹{(row.totalAgreedFreight || 0).toLocaleString("en-IN")}
      </div>
      <span className="text-[10px] text-slate-400">
        {row.totalTripsCount || 0} Hired Trips
      </span>
    </div>
  );

  const renderDueCol = (row) => {
    const due = row.currentBalanceDue || 0;
    return (
      <div className="text-right">
        <span
          className={`font-mono font-black text-xs px-2 py-0.5 rounded-full ${
            due > 0
              ? "bg-rose-100 text-rose-800 border border-rose-200"
              : "bg-emerald-100 text-emerald-800 border border-emerald-200"
          }`}
        >
          ₹{due.toLocaleString("en-IN")}
        </span>
      </div>
    );
  };

  const renderStatusCol = (row) =>
    row.isActive !== false ? (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
        Active
      </span>
    ) : (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 border border-slate-200">
        Inactive
      </span>
    );

  const renderActionsCol = (row) => (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleOpenView(row)}
        className="h-8 px-2 text-blue-600 hover:bg-blue-50"
        title="View Profile & Khata Statement"
      >
        <Eye className="size-3.5 mr-1" />
        Khata
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleOpenEdit(row)}
        className="h-8 w-8 p-0 text-slate-600 hover:bg-slate-100"
        title="Edit Broker Master"
      >
        <Pencil className="size-3.5" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleToggleStatus(row)}
        className={`h-8 w-8 p-0 ${
          row.isActive !== false
            ? "text-rose-600 hover:bg-rose-50"
            : "text-emerald-600 hover:bg-emerald-50"
        }`}
        title={row.isActive !== false ? "Deactivate Broker" : "Activate Broker"}
      >
        <Power className="size-3.5" />
      </Button>
    </div>
  );

  const columns = [
    {
      key: "name",
      label: "Broker / Supplier Firm",
      header: "Broker / Supplier Firm",
      accessor: "name",
      render: renderFirmCol,
      cell: renderFirmCol,
    },
    {
      key: "phone",
      label: "Phone & WhatsApp",
      header: "Phone & WhatsApp",
      accessor: "phone",
      render: renderPhoneCol,
      cell: renderPhoneCol,
    },
    {
      key: "pan",
      label: "PAN & Sec 194C TDS",
      header: "PAN & Sec 194C TDS",
      accessor: "pan",
      render: renderPanCol,
      cell: renderPanCol,
    },
    {
      key: "bankDetails",
      label: "Bank & Settlement Details",
      header: "Bank & Settlement Details",
      accessor: "bankDetails",
      render: renderBankCol,
      cell: renderBankCol,
    },
    {
      key: "totalAgreedFreight",
      label: "Total Hired Freight",
      header: "Total Hired Freight",
      accessor: "totalAgreedFreight",
      render: renderAgreedTotalCol,
      cell: renderAgreedTotalCol,
    },
    {
      key: "currentBalanceDue",
      label: "Net Balance Due",
      header: "Net Balance Due",
      accessor: "currentBalanceDue",
      render: renderDueCol,
      cell: renderDueCol,
    },
    {
      key: "isActive",
      label: "Status",
      header: "Status",
      accessor: "isActive",
      render: renderStatusCol,
      cell: renderStatusCol,
    },
    {
      key: "actions",
      label: "Actions",
      header: "Actions",
      accessor: "_id",
      render: renderActionsCol,
      cell: renderActionsCol,
    },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Registered Brokers
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Handshake className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            {stats.totalBrokers || brokers.length}
          </div>
          <span className="text-[11px] text-slate-400">Lorry suppliers on board</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Hired Freight
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Truck className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{(stats.totalAgreedFreight || 0).toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">Total agreed hire contract</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Disbursed Advances
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-2">
            ₹{(stats.totalAdvances || 0).toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">Cash &amp; diesel slips given</span>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
              Broker Net Balance Due
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertCircle className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-700 mt-2">
            ₹{(stats.totalBalanceDue || 0).toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">Pending POD settlements</span>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Search broker, phone, PAN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs border-slate-200"
            />
          </div>

          <select
            value={tdsFilter}
            onChange={(e) => setTdsFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All TDS Categories</option>
            <option value="INDIVIDUAL_1PCT">1% TDS (Individual/Proprietor)</option>
            <option value="COMPANY_2PCT">2% TDS (Firm / Pvt Ltd)</option>
            <option value="EXEMPT_DECLARATION_0PCT">0% Nil TDS (10-Truck Exemption)</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-0"
            />
            Show Inactive
          </label>
        </div>

        <Button
          onClick={() => setCreateOpen(true)}
          className="h-9 px-4 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm w-full sm:w-auto"
        >
          <Plus className="size-4 mr-1.5" />
          Add Broker / Supplier
        </Button>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <DataTable
          columns={columns}
          rows={brokers}
          data={brokers}
          loading={loading}
          emptyMessage="No brokers or market suppliers found. Click '+ Add Broker / Supplier' to create one."
        />
      </div>

      {/* CREATE BROKER DIALOG */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Handshake className="size-5 text-blue-600" />
              Onboard Market Truck Broker / Fleet Supplier
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4 pt-2 text-xs">
            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Broker / Agency Firm Name *</Label>
                <Input
                  required
                  placeholder="e.g. Shree Balaji Roadways"
                  value={brokerForm.name}
                  onChange={(e) => setBrokerForm({ ...brokerForm, name: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-[11px] font-bold text-slate-700">Contact Person Name</Label>
                <Input
                  placeholder="e.g. Mukesh Sharma"
                  value={brokerForm.contactPerson}
                  onChange={(e) => setBrokerForm({ ...brokerForm, contactPerson: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-[11px] font-bold text-slate-700">Primary Mobile Number *</Label>
                <Input
                  required
                  placeholder="10 digit mobile (e.g. 9829012345)"
                  value={brokerForm.phone}
                  onChange={(e) => setBrokerForm({ ...brokerForm, phone: e.target.value })}
                  className="mt-1 h-9 font-mono text-xs"
                />
              </div>

              <div>
                <Label className="text-[11px] font-bold text-slate-700">Alternate Phone / WhatsApp</Label>
                <Input
                  placeholder="Alternate phone"
                  value={brokerForm.altPhone}
                  onChange={(e) => setBrokerForm({ ...brokerForm, altPhone: e.target.value })}
                  className="mt-1 h-9 font-mono text-xs"
                />
              </div>
            </div>

            {/* Statutory & TDS Section 194C */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-950 flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="size-4 text-amber-600" />
                  Section 194C TDS &amp; Tax Compliance
                </span>
                <span className="text-[10px] text-amber-800 font-medium">Income Tax Compliant</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label className="text-[11px] font-bold text-amber-950">Broker PAN Card *</Label>
                  <div className="mt-1 flex gap-1.5">
                    <Input
                      required
                      maxLength={10}
                      placeholder="e.g. AAACP1234F"
                      value={brokerForm.pan}
                      onChange={(e) =>
                        handlePanChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                      }
                      className="h-9 font-mono uppercase text-xs bg-white flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={verifyingBrokerPan || (brokerForm.pan || "").length !== 10}
                      onClick={handleVerifyBrokerPan}
                      className="h-9 bg-white text-[11px] font-bold shrink-0"
                    >
                      {verifyingBrokerPan ? (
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

                <div>
                  <Label className="text-[11px] font-bold text-amber-950">TDS Category</Label>
                  <select
                    value={brokerForm.tdsCategory}
                    onChange={(e) =>
                      setBrokerForm({
                        ...brokerForm,
                        tdsCategory: e.target.value,
                        customTdsRate:
                          e.target.value === "COMPANY_2PCT"
                            ? 2
                            : e.target.value === "EXEMPT_DECLARATION_0PCT"
                            ? 0
                            : 1,
                      })
                    }
                    className="mt-1 h-9 w-full rounded-md border border-amber-200 bg-white px-2.5 text-xs font-bold text-slate-800"
                  >
                    <option value="INDIVIDUAL_1PCT">1% TDS (Individual / Prop)</option>
                    <option value="COMPANY_2PCT">2% TDS (Firm / Company)</option>
                    <option value="EXEMPT_DECLARATION_0PCT">0% Nil TDS (10-Truck Exemption)</option>
                  </select>
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-amber-950">GSTIN (Optional)</Label>
                  <Input
                    placeholder="15-digit GSTIN"
                    value={brokerForm.gstin}
                    onChange={(e) => setBrokerForm({ ...brokerForm, gstin: e.target.value.toUpperCase() })}
                    className="mt-1 h-9 font-mono uppercase text-xs bg-white"
                  />
                </div>
              </div>

              {/* 10-Truck Exemption Checkbox */}
              <div className="flex items-center gap-2 pt-1 border-t border-amber-200/60">
                <input
                  type="checkbox"
                  id="has10TruckDeclaration"
                  checked={brokerForm.has10TruckDeclaration}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setBrokerForm({
                      ...brokerForm,
                      has10TruckDeclaration: checked,
                      tdsCategory: checked ? "EXEMPT_DECLARATION_0PCT" : "INDIVIDUAL_1PCT",
                      customTdsRate: checked ? 0 : 1,
                    });
                  }}
                  className="rounded border-amber-300 text-amber-600 focus:ring-0"
                />
                <label
                  htmlFor="has10TruckDeclaration"
                  className="text-[11px] font-medium text-amber-900 cursor-pointer"
                >
                  Has Form 194C(6) declaration (Owns $\le$ 10 goods carriages, Nil TDS eligible)
                </label>
              </div>
            </div>

            {/* Bank Details */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
              <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                <CreditCard className="size-4 text-blue-600" />
                Bank Details (For NEFT / RTGS Balance Settlements)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-[11px] text-slate-600">Bank Name</Label>
                  <Input
                    placeholder="e.g. HDFC Bank, ICICI Bank"
                    value={brokerForm.bankDetails.bankName}
                    onChange={(e) =>
                      setBrokerForm({
                        ...brokerForm,
                        bankDetails: { ...brokerForm.bankDetails, bankName: e.target.value },
                      })
                    }
                    className="mt-1 h-9 text-xs bg-white"
                  />
                </div>

                <div>
                  <Label className="text-[11px] text-slate-600">Account Holder Name</Label>
                  <Input
                    placeholder="Firm / Account holder name"
                    value={brokerForm.bankDetails.accountHolderName}
                    onChange={(e) =>
                      setBrokerForm({
                        ...brokerForm,
                        bankDetails: { ...brokerForm.bankDetails, accountHolderName: e.target.value },
                      })
                    }
                    className="mt-1 h-9 text-xs bg-white"
                  />
                </div>

                <div>
                  <Label className="text-[11px] text-slate-600">Bank Account Number</Label>
                  <Input
                    placeholder="Account number"
                    value={brokerForm.bankDetails.accountNumber}
                    onChange={(e) =>
                      setBrokerForm({
                        ...brokerForm,
                        bankDetails: { ...brokerForm.bankDetails, accountNumber: e.target.value },
                      })
                    }
                    className="mt-1 h-9 font-mono text-xs bg-white"
                  />
                </div>

                <div>
                  <Label className="text-[11px] text-slate-600">IFSC Code</Label>
                  <div className="mt-1 flex gap-1.5">
                    <Input
                      maxLength={11}
                      placeholder="e.g. HDFC0001234"
                      value={brokerForm.bankDetails.ifscCode}
                      onChange={(e) =>
                        setBrokerForm({
                          ...brokerForm,
                          bankDetails: { ...brokerForm.bankDetails, ifscCode: e.target.value.toUpperCase() },
                        })
                      }
                      className="h-9 font-mono uppercase text-xs bg-white flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        verifyingBrokerBank ||
                        !brokerForm.bankDetails.accountNumber ||
                        (brokerForm.bankDetails.ifscCode || "").length !== 11
                      }
                      onClick={() =>
                        handleVerifyBrokerBank(brokerForm.bankDetails, (d) =>
                          setBrokerForm((prev) => ({
                            ...prev,
                            bankDetails: {
                              ...prev.bankDetails,
                              bankName: prev.bankDetails.bankName || d.bankName || "",
                              accountHolderName:
                                prev.bankDetails.accountHolderName || d.accountHolderName || "",
                            },
                          }))
                        )
                      }
                      className="h-9 bg-white text-[11px] font-bold shrink-0"
                    >
                      {verifyingBrokerBank ? (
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
            </div>

            {/* Address & Preferred Corridors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] text-slate-600">Operating Corridors (Comma separated)</Label>
                <Input
                  placeholder="e.g. Jaipur-Mumbai, Delhi-Ahmedabad, Pune-Bangalore"
                  value={brokerForm.preferredRoutes}
                  onChange={(e) => setBrokerForm({ ...brokerForm, preferredRoutes: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div>
                <Label className="text-[11px] text-slate-600">City &amp; State</Label>
                <Input
                  placeholder="e.g. Jaipur, Rajasthan"
                  value={brokerForm.address.city}
                  onChange={(e) =>
                    setBrokerForm({
                      ...brokerForm,
                      address: { ...brokerForm.address, city: e.target.value },
                    })
                  }
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(false)}
                className="text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createSubmitting}
                className="text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
              >
                {createSubmitting ? (
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5 mr-1.5" />
                )}
                Save Broker Master
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT BROKER DIALOG */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Pencil className="size-5 text-blue-600" />
              Edit Broker / Supplier Details
            </DialogTitle>
          </DialogHeader>

          {selectedBroker && (
            <form onSubmit={handleEditSubmit} className="space-y-4 pt-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Broker / Agency Firm Name *</Label>
                  <Input
                    required
                    value={selectedBroker.name || ""}
                    onChange={(e) => setSelectedBroker({ ...selectedBroker, name: e.target.value })}
                    className="mt-1 h-9 text-xs"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Contact Person Name</Label>
                  <Input
                    value={selectedBroker.contactPerson || ""}
                    onChange={(e) =>
                      setSelectedBroker({ ...selectedBroker, contactPerson: e.target.value })
                    }
                    className="mt-1 h-9 text-xs"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Primary Mobile Number *</Label>
                  <Input
                    required
                    value={selectedBroker.phone || ""}
                    onChange={(e) => setSelectedBroker({ ...selectedBroker, phone: e.target.value })}
                    className="mt-1 h-9 font-mono text-xs"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Alternate Phone</Label>
                  <Input
                    value={selectedBroker.altPhone || ""}
                    onChange={(e) => setSelectedBroker({ ...selectedBroker, altPhone: e.target.value })}
                    className="mt-1 h-9 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Tax & TDS */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-3">
                <span className="font-bold text-amber-950 flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="size-4 text-amber-600" />
                  Section 194C TDS &amp; Tax Compliance
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">PAN Card *</Label>
                    <Input
                      required
                      value={selectedBroker.pan || ""}
                      onChange={(e) => handlePanChange(e.target.value, true)}
                      className="mt-1 h-9 font-mono uppercase text-xs bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">TDS Category</Label>
                    <select
                      value={selectedBroker.tdsCategory || "INDIVIDUAL_1PCT"}
                      onChange={(e) =>
                        setSelectedBroker({
                          ...selectedBroker,
                          tdsCategory: e.target.value,
                          tdsRate:
                            e.target.value === "COMPANY_2PCT"
                              ? 2
                              : e.target.value === "EXEMPT_DECLARATION_0PCT"
                              ? 0
                              : 1,
                        })
                      }
                      className="mt-1 h-9 w-full rounded-md border border-amber-200 bg-white px-2.5 text-xs font-bold text-slate-800"
                    >
                      <option value="INDIVIDUAL_1PCT">1% TDS (Individual / Prop)</option>
                      <option value="COMPANY_2PCT">2% TDS (Firm / Company)</option>
                      <option value="EXEMPT_DECLARATION_0PCT">0% Nil TDS (10-Truck Exemption)</option>
                    </select>
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">GSTIN</Label>
                    <Input
                      value={selectedBroker.gstin || ""}
                      onChange={(e) =>
                        setSelectedBroker({ ...selectedBroker, gstin: e.target.value.toUpperCase() })
                      }
                      className="mt-1 h-9 font-mono uppercase text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Bank Details */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                  <CreditCard className="size-4 text-blue-600" />
                  Bank Remittance Details
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-[11px] text-slate-600">Bank Name</Label>
                    <Input
                      value={selectedBroker.bankDetails?.bankName || ""}
                      onChange={(e) =>
                        setSelectedBroker({
                          ...selectedBroker,
                          bankDetails: { ...selectedBroker.bankDetails, bankName: e.target.value },
                        })
                      }
                      className="mt-1 h-9 text-xs bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] text-slate-600">Account Number</Label>
                    <Input
                      value={selectedBroker.bankDetails?.accountNumber || ""}
                      onChange={(e) =>
                        setSelectedBroker({
                          ...selectedBroker,
                          bankDetails: { ...selectedBroker.bankDetails, accountNumber: e.target.value },
                        })
                      }
                      className="mt-1 h-9 font-mono text-xs bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] text-slate-600">IFSC Code</Label>
                    <Input
                      value={selectedBroker.bankDetails?.ifscCode || ""}
                      onChange={(e) =>
                        setSelectedBroker({
                          ...selectedBroker,
                          bankDetails: {
                            ...selectedBroker.bankDetails,
                            ifscCode: e.target.value.toUpperCase(),
                          },
                        })
                      }
                      className="mt-1 h-9 font-mono uppercase text-xs bg-white"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] text-slate-600">UPI ID</Label>
                    <Input
                      value={selectedBroker.bankDetails?.upiId || ""}
                      onChange={(e) =>
                        setSelectedBroker({
                          ...selectedBroker,
                          bankDetails: { ...selectedBroker.bankDetails, upiId: e.target.value },
                        })
                      }
                      className="mt-1 h-9 font-mono text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditOpen(false)}
                  className="text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={editSubmitting}
                  className="text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
                >
                  {editSubmitting ? (
                    <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3.5 mr-1.5" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* VIEW BROKER PROFILE & KHATA LEDGER DIALOG */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-slate-50 p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 flex items-center gap-2">
              <Handshake className="size-5 text-blue-600" />
              Broker Profile &amp; Statement of Account (Khata)
            </DialogTitle>
          </DialogHeader>

          {viewData && (
            <div className="space-y-4 pt-2">
              {/* Header Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">{viewData.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      PAN: <span className="font-mono font-bold text-slate-800">{viewData.pan}</span> • Phone:{" "}
                      <span className="font-mono font-bold text-slate-800">{viewData.phone}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-500 block uppercase">
                      Current Net Due
                    </span>
                    <span className="text-xl font-black font-mono text-rose-600">
                      ₹{(ledgerData?.summary?.closingBalanceDue ?? viewData.currentBalanceDue ?? 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {/* Bank bar */}
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <div>
                    <span className="font-bold text-slate-700">Bank:</span>{" "}
                    {viewData.bankDetails?.bankName || "Not set"}
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">A/C:</span>{" "}
                    {viewData.bankDetails?.accountNumber || "Not set"}
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">IFSC:</span>{" "}
                    {viewData.bankDetails?.ifscCode || "Not set"}
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">TDS Status:</span>{" "}
                    <span className="font-mono font-bold text-amber-700">
                      {viewData.tdsRate ?? 1}% TDS u/s 194C
                    </span>
                  </div>
                </div>
              </div>

              {/* Running Ledger Entries */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <FileText className="size-4 text-blue-600" />
                    Running Statement of Account (Khata)
                  </h4>
                  {ledgerData?.summary && (
                    <div className="text-[11px] font-bold text-slate-600 flex items-center gap-3">
                      <span>Total Agreed: ₹{ledgerData.summary.totalCredit?.toLocaleString("en-IN")}</span>
                      <span>Total Disbursed: ₹{ledgerData.summary.totalDebit?.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                </div>

                {ledgerLoading ? (
                  <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <Loader2 className="size-6 animate-spin text-blue-600" />
                    Loading broker ledger transactions...
                  </div>
                ) : !ledgerData?.entries || ledgerData.entries.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No trips or financial transactions recorded yet for this broker.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-black uppercase text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5">Date</th>
                          <th className="px-3 py-2.5">Doc #</th>
                          <th className="px-3 py-2.5">Truck / Ref</th>
                          <th className="px-3 py-2.5">Narration</th>
                          <th className="px-3 py-2.5 text-right text-emerald-800">Credit (+)</th>
                          <th className="px-3 py-2.5 text-right text-rose-800">Debit (-)</th>
                          <th className="px-3 py-2.5 text-right font-black">Net Due</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                        {ledgerData.entries.map((entry, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80">
                            <td className="px-3 py-2 text-slate-600">
                              {new Date(entry.date).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </td>
                            <td className="px-3 py-2 font-bold text-slate-900">
                              {entry.docNumber}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {entry.vehicleNumber || entry.refNumber}
                            </td>
                            <td className="px-3 py-2 font-sans text-slate-600">
                              {entry.narration}
                            </td>
                            <td className="px-3 py-2 text-right text-emerald-700 font-bold">
                              {entry.credit > 0 ? `₹${entry.credit.toLocaleString("en-IN")}` : "—"}
                            </td>
                            <td className="px-3 py-2 text-right text-rose-700 font-bold">
                              {entry.debit > 0 ? `₹${entry.debit.toLocaleString("en-IN")}` : "—"}
                            </td>
                            <td className="px-3 py-2 text-right font-black text-slate-900">
                              ₹{entry.balance.toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </div>
  );
}

