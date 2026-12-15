"use client";

import { useState, useEffect } from "react";
import {
  CreditCard,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Zap,
  MapPin,
  ExternalLink,
  Plus,
  Coins,
  Receipt,
  FileSpreadsheet,
  Building2,
  Truck,
  Clock,
  Radio,
  Eye,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import {
  getFastagTransactions,
  getFastagSummary,
  syncNetcFastagTolls,
  simulateTollCrossing,
  rechargeFastagWallet,
} from "@/service/fastag.service";

export function FastagTollRadarTab({ fleetVehicles = [] }) {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalTollThisMonth: 0,
    monthlyPassages: 0,
    totalFleetWalletBalance: 0,
    activeTagsCount: 0,
    lowBalanceTagsCount: 0,
    autoAllocatedCount: 0,
    totalTransactions: 0,
    availablePlazas: [],
  });

  // Filter States
  const [search, setSearch] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("ALL");
  const [allocationFilter, setAllocationFilter] = useState("ALL");
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  // Modal States
  const [simulateModalOpen, setSimulateModalOpen] = useState(false);
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [viewReceiptModal, setViewReceiptModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Simulate Form State
  const [simulateForm, setSimulateForm] = useState({
    vehicleNumber: "",
    tollPlazaName: "Manoharpur Toll Plaza",
    tollAmount: 385,
    highwayCode: "NH-48",
    laneCode: "FASTAG_ETC_LANE_02",
  });

  // Recharge Form State
  const [rechargeForm, setRechargeForm] = useState({
    vehicleNumber: "",
    amount: 5000,
    paymentMode: "BANK_TRANSFER",
    referenceNumber: "",
  });

  const fetchData = async (page = 1) => {
    try {
      setLoading(true);
      const [sumRes, txRes] = await Promise.all([
        getFastagSummary(),
        getFastagTransactions({
          page,
          limit: pagination.limit,
          search,
          vehicleNumber: vehicleFilter,
          allocationStatus: allocationFilter,
        }),
      ]);

      if (sumRes?.summary) setSummary(sumRes.summary);
      if (txRes?.data) {
        setTransactions(txRes.data);
        if (txRes.pagination) setPagination(txRes.pagination);
      }
    } catch (err) {
      console.error("Failed to load FASTag data:", err);
      toast.error(err?.response?.data?.message || "Failed to load FASTag toll data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData(1);
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [vehicleFilter, allocationFilter, search]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchData(1);
  };

  const handleSyncNetc = async () => {
    try {
      setSyncing(true);
      const res = await syncNetcFastagTolls();
      toast.success(res?.message || "NETC FASTag gateway sync completed successfully!");
      fetchData(pagination.page);
    } catch (err) {
      toast.error(err?.response?.data?.message || "FASTag gateway sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handlePlazaChange = (e) => {
    const plazaName = e.target.value;
    const plaza = summary.availablePlazas?.find((p) => p.name === plazaName);
    setSimulateForm((prev) => ({
      ...prev,
      tollPlazaName: plazaName,
      tollAmount: plaza ? plaza.standardAmount : prev.tollAmount,
      highwayCode: plaza ? plaza.highway.split(" ")[0] : "NH-48",
    }));
  };

  const handleSimulateSubmit = async (e) => {
    e.preventDefault();
    if (!simulateForm.vehicleNumber) {
      toast.error("Please select a vehicle");
      return;
    }
    try {
      setSubmitting(true);
      const res = await simulateTollCrossing(simulateForm);
      toast.success(res.message || "Toll crossing recorded successfully!");
      setSimulateModalOpen(false);
      fetchData(1);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Simulation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRechargeSubmit = async (e) => {
    e.preventDefault();
    if (!rechargeForm.vehicleNumber) {
      toast.error("Please select a vehicle");
      return;
    }
    try {
      setSubmitting(true);
      const res = await rechargeFastagWallet(rechargeForm);
      toast.success(res.message || "FASTag wallet recharged successfully!");
      setRechargeModalOpen(false);
      fetchData(pagination.page);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Recharge failed");
    } finally {
      setSubmitting(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    if (!transactions.length) {
      toast.info("No transactions to export");
      return;
    }
    const headers = [
      "Date Time",
      "Vehicle Number",
      "Toll Plaza",
      "Highway",
      "Lane",
      "Toll Amount (INR)",
      "Bank Ref Number",
      "Trip Number",
      "Allocation Status",
    ];
    const rows = transactions.map((t) => [
      new Date(t.transactionDateTime).toLocaleString("en-IN"),
      t.vehicleNumber,
      `"${t.tollPlazaName}"`,
      t.highwayCode,
      t.laneCode,
      t.tollAmount,
      t.bankRefNumber,
      t.tripNumber || "N/A",
      t.allocationStatus,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `FASTag_Tolls_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Toll This Month */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total FASTag Tolls (This Month)
            </span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <CreditCard className="size-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{summary.totalTollThisMonth?.toLocaleString("en-IN")}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="size-3.5 text-slate-400" />
            <span>{summary.monthlyPassages || 0} Electronic passages verified</span>
          </div>
        </div>

        {/* Fleet Wallet Balance */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Fleet FASTag Wallet Balance
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Coins className="size-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 tracking-tight">
            ₹{summary.totalFleetWalletBalance?.toLocaleString("en-IN")}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="size-3.5 text-emerald-500" />
            <span>Auto-linked with Bank NETC Gateways</span>
          </div>
        </div>

        {/* Active Tags */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active NETC RFID Tags
            </span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Radio className="size-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-indigo-900 tracking-tight">
            {summary.activeTagsCount || 0} <span className="text-sm font-medium text-slate-400">Trucks</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            {summary.lowBalanceTagsCount > 0 ? (
              <span className="text-amber-600 font-semibold flex items-center gap-1">
                <AlertTriangle className="size-3.5" />
                {summary.lowBalanceTagsCount} Low Balance Alert (&lt; ₹1,000)
              </span>
            ) : (
              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="size-3.5" />
                All Tag Wallets Healthy
              </span>
            )}
          </div>
        </div>

        {/* Cash Leakage Protection */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cash Leakage Protection
            </span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Zap className="size-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-700 tracking-tight">
            100% Verified
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="size-3.5 text-amber-600" />
            <span>{summary.autoAllocatedCount || 0} Auto-Allocated to Trip Expenses</span>
          </div>
        </div>
      </div>

      {/* Action Bar & Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="size-5 text-blue-600" />
              NPCI NETC Electronic Toll Radar
            </h2>
            <p className="text-xs text-slate-500">
              Real-time NHAI FASTag toll plaza deductions automatically reconciled and allocated to active trip expense sheets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncNetc}
              disabled={syncing}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing NETC Gateway..." : "Sync NETC FASTag (Live)"}
            </button>

            <button
              type="button"
              onClick={() => {
                setSimulateForm({
                  vehicleNumber: fleetVehicles[0]?.vehicleNumber || "RJ14-GB-2662",
                  tollPlazaName: "Manoharpur Toll Plaza",
                  tollAmount: 385,
                  highwayCode: "NH-48",
                  laneCode: "FASTAG_ETC_LANE_02",
                });
                setSimulateModalOpen(true);
              }}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition"
            >
              <Plus className="size-3.5" />
              Simulate Toll Crossing
            </button>

            <button
              type="button"
              onClick={() => {
                setRechargeForm({
                  vehicleNumber: fleetVehicles[0]?.vehicleNumber || "RJ14-GB-2662",
                  amount: 5000,
                  paymentMode: "BANK_TRANSFER",
                  referenceNumber: "",
                });
                setRechargeModalOpen(true);
              }}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition"
            >
              <Coins className="size-3.5 text-amber-600" />
              Recharge Wallet
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition"
            >
              <FileSpreadsheet className="size-3.5 text-emerald-600" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <form onSubmit={handleSearchSubmit} className="sm:col-span-2 relative">
            <Search className="size-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Vehicle Number, Toll Plaza, Bank Ref #, or Trip ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </form>

          <div>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
            >
              <option value="ALL">All Fleet Trucks</option>
              {fleetVehicles.map((v) => (
                <option key={v._id || v.vehicleNumber} value={v.vehicleNumber}>
                  {v.vehicleNumber} ({v.driverName || "Driver Assigned"})
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={allocationFilter}
              onChange={(e) => setAllocationFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
            >
              <option value="ALL">All Reconciled Status</option>
              <option value="AUTO_ALLOCATED">Auto-Allocated to Trip</option>
              <option value="UNALLOCATED">Unallocated Passages</option>
            </select>
          </div>
        </div>
      </div>

      {/* Primary Orange Header DataTable */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-primary text-primary-foreground font-semibold">
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Vehicle & Tag ID</th>
                <th className="py-3 px-4">Toll Plaza & Highway Corridor</th>
                <th className="py-3 px-4">Lane Code</th>
                <th className="py-3 px-4 text-right">Toll Deducted (₹)</th>
                <th className="py-3 px-4">NPCI / Bank Ref #</th>
                <th className="py-3 px-4">Trip # Allocation</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <RefreshCw className="size-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Fetching live NETC FASTag transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    <CreditCard className="size-8 mx-auto mb-2 text-slate-300" />
                    No FASTag toll transactions found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx._id} className="hover:bg-slate-50/80 transition group">
                    {/* Date Time */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {new Date(tx.transactionDateTime).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {new Date(tx.transactionDateTime).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </div>
                    </td>

                    {/* Vehicle & Tag ID */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-black text-slate-900 tracking-wide font-mono flex items-center gap-1.5">
                        <Truck className="size-3.5 text-blue-600" />
                        {tx.vehicleNumber}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-[150px]">
                        Tag: {tx.tagId || "N/A"}
                      </div>
                    </td>

                    {/* Toll Plaza & Highway */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-800 flex items-center gap-1">
                        <MapPin className="size-3 text-rose-500" />
                        {tx.tollPlazaName}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <span className="font-semibold text-slate-600">{tx.highwayCode || "NH-48"}</span>
                        <span>• {tx.bankName}</span>
                      </div>
                    </td>

                    {/* Lane Code */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {tx.laneCode || "ETC_LANE"}
                      </span>
                    </td>

                    {/* Toll Deducted */}
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="font-black text-slate-900 text-sm">
                        ₹{tx.tollAmount?.toLocaleString("en-IN")}
                      </div>
                      <div className="text-[10px] text-emerald-600 font-medium">
                        Bal: ₹{tx.walletBalanceAfter?.toLocaleString("en-IN")}
                      </div>
                    </td>

                    {/* NPCI Bank Ref # */}
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      {tx.bankRefNumber}
                    </td>

                    {/* Trip # Allocation */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {tx.tripNumber ? (
                        <div className="flex items-center gap-1 text-blue-700 font-bold font-mono">
                          <span>{tx.tripNumber}</span>
                          <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1 rounded">
                            Trip
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No Active Trip</span>
                      )}
                    </td>

                    {/* Allocation Status */}
                    <td className="py-3 px-4 whitespace-nowrap text-center">
                      {tx.allocationStatus === "AUTO_ALLOCATED" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="size-3 text-emerald-600" />
                          Auto-Allocated
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                          Unallocated
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => setViewReceiptModal(tx)}
                        title="View Official NETC Toll Slip"
                        className="p-1.5 hover:bg-blue-50 text-slate-500 hover:text-blue-700 rounded transition inline-flex items-center gap-1 text-xs font-semibold"
                      >
                        <Receipt className="size-4 text-blue-600" />
                        <span className="hidden sm:inline">Slip</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500">
          <div>
            Showing{" "}
            <span className="font-semibold text-slate-800">
              {transactions.length ? (pagination.page - 1) * pagination.limit + 1 : 0}
            </span>{" "}
            to{" "}
            <span className="font-semibold text-slate-800">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{" "}
            of <span className="font-semibold text-slate-800">{pagination.total}</span> passages
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => fetchData(pagination.page - 1)}
              className="px-2.5 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-40 font-medium"
            >
              Previous
            </button>
            <span className="px-2 font-mono font-bold text-slate-700">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => fetchData(pagination.page + 1)}
              className="px-2.5 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-40 font-medium"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* MODAL 1: SIMULATE TOLL CROSSING */}
      {simulateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <CreditCard className="size-5" />
                  Simulate FASTag Toll Plaza Crossing
                </h3>
                <p className="text-xs text-emerald-100">
                  Instantly triggers NETC electronic toll passage & auto-allocates to running trip.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimulateModalOpen(false)}
                className="text-emerald-100 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSimulateSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Target Fleet Truck <span className="text-rose-500">*</span>
                </label>
                <select
                  value={simulateForm.vehicleNumber}
                  onChange={(e) => setSimulateForm({ ...simulateForm, vehicleNumber: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                >
                  <option value="">-- Choose Truck --</option>
                  {fleetVehicles.map((v) => (
                    <option key={v._id || v.vehicleNumber} value={v.vehicleNumber}>
                      {v.vehicleNumber} ({v.driverName || "Driver Assigned"} • {v.vehicleType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Highway Toll Plaza <span className="text-rose-500">*</span>
                </label>
                <select
                  value={simulateForm.tollPlazaName}
                  onChange={handlePlazaChange}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white"
                >
                  {summary.availablePlazas?.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.highway} • ₹{p.standardAmount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Toll Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={simulateForm.tollAmount}
                    onChange={(e) => setSimulateForm({ ...simulateForm, tollAmount: Number(e.target.value) })}
                    required
                    min={1}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ETC Lane Code
                  </label>
                  <select
                    value={simulateForm.laneCode}
                    onChange={(e) => setSimulateForm({ ...simulateForm, laneCode: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 bg-white font-mono"
                  >
                    <option value="FASTAG_ETC_LANE_01">LANE 01 (ETC Express)</option>
                    <option value="FASTAG_ETC_LANE_02">LANE 02 (Commercial Heavy)</option>
                    <option value="FASTAG_ETC_LANE_03">LANE 03 (Multi-Axle)</option>
                    <option value="FASTAG_ETC_LANE_04">LANE 04 (Dedicated FASTag)</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-emerald-50/60 border border-emerald-200/60 rounded-xl text-xs space-y-1">
                <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-emerald-600" />
                  Auto-Settlement Intelligence:
                </div>
                <div className="text-emerald-700 text-[11px]">
                  If the truck is on an active trip (e.g. dispatched on NH-48), this toll deduction will automatically be debited from the FASTag wallet and appended to the driver's trip expense sheet.
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSimulateModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Processing..." : "Trigger Toll Crossing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: RECHARGE FASTAG WALLET */}
      {rechargeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <Coins className="size-5" />
                  Recharge Fleet FASTag Wallet
                </h3>
                <p className="text-xs text-blue-100">
                  Instant balance top-up via Bank NETC Payment Gateway
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRechargeModalOpen(false)}
                className="text-blue-100 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRechargeSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Select Fleet Vehicle <span className="text-rose-500">*</span>
                </label>
                <select
                  value={rechargeForm.vehicleNumber}
                  onChange={(e) => setRechargeForm({ ...rechargeForm, vehicleNumber: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="">-- Choose Truck --</option>
                  {fleetVehicles.map((v) => (
                    <option key={v._id || v.vehicleNumber} value={v.vehicleNumber}>
                      {v.vehicleNumber} ({v.driverName || "Driver Assigned"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Recharge Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[1000, 2000, 5000, 10000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setRechargeForm({ ...rechargeForm, amount: amt })}
                      className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                        rechargeForm.amount === amt
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      ₹{amt.toLocaleString("en-IN")}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  value={rechargeForm.amount}
                  onChange={(e) => setRechargeForm({ ...rechargeForm, amount: Number(e.target.value) })}
                  required
                  min={100}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={rechargeForm.paymentMode}
                  onChange={(e) => setRechargeForm({ ...rechargeForm, paymentMode: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                >
                  <option value="BANK_TRANSFER">Corporate NetBanking (NEFT/RTGS)</option>
                  <option value="UPI">Corporate UPI / BharatPe</option>
                  <option value="PETRO_CARD">Fuel &amp; FASTag Wallet Card</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRechargeModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Processing..." : "Complete Top-up"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: VIEW OFFICIAL NETC TOLL RECEIPT */}
      {viewReceiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full border border-slate-200 overflow-hidden font-mono">
            {/* Header */}
            <div className="bg-slate-900 text-white p-4 text-center">
              <div className="text-xs uppercase tracking-widest text-slate-400">National Highways Authority of India</div>
              <div className="text-sm font-black tracking-wider text-amber-400 mt-0.5">NPCI • NETC FASTag</div>
              <div className="text-[11px] text-slate-300 mt-1 font-bold">{viewReceiptModal.tollPlazaName}</div>
            </div>

            {/* Receipt Body */}
            <div className="p-5 space-y-3 text-xs bg-slate-50/60">
              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Transaction Date:</span>
                <span className="font-bold text-slate-900">
                  {new Date(viewReceiptModal.transactionDateTime).toLocaleString("en-IN")}
                </span>
              </div>

              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Vehicle Number:</span>
                <span className="font-black text-slate-900">{viewReceiptModal.vehicleNumber}</span>
              </div>

              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Tag ID:</span>
                <span className="font-bold text-slate-800 text-[11px]">{viewReceiptModal.tagId}</span>
              </div>

              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Highway &amp; Lane:</span>
                <span className="font-bold text-slate-800">
                  {viewReceiptModal.highwayCode} • {viewReceiptModal.laneCode}
                </span>
              </div>

              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Bank Ref (UTR):</span>
                <span className="font-bold text-blue-700 text-[11px]">{viewReceiptModal.bankRefNumber}</span>
              </div>

              <div className="flex justify-between border-b border-dashed border-slate-300 pb-2">
                <span className="text-slate-500">Trip Allocation:</span>
                <span className="font-bold text-emerald-700">
                  {viewReceiptModal.tripNumber || "Unallocated"}
                </span>
              </div>

              <div className="pt-2 flex justify-between items-center text-sm font-black text-slate-900">
                <span>TOTAL AMOUNT:</span>
                <span className="text-base text-rose-600">₹{viewReceiptModal.tollAmount?.toFixed(2)}</span>
              </div>

              <div className="text-[10px] text-center text-slate-400 pt-3 border-t border-dashed border-slate-300">
                Electronic Toll Collection (ETC) • 100% Tax Compliant • Valid Digital Voucher
              </div>
            </div>

            <div className="p-3 bg-white border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setViewReceiptModal(null)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition"
              >
                Close Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

