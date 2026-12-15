"use client";
import { useState, useEffect } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { StatsCard } from "@/components/admin/stats-card";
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
  Package,
  Search,
  Plus,
  Eye,
  Pencil,
  FileText,
  XCircle,
  Loader2,
  Building2,
  MapPin,
  ArrowRight,
  TrendingUp,
  Receipt,
  Scale,
  Truck,
  PlusCircle,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import {
  getBookings,
  getBookingById,
  createBooking,
  updateBooking,
  cancelBooking,
} from "@/service/booking.service";
import { getParties, getCommodities, getPartyCreditStatus } from "@/service/master.service";
import { getBranches } from "@/service/branch.service";
import { QuickAddPartyModal } from "@/components/admin/quick-add-modals";
import { toast } from "sonner";
import { clearUrlQueryParams } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { selectUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";

export default function BookingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useSelector(selectUser);
  const canCreateParty = canAccessAdminPath(user, "/admin/masters/parties");
  const canOverrideCredit = ["SUPER_ADMIN", "COMPANY_ADMIN", "ACCOUNTANT", "BRANCH_MANAGER"].includes(
    user?.role
  );
  const [creditStatus, setCreditStatus] = useState(null);
  const [creditOverride, setCreditOverride] = useState(false);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasLR } = useCompanyModules();
  const allowLR = hasLR && canAccessAdminPath("/admin/lrs", user);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loadTypeFilter, setLoadTypeFilter] = useState("ALL");

  // Auto-filter and open 360° Booking Details modal when navigated from Cmd+K Global Search
  useEffect(() => {
    const qSearch = searchParams.get("search");
    const qViewId = searchParams.get("viewId");
    if (qSearch) setSearch(qSearch);
    if (qViewId) {
      getBookingById(qViewId)
        .then((res) => {
          if (res?.booking) {
            setSelectedBooking(res.booking);
            setViewOpen(true);
          }
        })
        .catch(() => {});
    }
  }, [searchParams]);

  // Auxiliary data for dropdowns
  const [branches, setBranches] = useState([]);
  const [consignors, setConsignors] = useState([]);
  const [consignees, setConsignees] = useState([]);
  const [commodities, setCommodities] = useState([]);

  // Create Booking Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [form, setForm] = useState({
    branchId: "",
    loadType: "PTL",
    originCity: "",
    destinationCity: "",
    consignorId: "",
    consigneeId: "",
    items: [
      {
        commodityName: "General Cargo",
        packagingType: "BAGS",
        quantity: 10,
        actualWeightKg: 500,
        volumetricWeightKg: 0,
        chargedWeightKg: 500,
      },
    ],
    charges: {
      rateType: "PER_KG",
      freightRate: 4.5,
      basicFreight: 2250,
      hamali: 150,
      doorDelivery: 0,
      stationaryLR: 50,
      insuranceRisk: 0,
      otherCharges: 0,
      subTotal: 2450,
      gstType: "RCM",
      gstPercent: 5,
      gstAmount: 0,
      netTotal: 2450,
    },
    paymentMode: "TBB",
    remarks: "",
  });

  // Quick Party Add Modal
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [quickPartyType, setQuickPartyType] = useState("CONSIGNOR");
  const [quickPartySubmitting, setQuickPartySubmitting] = useState(false);
  const [quickPartyForm, setQuickPartyForm] = useState({
    name: "",
    phone: "",
    gstin: "",
    city: "",
    state: "",
  });

  // View Booking Modal State
  const [viewOpen, setViewOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Cancel Booking Modal State
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelBookingId, setCancelBookingId] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {
        search,
        status: statusFilter,
        loadType: loadTypeFilter,
      };
      if (activeBranch?._id) {
        params.branchId = activeBranch._id;
      }
      const res = await getBookings(params);
      setBookings(res.bookings || []);
    } catch (err) {
      toast.error("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  const loadAuxiliaryMasters = async () => {
    try {
      const [branchRes, partyRes, commRes] = await Promise.all([
        getBranches(),
        getParties({ includeInactive: false }),
        getCommodities({ includeInactive: false }),
      ]);
      setBranches(branchRes.branches || []);
      const allParties = partyRes.parties || [];
      setConsignors(allParties.filter((p) => p.partyType === "CONSIGNOR" || p.partyType === "BOTH"));
      setConsignees(allParties.filter((p) => p.partyType === "CONSIGNEE" || p.partyType === "BOTH"));
      setCommodities(commRes.commodities || []);

      const defaultBranchId = activeBranch?._id || (branchRes.branches?.length > 0 ? branchRes.branches[0]._id : "");
      if (defaultBranchId && !form.branchId) {
        setForm((prev) => ({ ...prev, branchId: defaultBranchId }));
      }
    } catch (e) {
      console.error("Aux masters error:", e);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter, loadTypeFilter, activeBranch?._id]);

  useEffect(() => {
    loadAuxiliaryMasters();
  }, [activeBranch?._id]);

  // Re-calculate charges whenever items or rate inputs change
  const recalculateCharges = (itemsList, currentCharges) => {
    let totalWeight = 0;
    itemsList.forEach((it) => {
      const actual = Number(it.actualWeightKg) || 0;
      const vol = Number(it.volumetricWeightKg) || 0;
      const charged = Number(it.chargedWeightKg) || Math.max(actual, vol);
      totalWeight += charged;
    });

    const rate = Number(currentCharges.freightRate) || 0;
    let basic = 0;
    if (currentCharges.rateType === "PER_KG") {
      basic = Math.round(totalWeight * rate);
    } else if (currentCharges.rateType === "PER_TON") {
      basic = Math.round((totalWeight / 1000) * rate);
    } else {
      basic = rate; // FLAT_TRUCK
    }

    const hamali = Number(currentCharges.hamali) || 0;
    const door = Number(currentCharges.doorDelivery) || 0;
    const stationary = Number(currentCharges.stationaryLR) || 0;
    const ins = Number(currentCharges.insuranceRisk) || 0;
    const other = Number(currentCharges.otherCharges) || 0;

    const subTotal = basic + hamali + door + stationary + ins + other;

    let gstAmount = 0;
    if (currentCharges.gstType === "FORWARD_CHARGE") {
      const gstPercent = Number(currentCharges.gstPercent) || 5;
      gstAmount = Math.round((subTotal * gstPercent) / 100);
    }

    const netTotal = subTotal + gstAmount;

    return {
      ...currentCharges,
      basicFreight: basic,
      subTotal,
      gstAmount,
      netTotal,
    };
  };

  const handleItemChange = (index, field, value) => {
    const updated = [...form.items];
    updated[index][field] = value;

    if (field === "actualWeightKg" || field === "volumetricWeightKg") {
      const actual = Number(updated[index].actualWeightKg) || 0;
      const vol = Number(updated[index].volumetricWeightKg) || 0;
      updated[index].chargedWeightKg = Math.max(actual, vol);
    }

    const recalculated = recalculateCharges(updated, form.charges);
    setForm({ ...form, items: updated, charges: recalculated });
  };

  const addItemRow = () => {
    const newItem = {
      commodityName: commodities[0]?.name || "General Cargo",
      packagingType: "BAGS",
      quantity: 1,
      actualWeightKg: 50,
      volumetricWeightKg: 0,
      chargedWeightKg: 50,
    };
    const updated = [...form.items, newItem];
    const recalculated = recalculateCharges(updated, form.charges);
    setForm({ ...form, items: updated, charges: recalculated });
  };

  const removeItemRow = (idx) => {
    if (form.items.length <= 1) return;
    const updated = form.items.filter((_, i) => i !== idx);
    const recalculated = recalculateCharges(updated, form.charges);
    setForm({ ...form, items: updated, charges: recalculated });
  };

  const handleChargeChange = (field, value) => {
    const nextCharges = { ...form.charges, [field]: value };
    const recalculated = recalculateCharges(form.items, nextCharges);
    setForm({ ...form, charges: recalculated });
  };

  const handleConsignorSelect = async (id) => {
    const party = consignors.find((p) => p._id === id);
    setForm((prev) => ({
      ...prev,
      consignorId: id,
      originCity: party?.address?.city || prev.originCity,
      paymentMode: party?.defaultPaymentMode || prev.paymentMode,
    }));
    setCreditOverride(false);
    if (!id) {
      setCreditStatus(null);
      return;
    }
    try {
      const res = await getPartyCreditStatus(id);
      if (res?.success) setCreditStatus(res.creditStatus);
    } catch {
      setCreditStatus(null);
    }
  };

  const handleConsigneeSelect = (id) => {
    const party = consignees.find((p) => p._id === id);
    setForm((prev) => ({
      ...prev,
      consigneeId: id,
      destinationCity: party?.address?.city || prev.destinationCity,
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!form.consignorId || !form.consigneeId) {
      toast.error("Please select Consignor (Shipper) and Consignee (Receiver).");
      return;
    }
    setCreateSubmitting(true);
    try {
      const res = await createBooking({ ...form, creditOverride });
      toast.success(res.message || "Booking created successfully!");
      setCreateOpen(false);
      setCreditStatus(null);
      setCreditOverride(false);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create booking");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleQuickPartySubmit = async (e) => {
    e.preventDefault();
    setQuickPartySubmitting(true);
    try {
      const res = await createParty({
        name: quickPartyForm.name,
        partyType: quickPartyType,
        phone: quickPartyForm.phone,
        gstin: quickPartyForm.gstin,
        address: { city: quickPartyForm.city, state: quickPartyForm.state },
      });
      const created = res.party;
      toast.success(`Party '${created.name}' registered!`);
      setQuickPartyOpen(false);
      setQuickPartyForm({ name: "", phone: "", gstin: "", city: "", state: "" });

      await loadAuxiliaryMasters();
      if (quickPartyType === "CONSIGNOR") {
        setForm((prev) => ({
          ...prev,
          consignorId: created._id,
          originCity: created.address?.city || prev.originCity,
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          consigneeId: created._id,
          destinationCity: created.address?.city || prev.destinationCity,
        }));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create party");
    } finally {
      setQuickPartySubmitting(false);
    }
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancellationReason.trim()) {
      toast.error("Cancellation reason is required.");
      return;
    }
    setCancelSubmitting(true);
    try {
      await cancelBooking(cancelBookingId, cancellationReason);
      toast.success("Booking cancelled successfully.");
      setCancelOpen(false);
      setCancellationReason("");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel booking");
    } finally {
      setCancelSubmitting(false);
    }
  };

  // KPI aggregates
  const totalFreight = bookings.reduce((sum, b) => sum + (b.charges?.netTotal || 0), 0);
  const ftlCount = bookings.filter((b) => b.loadType === "FTL").length;
  const ptlCount = bookings.filter((b) => b.loadType === "PTL").length;

  const columns = [
    {
      key: "bookingNumber",
      label: "Booking # & Date",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700">{r.bookingNumber}</span>
          <span className="text-[11px] text-slate-500 font-mono">
            {new Date(r.bookingDate || r.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      ),
    },
    {
      key: "route",
      label: "Route (Origin ➔ Dest)",
      render: (r) => (
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <span>{r.originCity}</span>
          <ArrowRight className="size-3 text-slate-400" />
          <span>{r.destinationCity}</span>
        </div>
      ),
    },
    {
      key: "parties",
      label: "Shipper & Receiver",
      render: (r) => (
        <div className="flex flex-col text-xs max-w-xs">
          <span className="font-bold text-slate-900 truncate">
            {r.consignor?.name || "Shipper"}
          </span>
          <span className="text-slate-500 text-[11px] truncate">
            To: {r.consignee?.name || "Receiver"}
          </span>
        </div>
      ),
    },
    {
      key: "cargo",
      label: "Cargo & Weight",
      render: (r) => (
        <div className="flex flex-col font-mono text-xs">
          <span className="font-bold text-slate-900">
            {r.totalPackages} pkgs • {r.totalChargedWeightKg} kg
          </span>
          <span className="text-[10px] text-slate-500 font-sans">
            {r.loadType} Load
          </span>
        </div>
      ),
    },
    {
      key: "freight",
      label: "Freight & Billing",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-mono font-bold text-slate-900">
            ₹{(r.charges?.netTotal || 0).toLocaleString()}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-700 w-fit">
            {r.paymentMode}
          </span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => {
        let badge = "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (r.status === "LR_GENERATED") badge = "bg-blue-50 text-blue-700 border-blue-200";
        if (r.status === "CANCELLED") badge = "bg-rose-50 text-rose-700 border-rose-200";

        return (
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${badge}`}>
            {r.status === "LR_GENERATED" ? `LR #${r.lrNumber || "Issued"}` : r.status}
          </span>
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
            variant="ghost"
            onClick={() => {
              setSelectedBooking(r);
              setViewOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View 360° Booking"
          >
            <Eye className="size-4" />
          </Button>

          {r.status === "CONFIRMED" && (
            <>
              {allowLR && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    router.push(`/admin/lrs?bookingId=${r._id}`);
                  }}
                  className="h-8 px-2.5 text-xs font-bold border-blue-200 text-blue-700 hover:bg-blue-50 flex items-center gap-1"
                  title="Convert to LR / Bilty"
                >
                  <FileText className="size-3.5" /> Generate LR
                </Button>
              )}

              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCancelBookingId(r._id);
                  setCancelOpen(true);
                }}
                className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Cancel Booking"
              >
                <XCircle className="size-4" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Consignment Booking Engine"
        description={`Active Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • Full Truckload (FTL) and Parcel (PTL) goods intake, dynamic freight calculation, and single-click LR generation.`}
      />

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
        <StatsCard
          label="Total Bookings"
          value={loading ? "..." : bookings.length}
          hint="All time intakes"
          icon={Package}
          tone="bg-blue-600 text-white"
        />

        <StatsCard
          label="FTL Volume"
          value={loading ? "..." : ftlCount}
          hint="Full Truckload Consignments"
          icon={Truck}
          tone="bg-indigo-600 text-white"
        />

        <StatsCard
          label="PTL / Sundry"
          value={loading ? "..." : ptlCount}
          hint="Parcel & Sundry Shipments"
          icon={Scale}
          tone="bg-emerald-600 text-white"
        />

        <StatsCard
          label="Booked Freight"
          value={loading ? "..." : `₹${Math.round(totalFreight).toLocaleString()}`}
          hint="Total Consignment Value"
          icon={Receipt}
          tone="bg-amber-600 text-white"
        />
      </div>

      {/* Filters & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
            <Search className="size-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search by booking #, shipper, receiver, city, or LR #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
            />
          </div>

          <select
            value={loadTypeFilter}
            onChange={(e) => setLoadTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Loads (FTL & PTL)</option>
            <option value="FTL">Full Truck Load (FTL)</option>
            <option value="PTL">Part Load (PTL)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed (Pending LR)</option>
            <option value="LR_GENERATED">LR Issued</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <Button
          onClick={() => setCreateOpen(true)}
          className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2"
        >
          <Plus className="size-4" /> Book Consignment
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={bookings}
        loading={loading}
        empty={
          <div className="flex flex-col items-center justify-center gap-3 py-6">
            <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <Package className="size-6" />
            </div>
            <div className="text-center">
              <p className="font-bold text-slate-800 text-sm">No consignment bookings recorded yet</p>
              <p className="text-xs text-slate-400 mt-0.5">Take goods intake for FTL and PTL cargo and generate official consignment slips.</p>
            </div>
            <Button
              onClick={() => setCreateOpen(true)}
              className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
            >
              <Plus className="size-4" />
              Book Consignment
            </Button>
          </div>
        }
      />

      {/* ================= CREATE BOOKING MODAL ================= */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Package className="size-6 text-blue-600" />
                New Consignment Booking Slip
              </span>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200 uppercase font-mono">
                Atomic Series: BK/0001
              </span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-6 mt-4">
            {/* Step 1: Branch, Load Type & Route */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider block">
                1. Booking Context & Route Cities
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Booking Origin Branch *</Label>
                  <select
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        [{b.branchCode}] {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Load Type *</Label>
                  <select
                    value={form.loadType}
                    onChange={(e) => setForm({ ...form, loadType: e.target.value })}
                    className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PTL">PTL (Part Truck Load / Sundry Parcel)</option>
                    <option value="FTL">FTL (Full Truckload Direct)</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Origin City *</Label>
                  <Input
                    required
                    placeholder="e.g. Jaipur"
                    value={form.originCity}
                    onChange={(e) => setForm({ ...form, originCity: e.target.value })}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-medium shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Destination Delivery City *</Label>
                  <Input
                    required
                    placeholder="e.g. Delhi, Mumbai"
                    value={form.destinationCity}
                    onChange={(e) => setForm({ ...form, destinationCity: e.target.value })}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-medium shadow-sm"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Consignor & Consignee Selection Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Consignor */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Consignor (Shipper / Sender) *
                  </Label>
                  {canCreateParty && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickPartyType("CONSIGNOR");
                        setQuickPartyOpen(true);
                      }}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition"
                    >
                      + Quick Add Shipper
                    </button>
                  )}
                </div>
                <select
                  required
                  value={form.consignorId}
                  onChange={(e) => handleConsignorSelect(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Shipper Party from Master...</option>
                  {consignors.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.gstin ? `[GSTIN: ${p.gstin}]` : ""}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">
                  Selecting shipper automatically loads default billing mode and tax rates.
                </p>
                {creditStatus && (creditStatus.creditLimit > 0 || creditStatus.outstandingBalance > 0) && (
                  <div
                    className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                      creditStatus.isOverLimit || creditStatus.isCreditDaysExceeded
                        ? "bg-rose-50 border-rose-300 text-rose-800"
                        : creditStatus.isNearLimit
                        ? "bg-amber-50 border-amber-300 text-amber-900"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {creditStatus.isOverLimit
                          ? "⚠️ Credit Limit Exceeded!"
                          : creditStatus.isCreditDaysExceeded
                          ? "⚠️ Overdue Credit Days!"
                          : creditStatus.isNearLimit
                          ? "⚠️ Near Credit Limit"
                          : "Party Credit Exposure"}
                      </span>
                      <span className="font-mono">
                        Unpaid: ₹{Number(creditStatus.outstandingBalance || 0).toLocaleString("en-IN")}
                        {creditStatus.creditLimit > 0 &&
                          ` / ₹${Number(creditStatus.creditLimit).toLocaleString("en-IN")} (${creditStatus.utilizationPercent}%)`}
                      </span>
                    </div>
                    {creditStatus.maxOverdueDays > 0 && (
                      <p className="text-[11px]">
                        Oldest unpaid invoice: {creditStatus.maxOverdueDays} days
                        {creditStatus.creditDays > 0 ? ` (Credit terms: ${creditStatus.creditDays} days)` : ""}
                      </p>
                    )}
                    {form.paymentMode === "TBB" &&
                      (creditStatus.isOverLimit ||
                        (creditStatus.creditLimit > 0 &&
                          creditStatus.outstandingBalance + (form.charges?.netTotal || 0) >
                            creditStatus.creditLimit)) &&
                      canOverrideCredit && (
                        <label className="flex items-center gap-2 pt-1 font-bold text-rose-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={creditOverride}
                            onChange={(e) => setCreditOverride(e.target.checked)}
                            className="rounded border-rose-400 text-rose-600"
                          />
                          Admin Credit Override (Allow TBB Booking beyond limit)
                        </label>
                      )}
                  </div>
                )}
              </div>

              {/* Consignee */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Consignee (Receiver / Destination Party) *
                  </Label>
                  {canCreateParty && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickPartyType("CONSIGNEE");
                        setQuickPartyOpen(true);
                      }}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition"
                    >
                      + Quick Add Receiver
                    </button>
                  )}
                </div>
                <select
                  required
                  value={form.consigneeId}
                  onChange={(e) => handleConsigneeSelect(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Receiver Party from Master...</option>
                  {consignees.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.gstin ? `[GSTIN: ${p.gstin}]` : ""}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400">
                  Consignee address determines delivery destination hub and local delivery.
                </p>
              </div>
            </div>

            {/* Step 3: Cargo Line Items Table */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <Scale className="size-4 text-blue-600" />
                    3. Cargo Commodities, Packaging & Weights
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Add line items. Higher of actual vs charged weight applies for freight calculation.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItemRow}
                  className="rounded-xl text-xs font-bold border-blue-200 text-blue-700 hover:bg-blue-50 shadow-sm"
                >
                  + Add Line Item
                </Button>
              </div>

              {/* Table of items */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-sm">
                <table className="w-full min-w-[540px] text-left text-xs border-collapse">
                  <thead className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3 w-10 text-center">#</th>
                      <th className="p-3">Commodity Description *</th>
                      <th className="p-3 w-40">Packaging Type</th>
                      <th className="p-3 w-28 text-center">Packages</th>
                      <th className="p-3 w-32 text-right">Actual Wt (KG)</th>
                      <th className="p-3 w-36 text-right">Charged Wt (KG) *</th>
                      <th className="p-3 w-12 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {form.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition">
                        <td className="p-3 text-center text-slate-400 font-bold font-mono">
                          {idx + 1}
                        </td>
                        <td className="p-3">
                          <Input
                            required
                            placeholder="e.g. Cotton Yarn, Auto Components"
                            value={item.commodityName}
                            onChange={(e) =>
                              handleItemChange(idx, "commodityName", e.target.value)
                            }
                            className="h-9 rounded-lg border-slate-200 bg-white text-xs font-medium"
                          />
                        </td>
                        <td className="p-3">
                          <select
                            value={item.packagingType}
                            onChange={(e) =>
                              handleItemChange(idx, "packagingType", e.target.value)
                            }
                            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                          >
                            <option value="BAGS">Bags</option>
                            <option value="BOXES">Boxes / Cartons</option>
                            <option value="DRUMS">Drums / Barrels</option>
                            <option value="BUNDLES">Bundles</option>
                            <option value="ROLLS">Rolls</option>
                            <option value="PALLETS">Pallets</option>
                            <option value="LOOSE">Loose Cargo</option>
                          </select>
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              handleItemChange(idx, "quantity", e.target.value)
                            }
                            className="h-9 rounded-lg border-slate-200 bg-white text-xs font-mono font-bold text-center"
                          />
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={item.actualWeightKg}
                            onChange={(e) =>
                              handleItemChange(idx, "actualWeightKg", e.target.value)
                            }
                            className="h-9 rounded-lg border-slate-200 bg-white text-xs font-mono text-right"
                          />
                        </td>
                        <td className="p-3">
                          <Input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={item.chargedWeightKg}
                            onChange={(e) =>
                              handleItemChange(idx, "chargedWeightKg", e.target.value)
                            }
                            className="h-9 rounded-lg border-blue-300 bg-blue-50/30 text-xs font-mono font-bold text-right text-blue-900"
                          />
                        </td>
                        <td className="p-3 text-center">
                          {form.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItemRow(idx)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition"
                              title="Delete Item"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Total Items Counter Bar */}
              <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200">
                <span className="font-medium">
                  Total Items: <strong>{form.items.length}</strong>
                </span>
                <span className="font-medium">
                  Total Packages: <strong>{form.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0)} pkgs</strong>
                </span>
                <span className="font-bold text-blue-700 font-mono">
                  Total Charged Weight: {form.items.reduce((s, i) => s + (Number(i.chargedWeightKg) || 0), 0).toLocaleString()} KG
                </span>
              </div>
            </div>

            {/* Step 4: Live Freight Rate Calculation Engine */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-blue-950 uppercase tracking-wider flex items-center gap-2">
                  <Receipt className="size-4 text-blue-600" />
                  4. Commercial Freight Breakdown & GST Billing
                </p>
                <span className="text-[11px] text-blue-700 font-semibold">
                  Live Dynamic Freight Calculator
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Freight Rate Basis</Label>
                  <select
                    value={form.charges.rateType}
                    onChange={(e) => handleChargeChange("rateType", e.target.value)}
                    className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm"
                  >
                    <option value="PER_KG">Per KG Rate</option>
                    <option value="PER_TON">Per Ton Rate</option>
                    <option value="FLAT_TRUCK">Flat Truck Rate</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Freight Rate (₹) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.charges.freightRate}
                    onChange={(e) => handleChargeChange("freightRate", e.target.value)}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold text-blue-900 shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Basic Freight (₹)</Label>
                  <Input
                    disabled
                    value={form.charges.basicFreight}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-slate-100 text-xs font-mono font-bold text-slate-900 shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Hamali / Labor (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.charges.hamali}
                    onChange={(e) => handleChargeChange("hamali", e.target.value)}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Door Delivery Charges (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.charges.doorDelivery}
                    onChange={(e) => handleChargeChange("doorDelivery", e.target.value)}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Stationary / LR Fee (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.charges.stationaryLR}
                    onChange={(e) => handleChargeChange("stationaryLR", e.target.value)}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">GST Taxation Rule</Label>
                  <select
                    value={form.charges.gstType}
                    onChange={(e) => handleChargeChange("gstType", e.target.value)}
                    className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm"
                  >
                    <option value="RCM">RCM (Reverse Charge 0% in bill)</option>
                    <option value="FORWARD_CHARGE">Forward Charge (5% GST added)</option>
                    <option value="EXEMPT">Exempted Freight (0%)</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Payment Mode *</Label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                    className="mt-1.5 w-full h-10 rounded-xl border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-700 font-mono shadow-sm"
                  >
                    <option value="TBB">TBB (To Be Billed)</option>
                    <option value="PAID">PAID (Cash / UPI / Cheque)</option>
                    <option value="TO-PAY">TO-PAY (Collect on Delivery)</option>
                  </select>
                </div>
              </div>

              {/* Total Summary Strip */}
              <div className="flex flex-wrap items-center justify-between bg-white p-5 rounded-2xl border border-blue-200 shadow-md gap-4">
                <div className="text-xs text-slate-700 space-y-1">
                  <div className="flex items-center gap-4">
                    <span>SubTotal: <strong className="font-mono text-slate-900 text-sm">₹{form.charges.subTotal.toLocaleString()}</strong></span>
                    {form.charges.gstType === "FORWARD_CHARGE" && (
                      <span>GST (5%): <strong className="font-mono text-blue-700 text-sm">₹{form.charges.gstAmount.toLocaleString()}</strong></span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 block">
                    Mode: <strong className="text-blue-700">{form.paymentMode}</strong> • Tax Scheme: <strong>{form.charges.gstType}</strong>
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-xs font-extrabold text-slate-500 uppercase tracking-wider block">
                    Net Payable Freight
                  </span>
                  <span className="text-3xl font-black text-blue-900 font-mono">
                    ₹{form.charges.netTotal.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="h-11 px-6 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSubmitting}
                className="h-11 px-8 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20 flex items-center gap-2"
              >
                {createSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Recording Consignment Booking...
                  </>
                ) : (
                  <>
                    <Package className="size-4" />
                    Create Consignment Booking Slip
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= FULL QUICK ADD PARTY MODAL ================= */}
      <QuickAddPartyModal
        open={quickPartyOpen}
        onOpenChange={setQuickPartyOpen}
        defaultPartyType={quickPartyType}
        onCreated={async (created) => {
          await loadAuxiliaryMasters();
          if (quickPartyType === "CONSIGNOR") {
            setForm((prev) => ({
              ...prev,
              consignorId: created._id,
              originCity: created.address?.city || prev.originCity,
            }));
          } else {
            setForm((prev) => ({
              ...prev,
              consigneeId: created._id,
              destinationCity: created.address?.city || prev.destinationCity,
            }));
          }
        }}
      />

      {/* ================= VIEW 360° BOOKING MODAL ================= */}
      <Dialog
        open={viewOpen}
        onOpenChange={(open) => {
          setViewOpen(open);
          if (!open) clearUrlQueryParams(["viewId"]);
        }}
      >
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Package className="size-5 text-blue-600" />
                Booking Slip: #{selectedBooking?.bookingNumber}
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                {selectedBooking?.status}
              </span>
            </DialogTitle>
          </DialogHeader>

          {selectedBooking && (
            <div className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Shipper (Consignor)</p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedBooking.consignor?.name}</p>
                  <p className="text-slate-600 font-mono">{selectedBooking.consignor?.phone}</p>
                  <p className="text-slate-500">{selectedBooking.consignor?.gstin ? `GST: ${selectedBooking.consignor.gstin}` : "Unregistered"}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Receiver (Consignee)</p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedBooking.consignee?.name}</p>
                  <p className="text-slate-600 font-mono">{selectedBooking.consignee?.phone}</p>
                  <p className="text-slate-500">{selectedBooking.consignee?.gstin ? `GST: ${selectedBooking.consignee.gstin}` : "Unregistered"}</p>
                </div>
              </div>

              {/* Items Breakdown */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                <p className="font-bold text-slate-900 uppercase">Booked Goods</p>
                <div className="space-y-1">
                  {selectedBooking.items?.map((it, i) => (
                    <div key={i} className="flex justify-between py-1 border-b border-slate-100 last:border-none">
                      <span>{it.quantity} {it.packagingType} of {it.commodityName}</span>
                      <span className="font-mono font-bold text-slate-800">
                        Actual: {it.actualWeightKg} kg • Charged: {it.chargedWeightKg} kg
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Freight Breakup */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 font-mono">
                <p className="font-bold font-sans text-slate-900 uppercase">Freight Charges Summary</p>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Basic Freight:</span>
                  <span>₹{selectedBooking.charges?.basicFreight}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Hamali & Loading:</span>
                  <span>₹{selectedBooking.charges?.hamali}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Stationary / LR Fee:</span>
                  <span>₹{selectedBooking.charges?.stationaryLR}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 font-bold text-slate-900 text-sm">
                  <span className="font-sans">Net Total ({selectedBooking.paymentMode}):</span>
                  <span className="text-indigo-800">₹{(selectedBooking.charges?.netTotal || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setViewOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ================= CANCEL BOOKING MODAL ================= */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
              <XCircle className="size-5" /> Cancel Consignment Booking
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCancelSubmit} className="space-y-4 mt-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Reason for Cancellation</Label>
              <Input
                required
                placeholder="e.g. Shipper cancelled order, rate mismatch"
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCancelOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Back
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={cancelSubmitting}
                className="rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700"
              >
                {cancelSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : "Confirm Cancellation"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

