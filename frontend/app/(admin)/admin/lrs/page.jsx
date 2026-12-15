"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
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
  FileText,
  Search,
  Plus,
  Eye,
  Printer,
  Download,
  FileDown,
  Pencil,
  XCircle,
  Loader2,
  Building2,
  MapPin,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  QrCode,
  CreditCard,
  Truck,
  Layers,
  Scale,
  Share2,
  Barcode,
  ScanLine,
  Package,
  AlertTriangle,
} from "lucide-react";
import { WhatsAppShareModal } from "@/components/admin/whatsapp-share-modal";
import { ConsignmentBarcodeModal } from "@/components/admin/consignment-barcode-modal";
import { BarcodeScannerModal } from "@/components/admin/barcode-scanner-modal";
import {
  generateBiltyWhatsAppMessage,
  generatePodWhatsAppMessage,
} from "@/lib/whatsapp-share";
import {
  getLorryReceipts,
  getLRById,
  createLR,
  updateLR,
  cancelLR,
  recordPrint,
  getGodownStock,
  updateGodownBay,
} from "@/service/lr.service";
import { calculateFreightRate } from "@/service/rateContract.service";
import { getBookingById } from "@/service/booking.service";
import { getParties, getPartyCreditStatus } from "@/service/master.service";
import { getBranches } from "@/service/branch.service";
import { toast } from "sonner";
import { clearUrlQueryParams } from "@/lib/utils";
import { useSelector } from "react-redux";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { selectUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { QuickAddPartyModal } from "@/components/admin/quick-add-modals";

function LRPageContent() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasBooking, hasTrips } = useCompanyModules();
  const allowBooking = hasBooking && canAccessAdminPath(user, "/admin/bookings");
  const allowTrips = hasTrips && canAccessAdminPath(user, "/admin/trips");
  const canWriteLR = [
    "SUPER_ADMIN",
    "COMPANY_ADMIN",
    "BRANCH_MANAGER",
    "BOOKING_OPERATOR",
    "DISPATCHER",
  ].includes(user?.role);
  const canCreateParty = canAccessAdminPath(user, "/admin/masters/parties");
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [quickPartyRole, setQuickPartyRole] = useState("CONSIGNOR");
  const [shipperCreditStatus, setShipperCreditStatus] = useState(null);
  const [lrPageMode, setLrPageMode] = useState("list"); // "list" | "godown"
  const [godownData, setGodownData] = useState({ lrs: [], stats: {}, byBranch: [] });
  const [godownLoading, setGodownLoading] = useState(false);
  const [godownSearch, setGodownSearch] = useState("");
  const [godownLoadType, setGodownLoadType] = useState("ALL");
  const [bayModalOpen, setBayModalOpen] = useState(false);
  const [selectedGodownLr, setSelectedGodownLr] = useState(null);
  const [bayForm, setBayForm] = useState({ godownBay: "", godownNotes: "" });

  const loadGodownStock = async () => {
    try {
      setGodownLoading(true);
      const res = await getGodownStock({
        branchId: activeBranch?._id || "ALL",
        loadType: godownLoadType,
        search: godownSearch,
      });
      if (res?.success) {
        setGodownData({
          lrs: res.lrs || [],
          stats: res.stats || {},
          byBranch: res.byBranch || [],
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load Godown Stock Register");
    } finally {
      setGodownLoading(false);
    }
  };

  useEffect(() => {
    if (lrPageMode === "godown") {
      loadGodownStock();
    }
  }, [lrPageMode, godownLoadType, activeBranch?._id]);
  const searchParams = useSearchParams();
  const router = useRouter();
  const bookingIdParam = searchParams.get("bookingId");

  const [lrs, setLrs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");

  // Barcode & Scanner Modal State
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [barcodeLR, setBarcodeLR] = useState(null);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [scannerLR, setScannerLR] = useState(null);

  // Auxiliary
  const [branches, setBranches] = useState([]);
  const [parties, setParties] = useState([]);

  // Rate Contract Calculation State
  const [contractCalculation, setContractCalculation] = useState(null);
  const [rateFetching, setRateFetching] = useState(false);

  const handleAutoFetchRate = async () => {
    const partyMatch = parties.find(
      (p) =>
        p.name.toLowerCase() === (form.consignor?.name || "").trim().toLowerCase() ||
        (form.consignor?.gstin && p.gstin === form.consignor.gstin)
    );

    if (!partyMatch) {
      toast.error("Please choose or enter a registered Shipper/Party name to fetch contract rates");
      return;
    }
    if (!form.originCity || !form.destinationCity) {
      toast.error("Please enter Origin and Destination cities");
      return;
    }

    const weight = Number(form.cargoDetails?.[0]?.chargedWeightKg) || 0;
    const packages = Number(form.cargoDetails?.[0]?.quantity) || 1;

    try {
      setRateFetching(true);
      const res = await calculateFreightRate({
        partyId: partyMatch._id,
        originCity: form.originCity,
        destinationCity: form.destinationCity,
        totalWeightKg: weight,
        totalPackages: packages,
        loadType: form.loadType || "PTL",
      });

      if (res.matched) {
        setContractCalculation(res);
        setForm((prev) => ({
          ...prev,
          freightBreakup: {
            ...prev.freightBreakup,
            rateType: res.calculation.rateType,
            freightRate: res.calculation.freightRate,
            basicFreight: res.calculation.basicFreight,
            hamali: res.calculation.hamali,
            doorDelivery: res.calculation.doorDelivery,
            stationaryLR: res.calculation.stationaryLR,
            otherCharges: res.calculation.fuelSurcharge,
            subTotal: res.calculation.subTotal,
            gstPercent: res.calculation.gstPercent,
            gstAmount: res.calculation.gstAmount,
            netTotal: res.calculation.netTotal,
          },
        }));
        toast.success(`Applied Rate Contract ${res.contractNumber} (${res.corridor})`);
      } else {
        setContractCalculation(null);
        toast.info(res.message || "No active rate contract found for this corridor");
      }
    } catch (err) {
      toast.error("Failed to check rate contract");
    } finally {
      setRateFetching(false);
    }
  };

  // Create LR State (Direct or from Booking)
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [linkedBooking, setLinkedBooking] = useState(null);
  const [form, setForm] = useState({
    bookingId: null,
    branchId: "",
    loadType: "PTL",
    originCity: "",
    destinationCity: "",
    deliveryAddress: "",
    consignor: { name: "", phone: "", gstin: "", address: { street: "", city: "", state: "", pincode: "" } },
    consignee: { name: "", phone: "", gstin: "", address: { street: "", city: "", state: "", pincode: "" } },
    eWayBillNumber: "",
    consignorInvoiceNumber: "",
    declaredValue: 0,
    cargoDetails: [
      { description: "General Transport Cargo", packagingType: "BAGS", quantity: 1, actualWeightKg: 100, chargedWeightKg: 100 },
    ],
    freightBreakup: {
      rateType: "PER_KG",
      freightRate: 5,
      basicFreight: 500,
      hamali: 100,
      doorDelivery: 0,
      stationaryLR: 50,
      subTotal: 650,
      gstType: "RCM",
      gstPercent: 5,
      gstAmount: 0,
      netTotal: 650,
    },
    paymentMode: "TBB",
    riskType: "OWNERS_RISK",
  });

  // Print 4-Copy Bilty State
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printLoading, setPrintLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [printData, setPrintData] = useState(null);
  const [selectedCopy, setSelectedCopy] = useState("CONSIGNOR"); // CONSIGNOR, CONSIGNEE, DRIVER, FILE

  // View LR State
  const [viewOpen, setViewOpen] = useState(false);
  const [selectedLR, setSelectedLR] = useState(null);

  // Cancel LR State
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelLRId, setCancelLRId] = useState(null);
  const [cancelReason, setCancelReason] = useState("");

  // WhatsApp Share State
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [whatsAppData, setWhatsAppData] = useState({
    consignorPhone: "",
    consigneePhone: "",
    consignorName: "",
    consigneeName: "",
    message: "",
  });

  const handleOpenWhatsApp = (lr) => {
    const isDelivered = lr.status === "DELIVERED";
    const msg = isDelivered
      ? generatePodWhatsAppMessage({
          lr,
          companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
        })
      : generateBiltyWhatsAppMessage({
          lr,
          companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
        });
    setWhatsAppData({
      title: isDelivered ? "Share Delivery POD on WhatsApp" : "Share Consignment Bilty on WhatsApp",
      consignorPhone: lr.consignor?.phone || "",
      consigneePhone: lr.consignee?.phone || "",
      consignorName: lr.consignor?.name || "",
      consigneeName: lr.consignee?.name || "",
      message: msg,
    });
    setWhatsAppModalOpen(true);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {
        search,
        status: statusFilter,
        paymentMode: paymentFilter,
      };
      if (activeBranch?._id) {
        params.branchId = activeBranch._id;
      }
      const res = await getLorryReceipts(params);
      setLrs(res.lrs || []);
    } catch (err) {
      toast.error("Failed to load Lorry Receipts");
    } finally {
      setLoading(false);
    }
  };

  const loadAuxiliary = async () => {
    try {
      const [branchRes, partyRes] = await Promise.all([getBranches(), getParties()]);
      setBranches(branchRes.branches || []);
      setParties(partyRes.parties || []);
      const defaultBranchId = activeBranch?._id || (branchRes.branches?.length > 0 ? branchRes.branches[0]._id : "");
      if (defaultBranchId && !form.branchId) {
        setForm((prev) => ({ ...prev, branchId: defaultBranchId }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, statusFilter, paymentFilter, activeBranch?._id]);

  useEffect(() => {
    loadAuxiliary();
  }, [activeBranch?._id]);

  // Handle ?bookingId=... and Cmd+K ?search=...&viewId=... query parameters
  useEffect(() => {
    const qSearch = searchParams.get("search");
    const qViewId = searchParams.get("viewId");
    if (qSearch) setSearch(qSearch);
    if (qViewId) {
      getLRById(qViewId)
        .then((res) => {
          const lrDoc = res?.lr || res?.data;
          if (lrDoc) {
            setSelectedLR(lrDoc);
            setViewOpen(true);
          }
        })
        .catch(() => {});
    }
    if (bookingIdParam && allowBooking) {
      getBookingById(bookingIdParam)
        .then((res) => {
          const b = res.booking;
          if (b) {
            setLinkedBooking(b);
            setForm({
              bookingId: b._id,
              branchId: b.branchId?._id || b.branchId,
              loadType: b.loadType || "PTL",
              originCity: b.originCity,
              destinationCity: b.destinationCity,
              deliveryAddress: b.consignee?.address?.street || "",
              consignor: b.consignor,
              consignee: b.consignee,
              eWayBillNumber: "",
              consignorInvoiceNumber: "",
              declaredValue: 0,
              cargoDetails: b.items.map((it) => ({
                description: it.commodityName,
                packagingType: it.packagingType,
                quantity: it.quantity,
                actualWeightKg: it.actualWeightKg,
                chargedWeightKg: it.chargedWeightKg,
              })),
              freightBreakup: b.charges,
              paymentMode: b.paymentMode,
              riskType: "OWNERS_RISK",
            });
            setCreateOpen(true);
          }
        })
        .catch(() => {
          toast.error("Could not fetch referenced booking.");
        });
    }
  }, [bookingIdParam]);

  const handleCreateLRSubmit = async (e) => {
    e.preventDefault();
    setCreateSubmitting(true);
    try {
      const res = await createLR(form);
      toast.success(res.message || "LR generated successfully!");
      setCreateOpen(false);
      setLinkedBooking(null);
      clearUrlQueryParams(["bookingId"]);
      loadData();

      // Open print modal immediately for the generated LR!
      handleOpenPrint(res.lr);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to generate LR");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleOpenPrint = async (lr) => {
    setPrintModalOpen(true);
    setPrintLoading(true);
    try {
      const res = await getLRById(lr._id);
      setPrintData(res.lr);
      recordPrint(lr._id); // log print audit
    } catch (err) {
      toast.error("Failed to load printable LR details");
      setPrintModalOpen(false);
    } finally {
      setPrintLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!printData) return;
    try {
      setDownloadingPdf(true);
      const filename = `LR-${printData.lrNumber || "Bilty"}-${selectedCopy}.pdf`;
      await downloadElementAsPdf("printable-lr-container", filename);
      toast.success(`PDF downloaded: ${filename}`);
      if (printData._id) {
        recordPrint(printData._id, selectedCopy).catch(() => {});
      }
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      toast.error("Cancellation reason is required.");
      return;
    }
    setCancelSubmitting(true);
    try {
      await cancelLR(cancelLRId, cancelReason);
      toast.success("LR cancelled successfully.");
      setCancelOpen(false);
      setCancelReason("");
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel LR");
    } finally {
      setCancelSubmitting(false);
    }
  };

  // KPIs
  const paidCount = lrs.filter((l) => l.paymentMode === "PAID").length;
  const toPayCount = lrs.filter((l) => l.paymentMode === "TO-PAY").length;
  const tbbCount = lrs.filter((l) => l.paymentMode === "TBB").length;

  const columns = [
    {
      key: "lrNumber",
      label: "LR # & Date",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700 text-sm">{r.lrNumber}</span>
          <span className="text-[11px] text-slate-500 font-mono">
            {new Date(r.lrDate || r.createdAt).toLocaleDateString("en-IN", {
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
      label: "Origin ➔ Destination",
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
          <span className="font-bold text-slate-900 truncate">{r.consignor?.name}</span>
          <span className="text-slate-500 text-[11px] truncate">To: {r.consignee?.name}</span>
        </div>
      ),
    },
    {
      key: "eWayBill",
      label: "E-Way Bill #",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-700">
          {r.eWayBillNumber || "Exempt / Direct"}
        </span>
      ),
    },
    {
      key: "cargo",
      label: "Cargo (Pkgs & Wt)",
      render: (r) => (
        <div className="flex flex-col font-mono text-xs">
          <span className="font-bold text-slate-900">{r.totalPackages} pkgs</span>
          <span className="text-[11px] text-slate-500">{r.totalChargedWeightKg} kg</span>
        </div>
      ),
    },
    {
      key: "freight",
      label: "Freight Amount",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-mono font-bold text-slate-900">
            ₹{(r.freightBreakup?.netTotal || 0).toLocaleString()}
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
        let badge = "bg-blue-50 text-blue-700 border-blue-200";
        if (r.status === "DELIVERED") badge = "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (r.status === "IN_TRANSIT" || r.status === "LOADED") badge = "bg-indigo-50 text-indigo-700 border-indigo-200";
        if (r.status === "CANCELLED") badge = "bg-rose-50 text-rose-700 border-rose-200";

        return (
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${badge}`}>
            {r.status}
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
            variant="outline"
            onClick={() => handleOpenPrint(r)}
            className="h-8 px-2 text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center gap-1 shadow-sm"
            title="Download PDF or Print Bilty"
          >
            <FileDown className="size-3.5" /> PDF / Print
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => handleOpenWhatsApp(r)}
            className="h-8 px-2 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50 flex items-center gap-1 shadow-sm"
            title="Share Bilty on WhatsApp"
          >
            <Share2 className="size-3.5 text-emerald-600" /> WhatsApp
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setBarcodeLR(r);
              setBarcodeModalOpen(true);
            }}
            className="h-8 px-2 text-xs font-bold border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 flex items-center gap-1 shadow-sm"
            title="Print Thermal Barcode / QR Carton Stickers"
          >
            <Barcode className="size-3.5 text-amber-700" /> Stickers
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedLR(r);
              setViewOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View 360° LR Details"
          >
            <Eye className="size-4" />
          </Button>

          {r.status !== "DELIVERED" && r.status !== "CANCELLED" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCancelLRId(r._id);
                setCancelOpen(true);
              }}
              className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
              title="Cancel LR"
            >
              <XCircle className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Lorry Receipt (LR / Bilty) Engine"
        description={`Active Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • Sequential atomic bilty generator, GST Reverse Charge mechanism, and official 4-copy printable freight note.`}
      />

      {/* Mode Switcher: All LRs vs PTL Godown Stock Register */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={() => setLrPageMode("list")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            lrPageMode === "list"
              ? "bg-slate-900 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <FileText className="size-3.5" />
          All LR / Bilties
        </button>
        <button
          type="button"
          onClick={() => setLrPageMode("godown")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            lrPageMode === "godown"
              ? "bg-amber-500 text-white shadow-sm"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <Package className="size-3.5" />
          PTL / Godown Stock Register
        </button>
      </div>

      {lrPageMode === "godown" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <StatsCard
              label="Pending LRs in Godown"
              value={godownData.stats?.totalPendingLrs || 0}
              hint="Awaiting truck loading"
              icon={FileText}
              tone="bg-amber-600 text-white"
            />
            <StatsCard
              label="Packages in Godown"
              value={godownData.stats?.totalGodownPackages || 0}
              hint="Total cartons / bags on floor"
              icon={Package}
              tone="bg-blue-600 text-white"
            />
            <StatsCard
              label="Total Godown Weight"
              value={`${Number(godownData.stats?.totalGodownWeightKg || 0).toLocaleString("en-IN")} kg`}
              hint="Charged cargo weight"
              icon={Truck}
              tone="bg-indigo-600 text-white"
            />
            <StatsCard
              label="Aging > 48 Hours"
              value={godownData.stats?.agingOver48Hours || 0}
              hint="Priority dispatch required"
              icon={AlertTriangle}
              tone="bg-rose-600 text-white"
            />
          </div>

          {(godownData.byBranch || []).length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {godownData.byBranch.map((b) => (
                <div
                  key={b.branchId}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
                >
                  <span className="font-mono font-bold text-blue-700">[{b.branchCode}]</span>{" "}
                  {b.branchName}: <strong>{b.lrCount} LRs</strong> ({b.packages} pkgs •{" "}
                  {Number(b.weightKg || 0).toLocaleString("en-IN")} kg)
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative w-64">
                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search LR #, City, Party, or Bay..."
                  value={godownSearch}
                  onChange={(e) => setGodownSearch(e.target.value)}
                  className="pl-8 h-9 rounded-xl text-xs"
                />
              </div>
              <select
                value={godownLoadType}
                onChange={(e) => setGodownLoadType(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="ALL">All Load Types</option>
                <option value="PTL">PTL (Part-Load)</option>
                <option value="FTL">FTL (Full Truck)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={loadGodownStock}
                className="rounded-xl text-xs font-bold h-9"
              >
                Refresh Stock
              </Button>
              {allowTrips && (
                <Button
                  size="sm"
                  onClick={() => router.push("/admin/trips")}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold h-9"
                >
                  <Truck className="size-3.5 mr-1.5" />
                  Load in Trip Manifest
                </Button>
              )}
            </div>
          </div>

          <DataTable
            columns={[
              {
                key: "lrNumber",
                label: "LR # & Age",
                render: (r) => (
                  <div>
                    <span className="font-mono font-bold text-blue-700 text-xs">{r.lrNumber}</span>
                    <p
                      className={`text-[10px] font-bold mt-0.5 ${
                        r.ageHours >= 48 ? "text-rose-600" : "text-slate-500"
                      }`}
                    >
                      In Godown: {r.ageHours >= 24 ? `${Math.floor(r.ageHours / 24)}d` : `${r.ageHours}h`}
                    </p>
                  </div>
                ),
              },
              {
                key: "route",
                label: "Hub ➔ Destination",
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-bold text-slate-800">
                      {r.originCity} ➔ {r.destinationCity}
                    </p>
                    <span className="text-[10px] text-slate-500">
                      Hub: {r.branchId?.name || "Head Office"} ({r.loadType})
                    </span>
                  </div>
                ),
              },
              {
                key: "parties",
                label: "Shipper / Receiver",
                render: (r) => (
                  <div className="text-xs max-w-[200px]">
                    <p className="font-semibold text-slate-800 truncate">{r.consignor?.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">➔ {r.consignee?.name}</p>
                  </div>
                ),
              },
              {
                key: "cargo",
                label: "Godown Stock",
                render: (r) => (
                  <div className="text-xs font-mono">
                    <p className="font-bold text-slate-900">{r.totalPackages || 0} pkgs</p>
                    <p className="text-[11px] text-slate-500">
                      {Number(r.totalChargedWeightKg || 0).toLocaleString("en-IN")} kg
                    </p>
                  </div>
                ),
              },
              {
                key: "godownBay",
                label: "Bay / Rack",
                render: (r) => (
                  <div className="text-xs">
                    {r.godownBay ? (
                      <span className="inline-flex rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono font-bold text-amber-800">
                        {r.godownBay}
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[11px]">Unassigned</span>
                    )}
                    {r.godownNotes && (
                      <p className="text-[10px] text-slate-500 mt-0.5">{r.godownNotes}</p>
                    )}
                  </div>
                ),
              },
              {
                key: "actions",
                label: "Actions",
                render: (r) =>
                  canWriteLR ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedGodownLr(r);
                        setBayForm({
                          godownBay: r.godownBay || "",
                          godownNotes: r.godownNotes || "",
                        });
                        setBayModalOpen(true);
                      }}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-bold"
                    >
                      Set Bay
                    </Button>
                  ) : (
                    <span className="text-[11px] text-slate-400">View Only</span>
                  ),
              },
            ]}
            rows={godownData.lrs || []}
            loading={godownLoading}
            empty={
              <div className="py-10 text-center text-xs text-slate-500">
                No pending LRs sitting in godown! All consignments are dispatched.
              </div>
            }
          />

          <Dialog open={bayModalOpen} onOpenChange={setBayModalOpen}>
            <DialogContent className="max-w-sm bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
              <DialogHeader>
                <DialogTitle className="text-base font-bold">
                  Assign Godown Bay — {selectedGodownLr?.lrNumber}
                </DialogTitle>
              </DialogHeader>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!selectedGodownLr) return;
                  try {
                    await updateGodownBay(selectedGodownLr._id, bayForm);
                    toast.success("Godown bay updated");
                    setBayModalOpen(false);
                    loadGodownStock();
                  } catch (err) {
                    toast.error(err?.response?.data?.message || "Failed to update bay");
                  }
                }}
                className="space-y-3 mt-3"
              >
                <div>
                  <Label className="text-xs font-bold">Godown Bay / Rack #</Label>
                  <Input
                    placeholder="e.g. Bay A-2, Mumbai Lane"
                    value={bayForm.godownBay}
                    onChange={(e) => setBayForm({ ...bayForm, godownBay: e.target.value })}
                    className="mt-1 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold">Hold / Cross-Dock Notes</Label>
                  <Input
                    placeholder="e.g. Hold for evening container"
                    value={bayForm.godownNotes}
                    onChange={(e) => setBayForm({ ...bayForm, godownNotes: e.target.value })}
                    className="mt-1 rounded-xl text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setBayModalOpen(false)}
                    className="rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
                  >
                    Save Bay
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      ) : (
        <>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
        <StatsCard
          label="Total LRs Issued"
          value={loading ? "..." : lrs.length}
          hint="Sequential Atomic Bilties"
          icon={FileText}
          tone="bg-blue-600 text-white"
        />

        <StatsCard
          label="Paid Consignments"
          value={loading ? "..." : paidCount}
          hint="Origin branch collection"
          icon={CheckCircle2}
          tone="bg-emerald-600 text-white"
        />

        <StatsCard
          label="To-Pay (POD Collect)"
          value={loading ? "..." : toPayCount}
          hint="Destination door collection"
          icon={Truck}
          tone="bg-indigo-600 text-white"
        />

        <StatsCard
          label="TBB (Corporate Credit)"
          value={loading ? "..." : tbbCount}
          hint="Monthly invoice ledger accounts"
          icon={CreditCard}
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
              placeholder="Search by LR #, E-Way Bill, Shipper, Receiver, or City..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="GENERATED">Generated (Pending Loading)</option>
            <option value="LOADED">Loaded on Truck</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="DELIVERED">Delivered (POD Verified)</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Payment Modes</option>
            <option value="TBB">TBB (To Be Billed)</option>
            <option value="PAID">PAID</option>
            <option value="TO-PAY">TO-PAY</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setScannerLR(null);
              setScannerModalOpen(true);
            }}
            className="rounded-xl border-indigo-300 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 text-xs font-bold shadow-sm flex items-center gap-1.5 h-9"
            title="Scan cartons with wireless/USB barcode gun or keyboard"
          >
            <ScanLine className="size-4 text-indigo-600" />
            Dock Scanner
          </Button>

          <Button
            onClick={() => {
              setLinkedBooking(null);
              setCreateOpen(true);
            }}
            className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2 h-9"
          >
            <Plus className="size-4" /> Issue Direct LR
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={lrs}
        loading={loading}
        empty={
          <div className="flex flex-col items-center justify-center gap-3 py-6">
            <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
              <FileText className="size-6" />
            </div>
            <div className="text-center">
              <p className="font-bold text-slate-800 text-sm">No Lorry Receipts issued yet</p>
              <p className="text-xs text-slate-400 mt-0.5">Issue sequential atomic bilties directly or convert them from confirmed bookings.</p>
            </div>
            <Button
              onClick={() => {
                setLinkedBooking(null);
                setCreateOpen(true);
              }}
              className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
            >
              <Plus className="size-4" />
              Issue Direct LR
            </Button>
          </div>
        }
      />

      {/* ================= ISSUE LR MODAL (DIRECT OR FROM BOOKING) ================= */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) clearUrlQueryParams(["bookingId"]);
        }}
      >
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileText className="size-6 text-blue-600" />
                {linkedBooking
                  ? `Convert Booking #${linkedBooking.bookingNumber} to Lorry Receipt`
                  : "Issue Direct Lorry Receipt (Bilty)"}
              </span>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 border border-blue-200 uppercase font-mono">
                Atomic Series: LR/0001
              </span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateLRSubmit} className="space-y-6 mt-4">
            {linkedBooking && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 flex items-center justify-between">
                <span>
                  Converting confirmed Booking: <strong>#{linkedBooking.bookingNumber}</strong>
                </span>
                <span className="font-mono font-bold text-sm">
                  Net Freight: ₹{(linkedBooking.charges?.netTotal || 0).toLocaleString()} ({linkedBooking.paymentMode})
                </span>
              </div>
            )}

            {/* Mandatory Regulatory Compliance Row */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider block">
                1. Regulatory Compliance & Invoices
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">GST E-Way Bill Number</Label>
                  <Input
                    placeholder="12-digit E-Way Bill #"
                    value={form.eWayBillNumber}
                    onChange={(e) => setForm({ ...form, eWayBillNumber: e.target.value })}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold uppercase shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Consignor Commercial Invoice #</Label>
                  <Input
                    placeholder="e.g. INV-2026-901"
                    value={form.consignorInvoiceNumber}
                    onChange={(e) => setForm({ ...form, consignorInvoiceNumber: e.target.value })}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Declared Goods Value (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Declared cargo value"
                    value={form.declaredValue}
                    onChange={(e) => setForm({ ...form, declaredValue: e.target.value })}
                    className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold shadow-sm"
                  />
                </div>
              </div>
            </div>

            {/* Shipper & Receiver Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide block">
                    Shipper / Consignor (Sender) *
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <select
                      onChange={async (e) => {
                        const p = parties.find((party) => party._id === e.target.value);
                        if (p) {
                          setForm((prev) => ({
                            ...prev,
                            consignor: {
                              name: p.name,
                              phone: p.phone || "",
                              gstin: p.gstin || "",
                              address: p.address || { street: "", city: "", state: "", pincode: "" },
                            },
                            paymentMode: p.defaultPaymentMode || prev.paymentMode,
                          }));
                          try {
                            const cRes = await getPartyCreditStatus(p._id);
                            if (cRes?.success) setShipperCreditStatus(cRes.creditStatus);
                          } catch {
                            setShipperCreditStatus(null);
                          }
                        } else {
                          setShipperCreditStatus(null);
                        }
                      }}
                      className="h-7 text-[10px] border border-blue-200 rounded-md px-2 bg-blue-50 text-blue-800 font-semibold max-w-[170px]"
                    >
                      <option value="">-- Quick Select Party --</option>
                      {parties.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {canCreateParty && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickPartyRole("CONSIGNOR");
                          setQuickPartyOpen(true);
                        }}
                        className="h-7 px-2 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[10px] font-bold text-blue-700 transition shrink-0"
                        title="Register New Party"
                      >
                        + Add
                      </button>
                    )}
                  </div>
                </div>
                <Input
                  required
                  placeholder="Shipper Business Name"
                  value={form.consignor.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      consignor: { ...form.consignor, name: e.target.value },
                    })
                  }
                  className="h-10 rounded-xl border-slate-200 text-xs font-semibold shadow-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    placeholder="Mobile / Phone"
                    value={form.consignor.phone}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consignor: { ...form.consignor, phone: e.target.value },
                      })
                    }
                    className="h-10 rounded-xl border-slate-200 text-xs font-mono shadow-sm"
                  />
                  <Input
                    placeholder="15-digit GSTIN"
                    value={form.consignor.gstin}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consignor: { ...form.consignor, gstin: e.target.value.toUpperCase() },
                      })
                    }
                    className="h-10 rounded-xl border-slate-200 text-xs font-mono uppercase shadow-sm"
                  />
                </div>
                {shipperCreditStatus &&
                  (shipperCreditStatus.creditLimit > 0 ||
                    shipperCreditStatus.outstandingBalance > 0) && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-[11px] font-semibold flex items-center justify-between ${
                        shipperCreditStatus.isOverLimit ||
                        shipperCreditStatus.isCreditDaysExceeded
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : shipperCreditStatus.isNearLimit
                          ? "bg-amber-50 border-amber-300 text-amber-900"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <span>
                        {shipperCreditStatus.isOverLimit
                          ? "⚠️ Credit Limit Exceeded"
                          : shipperCreditStatus.isCreditDaysExceeded
                          ? "⚠️ Credit Days Overdue"
                          : "Credit Exposure"}
                      </span>
                      <span className="font-mono">
                        ₹{Number(shipperCreditStatus.outstandingBalance || 0).toLocaleString("en-IN")}
                        {shipperCreditStatus.creditLimit > 0 &&
                          ` / ₹${Number(shipperCreditStatus.creditLimit).toLocaleString("en-IN")}`}
                      </span>
                    </div>
                  )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-xs font-extrabold text-slate-800 uppercase tracking-wide block">
                    Receiver / Consignee (Destination) *
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <select
                      onChange={(e) => {
                        const p = parties.find((party) => party._id === e.target.value);
                        if (p) {
                          setForm((prev) => ({
                            ...prev,
                            consignee: {
                              name: p.name,
                              phone: p.phone || "",
                              gstin: p.gstin || "",
                              address: p.address || { street: "", city: "", state: "", pincode: "" },
                            },
                            destinationCity: p.address?.city || prev.destinationCity,
                          }));
                        }
                      }}
                      className="h-7 text-[10px] border border-blue-200 rounded-md px-2 bg-blue-50 text-blue-800 font-semibold max-w-[170px]"
                    >
                      <option value="">-- Quick Select Party --</option>
                      {parties.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {canCreateParty && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickPartyRole("CONSIGNEE");
                          setQuickPartyOpen(true);
                        }}
                        className="h-7 px-2 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[10px] font-bold text-blue-700 transition shrink-0"
                        title="Register New Party"
                      >
                        + Add
                      </button>
                    )}
                  </div>
                </div>
                <Input
                  required
                  placeholder="Receiver Business Name"
                  value={form.consignee.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      consignee: { ...form.consignee, name: e.target.value },
                    })
                  }
                  className="h-10 rounded-xl border-slate-200 text-xs font-semibold shadow-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    placeholder="Mobile / Phone"
                    value={form.consignee.phone}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consignee: { ...form.consignee, phone: e.target.value },
                      })
                    }
                    className="h-10 rounded-xl border-slate-200 text-xs font-mono shadow-sm"
                  />
                  <Input
                    placeholder="15-digit GSTIN"
                    value={form.consignee.gstin}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        consignee: { ...form.consignee, gstin: e.target.value.toUpperCase() },
                      })
                    }
                    className="h-10 rounded-xl border-slate-200 text-xs font-mono uppercase shadow-sm"
                  />
                </div>
                {shipperCreditStatus &&
                  (shipperCreditStatus.creditLimit > 0 ||
                    shipperCreditStatus.outstandingBalance > 0) && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-[11px] font-semibold flex items-center justify-between ${
                        shipperCreditStatus.isOverLimit ||
                        shipperCreditStatus.isCreditDaysExceeded
                          ? "bg-rose-50 border-rose-300 text-rose-800"
                          : shipperCreditStatus.isNearLimit
                          ? "bg-amber-50 border-amber-300 text-amber-900"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <span>
                        {shipperCreditStatus.isOverLimit
                          ? "⚠️ Credit Limit Exceeded"
                          : shipperCreditStatus.isCreditDaysExceeded
                          ? "⚠️ Credit Days Overdue"
                          : "Credit Exposure"}
                      </span>
                      <span className="font-mono">
                        ₹{Number(shipperCreditStatus.outstandingBalance || 0).toLocaleString("en-IN")}
                        {shipperCreditStatus.creditLimit > 0 &&
                          ` / ₹${Number(shipperCreditStatus.creditLimit).toLocaleString("en-IN")}`}
                      </span>
                    </div>
                  )}
              </div>
            </div>

            {/* Origin & Destination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">Origin Station / Hub *</Label>
                <Input
                  required
                  value={form.originCity}
                  onChange={(e) => setForm({ ...form, originCity: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-medium shadow-sm"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Destination Delivery Station *</Label>
                <Input
                  required
                  value={form.destinationCity}
                  onChange={(e) => setForm({ ...form, destinationCity: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-medium shadow-sm"
                />
              </div>
            </div>

            {/* Cargo Details */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-sm">
              <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider block">
                Cargo Specifications & Weights
              </span>
              <div className="space-y-3">
                {form.cargoDetails.map((c, i) => (
                  <div key={i} className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="sm:col-span-2">
                      <Label className="text-[11px] text-slate-500 font-bold">Description of Goods</Label>
                      <Input
                        placeholder="e.g. Cotton Fabrics, Industrial Parts"
                        value={c.description}
                        onChange={(e) => {
                          const copy = [...form.cargoDetails];
                          copy[i].description = e.target.value;
                          setForm({ ...form, cargoDetails: copy });
                        }}
                        className="mt-1 h-10 rounded-xl border-slate-200 bg-white text-xs font-medium shadow-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500 font-bold">Total Packages</Label>
                      <Input
                        type="number"
                        min="1"
                        placeholder="Packages count"
                        value={c.quantity}
                        onChange={(e) => {
                          const copy = [...form.cargoDetails];
                          copy[i].quantity = e.target.value;
                          setForm({ ...form, cargoDetails: copy });
                        }}
                        className="mt-1 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold text-center shadow-sm"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] text-slate-500 font-bold">Charged Weight (KG)</Label>
                      <Input
                        type="number"
                        min="0"
                        placeholder="Charged Wt"
                        value={c.chargedWeightKg}
                        onChange={(e) => {
                          const copy = [...form.cargoDetails];
                          copy[i].chargedWeightKg = e.target.value;
                          setForm({ ...form, cargoDetails: copy });
                        }}
                        className="mt-1 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold text-right text-blue-900 shadow-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Freight & Payment Terms */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
              {contractCalculation?.matched && (
                <div className="sm:col-span-3 bg-emerald-50 border border-emerald-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900 shadow-xs">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="size-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold flex items-center gap-1.5 flex-wrap">
                        <span>Contract Rate Applied:</span>
                        <span className="bg-emerald-200/80 px-2 py-0.5 rounded text-emerald-900 font-mono">
                          {contractCalculation.contractNumber}
                        </span>
                        <span>•</span>
                        <span>{contractCalculation.corridor}</span>
                        <span className="text-emerald-700">
                          @ ₹{contractCalculation.rateLine.baseRate}/{contractCalculation.rateLine.rateBasis?.replace("PER_", "")}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-700 mt-1 font-mono">
                        Basic: ₹{contractCalculation.calculation.basicFreight.toLocaleString()} + Hamali: ₹{contractCalculation.calculation.hamali}
                        {contractCalculation.calculation.doorDelivery > 0 ? ` + Door Delivery: ₹${contractCalculation.calculation.doorDelivery}` : ""}
                        {` + Bilty: ₹${contractCalculation.calculation.stationaryLR}`}
                        {` + FSC (${contractCalculation.calculation.fscPercent}%): ₹${contractCalculation.calculation.fuelSurcharge}`}
                        {` = SubTotal: ₹${contractCalculation.calculation.subTotal.toLocaleString()} + GST (${contractCalculation.calculation.gstPercent}%): ₹${contractCalculation.calculation.gstAmount.toLocaleString()}`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-black text-sm bg-emerald-600 text-white px-3 py-1 rounded-lg w-fit">
                    ₹{contractCalculation.calculation.netTotal.toLocaleString()}
                  </span>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700">Net Payable Freight (₹) *</Label>
                  <button
                    type="button"
                    onClick={handleAutoFetchRate}
                    disabled={rateFetching}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition"
                  >
                    {rateFetching ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Scale className="size-3 text-orange-500" />
                    )}
                    <span>⚡ Fetch Contract Rate</span>
                  </button>
                </div>
                <Input
                  type="number"
                  min="0"
                  value={form.freightBreakup?.netTotal || 0}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      freightBreakup: {
                        ...form.freightBreakup,
                        netTotal: Number(e.target.value),
                        subTotal: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1.5 h-10 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold text-blue-900 shadow-sm"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Payment Mode *</Label>
                <select
                  value={form.paymentMode}
                  onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                  className="mt-1.5 w-full h-10 rounded-xl border border-blue-300 bg-white px-3 py-2 text-xs font-bold font-mono text-blue-700 shadow-sm"
                >
                  <option value="TBB">TBB (To Be Billed / Corporate Credit)</option>
                  <option value="PAID">PAID (Advance Cash/Bank)</option>
                  <option value="TO-PAY">TO-PAY (Collect on Delivery)</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Transit Risk</Label>
                <select
                  value={form.riskType}
                  onChange={(e) => setForm({ ...form, riskType: e.target.value })}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-sm"
                >
                  <option value="OWNERS_RISK">Owner's Risk (Standard Consignment)</option>
                  <option value="CARRIERS_RISK">Carrier's Risk (Transport Insured)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCreateOpen(false);
                  clearUrlQueryParams(["bookingId"]);
                }}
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
                    Generating Bilty...
                  </>
                ) : (
                  <>
                    <FileText className="size-4" />
                    Generate & Print Official Bilty
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QuickAddPartyModal
        open={quickPartyOpen}
        onOpenChange={setQuickPartyOpen}
        defaultPartyType={quickPartyRole}
        onCreated={(created) => {
          setParties((prev) => [created, ...prev]);
          if (quickPartyRole === "CONSIGNOR") {
            setForm((prev) => ({
              ...prev,
              consignor: {
                name: created.name,
                phone: created.phone || "",
                gstin: created.gstin || "",
                address: created.address || { street: "", city: "", state: "", pincode: "" },
              },
              paymentMode: created.defaultPaymentMode || prev.paymentMode,
            }));
          } else {
            setForm((prev) => ({
              ...prev,
              consignee: {
                name: created.name,
                phone: created.phone || "",
                gstin: created.gstin || "",
                address: created.address || { street: "", city: "", state: "", pincode: "" },
              },
              destinationCity: created.address?.city || prev.destinationCity,
            }));
          }
        }}
      />

      {/* ================= OFFICIAL 4-COPY PRINTABLE BILTY MODAL ================= */}
      <Dialog open={printModalOpen} onOpenChange={setPrintModalOpen}>
        <DialogContent className="max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Printer className="size-5 text-indigo-600" />
                <DialogTitle className="text-lg font-bold">
                  Official 4-Copy Lorry Receipt (Bilty)
                </DialogTitle>
              </div>

              {/* Copy Selector Tabs */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { id: "CONSIGNOR", label: "Consignor Copy", color: "text-emerald-700" },
                  { id: "CONSIGNEE", label: "Consignee Copy", color: "text-rose-700" },
                  { id: "DRIVER", label: "Driver Copy", color: "text-amber-700" },
                  { id: "FILE", label: "Record / Accounts", color: "text-blue-700" },
                ].map((copy) => (
                  <button
                    key={copy.id}
                    onClick={() => setSelectedCopy(copy.id)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition ${
                      selectedCopy === copy.id
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {copy.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  onClick={handleDownloadPdf}
                  disabled={downloadingPdf || printLoading}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  {downloadingPdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  {downloadingPdf ? "Generating PDF..." : "Download PDF (A4)"}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 shadow-sm hover:bg-slate-50"
                >
                  <Printer className="size-3.5 text-slate-500" /> Print
                </Button>

                {printData && (
                  <a
                    href={(() => {
                      const rawPhone = String(
                        printData.consignee?.phone || printData.consignor?.phone || ""
                      ).replace(/\D/g, "");
                      const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
                      const origin =
                        typeof window !== "undefined" ? window.location.origin : "";
                      const text = [
                        `*${user?.companyId?.name || "TMS SaaS"} — LR / Bilty*`,
                        printData.trackingId ? `Tracking ID: ${printData.trackingId}` : "",
                        `LR #: ${printData.lrNumber || "-"}`,
                        `Route: ${printData.originCity || "-"} -> ${printData.destinationCity || "-"}`,
                        `Consignor: ${printData.consignor?.name || "-"}`,
                        `Consignee: ${printData.consignee?.name || "-"}`,
                        `Freight: ₹${Number(printData.freightBreakup?.netTotal || 0).toLocaleString("en-IN")} (${printData.paymentMode || "TBB"})`,
                        origin ? `Track Live: ${origin}/track?lr=${encodeURIComponent(printData.trackingId || printData.lrNumber || "")}` : "",
                      ]
                        .filter(Boolean)
                        .join("\n");
                      return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-green-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-green-700 transition"
                  >
                    WhatsApp Bilty
                  </a>
                )}
              </div>
            </div>
          </DialogHeader>

          {printLoading ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2 className="size-8 animate-spin text-indigo-600" />
            </div>
          ) : printData ? (
            /* Printable LR Layout (Indian Transport Standard Format) */
            <div id="printable-lr-container" className="mt-4 overflow-hidden rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-sm print:shadow-none">
              {/* Executive Dark-Navy Statutory Header Bar */}
              <div className="bg-[#0f1d40] px-5 py-2.5 text-white flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-200">
                  Carriage by Road Act 2007 • Goods Transport Consignment Note
                  {printData.trackingId ? ` • AWB: ${printData.trackingId}` : ""}
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-white/15 text-white ring-1 ring-white/25">
                  {selectedCopy === "CONSIGNOR" && "CONSIGNOR / SHIPPER COPY (ORIGINAL)"}
                  {selectedCopy === "CONSIGNEE" && "CONSIGNEE / DELIVERY COPY"}
                  {selectedCopy === "DRIVER" && "DRIVER / LORRY WAYBILL COPY"}
                  {selectedCopy === "FILE" && "FILE & ACCOUNTS RECORD COPY"}
                </span>
              </div>

              <div className="p-5 space-y-4">
              {/* Company Masthead */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {printData.companyId?.logo?.url ? (
                    <img
                      src={printData.companyId.logo.url}
                      alt="Logo"
                      className="h-16 w-28 object-contain rounded-lg border border-slate-200 p-1 bg-white"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#0f1d40] text-white font-black text-xl shadow-xs">
                      TMS
                    </div>
                  )}
                  <div>
                    <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
                      {printData.companyId?.legalName || printData.companyId?.name || "Goods Transport Carrier"}
                    </h1>
                    <p className="text-[11px] text-slate-600 leading-tight mt-0.5">
                      {printData.branchId?.name} Branch • Phone: {printData.branchId?.phone || printData.companyId?.phone}
                    </p>
                    <p className="text-[11px] font-mono text-slate-700 mt-0.5">
                      GSTIN: {printData.branchId?.gstin || printData.companyId?.gstin || "NOT PROVIDED"} • PAN: {printData.companyId?.pan || "N/A"}
                    </p>
                  </div>
                </div>

                <div className="text-right border border-slate-200 px-4 py-2.5 rounded-xl bg-slate-50/90 shrink-0">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">Lorry Receipt (LR) #</span>
                  <span className="text-xl font-black font-mono text-[#0f1d40] block">{printData.lrNumber}</span>
                  <span className="text-[11px] font-mono text-slate-600 mt-0.5 block">
                    Date: {new Date(printData.lrDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </span>
                </div>
              </div>

              {/* Route & Statutory Details Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">Origin Station</span>
                  <strong className="text-sm font-sans text-slate-900">{printData.originCity}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">Destination Station</span>
                  <strong className="text-sm font-sans text-slate-900">{printData.destinationCity}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">E-Way Bill #</span>
                  <strong className="text-xs text-slate-900">{printData.eWayBillNumber || "EXEMPT"}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 uppercase block font-sans font-bold">Party Invoice #</span>
                  <strong className="text-xs text-slate-900">{printData.consignorInvoiceNumber || "—"}</strong>
                </div>
              </div>

              {/* Shipper & Consignee Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="space-y-1 sm:border-r sm:border-slate-200 sm:pr-3">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Consignor (Shipper)</p>
                  <p className="font-bold text-slate-900 text-sm">{printData.consignor?.name}</p>
                  <p className="text-slate-600">{[printData.consignor?.address?.street, printData.consignor?.address?.city].filter(Boolean).join(", ")}</p>
                  <p className="font-mono text-slate-700">GSTIN: {printData.consignor?.gstin || "Unregistered"}</p>
                </div>
                <div className="space-y-1 sm:pl-1">
                  <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Consignee (Receiver)</p>
                  <p className="font-bold text-slate-900 text-sm">{printData.consignee?.name}</p>
                  <p className="text-slate-600">{[printData.consignee?.address?.street || printData.deliveryAddress, printData.consignee?.address?.city].filter(Boolean).join(", ")}</p>
                  <p className="font-mono text-slate-700">GSTIN: {printData.consignee?.gstin || "Unregistered"}</p>
                </div>
              </div>

              {/* Goods Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[520px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0f1d40] text-slate-100 text-left text-[11px] uppercase tracking-wider">
                    <th className="p-2.5 border-r border-white/10">Packages</th>
                    <th className="p-2.5 border-r border-white/10">Description of Goods</th>
                    <th className="p-2.5 border-r border-white/10 text-right">Actual Wt (KG)</th>
                    <th className="p-2.5 border-r border-white/10 text-right">Charged Wt (KG)</th>
                    <th className="p-2 text-right">Rate Type</th>
                  </tr>
                </thead>
                <tbody>
                  {printData.cargoDetails?.map((it, idx) => (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="p-2 border-r border-slate-900 font-bold">{it.quantity} {it.packagingType}</td>
                      <td className="p-2 border-r border-slate-900">{it.description}</td>
                      <td className="p-2 border-r border-slate-900 font-mono text-right">{it.actualWeightKg}</td>
                      <td className="p-2 border-r border-slate-900 font-mono font-bold text-right">{it.chargedWeightKg}</td>
                      <td className="p-2 text-right font-mono">{printData.freightBreakup?.rateType || "PER_KG"}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold border-t border-slate-900 font-mono">
                    <td className="p-2 border-r border-slate-900">{printData.totalPackages} Total Pkgs</td>
                    <td className="p-2 border-r border-slate-900">Total Charged Weight</td>
                    <td className="p-2 border-r border-slate-900 text-right">{printData.totalActualWeightKg} kg</td>
                    <td className="p-2 border-r border-slate-900 text-right">{printData.totalChargedWeightKg} kg</td>
                    <td className="p-2"></td>
                  </tr>
                </tbody>
              </table>
              </div>

              {/* Bottom: Bank Details & Freight Breakdown */}
              <div className="grid grid-cols-2 gap-4">
                {/* Bank Details & Terms */}
                <div className="space-y-2 text-[10px] text-slate-600 border border-slate-900 p-2.5 rounded-lg">
                  <p className="font-bold text-slate-900 uppercase">Payment & Remittance Account:</p>
                  <p className="font-mono">
                    Bank: {printData.companyId?.bankDetails?.bankName || "HDFC Bank"} • A/C: {printData.companyId?.bankDetails?.accountNumber || "-"}
                    <br />
                    IFSC: {printData.companyId?.bankDetails?.ifscCode || "-"} • UPI: {printData.companyId?.bankDetails?.upiId || "-"}
                  </p>
                  <p className="pt-1 border-t border-slate-200 leading-tight">
                    {printData.companyId?.settings?.lrTerms || "Goods carried strictly at owner's risk under standard road freight carriage terms."}
                  </p>
                </div>

                {/* Freight Breakup Strip */}
                <div className="border border-slate-900 rounded-lg p-2.5 space-y-1 font-mono text-xs">
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-600">Basic Freight:</span>
                    <span>₹{printData.freightBreakup?.basicFreight || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-600">Hamali / Labor:</span>
                    <span>₹{printData.freightBreakup?.hamali || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-slate-600">LR / Stationary Fee:</span>
                    <span>₹{printData.freightBreakup?.stationaryLR || 0}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-900 pt-1 text-sm font-black text-slate-900">
                    <span className="font-sans">Total Freight ({printData.paymentMode}):</span>
                    <span>₹{(printData.freightBreakup?.netTotal || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-xs">
                <div className="border-t border-dashed border-slate-400 pt-2 text-center">
                  <span className="font-bold">Consignor's Signature / Thumb Impression</span>
                </div>
                <div className="border-t border-dashed border-slate-400 pt-2 text-center">
                  <span className="font-bold">For {printData.companyId?.name} (Authorized Signatory)</span>
                </div>
              </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ================= VIEW 360° LR DETAILS MODAL ================= */}
      <Dialog
        open={viewOpen}
        onOpenChange={(open) => {
          setViewOpen(open);
          if (!open) clearUrlQueryParams(["viewId"]);
        }}
      >
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileText className="size-5 text-blue-600" />
                LR Profile: #{selectedLR?.lrNumber}
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                {selectedLR?.status}
              </span>
            </DialogTitle>
          </DialogHeader>

          {selectedLR && (
            <div className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Shipper (Consignor)</p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedLR.consignor?.name}</p>
                  <p className="text-slate-600 font-mono">{selectedLR.consignor?.phone}</p>
                  <p className="text-slate-500 font-mono text-[11px]">{selectedLR.consignor?.gstin ? `GST: ${selectedLR.consignor.gstin}` : "Unregistered"}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Receiver (Consignee)</p>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">{selectedLR.consignee?.name}</p>
                  <p className="text-slate-600 font-mono">{selectedLR.consignee?.phone}</p>
                  <p className="text-slate-500 font-mono text-[11px]">{selectedLR.consignee?.gstin ? `GST: ${selectedLR.consignee.gstin}` : "Unregistered"}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Origin ➔ Destination:</span>
                  <span className="font-bold text-slate-800">{selectedLR.originCity} ➔ {selectedLR.destinationCity}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">E-Way Bill Number:</span>
                  <span className="font-bold font-mono text-slate-900">{selectedLR.eWayBillNumber || "Exempt"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Packages & Weight:</span>
                  <span className="font-bold font-mono text-slate-900">{selectedLR.totalPackages} pkgs • {selectedLR.totalChargedWeightKg} kg</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold">
                  <span className="text-slate-700">Total Net Freight ({selectedLR.paymentMode}):</span>
                  <span className="text-indigo-800 font-mono">₹{(selectedLR.freightBreakup?.netTotal || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  onClick={() => {
                    setBarcodeLR(selectedLR);
                    setBarcodeModalOpen(true);
                  }}
                  className="bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold gap-1.5 shadow-sm"
                  title="Print Thermal Barcode / QR Stickers"
                >
                  <Barcode className="size-3.5" /> Thermal Stickers
                </Button>

                <Button
                  type="button"
                  onClick={() => {
                    setViewOpen(false);
                    handleOpenWhatsApp(selectedLR);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold gap-1.5 shadow-sm"
                >
                  <Share2 className="size-3.5" /> Share via WhatsApp
                </Button>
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

      {/* ================= CANCEL LR MODAL ================= */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
              <XCircle className="size-5" /> Cancel Lorry Receipt (Bilty)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCancelSubmit} className="space-y-4 mt-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Reason for Cancellation</Label>
              <Input
                required
                placeholder="e.g. Rate revision, duplicate entry, consignor revoked"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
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

      {/* ================= WHATSAPP SHARE MODAL ================= */}
      <WhatsAppShareModal
        open={whatsAppModalOpen}
        onOpenChange={setWhatsAppModalOpen}
        title={whatsAppData.title || "Share Consignment Bilty on WhatsApp"}
        consignorPhone={whatsAppData.consignorPhone}
        consigneePhone={whatsAppData.consigneePhone}
        consignorName={whatsAppData.consignorName}
        consigneeName={whatsAppData.consigneeName}
        initialMessage={whatsAppData.message}
      />

      {/* ================= THERMAL BARCODE LABELS STICKER MODAL ================= */}
      <ConsignmentBarcodeModal
        open={barcodeModalOpen}
        onOpenChange={setBarcodeModalOpen}
        lr={barcodeLR}
        company={user?.companyId}
        onOpenScanner={(lrToScan) => {
          setScannerLR(lrToScan);
          setScannerModalOpen(true);
        }}
      />

      {/* ================= DOCK BARCODE SCANNER VERIFICATION MODAL ================= */}
      <BarcodeScannerModal
        open={scannerModalOpen}
        onOpenChange={setScannerModalOpen}
        targetLR={scannerLR}
      />
        </>
      )}
    </div>
  );
}

export default function LRsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <LRPageContent />
    </Suspense>
  );
}

