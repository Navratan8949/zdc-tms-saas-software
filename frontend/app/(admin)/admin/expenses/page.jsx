"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import { useSearchParams, useRouter, useParams } from "next/navigation";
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
  WalletCards,
  Receipt,
  Truck,
  Building2,
  Fuel,
  Plus,
  Search,
  Eye,
  Download,
  Printer,
  FileDown,
  XCircle,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Coffee,
  FileText,
  Lightbulb,
  Wrench,
  DollarSign,
  Upload,
  ArrowRight,
  User,
  Phone,
  ImageIcon,
  ExternalLink,
} from "lucide-react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import {
  getSettlements,
  getSettlementById,
  createSettlement,
  cancelSettlement,
} from "@/service/account.service";
import {
  getOfficeExpenses,
  createOfficeExpense,
  getOfficeExpenseById,
  cancelOfficeExpense,
} from "@/service/expense.service";
import { getTrips } from "@/service/trip.service";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { toast } from "sonner";
import api from "@/service/api";

const EXPENSE_CATEGORIES = [
  { value: "ALL", label: "All Categories", icon: WalletCards },
  { value: "OFFICE_RENT", label: "Office & Godown Rent", icon: Building2 },
  { value: "ELECTRICITY_WATER", label: "Electricity & Water Bills", icon: Lightbulb },
  { value: "STAFF_SALARY", label: "Staff Salaries & Incentives", icon: User },
  { value: "TEA_PANTRY", label: "Tea, Pantry & Refreshments", icon: Coffee },
  { value: "STATIONARY_PRINTING", label: "Stationary & Bilty Printing", icon: FileText },
  { value: "INTERNET_PHONE", label: "Internet & Phone Recharges", icon: Phone },
  { value: "OFFICE_MAINTENANCE", label: "Office & Shutter Repairs", icon: Wrench },
  { value: "LEGAL_AUDIT", label: "Legal, CA & Audit Fees", icon: Receipt },
  { value: "MISC_PETTY_CASH", label: "Misc Daily Petty Cash", icon: DollarSign },
];

function ExpensesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasTrips } = useCompanyModules();

  const initialTab = params?.tab || searchParams.get("tab") || (hasTrips ? "trip" : "office");
  const [activeTab, setActiveTab] = useState(
    ["trip", "office"].includes(initialTab)
      ? (!hasTrips && initialTab === "trip" ? "office" : initialTab)
      : (hasTrips ? "trip" : "office")
  );

  useEffect(() => {
    if (params?.tab && ["trip", "office"].includes(params.tab)) {
      if (params.tab === "trip" && !hasTrips) {
        setActiveTab("office");
      } else {
        setActiveTab(params.tab);
      }
    }
  }, [params?.tab, hasTrips]);

  useEffect(() => {
    if (activeTab === "trip" && !hasTrips) {
      setActiveTab("office");
      router.replace("/admin/expenses?tab=office", { scroll: false });
    }
  }, [activeTab, hasTrips, router]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    router.replace(`/admin/expenses?tab=${tab}`, { scroll: false });
  };

  // ==========================================
  // TAB 1: TRIP EXPENSES STATE
  // ==========================================
  const [settlements, setSettlements] = useState([]);
  const [settlementsLoading, setSettlementsLoading] = useState(false);
  const [settlementSearch, setSettlementSearch] = useState("");
  const [settlementStats, setSettlementStats] = useState({
    totalExpenses: 0,
    totalDiesel: 0,
    totalTolls: 0,
    totalAdvances: 0,
  });

  const [createSettlementOpen, setCreateSettlementOpen] = useState(false);
  const [createSettlementSubmitting, setCreateSettlementSubmitting] = useState(false);
  const [trips, setTrips] = useState([]);
  const [selectedTripForSettlement, setSelectedTripForSettlement] = useState(null);
  const [settlementForm, setSettlementForm] = useState({
    tripId: "",
    settlementDate: new Date().toISOString().split("T")[0],
    tollExpenses: 0,
    driverBatta: 0,
    loadingUnloading: 0,
    otherExpenses: 0,
    remarks: "",
  });
  const [dieselSlips, setDieselSlips] = useState([]);

  // Market Truck / Broker Hire Settlement State
  const [brokerSettlementForm, setBrokerSettlementForm] = useState({
    brokerName: "",
    brokerPhone: "",
    brokerPan: "",
    agreedFreight: 0,
    advanceDeducted: 0,
    dieselDeducted: 0,
    shortageClaimDeducted: 0,
    lateDeliveryPenaltyDeducted: 0,
    tollOrOtherDeducted: 0,
    tdsRate: 1,
    tdsDeducted: 0,
    paymentMode: "NEFT_RTGS",
    paymentReference: "",
  });

  const [viewSettlementOpen, setViewSettlementOpen] = useState(false);
  const [selectedSettlement, setSelectedSettlement] = useState(null);
  const [downloadingTripPdf, setDownloadingTripPdf] = useState(false);

  const [cancelSettlementOpen, setCancelSettlementOpen] = useState(false);
  const [cancelSettlementId, setCancelSettlementId] = useState(null);
  const [cancelSettlementReason, setCancelSettlementReason] = useState("");
  const [cancelSettlementSubmitting, setCancelSettlementSubmitting] = useState(false);

  // ==========================================
  // TAB 2: OFFICE EXPENSES STATE
  // ==========================================
  const [officeExpenses, setOfficeExpenses] = useState([]);
  const [officeLoading, setOfficeLoading] = useState(false);
  const [officeSearch, setOfficeSearch] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const [officeStats, setOfficeStats] = useState({
    totalExpenses: 0,
    activeCount: 0,
    rentTotal: 0,
    electricityTotal: 0,
    salariesTotal: 0,
    teaPantryTotal: 0,
    stationaryTotal: 0,
    maintenanceTotal: 0,
    pettyCashTotal: 0,
  });

  const [createExpenseOpen, setCreateExpenseOpen] = useState(false);
  const [createExpenseSubmitting, setCreateExpenseSubmitting] = useState(false);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    branchId: "",
    expenseCategory: "MISC_PETTY_CASH",
    expenseDate: new Date().toISOString().split("T")[0],
    amount: "",
    paymentMode: "CASH",
    paidTo: "",
    receiptNumber: "",
    billReceiptPhotoUrl: "",
    notes: "",
  });

  const [viewExpenseOpen, setViewExpenseOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [downloadingOfficePdf, setDownloadingOfficePdf] = useState(false);

  const [cancelExpenseOpen, setCancelExpenseOpen] = useState(false);
  const [cancelExpenseId, setCancelExpenseId] = useState(null);
  const [cancelExpenseReason, setCancelExpenseReason] = useState("");
  const [cancelExpenseSubmitting, setCancelExpenseSubmitting] = useState(false);

  // ==========================================
  // LOADERS
  // ==========================================
  const loadTripExpenses = async () => {
    try {
      setSettlementsLoading(true);
      const params = {};
      if (settlementSearch) params.search = settlementSearch;
      if (activeBranch?._id) params.branchId = activeBranch._id;
      const res = await getSettlements(params);
      setSettlements(res.settlements || []);
      if (res.stats) setSettlementStats(res.stats);
    } catch (err) {
      toast.error("Failed to load trip expenses");
    } finally {
      setSettlementsLoading(false);
    }
  };

  const loadOfficeExpensesData = async () => {
    try {
      setOfficeLoading(true);
      const params = {};
      if (officeSearch) params.search = officeSearch;
      if (selectedCategoryFilter !== "ALL") params.category = selectedCategoryFilter;
      if (activeBranch?._id) params.branchId = activeBranch._id;
      const res = await getOfficeExpenses(params);
      setOfficeExpenses(res.expenses || []);
      if (res.stats) setOfficeStats(res.stats);
    } catch (err) {
      toast.error("Failed to load office expenses");
    } finally {
      setOfficeLoading(false);
    }
  };

  const loadAvailableTrips = async () => {
    try {
      const res = await getTrips({ limit: 50 });
      setTrips(res.trips || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (activeTab === "trip") {
      loadTripExpenses();
    } else {
      loadOfficeExpensesData();
    }
  }, [activeTab, activeBranch?._id]);

  useEffect(() => {
    if (activeTab === "trip") {
      const timer = setTimeout(() => loadTripExpenses(), 350);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => loadOfficeExpensesData(), 350);
      return () => clearTimeout(timer);
    }
  }, [settlementSearch, officeSearch, selectedCategoryFilter]);

  // ==========================================
  // TRIP SETTLEMENT ACTIONS
  // ==========================================
  const handleOpenCreateSettlement = () => {
    loadAvailableTrips();
    setSelectedTripForSettlement(null);
    setSettlementForm({
      tripId: "",
      settlementDate: new Date().toISOString().split("T")[0],
      tollExpenses: 0,
      driverBatta: 0,
      loadingUnloading: 0,
      otherExpenses: 0,
      remarks: "",
    });
    setBrokerSettlementForm({
      brokerName: "",
      brokerPhone: "",
      brokerPan: "",
      agreedFreight: 0,
      advanceDeducted: 0,
      dieselDeducted: 0,
      shortageClaimDeducted: 0,
      lateDeliveryPenaltyDeducted: 0,
      tollOrOtherDeducted: 0,
      tdsRate: 1,
      tdsDeducted: 0,
      paymentMode: "NEFT_RTGS",
      paymentReference: "",
    });
    setDieselSlips([]);
    setCreateSettlementOpen(true);
  };

  const handleSelectTripForSettlement = (tripId) => {
    const selected = trips.find((t) => t._id === tripId);
    setSelectedTripForSettlement(selected || null);
    setSettlementForm((prev) => ({ ...prev, tripId }));

    if (selected?.isMarketVehicle) {
      const mvd = selected.marketVehicleDetails || {};
      const agreed = Number(mvd.agreedFreight) || 0;
      const advCash = Number(mvd.advancePaid) || Number(selected.advanceToDriver) || 0;
      const advDiesel = Number(mvd.fuelAdvance) || Number(selected.fuelAdvance) || 0;
      const tdsRate = Number(mvd.tdsRate) !== undefined ? Number(mvd.tdsRate) : 1;
      const tdsDeducted = Math.round((agreed * tdsRate) / 100);

      setBrokerSettlementForm({
        brokerName: mvd.brokerName || "",
        brokerPhone: mvd.brokerPhone || "",
        brokerPan: mvd.brokerPan || "",
        agreedFreight: agreed,
        advanceDeducted: advCash,
        dieselDeducted: advDiesel,
        shortageClaimDeducted: 0,
        lateDeliveryPenaltyDeducted: 0,
        tollOrOtherDeducted: 0,
        tdsRate,
        tdsDeducted,
        paymentMode: "NEFT_RTGS",
        paymentReference: "",
      });
    }
  };

  const addDieselSlipRow = () => {
    setDieselSlips((prev) => [
      ...prev,
      { slipNumber: "", fuelStation: "", liters: 0, ratePerLiter: 0, amount: 0, paymentMode: "CASH" },
    ]);
  };

  const updateDieselSlip = (index, field, value) => {
    setDieselSlips((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      if (field === "liters" || field === "ratePerLiter") {
        const ltr = Number(field === "liters" ? value : next[index].liters) || 0;
        const rate = Number(field === "ratePerLiter" ? value : next[index].ratePerLiter) || 0;
        next[index].amount = ltr * rate;
      }
      return next;
    });
  };

  const removeDieselSlip = (index) => {
    setDieselSlips((prev) => prev.filter((_, i) => i !== index));
  };

  const totalDieselSum = useMemo(() => {
    return dieselSlips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  }, [dieselSlips]);

  const totalTripExpensesCalc = useMemo(() => {
    return (
      totalDieselSum +
      (Number(settlementForm.tollExpenses) || 0) +
      (Number(settlementForm.driverBatta) || 0) +
      (Number(settlementForm.loadingUnloading) || 0) +
      (Number(settlementForm.otherExpenses) || 0)
    );
  }, [totalDieselSum, settlementForm]);

  const advanceTotalCalc = useMemo(() => {
    if (!selectedTripForSettlement) return 0;
    return (
      (Number(selectedTripForSettlement.advanceToDriver) || 0) +
      (Number(selectedTripForSettlement.fuelAdvance) || 0)
    );
  }, [selectedTripForSettlement]);

  const netPayableCalc = useMemo(() => {
    return advanceTotalCalc - totalTripExpensesCalc;
  }, [advanceTotalCalc, totalTripExpensesCalc]);

  const handleCreateSettlementSubmit = async (e) => {
    e.preventDefault();
    if (!settlementForm.tripId) {
      toast.error("Please select a trip to settle.");
      return;
    }
    setCreateSettlementSubmitting(true);
    try {
      const isMarket = Boolean(selectedTripForSettlement?.isMarketVehicle);

      if (isMarket) {
        await createSettlement({
          tripId: settlementForm.tripId,
          settlementType: "BROKER_HIRE",
          settlementDate: settlementForm.settlementDate,
          brokerDetails: {
            brokerName: brokerSettlementForm.brokerName || selectedTripForSettlement.marketVehicleDetails?.brokerName,
            brokerPhone: brokerSettlementForm.brokerPhone || selectedTripForSettlement.marketVehicleDetails?.brokerPhone,
            brokerPan: brokerSettlementForm.brokerPan || selectedTripForSettlement.marketVehicleDetails?.brokerPan,
            agreedFreight: Number(brokerSettlementForm.agreedFreight) || 0,
            advanceDeducted: Number(brokerSettlementForm.advanceDeducted) || 0,
            dieselDeducted: Number(brokerSettlementForm.dieselDeducted) || 0,
            shortageClaimDeducted: Number(brokerSettlementForm.shortageClaimDeducted) || 0,
            lateDeliveryPenaltyDeducted: Number(brokerSettlementForm.lateDeliveryPenaltyDeducted) || 0,
            tollOrOtherDeducted: Number(brokerSettlementForm.tollOrOtherDeducted) || 0,
            tdsRate: Number(brokerSettlementForm.tdsRate) || 0,
            tdsDeducted: Number(brokerSettlementForm.tdsDeducted) || 0,
            paymentMode: brokerSettlementForm.paymentMode || "NEFT_RTGS",
            paymentReference: brokerSettlementForm.paymentReference || "",
          },
          remarks: settlementForm.remarks,
        });
        toast.success("Lorry broker settlement voucher generated successfully!");
      } else {
        await createSettlement({
          tripId: settlementForm.tripId,
          settlementType: "DRIVER_EXPENSE",
          settlementDate: settlementForm.settlementDate,
          dieselExpenses: dieselSlips,
          tollExpenses: Number(settlementForm.tollExpenses) || 0,
          driverBatta: Number(settlementForm.driverBatta) || 0,
          loadingUnloading: Number(settlementForm.loadingUnloading) || 0,
          otherExpenses: Number(settlementForm.otherExpenses) || 0,
          remarks: settlementForm.remarks,
        });
        toast.success("Trip sheet & expenses settled successfully!");
      }

      setCreateSettlementOpen(false);
      loadTripExpenses();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to settle trip sheet");
    } finally {
      setCreateSettlementSubmitting(false);
    }
  };

  const handleDownloadTripSettlementPdf = async () => {
    if (!selectedSettlement) return;
    try {
      setDownloadingTripPdf(true);
      const filename = `Trip-Expense-${selectedSettlement.settlementNumber || "Voucher"}.pdf`;
      await downloadElementAsPdf("printable-trip-settlement-container", filename);
      toast.success(`PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloadingTripPdf(false);
    }
  };

  const handleCancelSettlementSubmit = async () => {
    if (!cancelSettlementReason) {
      toast.error("Please enter a cancellation reason");
      return;
    }
    try {
      setCancelSettlementSubmitting(true);
      await cancelSettlement(cancelSettlementId, cancelSettlementReason);
      toast.success("Settlement cancelled successfully");
      setCancelSettlementOpen(false);
      setCancelSettlementReason("");
      loadTripExpenses();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel settlement");
    } finally {
      setCancelSettlementSubmitting(false);
    }
  };

  // ==========================================
  // OFFICE EXPENSE ACTIONS
  // ==========================================
  const handleOpenCreateExpense = () => {
    setExpenseForm({
      branchId: activeBranch?._id || "",
      expenseCategory: "MISC_PETTY_CASH",
      expenseDate: new Date().toISOString().split("T")[0],
      amount: "",
      paymentMode: "CASH",
      paidTo: "",
      receiptNumber: "",
      billReceiptPhotoUrl: "",
      notes: "",
    });
    setCreateExpenseOpen(true);
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      setUploadingReceipt(true);
      const res = await api.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const fileUrl = res.data?.url;
      if (!fileUrl) throw new Error("Upload response missing file URL");
      const backendOrigin =
        process.env.NEXT_PUBLIC_API_URL?.replace("/api/v1", "") ||
        "http://localhost:5001";
      const fullUrl = fileUrl.startsWith("http")
        ? fileUrl
        : `${backendOrigin}${fileUrl}`;
      setExpenseForm((prev) => ({ ...prev, billReceiptPhotoUrl: fullUrl }));
      toast.success("Bill / Receipt photo attached!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "File upload failed");
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleCreateExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!expenseForm.amount || Number(expenseForm.amount) <= 0) {
      toast.error("Please enter a valid amount greater than 0");
      return;
    }
    if (!expenseForm.paidTo.trim()) {
      toast.error("Please enter payee or vendor name");
      return;
    }
    setCreateExpenseSubmitting(true);
    try {
      await createOfficeExpense({
        ...expenseForm,
        branchId: activeBranch?._id || expenseForm.branchId,
      });
      toast.success("Expense voucher recorded successfully!");
      setCreateExpenseOpen(false);
      loadOfficeExpensesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record office expense");
    } finally {
      setCreateExpenseSubmitting(false);
    }
  };

  const handleDownloadOfficeExpensePdf = async () => {
    if (!selectedExpense) return;
    try {
      setDownloadingOfficePdf(true);
      const filename = `Office-Voucher-${selectedExpense.voucherNumber || "Expense"}.pdf`;
      await downloadElementAsPdf("printable-office-voucher-container", filename);
      toast.success(`PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloadingOfficePdf(false);
    }
  };

  const handleCancelExpenseSubmit = async () => {
    if (!cancelExpenseReason) {
      toast.error("Please enter a cancellation reason");
      return;
    }
    try {
      setCancelExpenseSubmitting(true);
      await cancelOfficeExpense(cancelExpenseId, cancelExpenseReason);
      toast.success("Expense voucher cancelled successfully");
      setCancelExpenseOpen(false);
      setCancelExpenseReason("");
      loadOfficeExpensesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel expense voucher");
    } finally {
      setCancelExpenseSubmitting(false);
    }
  };

  // ==========================================
  // TABLE COLUMNS
  // ==========================================
  const tripColumns = [
    {
      key: "settlementNumber",
      label: "Settlement # & Date",
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-blue-700 text-xs">
            {row.settlementNumber}
          </span>
          <p className="text-[11px] text-slate-500 font-mono">
            {new Date(row.settlementDate || row.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "tripInfo",
      label: "Trip & Truck",
      render: (row) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-slate-900 text-xs">{row.tripNumber}</span>
            {row.settlementType === "BROKER_HIRE" && (
              <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold px-1.5 py-0.2 rounded font-mono">
                Market LHA
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 font-mono font-semibold">
            {row.vehicleNumber || row.tripId?.vehicleNumber}
          </p>
        </div>
      ),
    },
    {
      key: "driverName",
      label: "Driver / Broker",
      render: (row) => (
        <div>
          <span className="text-xs font-bold text-slate-800 block">
            {row.driverName || row.tripId?.driver?.name || "Driver"}
          </span>
          {row.settlementType === "BROKER_HIRE" && (
            <span className="text-[10px] text-slate-500 block">
              Broker: {row.brokerDetails?.brokerName || "Market Broker"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "driverAdvanceGiven",
      label: "Advance Given",
      render: (row) => (
        <span className="font-bold text-xs text-indigo-700">
          ₹{(row.driverAdvanceGiven || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "totalTripExpense",
      label: "Freight / Expenses",
      render: (row) => (
        <div>
          <span className="font-extrabold text-xs text-slate-900">
            ₹{(row.totalTripExpense || 0).toLocaleString("en-IN")}
          </span>
          {row.settlementType === "BROKER_HIRE" ? (
            <p className="text-[10px] text-amber-800 font-semibold">
              Agreed Hire Freight
            </p>
          ) : (
            <p className="text-[10px] text-slate-500">
              Diesel: ₹{(row.totalDiesel || 0).toLocaleString("en-IN")} • Toll: ₹
              {(row.tollExpenses || 0).toLocaleString("en-IN")}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "settlementNet",
      label: "Settlement Net",
      render: (row) => {
        if (row.settlementType === "BROKER_HIRE") {
          const payout = row.brokerDetails?.netPayableToBroker || 0;
          return (
            <div className="flex flex-col">
              <span className="font-black text-xs text-emerald-700">
                ₹{payout.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-semibold text-amber-800">
                Broker Payout ({row.brokerDetails?.paymentMode || "NEFT"})
              </span>
            </div>
          );
        }
        const net = row.netPayableToDriver || 0;
        return (
          <div className="flex flex-col">
            <span
              className={`font-black text-xs ${
                net >= 0 ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              ₹{Math.abs(net).toLocaleString("en-IN")}
            </span>
            <span className="text-[10px] font-semibold text-slate-500">
              {net >= 0 ? "Balance Retained" : "Due to Driver"}
            </span>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        const isCancelled = row.settlementStatus === "CANCELLED";
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              isCancelled
                ? "bg-slate-100 text-slate-500 border-slate-300"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {row.settlementStatus || "SETTLED"}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedSettlement(row);
              setViewSettlementOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View Details"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedSettlement(row);
              setViewSettlementOpen(true);
            }}
            className="h-8 px-2 text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center gap-1"
            title="Download PDF or Print"
          >
            <FileDown className="size-3.5" /> PDF
          </Button>

          {row.settlementStatus !== "CANCELLED" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCancelSettlementId(row._id);
                setCancelSettlementOpen(true);
              }}
              className="h-8 w-8 p-0 text-rose-400 hover:bg-rose-50 hover:text-rose-700"
              title="Cancel Settlement"
            >
              <XCircle className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const officeColumns = [
    {
      key: "voucherNumber",
      label: "Voucher # & Date",
      render: (row) => (
        <div>
          <span className="font-mono font-bold text-blue-700 text-xs">
            {row.voucherNumber}
          </span>
          <p className="text-[11px] text-slate-500 font-mono">
            {new Date(row.expenseDate || row.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      label: "Category",
      render: (row) => {
        const cat = EXPENSE_CATEGORIES.find((c) => c.value === row.expenseCategory);
        const Icon = cat?.icon || WalletCards;
        return (
          <div className="flex items-center gap-1.5">
            <span className="flex size-6 items-center justify-center rounded bg-slate-100 text-slate-700">
              <Icon className="size-3.5" />
            </span>
            <span className="text-xs font-bold text-slate-800">
              {cat?.label || row.expenseCategory}
            </span>
          </div>
        );
      },
    },
    {
      key: "paidTo",
      label: "Payee / Paid To",
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 text-xs">{row.paidTo}</span>
          {row.notes && (
            <p className="text-[11px] text-slate-500 truncate max-w-xs">{row.notes}</p>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      label: "Amount (₹)",
      render: (row) => (
        <div>
          <span className="font-extrabold text-sm text-slate-900">
            ₹{row.amount?.toLocaleString("en-IN")}
          </span>
          <span className="block text-[10px] text-slate-500 uppercase font-semibold">
            {row.paymentMode}
          </span>
        </div>
      ),
    },
    {
      key: "receipt",
      label: "Bill / Receipt Slip",
      render: (row) => (
        <div>
          {row.receiptNumber && (
            <span className="font-mono text-xs font-semibold text-slate-700 block">
              Bill: {row.receiptNumber}
            </span>
          )}
          {row.billReceiptPhotoUrl ? (
            <a
              href={row.billReceiptPhotoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
            >
              <ImageIcon className="size-3" /> View Scan
            </a>
          ) : (
            <span className="text-[10px] text-slate-400">No Slip</span>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        const isCancelled = row.status === "CANCELLED";
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              isCancelled
                ? "bg-slate-100 text-slate-500 border-slate-300"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {row.status || "APPROVED"}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelectedExpense(row);
              setViewExpenseOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View Voucher"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedExpense(row);
              setViewExpenseOpen(true);
            }}
            className="h-8 px-2 text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center gap-1"
            title="Download PDF Voucher"
          >
            <FileDown className="size-3.5" /> PDF
          </Button>

          {row.status !== "CANCELLED" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCancelExpenseId(row._id);
                setCancelExpenseOpen(true);
              }}
              className="h-8 w-8 p-0 text-rose-400 hover:bg-rose-50 hover:text-rose-700"
              title="Cancel Expense Voucher"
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
      {/* Header */}
      <AdminPageHeader
        title="Expense & Petty Cash Management"
        description={`Active Hub: [${activeBranch?.code || "HO"}] ${
          activeBranch?.name || "Main Office"
        } • Reconcile direct highway trip expenses, driver advances, fuel slips, and local branch office overheads.`}
      />

      {/* =================================================================== */}
      {/* TAB 1: TRIP EXPENSES & SETTLEMENTS                                  */}
      {/* =================================================================== */}
      {activeTab === "trip" && hasTrips && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Total Trip Disbursements
              </span>
              <p className="mt-2 text-2xl font-black text-slate-900">
                ₹{(settlementStats.totalExpenses || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                All highway route expenses
              </span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">
                Total Diesel Slips
              </span>
              <p className="mt-2 text-2xl font-black text-amber-900">
                ₹{(settlementStats.totalDiesel || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-amber-700 mt-1 block">
                Fuel pump receipts reconciled
              </span>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm">
              <span className="text-xs font-bold text-blue-700 uppercase tracking-wider block">
                FASTag & Cash Tolls
              </span>
              <p className="mt-2 text-2xl font-black text-blue-900">
                ₹{(settlementStats.totalTolls || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-blue-700 mt-1 block">
                National Highway toll taxes
              </span>
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 shadow-sm">
              <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider block">
                Driver Cash Advances
              </span>
              <p className="mt-2 text-2xl font-black text-indigo-900">
                ₹{(settlementStats.totalAdvances || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-indigo-700 mt-1 block">
                Issued at truck dispatch
              </span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
              <Input
                placeholder="Search by settlement #, trip #, vehicle, or driver..."
                value={settlementSearch}
                onChange={(e) => setSettlementSearch(e.target.value)}
                className="pl-9 h-10 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <Button
              onClick={handleOpenCreateSettlement}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-10 px-4 flex items-center gap-2 shadow-sm"
            >
              <Plus className="size-4" /> Settle Trip Sheet
            </Button>
          </div>

          {/* Settlements Table */}
          <DataTable
            columns={tripColumns}
            data={settlements}
            loading={settlementsLoading}
            emptyMessage="No trip sheets settled yet for this branch. Click 'Settle Trip Sheet' to reconcile driver advances, fuel, and toll bills."
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: OFFICE OVERHEAD EXPENSES & PETTY CASH                        */}
      {/* =================================================================== */}
      {activeTab === "office" && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Total Office Overhead
              </span>
              <p className="mt-2 text-2xl font-black text-slate-900">
                ₹{(officeStats.totalExpenses || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                {officeStats.activeCount || 0} active expense vouchers
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Office & Godown Rent
              </span>
              <p className="mt-2 text-2xl font-black text-indigo-700">
                ₹{(officeStats.rentTotal || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Monthly branch lease costs
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Tea, Pantry & Petty Cash
              </span>
              <p className="mt-2 text-2xl font-black text-amber-700">
                ₹{(officeStats.teaPantryTotal + officeStats.pettyCashTotal || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Daily driver/staff refreshments & misc
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                Electricity & Bills
              </span>
              <p className="mt-2 text-2xl font-black text-emerald-700">
                ₹{(officeStats.electricityTotal || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Utilities & internet broadband
              </span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                <Input
                  placeholder="Search voucher #, payee, bill #..."
                  value={officeSearch}
                  onChange={(e) => setOfficeSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <Button
              onClick={handleOpenCreateExpense}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 px-4 flex items-center gap-2 shadow-sm"
            >
              <Plus className="size-4" /> Record Office Expense
            </Button>
          </div>

          {/* Office Expenses Table */}
          <DataTable
            columns={officeColumns}
            data={officeExpenses}
            loading={officeLoading}
            emptyMessage="No office expenses recorded for this branch yet. Click 'Record Office Expense' to add office rent, electricity bill, tea/nashta petty cash, or stationery vouchers."
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 1: SETTLE TRIP SHEET MODAL                                    */}
      {/* =================================================================== */}
      <Dialog open={createSettlementOpen} onOpenChange={setCreateSettlementOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Truck className="size-5 text-indigo-600" />
              Settle Trip Sheet & Expense Voucher
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Reconcile driver cash advances against diesel slips, Fastag highway tolls, and driver meal batta.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateSettlementSubmit} className="space-y-6 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">Select Dispatched / Completed Trip</Label>
                <select
                  value={settlementForm.tripId}
                  onChange={(e) => handleSelectTripForSettlement(e.target.value)}
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  <option value="">-- Choose Trip Sheet --</option>
                  {trips.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tripNumber} • {t.vehicleNumber} ({t.driver?.name || "Driver"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Settlement Date</Label>
                <Input
                  type="date"
                  value={settlementForm.settlementDate}
                  onChange={(e) => setSettlementForm({ ...settlementForm, settlementDate: e.target.value })}
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>
            </div>

            {selectedTripForSettlement && (
              <div className="grid grid-cols-3 gap-3 p-4 bg-blue-50/50 rounded-xl border border-blue-200 text-xs">
                <div>
                  <span className="text-slate-500">Vehicle:</span>
                  <p className="font-extrabold text-slate-900">{selectedTripForSettlement.vehicleNumber}</p>
                </div>
                <div>
                  <span className="text-slate-500">Driver:</span>
                  <p className="font-extrabold text-slate-900">{selectedTripForSettlement.driver?.name || "Driver"}</p>
                </div>
                <div>
                  <span className="text-slate-500">Advance Given:</span>
                  <p className="font-extrabold text-indigo-700">
                    ₹{advanceTotalCalc.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            )}

            {selectedTripForSettlement?.isMarketVehicle ? (
              /* ================= BROKER HIRE SETTLEMENT SECTION ================= */
              <div className="space-y-4 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-xl bg-amber-600 text-white font-black text-xs">
                      LHA
                    </span>
                    <div>
                      <h4 className="text-xs font-black uppercase text-amber-950 tracking-wider">
                        Market Truck &amp; Broker Final Settlement (LHA)
                      </h4>
                      <p className="text-[10px] text-amber-800">
                        LHA Ref: {selectedTripForSettlement.marketVehicleDetails?.lhaNumber || "LHA-0001"} • Truck: {selectedTripForSettlement.vehicleNumber}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-md bg-amber-200/90 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 border border-amber-400">
                    Broker / Vendor Payout
                  </span>
                </div>

                {/* Broker Particulars Header */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-white rounded-xl border border-amber-200 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker / Transporter Firm</span>
                    <span className="font-bold text-slate-900">{brokerSettlementForm.brokerName || "Market Broker"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker Mobile</span>
                    <span className="font-mono font-bold text-slate-900">{brokerSettlementForm.brokerPhone || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] font-bold uppercase">Broker PAN Card</span>
                    <span className="font-mono font-black text-slate-900">{brokerSettlementForm.brokerPan || "PAN_NOT_PROVIDED"}</span>
                  </div>
                </div>

                {/* Settlement Deductions Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Agreed Lorry Freight (₹)</Label>
                    <Input
                      type="number"
                      value={brokerSettlementForm.agreedFreight}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          agreedFreight: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono font-bold text-slate-900 shadow-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Cash Advance Paid (₹)</Label>
                    <Input
                      type="number"
                      value={brokerSettlementForm.advanceDeducted}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          advanceDeducted: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Diesel Advance Slip Deducted (₹)</Label>
                    <Input
                      type="number"
                      value={brokerSettlementForm.dieselDeducted}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          dieselDeducted: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-rose-900">Shortage / Cargo Damage Claim (₹)</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      value={brokerSettlementForm.shortageClaimDeducted || ""}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          shortageClaimDeducted: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 h-9 border-rose-300 bg-white text-xs font-mono shadow-sm text-rose-700"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-rose-900">Late Delivery Penalty (₹)</Label>
                    <Input
                      type="number"
                      placeholder="0"
                      value={brokerSettlementForm.lateDeliveryPenaltyDeducted || ""}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          lateDeliveryPenaltyDeducted: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 h-9 border-rose-300 bg-white text-xs font-mono shadow-sm text-rose-700"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Income Tax TDS (Sec 194C)</Label>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <select
                        value={brokerSettlementForm.tdsRate}
                        onChange={(e) => {
                          const rate = Number(e.target.value) || 0;
                          const tdsAmt = Math.round((Number(brokerSettlementForm.agreedFreight) * rate) / 100);
                          setBrokerSettlementForm((prev) => ({
                            ...prev,
                            tdsRate: rate,
                            tdsDeducted: tdsAmt,
                          }));
                        }}
                        className="h-9 rounded-xl border border-amber-200 bg-white px-2 text-xs font-semibold outline-none"
                      >
                        <option value={1}>1% (Indiv/Prop)</option>
                        <option value={2}>2% (Firm/Pvt)</option>
                        <option value={0}>0% (194C(6))</option>
                      </select>
                      <Input
                        type="number"
                        value={brokerSettlementForm.tdsDeducted}
                        onChange={(e) =>
                          setBrokerSettlementForm((prev) => ({
                            ...prev,
                            tdsDeducted: Number(e.target.value) || 0,
                          }))
                        }
                        className="h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Payout Breakdown Banner */}
                {(() => {
                  const agreed = Number(brokerSettlementForm.agreedFreight) || 0;
                  const cash = Number(brokerSettlementForm.advanceDeducted) || 0;
                  const diesel = Number(brokerSettlementForm.dieselDeducted) || 0;
                  const shortage = Number(brokerSettlementForm.shortageClaimDeducted) || 0;
                  const late = Number(brokerSettlementForm.lateDeliveryPenaltyDeducted) || 0;
                  const tds = Number(brokerSettlementForm.tdsDeducted) || 0;
                  const net = Math.max(0, agreed - cash - diesel - shortage - late - tds);

                  return (
                    <div className="rounded-2xl bg-amber-950 text-white p-4 space-y-2 shadow-inner">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-300 font-bold uppercase tracking-wider">
                          Net Broker Settlement Voucher:
                        </span>
                        <span className="text-xs text-amber-200 font-mono">
                          Agreed Hire: ₹{agreed.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono border-t border-amber-900/80 pt-2 flex-wrap gap-2">
                        <span className="text-rose-300">
                          Deductions: -₹{(cash + diesel + shortage + late + tds).toLocaleString("en-IN")}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-amber-300 font-sans">Net Payout to Broker:</span>
                          <span className="text-lg font-black text-emerald-400 bg-emerald-950/90 px-3 py-0.5 rounded-xl border border-emerald-500/50">
                            ₹{net.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Payment Reference Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1 border-t border-amber-200">
                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Payment Mode</Label>
                    <select
                      value={brokerSettlementForm.paymentMode}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          paymentMode: e.target.value,
                        }))
                      }
                      className="mt-1 w-full h-9 rounded-xl border border-amber-200 bg-white px-3 text-xs font-semibold outline-none"
                    >
                      <option value="NEFT_RTGS">Bank Transfer (NEFT / RTGS / IMPS)</option>
                      <option value="UPI">UPI / Digital Gateway</option>
                      <option value="CHEQUE">Bank Cheque</option>
                      <option value="CASH">Cash Voucher</option>
                    </select>
                  </div>

                  <div>
                    <Label className="text-[11px] font-bold text-amber-950">Bank UTR / Transaction Reference #</Label>
                    <Input
                      placeholder="e.g. UTR-HDFC2600123984"
                      value={brokerSettlementForm.paymentReference}
                      onChange={(e) =>
                        setBrokerSettlementForm((prev) => ({
                          ...prev,
                          paymentReference: e.target.value,
                        }))
                      }
                      className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* ================= COMPANY FLEET DIESEL & EXPENSE SECTION ================= */
              <>
                {/* Diesel Slips Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <Fuel className="size-4 text-amber-600" />
                      Diesel &amp; Fuel Slips
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addDieselSlipRow}
                      className="rounded-xl text-xs h-7 font-bold text-amber-700 border-amber-200"
                    >
                      + Add Diesel Slip
                    </Button>
                  </div>

                  <div className="space-y-2">
                    {dieselSlips.map((slip, idx) => (
                      <div key={idx} className="grid grid-cols-6 gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 items-center text-xs">
                        <Input
                          placeholder="Slip #"
                          value={slip.slipNumber}
                          onChange={(e) => updateDieselSlip(idx, "slipNumber", e.target.value)}
                          className="h-8 text-xs rounded-lg"
                        />
                        <Input
                          placeholder="Fuel Station"
                          value={slip.fuelStation}
                          onChange={(e) => updateDieselSlip(idx, "fuelStation", e.target.value)}
                          className="h-8 text-xs rounded-lg"
                        />
                        <Input
                          type="number"
                          placeholder="Liters"
                          value={slip.liters || ""}
                          onChange={(e) => updateDieselSlip(idx, "liters", e.target.value)}
                          className="h-8 text-xs rounded-lg text-right"
                        />
                        <Input
                          type="number"
                          placeholder="Rate/Ltr"
                          value={slip.ratePerLiter || ""}
                          onChange={(e) => updateDieselSlip(idx, "ratePerLiter", e.target.value)}
                          className="h-8 text-xs rounded-lg text-right"
                        />
                        <Input
                          type="number"
                          placeholder="Amount"
                          value={slip.amount || ""}
                          onChange={(e) => updateDieselSlip(idx, "amount", e.target.value)}
                          className="h-8 text-xs rounded-lg text-right font-bold text-slate-900"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeDieselSlip(idx)}
                          className="h-8 text-rose-500 hover:text-rose-700 text-xs"
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Other En-Route Expenses */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-xs font-bold text-slate-700">Tolls / Fastag (₹)</Label>
                    <Input
                      type="number"
                      value={settlementForm.tollExpenses || ""}
                      onChange={(e) => setSettlementForm({ ...settlementForm, tollExpenses: e.target.value })}
                      placeholder="0"
                      className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold text-slate-700">Driver Batta / Meals (₹)</Label>
                    <Input
                      type="number"
                      value={settlementForm.driverBatta || ""}
                      onChange={(e) => setSettlementForm({ ...settlementForm, driverBatta: e.target.value })}
                      placeholder="0"
                      className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold text-slate-700">Labor / Hamali (₹)</Label>
                    <Input
                      type="number"
                      value={settlementForm.loadingUnloading || ""}
                      onChange={(e) => setSettlementForm({ ...settlementForm, loadingUnloading: e.target.value })}
                      placeholder="0"
                      className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-bold text-slate-700">Other En-route (₹)</Label>
                    <Input
                      type="number"
                      value={settlementForm.otherExpenses || ""}
                      onChange={(e) => setSettlementForm({ ...settlementForm, otherExpenses: e.target.value })}
                      placeholder="0"
                      className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                    />
                  </div>
                </div>

                {/* Net Settlement Banner */}
                <div className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-indigo-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <span className="text-xs text-slate-500">Total Trip Expenses:</span>
                    <p className="text-lg font-black text-slate-900">₹{totalTripExpensesCalc.toLocaleString("en-IN")}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500">
                      {netPayableCalc >= 0 ? "Refund from Driver / Retained:" : "Net Payable to Driver:"}
                    </span>
                    <p className={`text-2xl font-black ${netPayableCalc >= 0 ? "text-emerald-700" : "text-amber-700"}`}>
                      ₹{Math.abs(netPayableCalc).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              </>
            )}

            <div>
              <Label className="text-xs font-bold text-slate-700">Remarks / Settlement Notes</Label>
              <Input
                value={settlementForm.remarks}
                onChange={(e) => setSettlementForm({ ...settlementForm, remarks: e.target.value })}
                placeholder="e.g. Settled via cash refund at Jaipur hub after unloading."
                className="mt-1 rounded-xl text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setCreateSettlementOpen(false)} className="rounded-xl text-xs h-10 px-5">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSettlementSubmitting}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-10 px-6 shadow-md shadow-blue-600/20"
              >
                {createSettlementSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save Settlement Voucher"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL 2: VIEW TRIP SETTLEMENT DETAILS MODAL (WITH PDF DOWNLOAD)     */}
      {/* =================================================================== */}
      <Dialog open={viewSettlementOpen} onOpenChange={setViewSettlementOpen}>
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <div>
                <DialogTitle className="text-lg font-black text-slate-900">
                  Trip Settlement {selectedSettlement?.settlementNumber}
                </DialogTitle>
                <p className="text-xs text-slate-500 font-mono">
                  Trip #{selectedSettlement?.tripNumber} • Date:{" "}
                  {selectedSettlement ? new Date(selectedSettlement.settlementDate).toLocaleDateString("en-IN") : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleDownloadTripSettlementPdf}
                  disabled={downloadingTripPdf || !selectedSettlement}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm"
                >
                  {downloadingTripPdf ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  {downloadingTripPdf ? "Generating..." : "Download PDF (A4)"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.print()} className="rounded-xl text-xs font-bold gap-1.5">
                  <Printer className="size-3.5" /> Print
                </Button>
              </div>
            </div>
          </DialogHeader>

          {selectedSettlement && (
            <div id="printable-trip-settlement-container" className="mt-4 space-y-4 text-xs font-sans print:p-0 print:border-none">
              {selectedSettlement.settlementType === "BROKER_HIRE" ? (
                /* ================= BROKER HIRE SETTLEMENT VOUCHER ================= */
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-amber-800">Broker / Supplier Firm</span>
                      <p className="font-extrabold text-sm text-slate-900">
                        {selectedSettlement.brokerDetails?.brokerName || "Market Broker"}
                      </p>
                      <p className="text-slate-600 font-mono text-[11px]">
                        PAN: {selectedSettlement.brokerDetails?.brokerPan || "N/A"} • Ph: {selectedSettlement.brokerDetails?.brokerPhone || "N/A"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Vehicle Number</span>
                      <p className="font-mono font-black text-sm text-slate-900">{selectedSettlement.vehicleNumber}</p>
                      <p className="text-[10px] text-slate-500 font-medium">Hired Market Vehicle</p>
                    </div>
                  </div>

                  <table className="w-full text-xs">
                    <tbody>
                      <tr className="border-b border-slate-200">
                        <td className="py-1.5 text-slate-700 font-bold">Total Agreed Lorry Hire Freight</td>
                        <td className="py-1.5 text-right font-mono font-bold text-slate-900 text-sm">
                          ₹{(selectedSettlement.brokerDetails?.agreedFreight || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                      {(selectedSettlement.brokerDetails?.advanceDeducted || 0) > 0 && (
                        <tr className="border-b border-slate-200 text-rose-700">
                          <td className="py-1.5 font-medium pl-4">Less: Cash Advance Paid at Loading Hub</td>
                          <td className="py-1.5 text-right font-mono font-semibold">
                            - ₹{(selectedSettlement.brokerDetails?.advanceDeducted || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      {(selectedSettlement.brokerDetails?.dieselDeducted || 0) > 0 && (
                        <tr className="border-b border-slate-200 text-rose-700">
                          <td className="py-1.5 font-medium pl-4">Less: Diesel Advance Slip Deducted</td>
                          <td className="py-1.5 text-right font-mono font-semibold">
                            - ₹{(selectedSettlement.brokerDetails?.dieselDeducted || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      {(selectedSettlement.brokerDetails?.shortageClaimDeducted || 0) > 0 && (
                        <tr className="border-b border-slate-200 text-rose-700">
                          <td className="py-1.5 font-medium pl-4">Less: Shortage / Cargo Damage Claim Deducted</td>
                          <td className="py-1.5 text-right font-mono font-semibold">
                            - ₹{(selectedSettlement.brokerDetails?.shortageClaimDeducted || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      {(selectedSettlement.brokerDetails?.lateDeliveryPenaltyDeducted || 0) > 0 && (
                        <tr className="border-b border-slate-200 text-rose-700">
                          <td className="py-1.5 font-medium pl-4">Less: Late Delivery Penalty Deducted</td>
                          <td className="py-1.5 text-right font-mono font-semibold">
                            - ₹{(selectedSettlement.brokerDetails?.lateDeliveryPenaltyDeducted || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      {(selectedSettlement.brokerDetails?.tdsDeducted || 0) > 0 && (
                        <tr className="border-b border-slate-200 text-rose-700">
                          <td className="py-1.5 font-medium pl-4">
                            Less: Income Tax TDS ({selectedSettlement.brokerDetails?.tdsRate}% under Section 194C)
                          </td>
                          <td className="py-1.5 text-right font-mono font-semibold">
                            - ₹{(selectedSettlement.brokerDetails?.tdsDeducted || 0).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      )}
                      <tr className="bg-emerald-50 border-t-2 border-emerald-600 text-emerald-950 font-black">
                        <td className="py-2.5 px-2 text-sm uppercase">
                          Net Final Payout to Broker ({selectedSettlement.brokerDetails?.paymentMode || "NEFT_RTGS"})
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-base text-emerald-700">
                          ₹{(selectedSettlement.brokerDetails?.netPayableToBroker || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {selectedSettlement.brokerDetails?.paymentReference && (
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] text-slate-700">
                      <strong>Payment Reference / Bank UTR:</strong> {selectedSettlement.brokerDetails.paymentReference}
                    </div>
                  )}

                  <div className="pt-4 grid grid-cols-2 text-center text-[10px] font-bold text-slate-500 border-t border-slate-200">
                    <div>Receiver Broker / Driver Signature</div>
                    <div>Authorized Transporter Signatory</div>
                  </div>
                </div>
              ) : (
                /* ================= OWNED FLEET VOUCHER ================= */
                <>
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500">Vehicle & Pilot</span>
                      <p className="font-extrabold text-sm text-slate-900">{selectedSettlement.vehicleNumber}</p>
                      <p className="text-slate-600">{selectedSettlement.driverName || "Commercial Driver"}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Advance Given</span>
                      <p className="font-extrabold text-sm text-indigo-700">
                        ₹{(selectedSettlement.driverAdvanceGiven || 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  {selectedSettlement.dieselExpenses?.length > 0 && (
                    <div>
                      <p className="font-bold text-slate-800 mb-2">Diesel & Fuel Vouchers</p>
                      <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                        {selectedSettlement.dieselExpenses.map((slip, idx) => (
                          <div key={idx} className="flex justify-between p-2.5 text-xs bg-white">
                            <span>
                              <strong>{slip.slipNumber || `Slip #${idx + 1}`}</strong> • {slip.fuelStation || "Fuel Pump"} (
                              {slip.liters} L @ ₹{slip.ratePerLiter}/L)
                            </span>
                            <span className="font-bold text-slate-900">₹{(slip.amount || 0).toLocaleString("en-IN")}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500">Tolls / FASTag:</span>
                      <p className="font-bold text-slate-900">₹{(selectedSettlement.tollExpenses || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Driver Batta / Meals:</span>
                      <p className="font-bold text-slate-900">₹{(selectedSettlement.driverBatta || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Labor / Hamali:</span>
                      <p className="font-bold text-slate-900">₹{(selectedSettlement.loadingUnloading || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Other Expenses:</span>
                      <p className="font-bold text-slate-900">₹{(selectedSettlement.otherExpenses || 0).toLocaleString("en-IN")}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-900 bg-slate-900 text-white flex justify-between items-center">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Total Route Disbursements</span>
                      <p className="text-base font-black">₹{(selectedSettlement.totalTripExpense || 0).toLocaleString("en-IN")}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Net Settlement</span>
                      <p className="text-xl font-black text-emerald-400">
                        ₹{Math.abs(selectedSettlement.netPayableToDriver || 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL 3: RECORD OFFICE EXPENSE MODAL                                */}
      {/* =================================================================== */}
      <Dialog open={createExpenseOpen} onOpenChange={setCreateExpenseOpen}>
        <DialogContent className="w-[96vw] max-w-xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Building2 className="size-5 text-indigo-600" />
              Record Office & Petty Expense
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Record branch rent, electricity bill, tea/nashta petty cash, stationary, or maintenance vouchers.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateExpenseSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Expense Category *</Label>
                <select
                  value={expenseForm.expenseCategory}
                  onChange={(e) => setExpenseForm({ ...expenseForm, expenseCategory: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  {EXPENSE_CATEGORIES.filter((c) => c.value !== "ALL").map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Expense Date *</Label>
                <Input
                  type="date"
                  value={expenseForm.expenseDate}
                  onChange={(e) => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
                  className="mt-1 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Amount (₹) *</Label>
                <Input
                  type="number"
                  placeholder="e.g. 2500"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  className="mt-1 h-10 rounded-xl border-slate-200 text-xs font-bold text-slate-900"
                  required
                  min="1"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Payment Mode</Label>
                <select
                  value={expenseForm.paymentMode}
                  onChange={(e) => setExpenseForm({ ...expenseForm, paymentMode: e.target.value })}
                  className="mt-1 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                >
                  <option value="CASH">Cash (Petty Cash)</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Paid To (Payee / Vendor) *</Label>
                <Input
                  placeholder="e.g. Sharma Tea Stall / Landlord / Tata Power"
                  value={expenseForm.paidTo}
                  onChange={(e) => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
                  className="mt-1 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Bill / Receipt # (Optional)</Label>
                <Input
                  placeholder="e.g. BILL-9921"
                  value={expenseForm.receiptNumber}
                  onChange={(e) => setExpenseForm({ ...expenseForm, receiptNumber: e.target.value })}
                  className="mt-1 h-10 rounded-xl border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            {/* Receipt Upload Row */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Attach Bill Slip / Receipt Photo</span>
                <span className="text-[11px] text-slate-500">Scan or mobile photo of the payment slip</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-sm">
                  {uploadingReceipt ? <Loader2 className="size-3.5 animate-spin text-blue-600" /> : <Upload className="size-3.5 text-blue-600" />}
                  <span>{uploadingReceipt ? "Uploading..." : "Upload Slip"}</span>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,.pdf"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                    disabled={uploadingReceipt}
                  />
                </label>
                {expenseForm.billReceiptPhotoUrl && (
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="size-3.5" /> Attached
                  </span>
                )}
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Notes / Purpose Description</Label>
              <Input
                placeholder="e.g. November office tea expenses for drivers and booking staff..."
                value={expenseForm.notes}
                onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setCreateExpenseOpen(false)} className="rounded-xl text-xs h-10 px-5">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createExpenseSubmitting || uploadingReceipt}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 px-6 shadow-md shadow-indigo-600/20"
              >
                {createExpenseSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Record Expense Voucher"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* MODAL 4: VIEW OFFICE EXPENSE VOUCHER (WITH PDF DOWNLOAD)            */}
      {/* =================================================================== */}
      <Dialog open={viewExpenseOpen} onOpenChange={setViewExpenseOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <div>
                <DialogTitle className="text-lg font-black text-slate-900">
                  Expense Voucher {selectedExpense?.voucherNumber}
                </DialogTitle>
                <p className="text-xs text-slate-500 font-mono">
                  Recorded on:{" "}
                  {selectedExpense ? new Date(selectedExpense.expenseDate).toLocaleDateString("en-IN") : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleDownloadOfficeExpensePdf}
                  disabled={downloadingOfficePdf || !selectedExpense}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm"
                >
                  {downloadingOfficePdf ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  {downloadingOfficePdf ? "Generating..." : "Download PDF (A4)"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.print()} className="rounded-xl text-xs font-bold gap-1.5">
                  <Printer className="size-3.5" /> Print
                </Button>
              </div>
            </div>
          </DialogHeader>

          {selectedExpense && (
            <div id="printable-office-voucher-container" className="mt-4 space-y-4 text-xs font-sans print:p-0 print:border-none">
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-3">
                <div>
                  <h2 className="text-base font-black uppercase text-slate-900">
                    {user?.companyName || "TRANSPORT LOGISTICS"}
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    Branch: {selectedExpense.branchId?.name} ({selectedExpense.branchId?.code})
                  </p>
                  <p className="text-[10px] text-slate-500">GSTIN: {selectedExpense.branchId?.gstin || "NOT PROVIDED"}</p>
                </div>
                <div className="text-right">
                  <span className="inline-block px-2.5 py-0.5 rounded border border-slate-900 bg-slate-100 font-black uppercase text-[10px]">
                    OFFICE EXPENSE VOUCHER
                  </span>
                  <p className="font-mono font-bold text-sm text-blue-700 mt-1">{selectedExpense.voucherNumber}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500">Expense Category</span>
                  <p className="font-extrabold text-sm text-slate-900">
                    {EXPENSE_CATEGORIES.find((c) => c.value === selectedExpense.expenseCategory)?.label || selectedExpense.expenseCategory}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Payment Mode</span>
                  <p className="font-extrabold text-sm text-slate-900">{selectedExpense.paymentMode}</p>
                </div>
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-500">Paid To (Payee / Vendor)</span>
                <p className="text-sm font-black text-slate-900">{selectedExpense.paidTo}</p>
                {selectedExpense.receiptNumber && (
                  <p className="text-xs font-mono text-slate-600">Vendor Bill/Slip #: {selectedExpense.receiptNumber}</p>
                )}
                {selectedExpense.notes && (
                  <p className="text-xs text-slate-600 pt-1">Notes: {selectedExpense.notes}</p>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-900 bg-slate-900 text-white flex justify-between items-center">
                <span className="text-xs uppercase font-bold text-slate-300">Total Voucher Amount</span>
                <span className="text-2xl font-black text-emerald-400">
                  ₹{selectedExpense.amount?.toLocaleString("en-IN")}
                </span>
              </div>

              {selectedExpense.billReceiptPhotoUrl && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-xs font-bold text-slate-800 block mb-1">Attached Bill / Receipt Photo</span>
                  <a
                    href={selectedExpense.billReceiptPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
                  >
                    <ImageIcon className="size-4" /> Open Scanned Photo
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              )}

              <div className="pt-6 grid grid-cols-2 text-center text-[11px] font-bold text-slate-500 border-t border-slate-200">
                <div>Prepared By: {selectedExpense.recordedBy?.fullName || "Staff"}</div>
                <div>Authorized Signatory</div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* =================================================================== */}
      {/* CANCEL MODALS                                                       */}
      {/* =================================================================== */}
      <Dialog open={cancelSettlementOpen} onOpenChange={setCancelSettlementOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-5" /> Cancel Trip Settlement
            </DialogTitle>
            <p className="text-xs text-slate-500">Cancelling will reopen the trip for reconciliation.</p>
          </DialogHeader>
          <div className="mt-4 space-y-3">
            <Label className="text-xs font-bold text-slate-700">Cancellation Reason</Label>
            <Input
              value={cancelSettlementReason}
              onChange={(e) => setCancelSettlementReason(e.target.value)}
              placeholder="e.g. Incorrect diesel slip entered..."
              className="h-10 rounded-xl text-xs"
              required
            />
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setCancelSettlementOpen(false)} className="rounded-xl text-xs">
              Back
            </Button>
            <Button
              size="sm"
              disabled={cancelSettlementSubmitting}
              onClick={handleCancelSettlementSubmit}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {cancelSettlementSubmitting ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelExpenseOpen} onOpenChange={setCancelExpenseOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-5" /> Cancel Office Expense Voucher
            </DialogTitle>
            <p className="text-xs text-slate-500">Cancelled expense vouchers will be excluded from financial calculations.</p>
          </DialogHeader>
          <div className="mt-4 space-y-3">
            <Label className="text-xs font-bold text-slate-700">Cancellation Reason</Label>
            <Input
              value={cancelExpenseReason}
              onChange={(e) => setCancelExpenseReason(e.target.value)}
              placeholder="e.g. Duplicate entry / wrong amount..."
              className="h-10 rounded-xl text-xs"
              required
            />
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setCancelExpenseOpen(false)} className="rounded-xl text-xs">
              Back
            </Button>
            <Button
              size="sm"
              disabled={cancelExpenseSubmitting}
              onClick={handleCancelExpenseSubmit}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {cancelExpenseSubmitting ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ExpensesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <ExpensesPageContent />
    </Suspense>
  );
}

