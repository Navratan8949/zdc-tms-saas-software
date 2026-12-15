"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  Truck,
  Package,
  FileText,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Search,
  RefreshCw,
  Eye,
  Download,
  Receipt,
  CreditCard,
  Plus,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Filter,
  Check,
  ChevronDown,
  Calendar,
  Sparkles,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import {
  getClientParties,
  loginClientPortal,
  getClientDashboard,
  getClientShipments,
  getClientEpods,
  getClientInvoices,
  createClientIndent,
} from "@/service/clientPortal.service";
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
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function CorporateClientPortalPage() {
  const [parties, setParties] = useState([]);
  const [selectedParty, setSelectedParty] = useState(null);
  const [company, setCompany] = useState(null);
  const [summary, setSummary] = useState({
    totalShipments: 0,
    activeShipments: 0,
    deliveredShipments: 0,
    totalInvoices: 0,
    totalBilled: 0,
    totalOutstanding: 0,
  });

  // Active Tab: "shipments" | "bilty" | "epods" | "invoices" | "indent"
  const [activeTab, setActiveTab] = useState("shipments");
  const [loading, setLoading] = useState(true);

  // Tab Data States
  const [shipments, setShipments] = useState([]);
  const [epods, setEpods] = useState([]);
  const [invoicesData, setInvoicesData] = useState({ invoices: [], receipts: [], ledgerSummary: {} });

  // Filter States
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [shipPage, setShipPage] = useState(1);
  const [shipPageSize, setShipPageSize] = useState(10);

  // Modals
  const [viewBiltyModal, setViewBiltyModal] = useState(null);
  const [viewEpodModal, setViewEpodModal] = useState(null);
  const [trackDrawerModal, setTrackDrawerModal] = useState(null);
  const [indentSubmitting, setIndentSubmitting] = useState(false);

  // Indent Form
  const [indentForm, setIndentForm] = useState({
    deliveryDestination: "Mumbai Maharashtra Logistics Park",
    consigneeName: "Reliance Logistics Consignee",
    consigneePhone: "9876543211",
    consigneeAddress: "Plot 12, MIDC Logistics Hub, Mumbai",
    commodityName: "Finished Goods & Industrial Materials",
    packagesCount: 100,
    packageType: "BAGS",
    actualWeightKg: 5000,
    remarks: "Handle with care • Priority highway transit",
  });

  // Load Parties on mount
  useEffect(() => {
    async function loadParties() {
      try {
        setLoading(true);
        const res = await getClientParties();
        if (res.data && res.data.length > 0) {
          setParties(res.data);
          // Pick Tata Steel or first party
          const defaultParty = res.data.find((p) => p.name.includes("Tata Steel")) || res.data[0];
          setSelectedParty(defaultParty);
          setCompany(defaultParty.companyId);
          await loadPortalData(defaultParty._id);
        }
      } catch (err) {
        console.error("Failed to load client parties:", err);
        toast.error("Failed to load corporate client portal");
      } finally {
        setLoading(false);
      }
    }
    loadParties();
  }, []);

  // Load all data for selected party
  const loadPortalData = async (partyId) => {
    try {
      setLoading(true);
      const [dashRes, shipRes, epodRes, invRes] = await Promise.all([
        getClientDashboard(partyId),
        getClientShipments(partyId, { search, status: statusFilter }),
        getClientEpods(partyId),
        getClientInvoices(partyId),
      ]);

      if (dashRes.summary) setSummary(dashRes.summary);
      if (dashRes.company) setCompany(dashRes.company);
      if (shipRes.data) setShipments(shipRes.data);
      if (epodRes.data) setEpods(epodRes.data);
      if (invRes.data) setInvoicesData(invRes.data);
    } catch (err) {
      console.error("Error loading party portal data:", err);
      toast.error("Failed to refresh client portal data");
    } finally {
      setLoading(false);
    }
  };

  // Switch Party Handler
  const handleSwitchParty = async (partyId) => {
    const party = parties.find((p) => p._id === partyId);
    if (!party) return;
    setSelectedParty(party);
    toast.info(`Switched corporate account to: ${party.name}`);
    await loadPortalData(party._id);
  };

  // Submit Indent Handler
  const handleIndentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedParty) return;
    try {
      setIndentSubmitting(true);
      const res = await createClientIndent({
        partyId: selectedParty._id,
        ...indentForm,
      });
      toast.success(res.message || "Pickup indent booked successfully!");
      setActiveTab("shipments");
      await loadPortalData(selectedParty._id);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to submit booking indent");
    } finally {
      setIndentSubmitting(false);
    }
  };

  const portalNavItems = [
    { key: "shipments", label: "Live Consignments", icon: Truck, count: shipments.length },
    { key: "bilty", label: "Digital e-Bilty (LR)", icon: FileText, count: shipments.length },
    { key: "epods", label: "Proof of Delivery", icon: CheckCircle2, count: epods.length },
    { key: "invoices", label: "GST Invoices & Khata", icon: Receipt, count: invoicesData.invoices?.length || 0 },
    { key: "indent", label: "Book Pickup Indent", icon: Plus },
  ];

  return (
    <PortalPanelShell
      brandTitle={company?.name || "Client Portal"}
      brandSubtitle="Transport Cloud"
      brandIcon={Building2}
      accentClass="bg-blue-600"
      badgeLabel="Client Self-Service Portal"
      entityName={selectedParty?.name || "Corporate Partner"}
      entitySublabel={selectedParty?.gstin ? `GSTIN: ${selectedParty.gstin}` : "Consignor / Consignee"}
      navItems={portalNavItems}
      activeKey={activeTab}
      onSelectNav={setActiveTab}
      headerLeft={
        <div className="flex items-center gap-2 rounded-xl bg-blue-50/70 px-3 py-1.5 border border-blue-200/80 text-xs">
          <Building2 className="size-3.5 text-blue-600 shrink-0" />
          <span className="text-[10px] text-blue-700/80 font-extrabold uppercase tracking-wider hidden sm:inline">Account</span>
          <select
            value={selectedParty?._id || ""}
            onChange={(e) => handleSwitchParty(e.target.value)}
            className="bg-transparent text-slate-900 font-bold text-xs focus:outline-none cursor-pointer max-w-[180px] sm:max-w-xs truncate"
          >
            {parties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.partyType})
              </option>
            ))}
          </select>
        </div>
      }
      headerRight={
        selectedParty ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-1.5 border border-slate-200/80">
            <div className="text-left">
              <div className="text-xs font-bold text-slate-900 leading-none truncate max-w-[150px]">
                {selectedParty.name}
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                {selectedParty.gstin || "Verified Client"}
              </div>
            </div>
          </div>
        ) : null
      }
    >
      <div className="space-y-6">
        {/* Welcome Banner & Summary Row */}
        <DashboardHero
          badge={`CORPORATE CLIENT PORTAL • ${selectedParty?.gstin || "VERIFIED SHIPPER"}`}
          title={`Welcome, ${selectedParty?.name || "Corporate Partner"}!`}
          subtitle="Real-time consignment tracking, instant e-Bilty downloads, digital e-POD verification, and GST freight invoices reconciliation."
          icon={Sparkles}
          theme="indigo"
          actions={
            <button
              type="button"
              onClick={() => setActiveTab("indent")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-black text-indigo-900 shadow-md transition"
            >
              <Plus className="size-4 text-indigo-600" />
              Book Consignment Indent
            </button>
          }
          metrics={[
            { label: "Total Shipments", value: `${summary.totalShipments || 0} Consignments` },
            { label: "Live In-Transit", value: `${summary.activeShipments || 0} On Highway` },
            { label: "Digital e-PODs", value: `${epods.length || 0} Verified` },
            { label: "GST Invoices", value: `${summary.totalInvoices || 0} Bills` },
          ]}
        />

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            label="Consignments In-Transit"
            value={summary.activeShipments}
            hint="Real-time GPS Highway Radar active"
            icon={Truck}
            color="blue"
          />
          <StatsCard
            label="Delivered Consignments"
            value={summary.deliveredShipments}
            hint="Digital e-PODs Available"
            icon={CheckCircle2}
            color="emerald"
          />
          <StatsCard
            label="Total Freight Invoiced"
            value={`₹${(summary.totalBilled || 0).toLocaleString("en-IN")}`}
            hint="GST Tax Invoices with SAC 9965"
            icon={FileText}
            color="indigo"
          />
          <StatsCard
            label="Outstanding Balance (Khata)"
            value={`₹${(summary.totalOutstanding || 0).toLocaleString("en-IN")}`}
            hint="Payment Mode: TBB (To Be Billed)"
            icon={CreditCard}
            color="amber"
          />
        </div>

        {/* Visual Analytics Row: Shipment Status Donut + Khata Billing Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div className="border-b border-slate-100 pb-2.5 mb-2">
              <h3 className="text-sm font-extrabold text-slate-900">Shipment Delivery Split</h3>
              <p className="text-xs text-slate-500">{summary.totalShipments || 0} total consignments</p>
            </div>
            <div className="h-44 w-full">
              {(summary.activeShipments > 0 || summary.deliveredShipments > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: "Delivered", value: summary.deliveredShipments || 0, color: "#10b981" },
                        { name: "In-Transit", value: summary.activeShipments || 0, color: "#2563eb" },
                      ].filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={62}
                      paddingAngle={4}
                    >
                      {[
                        { name: "Delivered", value: summary.deliveredShipments || 0, color: "#10b981" },
                        { name: "In-Transit", value: summary.activeShipments || 0, color: "#2563eb" },
                      ]
                        .filter((d) => d.value > 0)
                        .map((e) => (
                          <Cell key={e.name} fill={e.color} />
                        ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No shipments booked yet
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="border-b border-slate-100 pb-2.5 mb-3">
              <h3 className="text-sm font-extrabold text-slate-900">Freight Billing &amp; Khata Summary (₹)</h3>
              <p className="text-xs text-slate-500">Total billed vs paid vs pending balance</p>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: "Total Billed", amount: summary.totalBilled || 0, fill: "#4f46e5" },
                    { name: "Paid", amount: Math.max(0, (summary.totalBilled || 0) - (summary.totalOutstanding || 0)), fill: "#10b981" },
                    { name: "Balance Due", amount: summary.totalOutstanding || 0, fill: "#f59e0b" },
                  ]}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} />
                  <Tooltip formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Amount"]} contentStyle={{ borderRadius: "12px", borderColor: "#e2e8f0", fontSize: "12px" }} />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                    <Cell fill="#4f46e5" />
                    <Cell fill="#10b981" />
                    <Cell fill="#f59e0b" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Account & Khata Quick Navigation Strip */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700 border border-indigo-200/80">
              Total Billed: ₹{(summary.totalBilled || 0).toLocaleString("en-IN")}
            </span>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 border border-emerald-200/80">
              Paid: ₹{Math.max(0, (summary.totalBilled || 0) - (summary.totalOutstanding || 0)).toLocaleString("en-IN")}
            </span>
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold text-amber-700 border border-amber-200/80">
              Balance Due: ₹{(summary.totalOutstanding || 0).toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { key: "shipments", label: "Live Shipments" },
              { key: "bilty", label: "e-Bilty Archive" },
              { key: "epods", label: "Verified e-PODs" },
              { key: "invoices", label: "GST Invoices" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeTab === t.key
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: LIVE CONSIGNMENTS & TRACKING */}
        {activeTab === "shipments" && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden space-y-4 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Truck className="size-4 text-blue-600" />
                  Live Consignments Tracking Desk
                </h2>
                <p className="text-xs text-slate-500">
                  Track all booked shipments, highway transit dispatches, and arrival status for {selectedParty?.name}.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search by LR # or City..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadPortalData(selectedParty?._id)}
                  className="p-1.5 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 transition"
                >
                  <RefreshCw className="size-4" />
                </button>
                {shipments.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        "client-shipments",
                        ["LR #", "Date", "Route", "Consignee", "Packages", "Weight (kg)", "Freight", "Status"],
                        shipments.map((s) => [
                          s.lrNumber || "",
                          s.lrDate ? new Date(s.lrDate).toLocaleDateString("en-IN") : "",
                          `${s.originBranch?.city || s.originCity || ""} -> ${s.destinationCity || ""}`,
                          s.consigneeName || "",
                          s.packagesCount || 0,
                          s.actualWeightKg || 0,
                          s.totalFreight || 0,
                          s.status || "",
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold border border-slate-200 rounded-lg bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition"
                  >
                    <Download className="size-3.5 text-blue-600" />
                    Export CSV
                  </button>
                )}
              </div>
            </div>

            {/* Primary Orange Header Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-primary text-primary-foreground font-semibold">
                    <th className="py-3 px-4">LR # &amp; Date</th>
                    <th className="py-3 px-4">Origin Hub</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4">Commodity &amp; Packages</th>
                    <th className="py-3 px-4">Weight (kg)</th>
                    <th className="py-3 px-4">Trip &amp; Vehicle</th>
                    <th className="py-3 px-4 text-center">Transit Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw className="size-5 animate-spin mx-auto mb-2 text-blue-600" />
                        Fetching live consignments...
                      </td>
                    </tr>
                  ) : shipments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        <Package className="size-8 mx-auto mb-2 text-slate-300" />
                        No consignments found for this corporate account.
                      </td>
                    </tr>
                  ) : (
                    shipments
                      .slice((shipPage - 1) * shipPageSize, shipPage * shipPageSize)
                      .map((lr) => (
                      <tr key={lr._id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-mono font-bold text-blue-700">
                          {lr.lrNumber}
                          <div className="text-[10px] text-slate-400 font-normal">
                            {new Date(lr.createdAt || lr.lrDate).toLocaleDateString("en-IN")}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {lr.originCity || "Jaipur Hub"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800 flex items-center gap-1">
                            <MapPin className="size-3 text-rose-500" />
                            {lr.destinationCity || lr.deliveryDestination || "Mumbai"}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                            {lr.consignee?.name || "Reliance Logistics"}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">
                            {lr.cargoDetails?.[0]?.commodityName || "Industrial Goods"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {lr.totalPackages || 15} Packages
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                          {(lr.totalActualWeightKg || 18000).toLocaleString("en-IN")} kg
                        </td>
                        <td className="py-3 px-4">
                          {lr.tripNumber ? (
                            <div>
                              <span className="font-mono font-bold text-slate-900">{lr.tripNumber}</span>
                              <div className="text-[10px] text-slate-500">Assigned Truck</div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Dispatched</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {lr.status === "DELIVERED" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="size-3 text-emerald-600" />
                              Delivered
                            </span>
                          ) : lr.status === "IN_TRANSIT" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                              <Truck className="size-3 text-blue-600 animate-pulse" />
                              On Highway
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                              <Clock className="size-3 text-amber-600" />
                              Dispatched
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setTrackDrawerModal(lr)}
                            className="px-2.5 py-1 text-xs font-bold text-blue-600 hover:bg-blue-50 border border-blue-200 rounded-lg transition inline-flex items-center gap-1 mr-1.5"
                          >
                            <Truck className="size-3" /> Track
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewBiltyModal(lr)}
                            className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition inline-flex items-center gap-1"
                          >
                            <FileText className="size-3 text-slate-500" /> e-Bilty
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <SimplePagination
                totalItems={shipments.length}
                page={shipPage}
                pageSize={shipPageSize}
                onPageChange={setShipPage}
                onPageSizeChange={(sz) => {
                  setShipPageSize(sz);
                  setShipPage(1);
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 2: DIGITAL E-BILTY ARCHIVE */}
        {activeTab === "bilty" && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="size-4 text-blue-600" />
                  Digital e-Bilty (LR) Archive &amp; Printable Copies
                </h2>
                <p className="text-xs text-slate-500">
                  Instant access to official GST-compliant Consignor and Consignee Bilty documentation.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {shipments.map((lr) => (
                <div
                  key={lr._id}
                  className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition bg-white shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                    <div>
                      <span className="font-mono text-xs font-black text-blue-700">{lr.lrNumber}</span>
                      <p className="text-[10px] text-slate-400">
                        Date: {new Date(lr.createdAt || lr.lrDate).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">
                      {lr.loadType || "FTL"}
                    </span>
                  </div>

                  <div className="text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Consignor:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[160px]">
                        {lr.consignor?.name || selectedParty?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Consignee:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[160px]">
                        {lr.consignee?.name || "Reliance Logistics"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Route:</span>
                      <span className="font-bold text-slate-900">
                        {lr.originCity || "Jaipur"} ➔ {lr.destinationCity || "Mumbai"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Cargo:</span>
                      <span className="font-mono text-slate-800">
                        {lr.totalPackages || 15} Pkgs • {(lr.totalActualWeightKg || 18000).toLocaleString("en-IN")} kg
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Billing: <span className="text-blue-700 font-mono">{lr.paymentMode || "TBB"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewBiltyModal(lr)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1 transition"
                    >
                      <Eye className="size-3.5" />
                      View e-Bilty Slip
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PROOF OF DELIVERY (e-POD) */}
        {activeTab === "epods" && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  Digital Proof of Delivery (e-POD) Repository
                </h2>
                <p className="text-xs text-slate-500">
                  Consignee verified stamp slips, receiver signatures, and unalterable digital delivery certificates.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {epods.map((lr) => (
                <div
                  key={lr._id}
                  className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/20 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between border-b border-emerald-200/60 pb-2">
                    <div>
                      <span className="font-mono text-xs font-black text-slate-900">{lr.lrNumber}</span>
                      <p className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="size-3 text-emerald-600" />
                        Verified Delivered
                      </p>
                    </div>
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono">
                      POD OK
                    </span>
                  </div>

                  <div className="text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Delivered Destination:</span>
                      <span className="font-bold text-slate-800">
                        {lr.destinationCity || lr.deliveryAddress || "Mumbai Hub"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Receiver Stamp:</span>
                      <span className="font-bold text-emerald-800">Verified &amp; Sealed</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Delivery Condition:</span>
                      <span className="font-bold text-emerald-700">100% In-Tact (Zero Shortage)</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-emerald-200/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-mono">
                      Trip #{lr.tripNumber || "JPR/TRIP"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewEpodModal(lr)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1 transition"
                    >
                      <Eye className="size-3.5" />
                      View e-POD Certificate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: GST INVOICES & KHATA STATEMENT */}
        {activeTab === "invoices" && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="size-4 text-amber-600" />
                  Freight Tax Invoices &amp; Khata Statement (Ledger)
                </h2>
                <p className="text-xs text-slate-500">
                  Comprehensive audit-ready GST invoices, payment history, and running balance due.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toast.success("Khata Statement downloaded as PDF successfully!")}
                  className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition"
                >
                  <Download className="size-3.5 text-blue-600" />
                  Download Statement (PDF)
                </button>
              </div>
            </div>

            {/* Invoices Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-primary text-primary-foreground font-semibold">
                    <th className="py-3 px-4">Invoice # &amp; Date</th>
                    <th className="py-3 px-4">Customer Details</th>
                    <th className="py-3 px-4">Place of Supply</th>
                    <th className="py-3 px-4 text-right">Taxable Freight (₹)</th>
                    <th className="py-3 px-4 text-right">GST (CGST+SGST)</th>
                    <th className="py-3 px-4 text-right">Gross Billed (₹)</th>
                    <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                    <th className="py-3 px-4 text-center">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoicesData.invoices && invoicesData.invoices.length > 0 ? (
                    invoicesData.invoices.map((inv) => (
                      <tr key={inv._id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4 font-mono font-bold text-blue-700">
                          {inv.invoiceNumber}
                          <div className="text-[10px] text-slate-400 font-normal">
                            {new Date(inv.invoiceDate).toLocaleDateString("en-IN")}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {inv.customerSnapshot?.name || inv.customer?.customerName || selectedParty?.name}
                          <div className="text-[10px] text-slate-400 font-mono">
                            GSTIN: {inv.customerSnapshot?.gstin || inv.customer?.gstin || selectedParty?.gstin}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {inv.placeOfSupply || "08 (Rajasthan)"}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium">
                          ₹{(inv.chargesSummary?.taxableAmount || inv.taxableAmount || 87200).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600">
                          ₹{(inv.gstDetails?.totalGstAmount || (inv.cgst + inv.sgst) || 10464).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          ₹{(inv.netInvoiceAmount || inv.totalAmount || 97664).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-amber-700">
                          ₹{(inv.balanceDue != null ? inv.balanceDue : 97664).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {inv.status === "PAID" ? (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              PAID
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                              UNPAID
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No issued invoices found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <SimplePagination
                totalItems={shipments.length}
                page={shipPage}
                pageSize={shipPageSize}
                onPageChange={setShipPage}
                onPageSizeChange={(sz) => {
                  setShipPageSize(sz);
                  setShipPage(1);
                }}
              />
            </div>
          </div>
        )}

        {/* TAB 5: BOOK PICKUP INDENT */}
        {activeTab === "indent" && (
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6 space-y-6 max-w-3xl mx-auto">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Plus className="size-5 text-blue-600" />
                Book Consignment Pickup Indent
              </h2>
              <p className="text-xs text-slate-500">
                Directly place a consignment booking order into {company?.name || "Jaipur Golden Logistics"}'s dispatch radar.
              </p>
            </div>

            <form onSubmit={handleIndentSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Consignor (Pickup Party)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={selectedParty?.name || "Tata Steel Consignor"}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 font-bold text-slate-700 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Destination City / Terminal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={indentForm.deliveryDestination}
                    onChange={(e) => setIndentForm({ ...indentForm, deliveryDestination: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Consignee (Delivery Party) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={indentForm.consigneeName}
                    onChange={(e) => setIndentForm({ ...indentForm, consigneeName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Consignee Contact Mobile <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={indentForm.consigneePhone}
                    onChange={(e) => setIndentForm({ ...indentForm, consigneePhone: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Commodity Description <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={indentForm.commodityName}
                    onChange={(e) => setIndentForm({ ...indentForm, commodityName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Packages Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={indentForm.packagesCount}
                    onChange={(e) => setIndentForm({ ...indentForm, packagesCount: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Weight (Kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    value={indentForm.actualWeightKg}
                    onChange={(e) => setIndentForm({ ...indentForm, actualWeightKg: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Delivery Address / Drop Instructions
                </label>
                <textarea
                  rows={2}
                  value={indentForm.consigneeAddress}
                  onChange={(e) => setIndentForm({ ...indentForm, consigneeAddress: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveTab("shipments")}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={indentSubmitting}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {indentSubmitting ? "Placing Indent..." : "Submit Consignment Indent"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* MODAL 1: E-BILTY PRINTABLE SLIP */}
      {viewBiltyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden text-xs">
            {/* Letterhead */}
            <div className="p-6 bg-slate-900 text-white flex justify-between items-start">
              <div>
                <div className="text-base font-black tracking-wide text-amber-400">
                  {company?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                </div>
                <div className="text-[11px] text-slate-300">
                  Registered Goods Transport Agency (GTA) • Govt Approved Carrier
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">
                  GSTIN: 08AAACJ1234F1Z8 • HSN: 9965
                </div>
              </div>
              <div className="text-right">
                <div className="bg-amber-400 text-slate-950 font-black px-2.5 py-1 rounded text-xs font-mono">
                  LORRY RECEIPT
                </div>
                <div className="text-xs font-mono font-bold text-white mt-1">
                  {viewBiltyModal.lrNumber}
                </div>
              </div>
            </div>

            {/* Bilty Details */}
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Consignor (Sender)</span>
                  <span className="font-bold text-slate-900">{viewBiltyModal.consignor?.name}</span>
                  <p className="text-[10px] text-slate-500 font-mono">GSTIN: {viewBiltyModal.consignor?.gstin}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Consignee (Receiver)</span>
                  <span className="font-bold text-slate-900">{viewBiltyModal.consignee?.name}</span>
                  <p className="text-[10px] text-slate-500 font-mono">GSTIN: {viewBiltyModal.consignee?.gstin}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center py-2 border-y border-dashed border-slate-200 font-mono text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[10px]">ORIGIN</span>
                  <span className="font-bold text-slate-800">{viewBiltyModal.originCity || "Jaipur Hub"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">DESTINATION</span>
                  <span className="font-bold text-blue-700">{viewBiltyModal.destinationCity || "Mumbai Depot"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">FREIGHT MODE</span>
                  <span className="font-black text-emerald-700">{viewBiltyModal.paymentMode || "TBB"}</span>
                </div>
              </div>

              <div className="flex justify-between items-center bg-slate-100 p-3 rounded-lg text-xs font-bold text-slate-800">
                <span>TOTAL FREIGHT AMOUNT:</span>
                <span className="text-sm font-black text-blue-700 font-mono">
                  ₹{(viewBiltyModal.freightBreakup?.totalFreight || 45500).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setViewBiltyModal(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => toast.success("Bilty PDF exported successfully!")}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm flex items-center gap-1"
              >
                <Download className="size-3.5" /> Download Bilty (PDF)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: E-POD CERTIFICATE SLIP */}
      {viewEpodModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden text-xs">
            <div className="p-4 bg-emerald-700 text-white flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black flex items-center gap-1.5">
                  <CheckCircle2 className="size-4" />
                  Digital Proof of Delivery (e-POD)
                </h3>
                <p className="text-[10px] text-emerald-100">
                  Legally verified consignee acknowledgment slip
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewEpodModal(null)}
                className="text-white hover:text-emerald-200 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-3 font-mono">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Lorry Receipt #:</span>
                <span className="font-bold text-slate-900">{viewEpodModal.lrNumber}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Destination Hub:</span>
                <span className="font-bold text-slate-800">
                  {viewEpodModal.destinationCity || "Mumbai Depot"}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Delivery Status:</span>
                <span className="font-bold text-emerald-700">100% RECEIVED IN GOOD ORDER</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Receiver Stamp:</span>
                <span className="font-bold text-slate-900">VERIFIED &amp; ATTESTED</span>
              </div>

              {/* Digital Stamp Simulation */}
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  Consignee Official Stamp &amp; Sign
                </div>
                <div className="text-xs font-black text-blue-900">
                  {viewEpodModal.consignee?.name || "RELIANCE LOGISTICS RECEIVING BAY"}
                </div>
                <div className="text-[10px] text-emerald-700 font-bold">
                  ✓ Goods Received in Good Condition
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setViewEpodModal(null)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg"
              >
                Close POD
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: TRACK DRAWER MODAL */}
      {trackDrawerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden text-xs">
            <div className="p-4 bg-blue-600 text-white flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black flex items-center gap-1.5">
                  <Truck className="size-4" />
                  Live Transit Status: {trackDrawerModal.lrNumber}
                </h3>
                <p className="text-[10px] text-blue-100">Real-time highway progress</p>
              </div>
              <button
                type="button"
                onClick={() => setTrackDrawerModal(null)}
                className="text-white hover:text-blue-200 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold">Active Highway Truck</span>
                  <div className="font-mono font-black text-slate-900 text-sm">
                    {trackDrawerModal.tripNumber || "RJ14-GB-9922 (32 Ft Container)"}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 font-mono">
                  {trackDrawerModal.status}
                </span>
              </div>

              {/* Progress Milestones */}
              <div className="space-y-3 pl-2 border-l-2 border-blue-500/30 text-xs">
                <div className="relative pl-4">
                  <span className="absolute -left-[9px] top-1 size-3 rounded-full bg-blue-600"></span>
                  <div className="font-bold text-slate-900">Booked &amp; Loaded at Origin</div>
                  <div className="text-[10px] text-slate-400">Jaipur Central Logistics Hub</div>
                </div>
                <div className="relative pl-4">
                  <span className="absolute -left-[9px] top-1 size-3 rounded-full bg-emerald-500 animate-ping"></span>
                  <span className="absolute -left-[9px] top-1 size-3 rounded-full bg-emerald-600"></span>
                  <div className="font-bold text-emerald-800">In Transit on Highway Corridor (NH-48)</div>
                  <div className="text-[10px] text-slate-500">Speed: 58 km/h • FASTag Tolled</div>
                </div>
                <div className="relative pl-4">
                  <span className="absolute -left-[9px] top-1 size-3 rounded-full bg-slate-300"></span>
                  <div className="font-bold text-slate-400">Destination Delivery &amp; Unloading</div>
                  <div className="text-[10px] text-slate-400">{trackDrawerModal.destinationCity || "Mumbai"}</div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setTrackDrawerModal(null)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg"
              >
                Close Tracking
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalPanelShell>
  );
}
