"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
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
  Search,
  Plus,
  Eye,
  Pencil,
  Power,
  Loader2,
  Building2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Truck,
  MapPin,
  Scale,
  Percent,
  Printer,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Download,
} from "lucide-react";
import {
  getRateContracts,
  getRateContractById,
  createRateContract,
  updateRateContract,
  deleteRateContract,
} from "@/service/rateContract.service";
import { getParties, getCommodities } from "@/service/master.service";
import { toast } from "sonner";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { downloadElementAsPdf } from "@/lib/pdf-download";

export function MastersRateContractsTab() {
  const user = useSelector(selectUser);

  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [partyFilter, setPartyFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [stats, setStats] = useState({
    totalContracts: 0,
    activeContracts: 0,
    totalCorridors: 0,
    expiringSoon: 0,
  });

  const [parties, setParties] = useState([]);
  const [commodities, setCommodities] = useState([]);

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [contractForm, setContractForm] = useState({
    partyId: "",
    contractTitle: "",
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(new Date().setFullYear(new Date().getFullYear() + 1))
      .toISOString()
      .split("T")[0],
    status: "ACTIVE",
    defaultPaymentMode: "TBB",
    fuelSurchargePercent: 0,
    stationaryCharge: 50,
    rates: [
      {
        originCity: "JAIPUR",
        destinationCity: "MUMBAI",
        commodityId: "",
        commodityName: "All Commodities / General",
        rateBasis: "PER_KG",
        baseRate: 4.5,
        minChargeWeightKg: 100,
        minFreightAmount: 450,
        hamaliPerPkg: 10,
        doorDeliveryFixed: 200,
        transitDaysSla: 2,
        notes: "",
      },
    ],
    termsAndConditions:
      "1. Rates are inclusive of all highway tolls unless specified otherwise.\n2. Payment terms: 30 days from invoice submission.\n3. Detention charges apply beyond 24 hours of reporting.\n4. Subject to standard Carriage by Road Act 2007 regulations.",
  });

  // Edit Modal State
  const [editOpen, setEditOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);

  // View / Print Rate Sheet Modal State
  const [viewOpen, setViewOpen] = useState(false);
  const [viewContract, setViewContract] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (partyFilter !== "ALL") params.partyId = partyFilter;
      if (statusFilter !== "ALL") params.status = statusFilter;

      const res = await getRateContracts(params);
      setContracts(res.data || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load rate contracts");
    } finally {
      setLoading(false);
    }
  };

  const loadMasters = async () => {
    try {
      const [partyRes, commRes] = await Promise.all([
        getParties({ limit: 300 }),
        getCommodities({ limit: 100 }),
      ]);
      setParties(partyRes?.parties || []);
      setCommodities(commRes?.commodities || []);
    } catch (e) {
      console.error("Error loading master dropdowns:", e);
    }
  };

  useEffect(() => {
    loadMasters();
  }, []);

  useEffect(() => {
    loadData();
  }, [partyFilter, statusFilter]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Helper for Corridor dynamic rows in Create
  const handleAddCorridorRow = () => {
    setContractForm((prev) => ({
      ...prev,
      rates: [
        ...prev.rates,
        {
          originCity: "JAIPUR",
          destinationCity: "",
          commodityId: "",
          commodityName: "All Commodities / General",
          rateBasis: "PER_KG",
          baseRate: 0,
          minChargeWeightKg: 0,
          minFreightAmount: 0,
          hamaliPerPkg: 0,
          doorDeliveryFixed: 0,
          transitDaysSla: 2,
          notes: "",
        },
      ],
    }));
  };

  const handleRemoveCorridorRow = (index) => {
    setContractForm((prev) => ({
      ...prev,
      rates: prev.rates.filter((_, idx) => idx !== index),
    }));
  };

  const handleCorridorChange = (index, field, value) => {
    setContractForm((prev) => {
      const updated = [...prev.rates];
      updated[index] = { ...updated[index], [field]: value };
      if (field === "commodityId") {
        if (!value) {
          updated[index].commodityName = "All Commodities / General";
        } else {
          const c = commodities.find((item) => item._id === value);
          updated[index].commodityName = c ? c.name : "Custom Cargo";
        }
      }
      return { ...prev, rates: updated };
    });
  };

  // Helper for Corridor dynamic rows in Edit
  const handleEditAddCorridorRow = () => {
    setSelectedContract((prev) => ({
      ...prev,
      rates: [
        ...(prev.rates || []),
        {
          originCity: "JAIPUR",
          destinationCity: "",
          commodityId: "",
          commodityName: "All Commodities / General",
          rateBasis: "PER_KG",
          baseRate: 0,
          minChargeWeightKg: 0,
          minFreightAmount: 0,
          hamaliPerPkg: 0,
          doorDeliveryFixed: 0,
          transitDaysSla: 2,
          notes: "",
        },
      ],
    }));
  };

  const handleEditRemoveCorridorRow = (index) => {
    setSelectedContract((prev) => ({
      ...prev,
      rates: prev.rates.filter((_, idx) => idx !== index),
    }));
  };

  const handleEditCorridorChange = (index, field, value) => {
    setSelectedContract((prev) => {
      const updated = [...prev.rates];
      updated[index] = { ...updated[index], [field]: value };
      if (field === "commodityId") {
        if (!value) {
          updated[index].commodityName = "All Commodities / General";
        } else {
          const c = commodities.find((item) => item._id === value);
          updated[index].commodityName = c ? c.name : "Custom Cargo";
        }
      }
      return { ...prev, rates: updated };
    });
  };

  // Auto-fill title on party select
  const handlePartySelect = (partyId) => {
    const selected = parties.find((p) => p._id === partyId);
    setContractForm((prev) => ({
      ...prev,
      partyId,
      contractTitle: selected
        ? `${selected.name} - Freight Rate Agreement 2026-27`
        : prev.contractTitle,
      defaultPaymentMode: selected?.defaultPaymentMode || "TBB",
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!contractForm.partyId) {
      toast.error("Please select a Client / Party");
      return;
    }
    if (contractForm.rates.length === 0) {
      toast.error("Please add at least one corridor rate line");
      return;
    }
    for (const r of contractForm.rates) {
      if (!r.originCity || !r.destinationCity) {
        toast.error("Origin and Destination cities are required for all corridors");
        return;
      }
      if (Number(r.baseRate) <= 0) {
        toast.error(`Please enter a valid base rate for corridor ${r.originCity} -> ${r.destinationCity}`);
        return;
      }
    }

    try {
      setCreateSubmitting(true);
      await createRateContract(contractForm);
      toast.success("Rate Contract created successfully");
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create rate contract");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenEdit = (contract) => {
    setSelectedContract({
      ...contract,
      validFrom: contract.validFrom
        ? new Date(contract.validFrom).toISOString().split("T")[0]
        : "",
      validTo: contract.validTo
        ? new Date(contract.validTo).toISOString().split("T")[0]
        : "",
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedContract) return;

    try {
      setEditSubmitting(true);
      await updateRateContract(selectedContract._id, selectedContract);
      toast.success("Rate contract updated successfully");
      setEditOpen(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update contract");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async (contract) => {
    const nextStatus = contract.status === "ACTIVE" ? "TERMINATED" : "ACTIVE";
    const confirmMsg =
      contract.status === "ACTIVE"
        ? `Are you sure you want to deactivate contract ${contract.contractNumber}?`
        : `Re-activate contract ${contract.contractNumber}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await updateRateContract(contract._id, { status: nextStatus });
      toast.success(`Contract status updated to ${nextStatus}`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Status change failed");
    }
  };

  const handleOpenView = async (contract) => {
    try {
      const res = await getRateContractById(contract._id);
      setViewContract(res.data);
      setViewOpen(true);
    } catch (err) {
      toast.error("Failed to load contract details");
    }
  };

  // Render Table Columns
  const renderContractCol = (row) => (
    <div>
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          {row.contractNumber}
        </span>
        <span className="font-semibold text-sm text-slate-900">
          {row.contractTitle}
        </span>
      </div>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-[11px] text-slate-500">
          Payment: <strong className="text-slate-700">{row.defaultPaymentMode || "TBB"}</strong>
        </span>
        <span className="text-slate-300">•</span>
        <span className="text-[11px] text-slate-500">
          Created: {new Date(row.createdAt).toLocaleDateString("en-IN")}
        </span>
      </div>
    </div>
  );

  const renderPartyCol = (row) => {
    const p = row.partyId || {};
    return (
      <div>
        <div className="font-bold text-slate-900 flex items-center gap-1.5">
          <Building2 className="size-3.5 text-slate-500" />
          {p.name || "Unknown Client"}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {p.gstin && (
            <span className="font-mono text-[10px] text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
              GST: {p.gstin}
            </span>
          )}
          {p.phone && (
            <span className="font-mono text-[11px] text-blue-600">
              {p.phone}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderValidityCol = (row) => {
    const vFrom = row.validFrom ? new Date(row.validFrom) : null;
    const vTo = row.validTo ? new Date(row.validTo) : null;
    const now = new Date();
    const isExpired = vTo && vTo < now;
    const isExpiringSoon =
      vTo && vTo >= now && vTo.getTime() - now.getTime() < 30 * 86400000;

    return (
      <div className="text-xs">
        <div className="flex items-center gap-1 font-mono text-slate-700">
          <Calendar className="size-3 text-slate-400" />
          {vFrom ? vFrom.toLocaleDateString("en-IN") : "-"} →{" "}
          <span className="font-bold">{vTo ? vTo.toLocaleDateString("en-IN") : "-"}</span>
        </div>
        <div className="mt-1">
          {isExpired ? (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 border border-rose-200">
              Expired
            </span>
          ) : isExpiringSoon ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
              Expiring Soon
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
              Active Agreement
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderCorridorsCol = (row) => {
    const count = row.rates?.length || 0;
    const firstTwo = (row.rates || []).slice(0, 2);

    return (
      <div>
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
            {count} Corridors
          </span>
        </div>
        <div className="mt-1 space-y-0.5">
          {firstTwo.map((r, idx) => (
            <div key={idx} className="text-[11px] text-slate-600 flex items-center gap-1">
              <span className="font-semibold text-slate-800">
                {r.originCity} → {r.destinationCity}:
              </span>
              <span className="font-mono text-blue-700 font-bold">
                ₹{r.baseRate}
              </span>
              <span className="text-[10px] text-slate-400">/{r.rateBasis?.replace("PER_", "")}</span>
            </div>
          ))}
          {count > 2 && (
            <span className="text-[10px] text-slate-400 italic">
              +{count - 2} more corridors...
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderTermsCol = (row) => (
    <div className="text-xs space-y-1">
      <div className="flex items-center gap-1 text-slate-700">
        <Percent className="size-3 text-emerald-600" />
        <span>FSC: <strong>{row.fuelSurchargePercent || 0}%</strong></span>
      </div>
      <div className="text-[11px] text-slate-500">
        LR Bilty Fee: <strong>₹{row.stationaryCharge || 50}</strong>
      </div>
    </div>
  );

  const renderStatusCol = (row) => {
    const s = row.status || "ACTIVE";
    if (s === "ACTIVE") {
      return (
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
          <CheckCircle2 className="size-3" /> ACTIVE
        </span>
      );
    }
    if (s === "DRAFT") {
      return (
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 border border-slate-200 flex items-center gap-1 w-fit">
          DRAFT
        </span>
      );
    }
    return (
      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800 border border-rose-200 flex items-center gap-1 w-fit">
        <AlertCircle className="size-3" /> {s}
      </span>
    );
  };

  const renderActionsCol = (row) => (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleOpenView(row)}
        className="h-8 px-2 text-blue-600 hover:bg-blue-50 font-semibold"
        title="View & Print Official Rate Card"
      >
        <FileSpreadsheet className="size-3.5 mr-1" />
        Rate Card
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleOpenEdit(row)}
        className="h-8 w-8 p-0 text-slate-600 hover:bg-slate-100"
        title="Edit Contract & Corridors"
      >
        <Pencil className="size-3.5" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => handleToggleStatus(row)}
        className={`h-8 w-8 p-0 ${
          row.status === "ACTIVE"
            ? "text-rose-600 hover:bg-rose-50"
            : "text-emerald-600 hover:bg-emerald-50"
        }`}
        title={row.status === "ACTIVE" ? "Terminate Contract" : "Activate Contract"}
      >
        <Power className="size-3.5" />
      </Button>
    </div>
  );

  const columns = [
    {
      key: "contract",
      label: "Contract # & Title",
      header: "Contract # & Title",
      accessor: "contractNumber",
      render: renderContractCol,
      cell: renderContractCol,
    },
    {
      key: "party",
      label: "Corporate Client",
      header: "Corporate Client",
      accessor: "partyId",
      render: renderPartyCol,
      cell: renderPartyCol,
    },
    {
      key: "validity",
      label: "Validity Period",
      header: "Validity Period",
      accessor: "validFrom",
      render: renderValidityCol,
      cell: renderValidityCol,
    },
    {
      key: "corridors",
      label: "Corridors & Pricing",
      header: "Corridors & Pricing",
      accessor: "rates",
      render: renderCorridorsCol,
      cell: renderCorridorsCol,
    },
    {
      key: "terms",
      label: "FSC & Charges",
      header: "FSC & Charges",
      accessor: "fuelSurchargePercent",
      render: renderTermsCol,
      cell: renderTermsCol,
    },
    {
      key: "status",
      label: "Status",
      header: "Status",
      accessor: "status",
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
    <div className="space-y-6">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Contracts
            </span>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <FileSpreadsheet className="size-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 font-mono">
            {stats.totalContracts}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {stats.activeContracts} currently active agreements
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Contracted Corridors
            </span>
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <Truck className="size-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-indigo-700 font-mono">
            {stats.totalCorridors}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Freight routes with locked rates
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Active Clients
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <Building2 className="size-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-700 font-mono">
            {new Set(contracts.map((c) => c.partyId?._id)).size}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Corporate shippers with rate cards
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Expiring Soon (30d)
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <AlertCircle className="size-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-amber-600 font-mono">
            {stats.expiringSoon}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Contracts due for annual revision
          </p>
        </div>
      </div>

      {/* Toolbar & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Search contract #, title, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className="h-9 text-xs border rounded-md px-2.5 bg-white text-slate-700 border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[200px]"
          >
            <option value="ALL">All Clients / Parties</option>
            {parties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            {["ALL", "ACTIVE", "EXPIRED", "DRAFT"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                  statusFilter === st
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/quotations">
            <Button
              variant="outline"
              className="border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs h-9 px-3 flex items-center gap-1.5 shadow-xs"
              title="Customer Freight Quotations & Tender Proposals (Blueprint Section 13)"
            >
              <FileSpreadsheet className="size-4 text-blue-600" />
              Quotations &amp; Tenders
            </Button>
          </Link>

          <Button
            onClick={() => setCreateOpen(true)}
            className="bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs h-9 px-4 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="size-4" /> New Rate Contract
          </Button>
        </div>
      </div>

      {/* Master Data Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <DataTable
          columns={columns}
          data={contracts}
          loading={loading}
          emptyMessage="No rate contracts found. Click '+ New Rate Contract' to add client freight matrix."
        />
      </div>

      {/* ================= MODAL 1: CREATE RATE CONTRACT ================= */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <FileSpreadsheet className="size-5 text-orange-500" />
              Create Client Rate Contract & Price Matrix
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-5">
            {/* Contract Header Block */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Building2 className="size-3.5 text-blue-600" /> Contract Details
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-semibold">Select Client / Billing Party *</Label>
                  <select
                    value={contractForm.partyId}
                    onChange={(e) => handlePartySelect(e.target.value)}
                    required
                    className="w-full mt-1 h-9 text-xs border rounded-md px-2.5 bg-white border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">-- Choose Party --</option>
                    {parties.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} {p.gstin ? `(${p.gstin})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-semibold">Contract Agreement Title *</Label>
                  <Input
                    value={contractForm.contractTitle}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, contractTitle: e.target.value })
                    }
                    placeholder="e.g. Tata Steel Annual Rate Card FY26-27"
                    required
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs font-semibold">Valid From *</Label>
                  <Input
                    type="date"
                    value={contractForm.validFrom}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, validFrom: e.target.value })
                    }
                    required
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Valid To *</Label>
                  <Input
                    type="date"
                    value={contractForm.validTo}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, validTo: e.target.value })
                    }
                    required
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">Fuel Surcharge (FSC %)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    value={contractForm.fuelSurchargePercent}
                    onChange={(e) =>
                      setContractForm({
                        ...contractForm,
                        fuelSurchargePercent: e.target.value,
                      })
                    }
                    placeholder="0"
                    className="mt-1 h-9 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-semibold">LR Bilty Fee (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={contractForm.stationaryCharge}
                    onChange={(e) =>
                      setContractForm({
                        ...contractForm,
                        stationaryCharge: e.target.value,
                      })
                    }
                    placeholder="50"
                    className="mt-1 h-9 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Dynamic Corridor Rates Matrix Block */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Truck className="size-4 text-orange-500" /> Corridors & Pricing Matrix
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Define freight rates, minimum weights, and extra charges per corridor
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddCorridorRow}
                  className="text-xs font-semibold text-blue-600 border-blue-200 hover:bg-blue-50"
                >
                  <Plus className="size-3.5 mr-1" /> Add Corridor
                </Button>
              </div>

              <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                {contractForm.rates.map((rateLine, index) => (
                  <div
                    key={index}
                    className="p-3.5 rounded-lg border border-slate-200 bg-white hover:border-blue-300 transition-all space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b pb-2">
                      <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-blue-600" /> Corridor #{index + 1}
                      </span>
                      {contractForm.rates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCorridorRow(index)}
                          className="text-rose-500 hover:text-rose-700 text-xs flex items-center gap-1"
                        >
                          <Trash2 className="size-3.5" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      <div>
                        <Label className="text-[11px] font-semibold">Origin City *</Label>
                        <Input
                          value={rateLine.originCity}
                          onChange={(e) =>
                            handleCorridorChange(index, "originCity", e.target.value.toUpperCase())
                          }
                          placeholder="e.g. JAIPUR"
                          required
                          className="mt-1 h-8 text-xs font-mono uppercase"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] font-semibold">Destination City *</Label>
                        <Input
                          value={rateLine.destinationCity}
                          onChange={(e) =>
                            handleCorridorChange(
                              index,
                              "destinationCity",
                              e.target.value.toUpperCase()
                            )
                          }
                          placeholder="e.g. MUMBAI"
                          required
                          className="mt-1 h-8 text-xs font-mono uppercase"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] font-semibold">Rate Basis *</Label>
                        <select
                          value={rateLine.rateBasis}
                          onChange={(e) =>
                            handleCorridorChange(index, "rateBasis", e.target.value)
                          }
                          className="w-full mt-1 h-8 text-xs border rounded-md px-2 bg-white border-slate-300"
                        >
                          <option value="PER_KG">Per Kg (₹/Kg)</option>
                          <option value="PER_QUINTAL">Per Quintal (₹/Qtl)</option>
                          <option value="PER_TON">Per Ton (₹/MT)</option>
                          <option value="PER_PACKAGE">Per Package / Box</option>
                          <option value="FTL_FIXED">FTL Full Truck Fixed</option>
                        </select>
                      </div>
                      <div>
                        <Label className="text-[11px] font-semibold">
                          Base Rate (₹) *
                        </Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0.1"
                          value={rateLine.baseRate}
                          onChange={(e) =>
                            handleCorridorChange(index, "baseRate", e.target.value)
                          }
                          placeholder="0.00"
                          required
                          className="mt-1 h-8 text-xs font-mono font-bold text-blue-700"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      <div>
                        <Label className="text-[11px] text-slate-600">Min Charge Weight (Kg)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rateLine.minChargeWeightKg}
                          onChange={(e) =>
                            handleCorridorChange(index, "minChargeWeightKg", e.target.value)
                          }
                          placeholder="e.g. 100"
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-600">Min Freight Amount (₹)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rateLine.minFreightAmount}
                          onChange={(e) =>
                            handleCorridorChange(index, "minFreightAmount", e.target.value)
                          }
                          placeholder="e.g. 500"
                          className="mt-1 h-8 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-600">Hamali / Pkg (₹)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rateLine.hamaliPerPkg}
                          onChange={(e) =>
                            handleCorridorChange(index, "hamaliPerPkg", e.target.value)
                          }
                          placeholder="10"
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                      <div>
                        <Label className="text-[11px] text-slate-600">Door Delivery (₹)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rateLine.doorDeliveryFixed}
                          onChange={(e) =>
                            handleCorridorChange(index, "doorDeliveryFixed", e.target.value)
                          }
                          placeholder="200"
                          className="mt-1 h-8 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Terms and Notes */}
            <div>
              <Label className="text-xs font-semibold">Contract Terms & SLA Conditions</Label>
              <textarea
                rows={3}
                value={contractForm.termsAndConditions}
                onChange={(e) =>
                  setContractForm({
                    ...contractForm,
                    termsAndConditions: e.target.value,
                  })
                }
                className="w-full mt-1 text-xs border rounded-md p-2 bg-white border-slate-300 font-sans"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="h-9 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSubmitting}
                className="bg-orange-500 hover:bg-orange-600 text-white font-semibold h-9 text-xs px-5"
              >
                {createSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 mr-1.5 animate-spin" /> Saving...
                  </>
                ) : (
                  "Create Rate Contract"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 2: EDIT RATE CONTRACT ================= */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Pencil className="size-5 text-blue-600" />
              Edit Rate Contract: {selectedContract?.contractNumber}
            </DialogTitle>
          </DialogHeader>

          {selectedContract && (
            <form onSubmit={handleEditSubmit} className="space-y-5">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold">Client Name</Label>
                    <Input
                      disabled
                      value={selectedContract.partyId?.name || "Client"}
                      className="mt-1 h-9 text-xs bg-slate-100 font-bold"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Contract Agreement Title *</Label>
                    <Input
                      value={selectedContract.contractTitle}
                      onChange={(e) =>
                        setSelectedContract({
                          ...selectedContract,
                          contractTitle: e.target.value,
                        })
                      }
                      required
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-xs font-semibold">Valid From *</Label>
                    <Input
                      type="date"
                      value={selectedContract.validFrom}
                      onChange={(e) =>
                        setSelectedContract({
                          ...selectedContract,
                          validFrom: e.target.value,
                        })
                      }
                      required
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Valid To *</Label>
                    <Input
                      type="date"
                      value={selectedContract.validTo}
                      onChange={(e) =>
                        setSelectedContract({
                          ...selectedContract,
                          validTo: e.target.value,
                        })
                      }
                      required
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">Fuel Surcharge (FSC %)</Label>
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      value={selectedContract.fuelSurchargePercent}
                      onChange={(e) =>
                        setSelectedContract({
                          ...selectedContract,
                          fuelSurchargePercent: e.target.value,
                        })
                      }
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold">LR Bilty Fee (₹)</Label>
                    <Input
                      type="number"
                      min="0"
                      value={selectedContract.stationaryCharge}
                      onChange={(e) =>
                        setSelectedContract({
                          ...selectedContract,
                          stationaryCharge: e.target.value,
                        })
                      }
                      className="mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Corridor lines in Edit */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Truck className="size-4 text-blue-600" /> Corridors & Pricing Matrix
                  </h4>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleEditAddCorridorRow}
                    className="text-xs font-semibold text-blue-600 border-blue-200 hover:bg-blue-50"
                  >
                    <Plus className="size-3.5 mr-1" /> Add Corridor
                  </Button>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {(selectedContract.rates || []).map((rateLine, index) => (
                    <div
                      key={index}
                      className="p-3.5 rounded-lg border border-slate-200 bg-white hover:border-blue-300 transition-all space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between border-b pb-2">
                        <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-blue-600" /> Corridor #{index + 1}
                        </span>
                        {(selectedContract.rates || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleEditRemoveCorridorRow(index)}
                            className="text-rose-500 hover:text-rose-700 text-xs flex items-center gap-1"
                          >
                            <Trash2 className="size-3.5" /> Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                        <div>
                          <Label className="text-[11px] font-semibold">Origin City *</Label>
                          <Input
                            value={rateLine.originCity}
                            onChange={(e) =>
                              handleEditCorridorChange(
                                index,
                                "originCity",
                                e.target.value.toUpperCase()
                              )
                            }
                            required
                            className="mt-1 h-8 text-xs font-mono uppercase"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold">Destination City *</Label>
                          <Input
                            value={rateLine.destinationCity}
                            onChange={(e) =>
                              handleEditCorridorChange(
                                index,
                                "destinationCity",
                                e.target.value.toUpperCase()
                              )
                            }
                            required
                            className="mt-1 h-8 text-xs font-mono uppercase"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold">Rate Basis *</Label>
                          <select
                            value={rateLine.rateBasis}
                            onChange={(e) =>
                              handleEditCorridorChange(index, "rateBasis", e.target.value)
                            }
                            className="w-full mt-1 h-8 text-xs border rounded-md px-2 bg-white border-slate-300"
                          >
                            <option value="PER_KG">Per Kg (₹/Kg)</option>
                            <option value="PER_QUINTAL">Per Quintal (₹/Qtl)</option>
                            <option value="PER_TON">Per Ton (₹/MT)</option>
                            <option value="PER_PACKAGE">Per Package / Box</option>
                            <option value="FTL_FIXED">FTL Full Truck Fixed</option>
                          </select>
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold">Base Rate (₹) *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={rateLine.baseRate}
                            onChange={(e) =>
                              handleEditCorridorChange(index, "baseRate", e.target.value)
                            }
                            required
                            className="mt-1 h-8 text-xs font-mono font-bold text-blue-700"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                        <div>
                          <Label className="text-[11px] text-slate-600">Min Charge Weight (Kg)</Label>
                          <Input
                            type="number"
                            value={rateLine.minChargeWeightKg}
                            onChange={(e) =>
                              handleEditCorridorChange(
                                index,
                                "minChargeWeightKg",
                                e.target.value
                              )
                            }
                            className="mt-1 h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-slate-600">Min Freight Amount (₹)</Label>
                          <Input
                            type="number"
                            value={rateLine.minFreightAmount}
                            onChange={(e) =>
                              handleEditCorridorChange(
                                index,
                                "minFreightAmount",
                                e.target.value
                              )
                            }
                            className="mt-1 h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-slate-600">Hamali / Pkg (₹)</Label>
                          <Input
                            type="number"
                            value={rateLine.hamaliPerPkg}
                            onChange={(e) =>
                              handleEditCorridorChange(index, "hamaliPerPkg", e.target.value)
                            }
                            className="mt-1 h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-slate-600">Door Delivery (₹)</Label>
                          <Input
                            type="number"
                            value={rateLine.doorDeliveryFixed}
                            onChange={(e) =>
                              handleEditCorridorChange(
                                index,
                                "doorDeliveryFixed",
                                e.target.value
                              )
                            }
                            className="mt-1 h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Terms */}
              <div>
                <Label className="text-xs font-semibold">Contract Terms</Label>
                <textarea
                  rows={3}
                  value={selectedContract.termsAndConditions}
                  onChange={(e) =>
                    setSelectedContract({
                      ...selectedContract,
                      termsAndConditions: e.target.value,
                    })
                  }
                  className="w-full mt-1 text-xs border rounded-md p-2 bg-white border-slate-300 font-sans"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditOpen(false)}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={editSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold h-9 text-xs px-5"
                >
                  {editSubmitting ? (
                    <>
                      <Loader2 className="size-3.5 mr-1.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 3: OFFICIAL RATE CARD & MATRIX PRINT VIEW ================= */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-6">
          {viewContract && (
            <div>
              {/* Action Bar */}
              <div className="flex items-center justify-between pb-4 border-b">
                <div>
                  <h3 className="font-bold text-slate-800 text-base">
                    Client Freight Rate Card
                  </h3>
                  <span className="font-mono text-xs text-blue-600 font-bold">
                    {viewContract.contractNumber}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      downloadElementAsPdf(
                        "printable-rate-contract-container",
                        `RateCard-${viewContract.contractNumber || "Contract"}`
                      )
                    }
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-8"
                  >
                    <Download className="size-3.5 mr-1.5" /> Download PDF (A4)
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.print()}
                    className="font-semibold text-xs h-8"
                  >
                    <Printer className="size-3.5 mr-1.5" /> Print Rate Sheet
                  </Button>
                </div>
              </div>

              {/* Printable Rate Sheet */}
              <div id="printable-rate-contract-container" className="mt-4 overflow-hidden bg-white border border-slate-200 rounded-2xl text-slate-800 shadow-sm print:shadow-none">
                {/* Dark-Navy Official Header */}
                <div className="bg-[#0f1d40] px-6 py-5 text-white flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                      Fleet Freight Transporters &amp; Supply Chain Rate Agreement
                    </p>
                    <h2 className="mt-1 text-xl font-black uppercase tracking-tight text-white">
                      {user?.companyId?.name || user?.companyName || "Transport Carrier"}
                    </h2>
                    <p className="text-[11px] text-slate-300 font-mono mt-1">
                      GSTIN: {user?.companyId?.gstin || "N/A"} • PAN: {user?.companyId?.pan || "N/A"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-block bg-amber-400/20 text-amber-200 border border-amber-300/30 px-3 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider">
                      Official Rate Contract
                    </div>
                    <div className="font-mono text-sm text-white font-black mt-2">
                      {viewContract.contractNumber}
                    </div>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                {/* Client & Contract Summary Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50/90 p-4 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Client / Billing Party
                    </span>
                    <div className="font-bold text-slate-900 text-sm mt-0.5">
                      {viewContract.partyId?.name}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                      GSTIN: {viewContract.partyId?.gstin || "N/A"} • PAN:{" "}
                      {viewContract.partyId?.pan || "N/A"}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Phone: {viewContract.partyId?.phone}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Contract Period &amp; Payment Terms
                    </span>
                    <div className="font-semibold text-slate-800 mt-0.5">
                      Validity:{" "}
                      <span className="font-mono text-blue-700">
                        {new Date(viewContract.validFrom).toLocaleDateString("en-IN")}
                      </span>{" "}
                      to{" "}
                      <span className="font-mono text-blue-700">
                        {new Date(viewContract.validTo).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Default Billing: <strong>{viewContract.defaultPaymentMode}</strong> (30
                      Days Credit)
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Fuel Surcharge: <strong>{viewContract.fuelSurchargePercent}% FSC</strong> •
                      LR Bilty Charge: <strong>₹{viewContract.stationaryCharge}</strong>
                    </div>
                  </div>
                </div>

                {/* Price Matrix Table */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                    <Scale className="size-4 text-orange-500" /> Agreed Freight Corridors &amp; Rate Matrix
                  </h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#0f1d40] text-slate-100 font-bold uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="p-2.5">#</th>
                          <th className="p-2.5">Origin City</th>
                          <th className="p-2.5">Destination City</th>
                          <th className="p-2.5">Commodity / Cargo</th>
                          <th className="p-2.5">Rate Basis</th>
                          <th className="p-2.5 text-right">Agreed Rate</th>
                          <th className="p-2.5 text-right">Min Wt (Kg)</th>
                          <th className="p-2.5 text-right">Hamali / Pkg</th>
                          <th className="p-2.5 text-center">SLA Days</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(viewContract.rates || []).map((r, idx) => (
                          <tr key={idx} className="even:bg-slate-50/70">
                            <td className="p-2.5 font-mono text-slate-400">{idx + 1}</td>
                            <td className="p-2.5 font-bold text-slate-900">{r.originCity}</td>
                            <td className="p-2.5 font-bold text-slate-900">{r.destinationCity}</td>
                            <td className="p-2.5 text-slate-600">{r.commodityName}</td>
                            <td className="p-2.5 font-mono text-slate-700">
                              {r.rateBasis?.replace("PER_", "")}
                            </td>
                            <td className="p-2.5 text-right font-mono font-black text-blue-700">
                              ₹{Number(r.baseRate).toFixed(2)}
                            </td>
                            <td className="p-2.5 text-right font-mono text-slate-700">
                              {r.minChargeWeightKg || "-"}
                            </td>
                            <td className="p-2.5 text-right font-mono text-slate-700">
                              ₹{r.hamaliPerPkg || 0}
                            </td>
                            <td className="p-2.5 text-center font-mono font-bold text-slate-800">
                              {r.transitDaysSla || 2}d
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="bg-slate-50 p-3 rounded border border-slate-200 text-[11px] text-slate-600 whitespace-pre-line">
                  <strong className="text-slate-800 block mb-1">
                    Contractual Terms & SLA Conditions:
                  </strong>
                  {viewContract.termsAndConditions}
                </div>

                {/* Dual Signature Block */}
                <div className="grid grid-cols-2 gap-8 pt-8">
                  <div className="text-center border-t border-slate-300 pt-2">
                    <p className="font-bold text-xs text-slate-900">
                      For {user?.companyId?.name || user?.companyName || "Transport Carrier"}
                    </p>
                    <span className="text-[10px] text-slate-400 block mt-6">
                      (Authorized Transport Signatory &amp; Seal)
                    </span>
                  </div>
                  <div className="text-center border-t border-slate-300 pt-2">
                    <p className="font-bold text-xs text-slate-900">
                      For {viewContract.partyId?.name}
                    </p>
                    <span className="text-[10px] text-slate-400 block mt-6">
                      (Accepted &amp; Confirmed by Client)
                    </span>
                  </div>
                </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

