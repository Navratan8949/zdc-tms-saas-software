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
  FileSpreadsheet,
  Plus,
  Search,
  Building2,
  Calendar,
  ArrowRight,
  Eye,
  Send,
  CheckCircle2,
  XCircle,
  Trash2,
  Loader2,
  Download,
  Printer,
  Clock,
  Sparkles,
  ShieldCheck,
  DollarSign,
  Layers,
  Scale,
  FileText,
  CheckCheck,
  TrendingUp,
  RefreshCw,
  Handshake,
  User,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import {
  getQuotations,
  getQuotationById,
  createQuotation,
  updateQuotation,
  updateQuotationStatus,
  convertToRateContract,
  deleteQuotation,
} from "@/service/quotation.service";
import { getParties, getRoutes } from "@/service/master.service";
import { QuotationPrintableModal } from "@/components/admin/quotation-printable-modal";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { QuickAddPartyModal } from "@/components/admin/quick-add-modals";

export default function QuotationsPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const canCreateParty = canAccessAdminPath(user, "/admin/masters/parties");
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);

  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [parties, setParties] = useState([]);
  const [routes, setRoutes] = useState([]);

  // KPIs
  const [kpis, setKpis] = useState({
    totalBidsCount: 0,
    activeProposals: 0,
    acceptedCount: 0,
    tenderBidsCount: 0,
    winRatePercent: 0,
  });

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL"); // ALL | QUOTE | TENDER

  // Printable Modal State
  const [printableModalOpen, setPrintableModalOpen] = useState(false);
  const [selectedQuotation, setSelectedQuotation] = useState(null);

  // Create / Edit Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);

  const initialForm = {
    customerDetails: {
      partyId: "",
      customerName: "",
      contactPerson: "",
      phone: "",
      email: "",
      gstin: "",
      address: "",
    },
    isTender: false,
    tenderDetails: {
      tenderRefNumber: "",
      authorityName: "",
      bidSubmissionDeadline: "",
      securityDepositEmd: 0,
    },
    validityDays: 30,
    rateItems: [
      {
        originCity: "JAIPUR",
        destinationCity: "DELHI",
        vehicleType: "32 Ft Multi-Axle Container (14-18 Ton)",
        commodityName: "General Industrial Cargo",
        billingBasis: "PER_KG",
        baseRate: 4.5,
        transitDaysSla: 1,
        freeDetentionHours: 24,
        detentionRatePerDay: 2000,
        hamaliCharges: 0,
        doorDeliveryCharges: 0,
      },
    ],
    commercialTerms: {
      paymentTerms: "CREDIT_30_DAYS",
      loadingBy: "SHIPPER",
      unloadingBy: "RECEIVER",
      tollChargesIncluded: true,
      gstApplicability: "RCM_5PCT",
      validityDays: 30,
      specialTerms: "Transit insurance covered by Consignor under Open Marine Policy. Delivery receipt on verified e-POD.",
    },
  };

  const [formData, setFormData] = useState(initialForm);

  // Load Data
  const loadData = async (force = false) => {
    try {
      if (force) setLoading(true);
      const params = {
        branchId: activeBranch?._id || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        isTender: typeFilter === "TENDER" ? "true" : typeFilter === "QUOTE" ? "false" : undefined,
        search: search.trim() || undefined,
      };

      const [quotRes, partiesRes, routesRes] = await Promise.all([
        getQuotations(params),
        getParties({ limit: 100 }),
        getRoutes({ limit: 50 }),
      ]);

      if (quotRes.data) setQuotations(quotRes.data);
      if (quotRes.kpis) setKpis(quotRes.kpis);
      if (partiesRes.data) setParties(partiesRes.data);
      if (routesRes.data) setRoutes(routesRes.data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load quotations list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(true);
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [activeBranch, statusFilter, typeFilter, search]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadData(true);
  };

  // Add / Remove Rate Lane Rows
  const handleAddLane = () => {
    setFormData((prev) => ({
      ...prev,
      rateItems: [
        ...prev.rateItems,
        {
          originCity: "JAIPUR",
          destinationCity: "MUMBAI",
          vehicleType: "32 Ft Multi-Axle Container (14-18 Ton)",
          commodityName: "General Industrial Cargo",
          billingBasis: "PER_KG",
          baseRate: 7.5,
          transitDaysSla: 3,
          freeDetentionHours: 24,
          detentionRatePerDay: 2000,
          hamaliCharges: 0,
          doorDeliveryCharges: 0,
        },
      ],
    }));
  };

  const handleRemoveLane = (index) => {
    if (formData.rateItems.length <= 1) {
      toast.error("At least 1 rate lane is required in the quotation.");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      rateItems: prev.rateItems.filter((_, i) => i !== index),
    }));
  };

  const handleLaneChange = (index, field, value) => {
    setFormData((prev) => {
      const copy = [...prev.rateItems];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, rateItems: copy };
    });
  };

  // Party Quick Pick
  const handlePartySelect = (partyId) => {
    if (!partyId) {
      setFormData((prev) => ({
        ...prev,
        customerDetails: {
          ...prev.customerDetails,
          partyId: "",
        },
      }));
      return;
    }
    const p = parties.find((item) => item._id === partyId);
    if (p) {
      setFormData((prev) => ({
        ...prev,
        customerDetails: {
          partyId: p._id,
          customerName: p.name,
          contactPerson: p.contactPerson || "",
          phone: p.phone || "",
          email: p.email || "",
          gstin: p.gstin || "",
          address: p.address ? `${p.address.street || ""} ${p.address.city || ""}` : "",
        },
      }));
    }
  };

  // Submit Handler
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.customerDetails.customerName.trim()) {
      toast.error("Please enter the prospective client / customer name.");
      return;
    }

    setCreateSubmitting(true);
    try {
      const payload = {
        ...formData,
        branchId: activeBranch?._id,
      };
      const res = await createQuotation(payload);
      toast.success(res.message || "Quotation generated successfully!");
      setCreateModalOpen(false);
      setFormData(initialForm);
      loadData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create quotation.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  // Status Action Handlers
  const handleStatusChange = async (quotationId, newStatus) => {
    try {
      const res = await updateQuotationStatus(quotationId, newStatus);
      toast.success(res.message || `Status updated to ${newStatus}`);
      loadData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status.");
    }
  };

  // One-Click Convert to Rate Contract
  const handleConvertToContract = async (quotationId) => {
    try {
      const res = await convertToRateContract(quotationId);
      toast.success(res.message || "Quotation converted to Active Rate Contract!");
      loadData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to convert quotation.");
    }
  };

  // Delete Handler
  const handleDelete = async (id, num) => {
    if (!confirm(`Are you sure you want to delete Quotation #${num}?`)) return;
    try {
      const res = await deleteQuotation(id);
      toast.success(res.message || "Quotation deleted.");
      loadData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to delete.");
    }
  };

  // Columns definition
  const columns = [
    {
      key: "quotationNumber",
      label: "Quotation # & Date",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-xs w-fit">
            {r.quotationNumber}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 flex items-center gap-1 font-mono">
            <Calendar className="size-3" />
            {new Date(r.quotationDate).toLocaleDateString("en-IN")}
          </span>
          {r.isTender && (
            <span className="inline-block mt-0.5 text-[9px] font-black uppercase text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded border border-purple-200 w-fit">
              Tender Bid ({r.tenderDetails?.tenderRefNumber || "Govt/Corp"})
            </span>
          )}
        </div>
      ),
    },
    {
      key: "customer",
      label: "Client / Shipper",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-900">{r.customerDetails?.customerName}</span>
          <span className="text-slate-500 text-[11px] flex items-center gap-1">
            <Phone className="size-3 text-slate-400" />
            {r.customerDetails?.phone || "No Phone"}
          </span>
          {r.customerDetails?.gstin && (
            <span className="font-mono text-[10px] text-blue-700">
              GST: {r.customerDetails.gstin}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "lanes",
      label: "Route Corridors Quoted",
      render: (r) => {
        const lanes = r.rateItems || [];
        const first = lanes[0];
        return (
          <div className="flex flex-col text-xs">
            {first ? (
              <span className="font-semibold text-slate-900 flex items-center gap-1">
                {first.originCity} <ArrowRight className="size-3 text-slate-400" /> {first.destinationCity}
              </span>
            ) : (
              <span>No lanes</span>
            )}
            <span className="text-blue-700 font-semibold text-[11px]">
              {lanes.length} {lanes.length === 1 ? "Lane" : "Lanes Matrix"}
            </span>
          </div>
        );
      },
    },
    {
      key: "validity",
      label: "Validity SLA",
      render: (r) => {
        const valid = new Date(r.validUntil);
        const isExp = valid < new Date() && !["APPROVED_ACCEPTED", "CONVERTED"].includes(r.status);
        return (
          <div className="flex flex-col text-xs">
            <span className={`font-mono text-[11px] font-bold ${isExp ? "text-rose-600 line-through" : "text-slate-700"}`}>
              {valid.toLocaleDateString("en-IN")}
            </span>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.2 rounded w-fit mt-0.5 ${
                isExp
                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
              }`}
            >
              {isExp ? "EXPIRED" : "ACTIVE VALIDITY"}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Proposal Status",
      render: (r) => {
        let badge = "bg-slate-100 text-slate-700 border-slate-200";
        if (r.status === "DRAFT") badge = "bg-slate-100 text-slate-700 border-slate-300";
        if (r.status === "SENT_TO_CLIENT") badge = "bg-blue-50 text-blue-800 border-blue-300";
        if (r.status === "APPROVED_ACCEPTED") badge = "bg-emerald-50 text-emerald-800 border-emerald-300";
        if (r.status === "CONVERTED") badge = "bg-indigo-50 text-indigo-800 border-indigo-300";
        if (r.status === "REJECTED") badge = "bg-rose-50 text-rose-800 border-rose-200";
        if (r.status === "EXPIRED") badge = "bg-amber-50 text-amber-800 border-amber-200";

        return (
          <div className="flex flex-col gap-1">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border uppercase tracking-wider w-fit ${badge}`}>
              {r.status === "CONVERTED" ? "✓ CONTRACT ACTIVE" : r.status.replace(/_/g, " ")}
            </span>
            {r.convertedToContractId && (
              <span className="text-[10px] text-indigo-700 font-mono font-bold">
                {r.convertedToContractId.contractNumber}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {/* View / Print Proposal */}
          <button
            onClick={() => {
              setSelectedQuotation(r);
              setPrintableModalOpen(true);
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="View & Download Quotation Proposal PDF"
          >
            <Eye className="size-3.5" />
          </button>

          {/* Send to Client Status */}
          {r.status === "DRAFT" && (
            <button
              onClick={() => handleStatusChange(r._id, "SENT_TO_CLIENT")}
              className="flex size-7 items-center justify-center rounded-lg border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
              title="Mark Sent to Client"
            >
              <Send className="size-3.5" />
            </button>
          )}

          {/* Mark Accepted */}
          {r.status === "SENT_TO_CLIENT" && (
            <button
              onClick={() => handleStatusChange(r._id, "APPROVED_ACCEPTED")}
              className="flex size-7 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
              title="Client Accepted / Approved"
            >
              <CheckCircle2 className="size-3.5" />
            </button>
          )}

          {/* One-Click Convert to Rate Contract */}
          {(r.status === "APPROVED_ACCEPTED" || r.status === "SENT_TO_CLIENT") && !r.convertedToContractId && (
            <button
              onClick={() => handleConvertToContract(r._id)}
              className="flex size-7 items-center justify-center rounded-lg border border-indigo-400 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition shadow-xs"
              title="Convert Accepted Quotation to Active Rate Contract"
            >
              <FileSpreadsheet className="size-3.5" />
            </button>
          )}

          {/* Delete Draft */}
          {["DRAFT", "REJECTED"].includes(r.status) && (
            <button
              onClick={() => handleDelete(r._id, r.quotationNumber)}
              className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
              title="Delete Quotation"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <AdminPageHeader
        title="Customer Freight Quotation & Tender System"
        description="Formal route-wise rate proposals, corporate tender bids, contract conversion and PDF downloads (Blueprint Section 13)."
        actions={
          <Button
            onClick={() => {
              setFormData(initialForm);
              setCreateModalOpen(true);
            }}
            className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 shadow-md shadow-blue-500/20"
          >
            <Plus className="size-4" />
            <span>New Freight Quotation / Tender</span>
          </Button>
        }
      />

      {/* 4 Commercial KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* KPI 1: Total Bids */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Proposals Issued</span>
            <div className="rounded-lg bg-blue-50 p-1.5 text-blue-600">
              <FileText className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            {kpis.totalBidsCount}
          </div>
          <p className="text-[11px] text-slate-500">Commercial quotes &amp; bids</p>
        </div>

        {/* KPI 2: Active Proposals */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Active Client Proposals</span>
            <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
              <Clock className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-700 font-mono">
            {kpis.activeProposals}
          </div>
          <p className="text-[11px] text-slate-500">Under client consideration</p>
        </div>

        {/* KPI 3: Accepted Contracts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Accepted / Converted</span>
            <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 font-mono">
            {kpis.acceptedCount}
          </div>
          <p className="text-[11px] text-emerald-600 font-semibold">
            Active Rate Contracts
          </p>
        </div>

        {/* KPI 4: Win Rate % */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Commercial Win Rate</span>
            <div className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
              <TrendingUp className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-indigo-700 font-mono">
            {kpis.winRatePercent}%
          </div>
          <p className="text-[11px] text-slate-500">
            {kpis.tenderBidsCount} Corporate Tenders Quoted
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full md:w-auto flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="size-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              type="text"
              placeholder="Search by quote #, client name, phone, GSTIN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 rounded-xl text-xs border-slate-200 bg-slate-50"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" className="h-9 rounded-xl text-xs font-bold border-slate-200">
            Search
          </Button>
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Proposals (Quotes &amp; Tenders)</option>
            <option value="QUOTE">Commercial Freight Quotes Only</option>
            <option value="TENDER">Tender Bids Only</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT_TO_CLIENT">Sent to Client</option>
            <option value="APPROVED_ACCEPTED">Approved / Accepted</option>
            <option value="CONVERTED">Converted to Contract</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <Button
            size="sm"
            variant="outline"
            onClick={() => loadData(true)}
            className="h-9 rounded-xl border-slate-200 text-slate-600 hover:text-slate-900 text-xs"
            title="Refresh"
          >
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          data={quotations}
          loading={loading}
          pagination
          emptyMessage="No customer quotations found matching filters. Click 'New Freight Quotation' to issue a formal proposal."
        />
      </div>

      {/* ================= CREATE / NEW QUOTATION MODAL ================= */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <FileSpreadsheet className="size-5 text-blue-600" />
              Generate Freight Rate Quotation / Tender Proposal
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-6 mt-4">
            {/* Step 1: Customer Selection */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  1. Prospective Client / Shipper Information
                </span>
                <div className="flex items-center gap-1.5 text-xs flex-wrap">
                  <span className="text-slate-500 font-semibold">Select Existing Client:</span>
                  <select
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-blue-700"
                    onChange={(e) => handlePartySelect(e.target.value)}
                  >
                    <option value="">-- Choose from Master or enter below --</option>
                    {parties.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.phone || "No Phone"})
                      </option>
                    ))}
                  </select>
                  {canCreateParty && (
                    <button
                      type="button"
                      onClick={() => setQuickPartyOpen(true)}
                      className="h-8 px-2.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-blue-700 transition"
                    >
                      + Quick Add Client
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Client / Company Name *</Label>
                  <Input
                    required
                    placeholder="e.g. Havells India Limited"
                    value={formData.customerDetails.customerName}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          customerName: e.target.value,
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs font-bold"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Contact Person / Logistics Head</Label>
                  <Input
                    placeholder="e.g. Rajesh Sharma"
                    value={formData.customerDetails.contactPerson}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          contactPerson: e.target.value,
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Mobile Phone / WhatsApp</Label>
                  <Input
                    placeholder="e.g. 9829012345"
                    value={formData.customerDetails.phone}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          phone: e.target.value,
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs font-mono"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Email Address</Label>
                  <Input
                    placeholder="e.g. logistics@havells.com"
                    value={formData.customerDetails.email}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          email: e.target.value,
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Client GSTIN Number</Label>
                  <Input
                    placeholder="e.g. 08AABCH1234F1Z1"
                    value={formData.customerDetails.gstin}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          gstin: e.target.value.toUpperCase(),
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs font-mono uppercase"
                  />
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Factory / Corporate Address</Label>
                  <Input
                    placeholder="e.g. Neemrana Industrial Area, Rajasthan"
                    value={formData.customerDetails.address}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        customerDetails: {
                          ...formData.customerDetails,
                          address: e.target.value,
                        },
                      })
                    }
                    className="mt-1 h-9 border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Tender Option Toggle */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formData.isTender}
                    onChange={(e) => setFormData({ ...formData, isTender: e.target.checked })}
                    className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                  />
                  <span className="text-xs font-bold text-slate-800">
                    Is this a Formal Tender / Government / Corporate Bid?
                  </span>
                </label>
                <span className="text-[11px] text-slate-500">
                  Adds official tender reference #, submission deadline, and EMD deposit fields.
                </span>
              </div>

              {formData.isTender && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <Label className="text-[11px] font-bold text-purple-900">Tender Reference #</Label>
                    <Input
                      placeholder="e.g. TND/IOCL/2026/09"
                      value={formData.tenderDetails.tenderRefNumber}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tenderDetails: {
                            ...formData.tenderDetails,
                            tenderRefNumber: e.target.value,
                          },
                        })
                      }
                      className="mt-1 h-8 border-purple-200 bg-purple-50/50 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-purple-900">Issuing Authority</Label>
                    <Input
                      placeholder="e.g. Indian Oil Corporation Limited"
                      value={formData.tenderDetails.authorityName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tenderDetails: {
                            ...formData.tenderDetails,
                            authorityName: e.target.value,
                          },
                        })
                      }
                      className="mt-1 h-8 border-purple-200 bg-purple-50/50 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-purple-900">EMD Security Deposit (₹)</Label>
                    <Input
                      type="number"
                      placeholder="e.g. 50000"
                      value={formData.tenderDetails.securityDepositEmd}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tenderDetails: {
                            ...formData.tenderDetails,
                            securityDepositEmd: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="mt-1 h-8 border-purple-200 bg-purple-50/50 text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Route Corridors Rate Matrix */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                    2. Transport Lanes &amp; Quoted Freight Rates
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Define route corridors, truck body types, billing basis (Per KG / Per Trip FTL / Per Ton) and SLA.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddLane}
                  className="rounded-xl border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold"
                >
                  <Plus className="size-3.5 mr-1" />
                  Add Lane
                </Button>
              </div>

              <div className="space-y-3">
                {formData.rateItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700 text-[11px]">
                        Lane #{idx + 1}
                      </span>
                      {formData.rateItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLane(idx)}
                          className="text-[11px] text-rose-600 hover:underline font-bold"
                        >
                          Remove Lane
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <Label className="text-[10px] font-bold text-slate-600">Origin Hub *</Label>
                        <Input
                          required
                          value={item.originCity}
                          onChange={(e) => handleLaneChange(idx, "originCity", e.target.value.toUpperCase())}
                          className="h-8 rounded-lg text-xs bg-white uppercase font-bold"
                        />
                      </div>

                      <div>
                        <Label className="text-[10px] font-bold text-slate-600">Destination *</Label>
                        <Input
                          required
                          value={item.destinationCity}
                          onChange={(e) => handleLaneChange(idx, "destinationCity", e.target.value.toUpperCase())}
                          className="h-8 rounded-lg text-xs bg-white uppercase font-bold"
                        />
                      </div>

                      <div>
                        <Label className="text-[10px] font-bold text-slate-600">Vehicle Type</Label>
                        <select
                          value={item.vehicleType}
                          onChange={(e) => handleLaneChange(idx, "vehicleType", e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                        >
                          <option value="32 Ft Multi-Axle Container (14-18 Ton)">32 Ft Multi-Axle Container (14-18 Ton)</option>
                          <option value="32 Ft Single-Axle Container (7-9 Ton)">32 Ft Single-Axle Container (7-9 Ton)</option>
                          <option value="20 Ft Closed Container">20 Ft Closed Container</option>
                          <option value="Taurus 16 Ton Open Body">Taurus 16 Ton Open Body</option>
                          <option value="Taurus 21 Ton Multi-Axle">Taurus 21 Ton Multi-Axle</option>
                          <option value="14 Ft Open Eicher (4 Ton)">14 Ft Open Eicher (4 Ton)</option>
                          <option value="Pickup / Tata Ace (1.5 Ton)">Pickup / Tata Ace (1.5 Ton)</option>
                          <option value="40 Ft Flatbed Trailer">40 Ft Flatbed Trailer</option>
                        </select>
                      </div>

                      <div>
                        <Label className="text-[10px] font-bold text-slate-600">Billing Basis</Label>
                        <select
                          value={item.billingBasis}
                          onChange={(e) => handleLaneChange(idx, "billingBasis", e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-blue-700"
                        >
                          <option value="PER_KG">Per KG (₹ / KG)</option>
                          <option value="PER_TON">Per Ton (₹ / MT)</option>
                          <option value="PER_TRIP_FTL">Per Trip Fixed (FTL ₹)</option>
                          <option value="PER_PACKAGE">Per Package (₹ / Box)</option>
                          <option value="PER_QUINTAL">Per Quintal (₹ / Qtl)</option>
                        </select>
                      </div>

                      <div>
                        <Label className="text-[10px] font-bold text-slate-600">Quoted Rate (₹) *</Label>
                        <Input
                          type="number"
                          step="0.01"
                          required
                          value={item.baseRate}
                          onChange={(e) => handleLaneChange(idx, "baseRate", Number(e.target.value) || 0)}
                          className="h-8 rounded-lg text-xs bg-white font-mono font-black text-blue-700"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Step 4: Commercial Terms & Conditions */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                3. Commercial Credit &amp; Statutory Terms
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Payment Terms</Label>
                  <select
                    value={formData.commercialTerms.paymentTerms}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        commercialTerms: {
                          ...formData.commercialTerms,
                          paymentTerms: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium"
                  >
                    <option value="CREDIT_30_DAYS">30 Days Net Credit against Invoice</option>
                    <option value="CREDIT_15_DAYS">15 Days Net Credit</option>
                    <option value="CREDIT_45_DAYS">45 Days Net Credit</option>
                    <option value="ADVANCE_50_BALANCE_POD">50% Advance, Balance on e-POD</option>
                    <option value="IMMEDIATE_ON_SUBMISSION">Immediate upon verified e-POD</option>
                  </select>
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">GST Applicability</Label>
                  <select
                    value={formData.commercialTerms.gstApplicability}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        commercialTerms: {
                          ...formData.commercialTerms,
                          gstApplicability: e.target.value,
                        },
                      })
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium"
                  >
                    <option value="RCM_5PCT">GTA RCM @ 5% (Recipient Pays)</option>
                    <option value="FORWARD_CHARGE_12PCT">Forward Charge @ 12% (Transporter Invoices)</option>
                    <option value="EXEMPT">Exempted Freight</option>
                  </select>
                </div>

                <div>
                  <Label className="text-[11px] font-bold text-slate-700">Quotation Validity (Days)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.commercialTerms.validityDays}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        commercialTerms: {
                          ...formData.commercialTerms,
                          validityDays: Number(e.target.value) || 30,
                        },
                      })
                    }
                    className="h-9 border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md flex items-center gap-2"
              >
                {createSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <FileSpreadsheet className="size-4" />
                    <span>Issue Quotation Document</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= PRINTABLE A4 PROPOSAL MODAL ================= */}
      <QuotationPrintableModal
        open={printableModalOpen}
        onOpenChange={setPrintableModalOpen}
        quotation={selectedQuotation}
        company={user?.companyId}
      />

      <QuickAddPartyModal
        open={quickPartyOpen}
        onOpenChange={setQuickPartyOpen}
        defaultPartyType="BOTH"
        onCreated={(created) => {
          setParties((prev) => [created, ...prev]);
          setFormData((prev) => ({
            ...prev,
            partyId: created._id,
            customerDetails: {
              ...prev.customerDetails,
              customerName: created.name || "",
              contactPerson: created.contactPerson || "",
              phone: created.phone || "",
              email: created.email || "",
              gstin: created.gstin || "",
              address: created.address?.street || created.address?.city || "",
            },
          }));
        }}
      />
    </div>
  );
}

