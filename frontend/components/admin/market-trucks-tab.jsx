"use client";

import { useState, useMemo } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Truck,
  Handshake,
  DollarSign,
  Search,
  FileText,
  Printer,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Phone,
  Building2,
  Fuel,
} from "lucide-react";
import { LorryHireAgreementModal } from "@/components/admin/lorry-hire-agreement-modal";
import { BrokerHireSettlementModal } from "@/components/admin/broker-hire-settlement-modal";

export function MarketTrucksTab({
  trips = [],
  company,
  onRefresh,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Selected trip for modals
  const [lhaModalOpen, setLhaModalOpen] = useState(false);
  const [selectedLhaTrip, setSelectedLhaTrip] = useState(null);

  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [selectedSettlementTrip, setSelectedSettlementTrip] = useState(null);

  // Filter only market vehicle trips
  const marketTrips = useMemo(() => {
    return trips.filter((t) => t.isMarketVehicle === true);
  }, [trips]);

  // Summary KPI Calculations
  const stats = useMemo(() => {
    let totalAgreed = 0;
    let totalAdvances = 0;
    let totalBalance = 0;
    let settledCount = 0;

    marketTrips.forEach((t) => {
      const mvd = t.marketVehicleDetails || {};
      const agreed = Number(mvd.agreedFreight) || 0;
      const advCash = Number(mvd.advancePaid) || Number(t.advanceToDriver) || 0;
      const advDiesel = Number(mvd.fuelAdvance) || Number(t.fuelAdvance) || 0;
      const bal = Number(mvd.balancePayable) || 0;

      totalAgreed += agreed;
      totalAdvances += advCash + advDiesel;
      if (mvd.settlementStatus === "SETTLED" || t.isSettled) {
        settledCount += 1;
      } else {
        totalBalance += bal;
      }
    });

    return {
      totalTrips: marketTrips.length,
      totalAgreed,
      totalAdvances,
      totalBalance,
      settledCount,
      pendingCount: marketTrips.length - settledCount,
    };
  }, [marketTrips]);

  // Search and Status filtering
  const filteredTrips = useMemo(() => {
    return marketTrips.filter((t) => {
      const mvd = t.marketVehicleDetails || {};
      const isSettled = mvd.settlementStatus === "SETTLED" || t.isSettled;

      if (statusFilter === "PENDING" && isSettled) return false;
      if (statusFilter === "SETTLED" && !isSettled) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const lhaNo = (mvd.lhaNumber || "").toLowerCase();
      const tripNo = (t.tripNumber || "").toLowerCase();
      const vehNo = (t.vehicleNumber || "").toLowerCase();
      const brokerName = (mvd.brokerName || "").toLowerCase();
      const driverName = (t.driver?.name || "").toLowerCase();

      return (
        lhaNo.includes(q) ||
        tripNo.includes(q) ||
        vehNo.includes(q) ||
        brokerName.includes(q) ||
        driverName.includes(q)
      );
    });
  }, [marketTrips, search, statusFilter]);

  const handleOpenLha = (trip) => {
    setSelectedLhaTrip(trip);
    setLhaModalOpen(true);
  };

  const handleOpenSettlement = (trip) => {
    setSelectedSettlementTrip(trip);
    setSettlementModalOpen(true);
  };

  const renderLhaCol = (row) => {
    const mvd = row.marketVehicleDetails || {};
    const lhaNo = mvd.lhaNumber || `LHA-${row.tripNumber?.replace(/[^0-9]/g, "").slice(-4) || "0001"}`;
    return (
      <div>
        <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          {lhaNo}
        </span>
        <div className="text-[11px] text-slate-500 font-mono mt-1">
          {new Date(row.tripDate || row.createdAt).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>
    );
  };

  const renderTripRefCol = (row) => (
    <div>
      <span className="font-mono text-xs font-bold text-slate-900">
        Trip #{row.tripNumber}
      </span>
      <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5 font-medium">
        <span>{row.originBranchId?.city || "Jaipur"}</span> ➔ <span>{row.destinationCity}</span>
      </div>
      <div className="mt-1">
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            row.status === "COMPLETED"
              ? "bg-emerald-100 text-emerald-800"
              : row.status === "DISPATCHED"
              ? "bg-blue-100 text-blue-800"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {row.status}
        </span>
      </div>
    </div>
  );

  const renderVehicleCol = (row) => (
    <div>
      <div className="font-mono text-xs font-black text-slate-900 flex items-center gap-1.5">
        <Truck className="size-3.5 text-amber-600" />
        {row.vehicleNumber}
      </div>
      <div className="text-[11px] text-slate-600 font-medium mt-0.5">
        Driver: {row.driver?.name || "Market Driver"}
      </div>
      {row.driver?.phone && (
        <div className="text-[10px] text-slate-400 font-mono">
          Ph: {row.driver.phone}
        </div>
      )}
    </div>
  );

  const renderBrokerCol = (row) => {
    const mvd = row.marketVehicleDetails || {};
    return (
      <div>
        <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1">
          <Handshake className="size-3.5 text-blue-600 shrink-0" />
          {mvd.brokerName || "Direct Market Vehicle"}
        </div>
        {mvd.brokerPan && (
          <span className="font-mono text-[10px] text-slate-500 uppercase block">
            PAN: {mvd.brokerPan}
          </span>
        )}
        {mvd.brokerPhone && (
          <a
            href={`https://wa.me/91${mvd.brokerPhone.replace(/[^0-9]/g, "").slice(-10)}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 mt-0.5"
          >
            <Phone className="size-2.5 text-emerald-600" />
            {mvd.brokerPhone}
          </a>
        )}
      </div>
    );
  };

  const renderAgreedCol = (row) => {
    const agreed = Number(row.marketVehicleDetails?.agreedFreight) || 0;
    return (
      <div className="text-right">
        <span className="font-mono text-xs font-black text-slate-900">
          ₹{agreed.toLocaleString("en-IN")}
        </span>
        <span className="text-[10px] text-slate-400 block font-sans">Contract Hire</span>
      </div>
    );
  };

  const renderAdvancesCol = (row) => {
    const mvd = row.marketVehicleDetails || {};
    const cash = Number(mvd.advancePaid) || Number(row.advanceToDriver) || 0;
    const fuel = Number(mvd.fuelAdvance) || Number(row.fuelAdvance) || 0;
    const totalAdv = cash + fuel;
    return (
      <div className="text-right">
        <span className="font-mono text-xs font-bold text-rose-700">
          ₹{totalAdv.toLocaleString("en-IN")}
        </span>
        <span className="text-[10px] text-slate-400 block font-mono">
          Cash: ₹{cash} • Fuel: ₹{fuel}
        </span>
      </div>
    );
  };

  const renderBalanceCol = (row) => {
    const mvd = row.marketVehicleDetails || {};
    const bal = Number(mvd.balancePayable) || 0;
    const isSettled = mvd.settlementStatus === "SETTLED" || row.isSettled;
    return (
      <div className="text-right">
        <span
          className={`font-mono text-xs font-black px-2 py-0.5 rounded-full ${
            isSettled
              ? "bg-slate-100 text-slate-600"
              : "bg-rose-100 text-rose-800 border border-rose-200"
          }`}
        >
          {isSettled ? "₹ 0 (Paid)" : `₹${bal.toLocaleString("en-IN")}`}
        </span>
      </div>
    );
  };

  const renderStatusCol = (row) => {
    const isSettled = row.marketVehicleDetails?.settlementStatus === "SETTLED" || row.isSettled;
    return isSettled ? (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200 flex items-center gap-1 w-max">
        <CheckCircle2 className="size-3 text-emerald-600" />
        SETTLED
      </span>
    ) : (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200 flex items-center gap-1 w-max">
        <Clock className="size-3 text-amber-600" />
        PENDING POD
      </span>
    );
  };

  const renderActionsCol = (row) => {
    const isSettled = row.marketVehicleDetails?.settlementStatus === "SETTLED" || row.isSettled;
    return (
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant="outline"
          onClick={() => handleOpenLha(row)}
          className="h-7 px-2 text-[11px] font-bold border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100"
          title="Print LHA Bhada Chithi Agreement"
        >
          <FileText className="size-3 mr-1" />
          LHA
        </Button>

        <a
          href={`/vendor?phone=${row.marketVehicleDetails?.brokerPhone || ""}`}
          target="_blank"
          rel="noopener noreferrer"
          className="h-7 px-2 text-[11px] font-bold border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 rounded-md flex items-center gap-1 transition shadow-xs"
          title="Open in Vendor Self-Service Portal"
        >
          <ExternalLink className="size-3" />
          Portal
        </a>

        {!isSettled ? (
          <Button
            size="sm"
            onClick={() => handleOpenSettlement(row)}
            className="h-7 px-2.5 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
            title="Settle Balance Payment to Broker"
          >
            <DollarSign className="size-3 mr-0.5" />
            Settle
          </Button>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenSettlement(row)}
            className="h-7 px-2 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
            title="View Settlement Voucher"
          >
            <Printer className="size-3 mr-1" />
            Voucher
          </Button>
        )}
      </div>
    );
  };

  const columns = [
    {
      key: "lhaNumber",
      label: "LHA Challan & Date",
      header: "LHA Challan & Date",
      accessor: "lhaNumber",
      render: renderLhaCol,
      cell: renderLhaCol,
    },
    {
      key: "tripNumber",
      label: "Trip Reference & Route",
      header: "Trip Reference & Route",
      accessor: "tripNumber",
      render: renderTripRefCol,
      cell: renderTripRefCol,
    },
    {
      key: "vehicleNumber",
      label: "Hired Truck & Driver",
      header: "Hired Truck & Driver",
      accessor: "vehicleNumber",
      render: renderVehicleCol,
      cell: renderVehicleCol,
    },
    {
      key: "brokerName",
      label: "Broker / Supplier Firm",
      header: "Broker / Supplier Firm",
      accessor: "brokerName",
      render: renderBrokerCol,
      cell: renderBrokerCol,
    },
    {
      key: "agreedFreight",
      label: "Agreed Freight",
      header: "Agreed Freight",
      accessor: "agreedFreight",
      render: renderAgreedCol,
      cell: renderAgreedCol,
    },
    {
      key: "advancePaid",
      label: "Advances (Cash + Fuel)",
      header: "Advances (Cash + Fuel)",
      accessor: "advancePaid",
      render: renderAdvancesCol,
      cell: renderAdvancesCol,
    },
    {
      key: "balancePayable",
      label: "Balance Payable",
      header: "Balance Payable",
      accessor: "balancePayable",
      render: renderBalanceCol,
      cell: renderBalanceCol,
    },
    {
      key: "settlementStatus",
      label: "Settlement Status",
      header: "Settlement Status",
      accessor: "settlementStatus",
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
              Market Hired Trucks
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Truck className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{stats.totalTrips}</div>
          <span className="text-[11px] text-slate-400">Total third-party hired trips</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Agreed Freight
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Handshake className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            ₹{stats.totalAgreed.toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">Total contractual hire value</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Advances Disbursed
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-2">
            ₹{stats.totalAdvances.toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">Cash advances &amp; diesel slips</span>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
              Pending Broker Payable
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertCircle className="size-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-700 mt-2">
            ₹{stats.totalBalance.toLocaleString("en-IN")}
          </div>
          <span className="text-[11px] text-slate-400">{stats.pendingCount} pending settlement</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <Input
              placeholder="Search LHA #, Trip #, Truck, Broker..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs border-slate-200"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                statusFilter === "ALL" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              All ({marketTrips.length})
            </button>
            <button
              onClick={() => setStatusFilter("PENDING")}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                statusFilter === "PENDING"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Pending ({stats.pendingCount})
            </button>
            <button
              onClick={() => setStatusFilter("SETTLED")}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                statusFilter === "SETTLED"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Settled ({stats.settledCount})
            </button>
          </div>
        </div>

        <span className="text-xs text-slate-500 font-medium hidden sm:block">
          Showing <strong>{filteredTrips.length}</strong> market truck contracts
        </span>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <DataTable
          columns={columns}
          rows={filteredTrips}
          data={filteredTrips}
          emptyMessage="No market or hired truck trips found matching your filter criteria."
        />
      </div>

      {/* LHA AGREEMENT MODAL */}
      <LorryHireAgreementModal
        open={lhaModalOpen}
        onOpenChange={setLhaModalOpen}
        trip={selectedLhaTrip}
        company={company}
      />

      {/* BROKER HIRE SETTLEMENT MODAL */}
      <BrokerHireSettlementModal
        open={settlementModalOpen}
        onOpenChange={setSettlementModalOpen}
        trip={selectedSettlementTrip}
        company={company}
        onSuccess={() => {
          if (onRefresh) onRefresh();
        }}
      />
    </div>
  );
}

