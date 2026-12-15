"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Handshake,
  Truck,
  Building2,
  Phone,
  FileText,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  RefreshCw,
  Eye,
  Download,
  Receipt,
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Filter,
  Calendar,
  Fuel,
  Wallet,
  DollarSign,
  ChevronDown,
  Printer,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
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
  getVendorBrokers,
  loginVendorPortal,
  getVendorDashboard,
  getVendorHiredTrips,
  getVendorSettlements,
} from "@/service/vendorPortal.service";
import { LorryHireAgreementModal } from "@/components/admin/lorry-hire-agreement-modal";
import { PortalPanelShell } from "@/components/admin/portal-panel-shell";
import { DashboardHero } from "@/components/admin/dashboard-hero";
import { StatsCard } from "@/components/admin/stats-card";
import { SimplePagination } from "@/components/admin/simple-pagination";
import { downloadCsv } from "@/lib/csv-export";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";

function VendorPortalContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Broker & Company state
  const [brokers, setBrokers] = useState([]);
  const [selectedBroker, setSelectedBroker] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  // Search input for manual login
  const [identifierInput, setIdentifierInput] = useState("");
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // KPIs
  const [summary, setSummary] = useState({
    totalHiredTrips: 0,
    activeEnRoute: 0,
    completedCount: 0,
    pendingSettlementCount: 0,
    totalAgreedFreight: 0,
    totalAdvanceCash: 0,
    totalDieselAdvance: 0,
    totalAdvancesCombined: 0,
    totalTdsDeducted: 0,
    totalSettledAmount: 0,
    netBalanceDue: 0,
  });

  // Active Tab: "trips" | "settlements" | "profile"
  const [activeTab, setActiveTab] = useState("trips");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [settlePage, setSettlePage] = useState(1);
  const [settlePageSize, setSettlePageSize] = useState(10);

  // Tab Data States
  const [trips, setTrips] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [tabLoading, setTabLoading] = useState(false);

  // LHA Modal State
  const [lhaModalOpen, setLhaModalOpen] = useState(false);
  const [selectedTripForLha, setSelectedTripForLha] = useState(null);

  // Settlement Voucher View State
  const [viewSettlementModalOpen, setViewSettlementModalOpen] = useState(false);
  const [selectedSettlement, setSelectedSettlement] = useState(null);

  // Initial Load: Brokers List & Auto-Login from URL or first broker
  useEffect(() => {
    async function initBrokers() {
      try {
        setLoading(true);
        const res = await getVendorBrokers();
        if (res.data && res.data.length > 0) {
          setBrokers(res.data);
          const brokerIdParam = searchParams.get("brokerId");
          const phoneParam = searchParams.get("phone") || searchParams.get("pan");

          let chosen = null;
          if (brokerIdParam) {
            chosen = res.data.find((b) => b._id === brokerIdParam);
          } else if (phoneParam) {
            chosen = res.data.find(
              (b) =>
                b.phone === phoneParam ||
                (b.pan && b.pan.toUpperCase() === phoneParam.toUpperCase())
            );
          }

          if (!chosen) chosen = res.data[0];
          await performLogin(chosen._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load registered vendor brokers.");
        setLoading(false);
      }
    }
    initBrokers();
  }, [searchParams]);

  const performLogin = async (brokerId, identifier = "") => {
    try {
      setLoginSubmitting(true);
      const res = await loginVendorPortal({ brokerId, identifier });
      if (res.success && res.broker) {
        setSelectedBroker(res.broker);
        setCompany(res.company);
        await loadBrokerData(res.broker._id);
      } else {
        toast.error(res.message || "Failed to authenticate broker");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid broker credentials");
    } finally {
      setLoading(false);
      setLoginSubmitting(false);
    }
  };

  const loadBrokerData = async (brokerId) => {
    setTabLoading(true);
    try {
      const [dashRes, tripsRes, settRes] = await Promise.all([
        getVendorDashboard(brokerId),
        getVendorHiredTrips(brokerId, { status: statusFilter }),
        getVendorSettlements(brokerId),
      ]);

      if (dashRes.summary) setSummary(dashRes.summary);
      if (tripsRes.data) setTrips(tripsRes.data);
      if (settRes.data) setSettlements(settRes.data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load vendor portal records.");
    } finally {
      setTabLoading(false);
    }
  };

  // Re-fetch trips when filter changes
  useEffect(() => {
    if (selectedBroker?._id) {
      getVendorHiredTrips(selectedBroker._id, { status: statusFilter })
        .then((res) => {
          if (res.data) setTrips(res.data);
        })
        .catch(() => {});
    }
  }, [statusFilter, selectedBroker]);

  const handleManualLogin = (e) => {
    e.preventDefault();
    if (!identifierInput.trim()) {
      toast.error("Please enter a Mobile Number or PAN Card.");
      return;
    }
    performLogin("", identifierInput.trim());
  };

  const vendorNavItems = [
    { key: "trips", label: "Hired Trucks & LHA", icon: Truck, count: trips.length },
    { key: "settlements", label: "Payment Settlements", icon: Receipt, count: settlements.length },
    { key: "profile", label: "Broker Profile & Bank", icon: Building2 },
  ];

  return (
    <PortalPanelShell
      brandTitle={company?.name || "Vendor Portal"}
      brandSubtitle="Fleet Broker Cloud"
      brandIcon={Handshake}
      accentClass="bg-amber-600"
      badgeLabel="Vendor Self-Service Portal"
      entityName={selectedBroker?.name || "Market Truck Supplier"}
      entitySublabel={selectedBroker?.phone || "Verified Fleet Broker"}
      navItems={vendorNavItems}
      activeKey={activeTab}
      onSelectNav={setActiveTab}
      headerLeft={
        brokers.length > 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 border border-amber-200 text-xs">
            <Handshake className="size-3.5 text-amber-600 shrink-0" />
            <span className="text-[10px] text-amber-800 font-extrabold uppercase tracking-wider hidden sm:inline">Broker</span>
            <select
              value={selectedBroker?._id || ""}
              onChange={(e) => {
                const sel = brokers.find((b) => b._id === e.target.value);
                if (sel) performLogin(sel._id);
              }}
              className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer max-w-[180px] sm:max-w-[260px] truncate"
            >
              {brokers.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.phone})
                </option>
              ))}
            </select>
          </div>
        ) : null
      }
      headerRight={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (selectedBroker?._id) loadBrokerData(selectedBroker._id);
            }}
            className="h-9 rounded-xl border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs"
            title="Refresh Records"
          >
            <RefreshCw className="size-3.5" />
          </Button>
          <Link href="/admin">
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-600 hover:text-slate-900 text-xs font-bold hidden md:flex items-center gap-1.5"
            >
              <span>Admin TMS</span>
              <ArrowRight className="size-3" />
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Broker Welcome & Identity Strip */}
        {selectedBroker ? (
          <DashboardHero
            badge={`VENDOR & FLEET SUPPLIER • PAN: ${selectedBroker.pan || "N/A"} • TDS ${selectedBroker.tdsRate || 1}%`}
            title={selectedBroker.name}
            subtitle={`${selectedBroker.phone}${selectedBroker.address?.city ? ` • ${selectedBroker.address.city}, ${selectedBroker.address.state || "India"}` : ""}${selectedBroker.bankDetails?.bankName ? ` • ${selectedBroker.bankDetails.bankName} (••••${selectedBroker.bankDetails.accountNumber?.slice(-4)})` : ""}`}
            icon={Handshake}
            theme="amber"
            actions={
              <form
                onSubmit={handleManualLogin}
                className="flex items-center gap-2"
              >
                <Input
                  type="text"
                  placeholder="Switch Phone or PAN..."
                  value={identifierInput}
                  onChange={(e) => setIdentifierInput(e.target.value)}
                  className="h-9 w-44 sm:w-52 rounded-xl border-white/20 bg-white/10 text-xs text-white placeholder:text-white/60 focus:border-amber-400"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={loginSubmitting}
                  className="h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md"
                >
                  {loginSubmitting ? "..." : "Switch"}
                </Button>
              </form>
            }
            metrics={[
              { label: "Hired Trucks", value: `${summary.totalHiredTrips} Trips` },
              { label: "Active En-Route", value: `${summary.activeEnRoute} Live` },
              { label: "TDS Deducted", value: `₹${(summary.totalTdsDeducted || 0).toLocaleString("en-IN")}` },
              { label: "Pending Settlement", value: `${summary.pendingSettlementCount || 0} Trips` },
            ]}
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Vendor Authentication Required</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Please enter your registered Broker Mobile Phone number or PAN Card to access your hired vehicle statements.
            </p>
            <form onSubmit={handleManualLogin} className="flex justify-center gap-2 max-w-sm mx-auto">
              <Input
                type="text"
                placeholder="e.g. 9829012345 or AABFS1234F"
                value={identifierInput}
                onChange={(e) => setIdentifierInput(e.target.value)}
                className="h-10 rounded-xl border-slate-200 bg-slate-100 text-xs text-slate-900"
              />
              <Button
                type="submit"
                className="h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
              >
                Access Portal
              </Button>
            </form>
          </div>
        )}

        {/* 4 Financial KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            label="Hired Market Trucks"
            value={summary.totalHiredTrips}
            hint={`${summary.activeEnRoute} En-Route Active`}
            icon={Truck}
            color="blue"
          />
          <StatsCard
            label="Gross Agreed Freight"
            value={`₹${summary.totalAgreedFreight.toLocaleString("en-IN")}`}
            hint="Total contracted value"
            icon={DollarSign}
            color="indigo"
          />
          <StatsCard
            label="Advances Received"
            value={`₹${summary.totalAdvancesCombined.toLocaleString("en-IN")}`}
            hint={`Cash: ₹${summary.totalAdvanceCash.toLocaleString("en-IN")} • DSL: ₹${summary.totalDieselAdvance.toLocaleString("en-IN")}`}
            icon={Fuel}
            color="amber"
          />
          <StatsCard
            label="Unloading Balance Due"
            value={`₹${summary.netBalanceDue.toLocaleString("en-IN")}`}
            hint={
              summary.pendingSettlementCount > 0
                ? `${summary.pendingSettlementCount} trips pending settlement`
                : "All current accounts reconciled"
            }
            icon={Wallet}
            color="emerald"
          />
        </div>

        {/* Freight & Deduction Reconciliation Strip */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Gross Agreed Freight</span>
            <span className="text-sm font-black text-slate-900 font-mono">₹{summary.totalAgreedFreight.toLocaleString("en-IN")}</span>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-3 border border-amber-200/80">
            <span className="text-[10px] font-bold uppercase text-amber-700 block">Less: Advances (Cash+DSL)</span>
            <span className="text-sm font-black text-amber-800 font-mono">- ₹{summary.totalAdvancesCombined.toLocaleString("en-IN")}</span>
          </div>
          <div className="rounded-xl bg-indigo-50/70 p-3 border border-indigo-200/80">
            <span className="text-[10px] font-bold uppercase text-indigo-700 block">Less: TDS Sec 194C</span>
            <span className="text-sm font-black text-indigo-800 font-mono">- ₹{(summary.totalTdsDeducted || 0).toLocaleString("en-IN")}</span>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3 border border-emerald-200/80">
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">Settled / Net Due</span>
            <span className="text-sm font-black text-emerald-800 font-mono">
              ₹{(summary.totalSettledAmount || 0).toLocaleString("en-IN")} / ₹{summary.netBalanceDue.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Visual Freight & Settlement Breakdown Chart */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Hired Freight &amp; Settlement Breakdown (₹)</h3>
              <p className="text-xs text-slate-500">Agreed freight vs advances, TDS 194C, settled &amp; net balance due</p>
            </div>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: "Agreed", amount: summary.totalAgreedFreight || 0, fill: "#4f46e5" },
                  { name: "Advances", amount: summary.totalAdvancesCombined || 0, fill: "#f59e0b" },
                  { name: "TDS 194C", amount: summary.totalTdsDeducted || 0, fill: "#6366f1" },
                  { name: "Settled", amount: summary.totalSettledAmount || 0, fill: "#10b981" },
                  { name: "Net Due", amount: summary.netBalanceDue || 0, fill: "#ef4444" },
                ]}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
                <Tooltip formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Amount"]} contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                  <Cell fill="#4f46e5" />
                  <Cell fill="#f59e0b" />
                  <Cell fill="#6366f1" />
                  <Cell fill="#10b981" />
                  <Cell fill="#ef4444" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ================= SECTION HEADER & FILTER ================= */}
        {activeTab === "trips" && (
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Hired Trucks &amp; LHA ({trips.length})
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 focus:outline-none shadow-2xs"
              >
                <option value="ALL">All Trips</option>
                <option value="ACTIVE">En-Route Active</option>
                <option value="COMPLETED">Completed</option>
                <option value="PENDING_SETTLEMENT">Pending Settlement</option>
              </select>
            </div>
          </div>
        )}

        {/* ================= TAB 1: HIRED TRUCKS & LHA ================= */}
        {activeTab === "trips" && (
          <div className="space-y-4">
            {tabLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 text-xs">
                Loading hired truck records...
              </div>
            ) : trips.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center text-slate-500 text-xs space-y-2">
                <Truck className="size-8 mx-auto text-slate-600" />
                <p className="font-semibold text-slate-700">No hired trips recorded for this filter</p>
                <p className="text-[11px] text-slate-500">
                  Trips assigned to your market trucks by Jaipur Golden Logistics will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {trips.map((trip) => {
                  const m = trip.marketVehicleDetails || {};
                  const isSettled = m.settlementStatus === "SETTLED";

                  return (
                    <div
                      key={trip._id}
                      className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-md hover:border-slate-200 transition space-y-4"
                    >
                      {/* Trip Header Row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono font-black text-sm text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-lg">
                            {trip.tripNumber}
                          </span>
                          {m.lhaNumber && (
                            <span className="font-mono text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg">
                              LHA: {m.lhaNumber}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                              trip.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                                : trip.status === "DISPATCHED" || trip.status === "IN_TRANSIT"
                                ? "bg-blue-50 text-blue-600 border-blue-200"
                                : "bg-amber-50 text-amber-600 border-amber-200"
                            }`}
                          >
                            {trip.status}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                            <Calendar className="size-3.5 text-slate-500" />
                            {(() => {
                              const raw = trip.tripDate || trip.createdAt;
                              const dt = raw ? new Date(raw) : null;
                              return dt && !isNaN(dt.getTime())
                                ? dt.toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "Recent Trip";
                            })()}
                          </span>

                          {/* Print / View LHA Challan Button */}
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedTripForLha(trip);
                              setLhaModalOpen(true);
                            }}
                            className="h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-600 hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
                          >
                            <FileText className="size-3.5" />
                            <span>View LHA Challan</span>
                          </Button>
                        </div>
                      </div>

                      {/* Truck & Corridor Details Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        {/* Vehicle & Driver */}
                        <div className="space-y-1">
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">
                            Hired Truck &amp; Driver
                          </span>
                          <div className="font-mono font-black text-sm text-slate-900">
                            {trip.vehicleNumber}
                          </div>
                          <p className="text-[11px] text-slate-500">{trip.vehicleType}</p>
                          <p className="text-[11px] text-slate-700 font-semibold">
                            Driver: {trip.driver?.name || "Market Driver"} • {trip.driver?.phone || "No Phone"}
                          </p>
                        </div>

                        {/* Corridor & Cargo */}
                        <div className="space-y-1">
                          <span className="text-slate-500 text-[10px] uppercase font-bold block">
                            Route &amp; Cargo Loaded
                          </span>
                          <div className="font-bold text-slate-900 flex items-center gap-1">
                            <span>{trip.originBranchId?.name || "Hub"}</span>
                            <ArrowRight className="size-3 text-amber-600" />
                            <span className="text-amber-800">{trip.destinationCity}</span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Consignments: <strong>{trip.lrIds?.length || 1} LRs</strong> ({trip.totalPackages || 0} pkgs)
                          </p>
                          <p className="text-[11px] text-blue-600 font-mono font-semibold">
                            Payload: {(trip.totalWeightKg || trip.lrIds?.reduce((s, lr) => s + (lr.totalChargedWeightKg || lr.totalActualWeightKg || 0), 0) || 0).toLocaleString()} kg
                          </p>
                        </div>

                        {/* Financial Ledger Snapshot */}
                        <div className="rounded-xl bg-slate-50/80 border border-slate-200 p-3 space-y-1.5 font-mono">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-sans font-semibold">Agreed Freight:</span>
                            <span className="font-bold text-slate-900">
                              ₹{(Number(m.agreedFreight) || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-amber-800">
                            <span className="text-slate-500 font-sans">Cash Advance:</span>
                            <span>-₹{(Number(m.advancePaid) || 0).toLocaleString("en-IN")}</span>
                          </div>
                          {Number(m.fuelAdvance) > 0 && (
                            <div className="flex items-center justify-between text-[11px] text-amber-800">
                              <span className="text-slate-500 font-sans">
                                Fuel Advance ({m.fuelSlipNumber || "Slip"}):
                              </span>
                              <span>-₹{(Number(m.fuelAdvance) || 0).toLocaleString("en-IN")}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="font-sans">TDS Sec 194C ({m.tdsRate || 1}%):</span>
                            <span>-₹{(Number(m.tdsAmount) || 0).toLocaleString("en-IN")}</span>
                          </div>
                          <div className="border-t border-slate-200 pt-1.5 flex items-center justify-between text-xs font-bold">
                            <span className="text-emerald-600 font-sans">Balance Payable:</span>
                            <span className="text-emerald-600 text-sm">
                              ₹{(Number(m.balancePayable) || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="text-[10px] font-sans font-bold pt-0.5 flex justify-end">
                            <span
                              className={`px-1.5 py-0.2 rounded border ${
                                isSettled
                                  ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                                  : "bg-amber-50 text-amber-600 border-amber-200"
                              }`}
                            >
                              {isSettled ? "✓ FULLY SETTLED" : "PAYMENT AT UNLOADING PENDING"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: PAYMENT SETTLEMENTS ================= */}
        {activeTab === "settlements" && (
          <div className="space-y-4">
            {tabLoading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 text-xs">
                Loading settlement history...
              </div>
            ) : settlements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center text-slate-500 text-xs space-y-2">
                <Receipt className="size-8 mx-auto text-slate-600" />
                <p className="font-semibold text-slate-700">No payment settlement vouchers found</p>
                <p className="text-[11px] text-slate-500">
                  When the accounts desk settles your hired vehicle balance, formal payment vouchers with bank reference numbers will be listed here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        "vendor-settlements",
                        ["Settlement #", "Date", "Trip #", "Vehicle #", "Agreed Freight", "Net Paid", "Payment Mode", "Reference"],
                        settlements.map((s) => [
                          s.settlementNumber || s._id?.slice(-6) || "",
                          s.settlementDate ? new Date(s.settlementDate).toLocaleDateString("en-IN") : "",
                          s.tripNumber || "",
                          s.vehicleNumber || "",
                          s.brokerDetails?.agreedFreight || 0,
                          s.brokerDetails?.netPayableToBroker || 0,
                          s.paymentMode || "",
                          s.paymentReference || s.referenceNumber || "",
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition"
                  >
                    <Download className="size-3.5 text-blue-600" />
                    Export Settlements CSV
                  </button>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3.5">Settlement # &amp; Date</th>
                      <th className="p-3.5">Hired Truck &amp; Trip</th>
                      <th className="p-3.5 text-right">Agreed Freight</th>
                      <th className="p-3.5 text-right">Total Deductions</th>
                      <th className="p-3.5 text-right">Net Paid (₹)</th>
                      <th className="p-3.5">Payment Mode &amp; Ref</th>
                      <th className="p-3.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 font-mono">
                    {settlements
                      .slice((settlePage - 1) * settlePageSize, settlePage * settlePageSize)
                      .map((s) => {
                      const b = s.brokerDetails || {};
                      const agreed = Number(b.agreedFreight) || 0;
                      const netPaid = Number(b.netPayableToBroker) || 0;
                      const calculatedDeductions =
                        (b.advanceDeducted || 0) +
                        (b.dieselDeducted || 0) +
                        (b.tdsDeducted || 0) +
                        (b.shortageClaimDeducted || 0) +
                        (b.lateDeliveryPenaltyDeducted || 0);
                      const totalDeductions =
                        calculatedDeductions > 0 ? calculatedDeductions : Math.max(0, agreed - netPaid);

                      return (
                        <tr key={s._id} className="hover:bg-slate-100/40 transition">
                          <td className="p-3.5">
                            <span className="font-black text-amber-600 block">
                              {s.settlementNumber}
                            </span>
                            <span className="text-[11px] text-slate-500 font-normal">
                              {new Date(s.settlementDate).toLocaleDateString("en-IN")}
                            </span>
                          </td>
                          <td className="p-3.5 font-sans">
                            <span className="font-bold text-slate-900 block">
                              {s.vehicleNumber}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              Trip: {s.tripNumber}
                            </span>
                          </td>
                          <td className="p-3.5 text-right text-slate-700 font-bold">
                            ₹{agreed.toLocaleString("en-IN")}
                          </td>
                          <td className="p-3.5 text-right text-rose-400 font-semibold">
                            -₹{totalDeductions.toLocaleString("en-IN")}
                          </td>
                          <td className="p-3.5 text-right text-emerald-600 font-black text-sm">
                            ₹{netPaid.toLocaleString("en-IN")}
                          </td>
                          <td className="p-3.5 font-sans">
                            <span className="font-bold text-slate-700 block">
                              {b.paymentMode === "CASH"
                                ? "Cash Payment"
                                : b.paymentMode === "CHEQUE"
                                ? "Bank Cheque"
                                : b.paymentMode === "UPI"
                                ? "UPI / VPA"
                                : "NEFT / RTGS"}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              Ref: {b.paymentReference || "N/A"}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedSettlement(s);
                                setViewSettlementModalOpen(true);
                              }}
                              className="h-8 rounded-xl border-slate-200 bg-slate-100 hover:bg-slate-700 text-slate-700 text-xs font-bold flex items-center gap-1 mx-auto"
                            >
                              <Eye className="size-3" />
                              <span>View</span>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <SimplePagination
                  totalItems={settlements.length}
                  page={settlePage}
                  pageSize={settlePageSize}
                  onPageChange={setSettlePage}
                  onPageSizeChange={(sz) => {
                    setSettlePageSize(sz);
                    setSettlePage(1);
                  }}
                />
              </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: BROKER PROFILE & BANK KHATA ================= */}
        {activeTab === "profile" && selectedBroker && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Commercial Profile */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <Building2 className="size-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">Commercial Registration Profile</h3>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Supplier / Broker Name:</span>
                  <span className="font-bold text-slate-900 text-sm">{selectedBroker.name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Primary Mobile Phone:</span>
                  <span className="font-mono font-bold text-slate-700">{selectedBroker.phone}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">PAN Card Number:</span>
                  <span className="font-mono font-black text-amber-600 text-sm">
                    {selectedBroker.pan || "NOT PROVIDED"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">GSTIN / Tax ID:</span>
                  <span className="font-mono font-bold text-slate-700">
                    {selectedBroker.gstin || "NOT REGISTERED"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Section 194C TDS Category:</span>
                  <span className="font-bold text-blue-700">
                    {selectedBroker.tdsCategory === "COMPANY_2PCT"
                      ? "Company / Firm (2% TDS)"
                      : selectedBroker.tdsCategory === "EXEMPT_DECLARATION_0PCT"
                      ? "Declaration 194C (0% Exemption)"
                      : "Individual / Prop (1% TDS)"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Current Outstanding Balance:</span>
                  <span className="font-mono font-black text-emerald-600 text-sm">
                    ₹{(selectedBroker.currentBalanceDue || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 space-y-1 border border-slate-200/80">
                <span className="font-bold text-slate-800">Address on Record:</span>
                <p>
                  {selectedBroker.address?.street || "Office Address"}, {selectedBroker.address?.city || ""}{" "}
                  {selectedBroker.address?.state || ""}{" "}
                  {selectedBroker.address?.pincode ? `- ${selectedBroker.address.pincode}` : ""}
                </p>
              </div>
            </div>

            {/* Direct Bank Account & RTGS Settlement Khata */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <CreditCard className="size-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">Direct Bank Khata for RTGS / NEFT</h3>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-500 font-sans block">Bank Name:</span>
                  <span className="font-bold text-slate-900">
                    {selectedBroker.bankDetails?.bankName || "Not Configured"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">A/C Holder Name:</span>
                  <span className="font-bold text-slate-700">
                    {selectedBroker.bankDetails?.accountHolderName || selectedBroker.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">Bank Account Number:</span>
                  <span className="font-black text-amber-800 text-sm">
                    {selectedBroker.bankDetails?.accountNumber || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans block">IFSC Code:</span>
                  <span className="font-bold text-blue-700">
                    {selectedBroker.bankDetails?.ifscCode || "N/A"}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 font-sans block">UPI ID / VPA:</span>
                  <span className="font-bold text-emerald-600">
                    {selectedBroker.bankDetails?.upiId || "N/A"}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-800 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <ShieldCheck className="size-4" />
                  <span>Sec 194C Statutory Declaration</span>
                </div>
                <p className="text-[10px] text-amber-700">
                  Transporter deducts TDS strictly as per Section 194C based on furnished PAN. Final unloading balance is settled directly into this bank account upon physical delivery.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= LORRY HIRE AGREEMENT (LHA) MODAL ================= */}
      <LorryHireAgreementModal
        open={lhaModalOpen}
        onOpenChange={setLhaModalOpen}
        trip={selectedTripForLha}
        company={company}
      />

      {/* ================= SETTLEMENT VOUCHER MODAL ================= */}
      <Dialog open={viewSettlementModalOpen} onOpenChange={setViewSettlementModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-amber-600 flex items-center gap-2">
              <Receipt className="size-5" />
              Broker Hire Settlement Voucher
            </DialogTitle>
          </DialogHeader>

          {selectedSettlement && (
            <div className="space-y-4 text-xs font-mono mt-2">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Voucher #:</span>
                  <span className="font-bold text-amber-600">{selectedSettlement.settlementNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Date:</span>
                  <span>{new Date(selectedSettlement.settlementDate).toLocaleDateString("en-IN")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Vehicle #:</span>
                  <span className="font-bold text-slate-900">{selectedSettlement.vehicleNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Trip Manifest:</span>
                  <span>{selectedSettlement.tripNumber}</span>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between text-slate-700">
                  <span className="font-sans">Agreed Freight:</span>
                  <span>₹{(selectedSettlement.brokerDetails?.agreedFreight || 0).toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-amber-600">
                  <span className="font-sans">Advance Cash Deducted:</span>
                  <span>-₹{(selectedSettlement.brokerDetails?.advanceDeducted || 0).toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-amber-600">
                  <span className="font-sans">Diesel Advance Deducted:</span>
                  <span>-₹{(selectedSettlement.brokerDetails?.dieselDeducted || 0).toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-rose-400">
                  <span className="font-sans">TDS Sec 194C Deducted:</span>
                  <span>-₹{(selectedSettlement.brokerDetails?.tdsDeducted || 0).toLocaleString("en-IN")}</span>
                </div>
                {Number(selectedSettlement.brokerDetails?.shortageClaimDeducted) > 0 && (
                  <div className="flex justify-between text-rose-400">
                    <span className="font-sans">Shortage / Damage Penalty:</span>
                    <span>-₹{(selectedSettlement.brokerDetails.shortageClaimDeducted).toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-black text-emerald-600">
                  <span className="font-sans">Net Paid Amount:</span>
                  <span>₹{(selectedSettlement.brokerDetails?.netPayableToBroker || 0).toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 text-[11px] space-y-1 font-sans">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-bold text-slate-900">{selectedSettlement.brokerDetails?.paymentMode || "NEFT_RTGS"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Reference:</span>
                  <span className="font-mono text-amber-800">{selectedSettlement.brokerDetails?.paymentReference || "N/A"}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => window.print()}
                  className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Printer className="size-3.5" />
                  <span>Print Receipt</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setViewSettlementModalOpen(false)}
                  className="rounded-xl border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-700 text-xs font-bold"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PortalPanelShell>
  );
}

export default function VendorPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-xs">
          Loading Vendor Portal...
        </div>
      }
    >
      <VendorPortalContent />
    </Suspense>
  );
}

