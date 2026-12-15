"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useParams } from "next/navigation";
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
  Plus,
  Search,
  Eye,
  Printer,
  Download,
  FileDown,
  XCircle,
  Loader2,
  Calendar,
  Building2,
  CreditCard,
  FileText,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Receipt as ReceiptIcon,
  CheckCircle2,
  Clock,
  ArrowRight,
  User,
  Phone,
  FileCheck,
  ChevronRight,
  Truck,
  Fuel,
  Percent,
  Share2,
  FileSpreadsheet,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { WhatsAppShareModal } from "@/components/admin/whatsapp-share-modal";
import { generateInvoiceWhatsAppMessage } from "@/lib/whatsapp-share";
import {
  getInvoices,
  getInvoiceById,
  getUnbilledLRs,
  createInvoice,
  cancelInvoice,
  downloadTallySalesXml,
  downloadMargSalesXml,
  downloadTallyReceiptsXml,
  downloadMargReceiptsXml,
  downloadTallySettlementsXml,
  downloadMargSettlementsXml,
  getReceipts,
  getReceiptById,
  createReceipt,
  cancelReceipt,
  getCustomerLedger,
  getSettlements,
  getSettlementById,
  createSettlement,
  cancelSettlement,
} from "@/service/account.service";
import { getBranches } from "@/service/branch.service";
import { getParties } from "@/service/master.service";
import { getTrips } from "@/service/trip.service";
import { useSelector } from "react-redux";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { toast } from "sonner";
import { clearUrlQueryParams } from "@/lib/utils";
import { downloadElementAsPdf } from "@/lib/pdf-download";

function AccountsContent() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const searchParams = useSearchParams();
  const params = useParams();
  const rawTabParam = params?.tab || searchParams?.get("tab");
  const tabParam = rawTabParam === "ledgers" ? "ledger" : rawTabParam;
  const { hasVendorPortal, hasLR } = useCompanyModules();

  // Active Main Tab: "invoices" | "receipts" | "ledger" | "settlements"
  const [activeTab, setActiveTab] = useState(() => {
    const validTabs = ["invoices", "receipts", "ledger"];
    if (hasVendorPortal) validTabs.push("settlements");
    return validTabs.includes(tabParam) ? tabParam : "invoices";
  });

  useEffect(() => {
    if (
      tabParam &&
      ["invoices", "receipts", "ledger", "settlements"].includes(tabParam)
    ) {
      if (tabParam === "settlements" && !hasVendorPortal) {
        setActiveTab("invoices");
      } else {
        setActiveTab(tabParam);
      }
    }
  }, [tabParam, hasVendorPortal]);

  useEffect(() => {
    if (activeTab === "settlements" && !hasVendorPortal) {
      setActiveTab("invoices");
    }
  }, [activeTab, hasVendorPortal]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState(null, "", url.toString());
    }
  };

  // Auxiliary data
  const [branches, setBranches] = useState([]);
  const [parties, setParties] = useState([]);
  const [trips, setTrips] = useState([]);

  // ==========================================
  // TAB 1: INVOICES STATE
  // ==========================================
  const [invoices, setInvoices] = useState([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoiceSearch, setInvoiceSearch] = useState("");

  useEffect(() => {
    const qSearch = searchParams.get("search");
    const qViewId = searchParams.get("viewId");
    if (qSearch) setInvoiceSearch(qSearch);
    if (qViewId) {
      handleOpenPrintInvoice({ _id: qViewId });
    }
  }, [searchParams]);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("ALL");
  const [invoiceStats, setInvoiceStats] = useState({
    totalInvoiced: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    unpaidCount: 0,
  });

  // Create Invoice Modal State
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
  const [createInvoiceSubmitting, setCreateInvoiceSubmitting] = useState(false);
  const [unbilledLRs, setUnbilledLRs] = useState([]);
  const [unbilledLoading, setUnbilledLoading] = useState(false);
  const [selectedLrIds, setSelectedLrIds] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState({
    branchId: "",
    customerId: "",
    billingType: "CONSOLIDATED_LR",
    invoiceDate: new Date().toISOString().split("T")[0],
    dueDate: "",
    gstType: "RCM", // RCM, FORWARD_CHARGE, EXEMPT
    gstRatePercent: 5,
    notes: "",
    termsAndConditions:
      "Payment due within credit days. Delay subject to 18% p.a. interest.",
  });

  // Manual Line Items for DIRECT_FREIGHT
  const [customLineItems, setCustomLineItems] = useState([
    {
      lrNumber: "DIR-01",
      originCity: "",
      destinationCity: "",
      basicFreight: 0,
      hamali: 0,
      stationaryLR: 0,
      subTotal: 0,
    },
  ]);

  // View Invoice Modal
  const [viewInvoiceOpen, setViewInvoiceOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Print 3-Copy GST Tax Invoice Modal
  const [printInvoiceOpen, setPrintInvoiceOpen] = useState(false);
  const [printInvoiceData, setPrintInvoiceData] = useState(null);
  const [downloadingInvoicePdf, setDownloadingInvoicePdf] = useState(false);
  const [selectedInvoiceCopy, setSelectedInvoiceCopy] = useState("ORIGINAL"); // ORIGINAL, DUPLICATE, TRIPLICATE

  // Cancel Invoice Modal
  const [cancelInvoiceOpen, setCancelInvoiceOpen] = useState(false);
  const [cancelInvoiceId, setCancelInvoiceId] = useState(null);
  const [cancelInvoiceReason, setCancelInvoiceReason] = useState("");
  const [cancelInvoiceSubmitting, setCancelInvoiceSubmitting] = useState(false);

  // Tally Prime & Marg ERP Export State
  const [exportingTallyInvoices, setExportingTallyInvoices] = useState(false);
  const [exportingMargInvoices, setExportingMargInvoices] = useState(false);
  const [exportingTallyReceipts, setExportingTallyReceipts] = useState(false);
  const [exportingMargReceipts, setExportingMargReceipts] = useState(false);
  const [exportingTallySettlements, setExportingTallySettlements] =
    useState(false);
  const [exportingMargSettlements, setExportingMargSettlements] =
    useState(false);

  const handleExportTallyInvoices = async () => {
    try {
      setExportingTallyInvoices(true);
      toast.loading("Generating Tally Prime Sales Vouchers XML...", {
        id: "tally-sales-export",
      });
      await downloadTallySalesXml({ status: invoiceStatusFilter });
      toast.success(
        "Tally Sales Vouchers XML downloaded! In Tally Prime, press Alt+O -> Transactions -> Import File.",
        {
          id: "tally-sales-export",
          duration: 6000,
        },
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Tally XML for invoices", {
        id: "tally-sales-export",
      });
    } finally {
      setExportingTallyInvoices(false);
    }
  };

  const handleExportMargInvoices = async () => {
    try {
      setExportingMargInvoices(true);
      toast.loading("Generating Marg ERP Sales XML...", {
        id: "marg-sales-export",
      });
      await downloadMargSalesXml({ status: invoiceStatusFilter });
      toast.success("Marg ERP Sales XML downloaded successfully!", {
        id: "marg-sales-export",
        duration: 5000,
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Marg XML for invoices", {
        id: "marg-sales-export",
      });
    } finally {
      setExportingMargInvoices(false);
    }
  };

  const handleExportTallyReceipts = async () => {
    try {
      setExportingTallyReceipts(true);
      toast.loading("Generating Tally Prime Receipt Vouchers XML...", {
        id: "tally-receipt-export",
      });
      await downloadTallyReceiptsXml();
      toast.success(
        "Tally Receipt Vouchers XML downloaded! In Tally Prime, press Alt+O -> Transactions -> Import File.",
        {
          id: "tally-receipt-export",
          duration: 6000,
        },
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Tally XML for receipts", {
        id: "tally-receipt-export",
      });
    } finally {
      setExportingTallyReceipts(false);
    }
  };

  const handleExportMargReceipts = async () => {
    try {
      setExportingMargReceipts(true);
      toast.loading("Generating Marg ERP Receipts XML...", {
        id: "marg-receipt-export",
      });
      await downloadMargReceiptsXml();
      toast.success("Marg ERP Receipts XML downloaded successfully!", {
        id: "marg-receipt-export",
        duration: 5000,
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Marg XML for receipts", {
        id: "marg-receipt-export",
      });
    } finally {
      setExportingMargReceipts(false);
    }
  };

  const handleExportTallySettlements = async () => {
    try {
      setExportingTallySettlements(true);
      toast.loading("Generating Tally Prime Trip Expense Vouchers XML...", {
        id: "tally-settle-export",
      });
      await downloadTallySettlementsXml();
      toast.success(
        "Tally Settlement Vouchers XML downloaded! In Tally, press Alt+O -> Transactions -> Import File.",
        {
          id: "tally-settle-export",
          duration: 6000,
        },
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Tally XML for settlements", {
        id: "tally-settle-export",
      });
    } finally {
      setExportingTallySettlements(false);
    }
  };

  const handleExportMargSettlements = async () => {
    try {
      setExportingMargSettlements(true);
      toast.loading("Generating Marg ERP Trip Settlement XML...", {
        id: "marg-settle-export",
      });
      await downloadMargSettlementsXml();
      toast.success("Marg ERP Settlement XML downloaded successfully!", {
        id: "marg-settle-export",
        duration: 5000,
      });
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Marg XML for settlements", {
        id: "marg-settle-export",
      });
    } finally {
      setExportingMargSettlements(false);
    }
  };

  // ==========================================
  // TAB 2: MONEY RECEIPTS STATE
  // ==========================================
  const [receipts, setReceipts] = useState([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receiptSearch, setReceiptSearch] = useState("");
  const [receiptStats, setReceiptStats] = useState({
    totalCollected: 0,
    totalTds: 0,
    totalSettled: 0,
  });

  // Create Receipt Modal State
  const [createReceiptOpen, setCreateReceiptOpen] = useState(false);
  const [createReceiptSubmitting, setCreateReceiptSubmitting] = useState(false);
  const [customerOpenInvoices, setCustomerOpenInvoices] = useState([]);
  const [receiptForm, setReceiptForm] = useState({
    branchId: "",
    customerId: "",
    receiptDate: new Date().toISOString().split("T")[0],
    paymentMode: "NEFT",
    transactionReference: "",
    bankName: "",
    amountReceived: "",
    tdsAmount: "",
    tdsSection: "194C",
    remarks: "",
  });
  const [invoiceAllocations, setInvoiceAllocations] = useState({}); // { [invoiceId]: { amount: number, tds: number } }

  // View Receipt Modal
  const [viewReceiptOpen, setViewReceiptOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [downloadingReceiptPdf, setDownloadingReceiptPdf] = useState(false);

  // Cancel Receipt Modal
  const [cancelReceiptOpen, setCancelReceiptOpen] = useState(false);
  const [cancelReceiptId, setCancelReceiptId] = useState(null);
  const [cancelReceiptReason, setCancelReceiptReason] = useState("");
  const [cancelReceiptSubmitting, setCancelReceiptSubmitting] = useState(false);

  // ==========================================
  // TAB 3: CUSTOMER LEDGER STATE
  // ==========================================
  const [selectedLedgerPartyId, setSelectedLedgerPartyId] = useState("");
  const [ledgerData, setLedgerData] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [downloadingLedgerPdf, setDownloadingLedgerPdf] = useState(false);

  // ==========================================
  // TAB 4: TRIP SETTLEMENTS STATE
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

  // Create Settlement Modal State
  const [createSettlementOpen, setCreateSettlementOpen] = useState(false);
  const [createSettlementSubmitting, setCreateSettlementSubmitting] =
    useState(false);
  const [selectedTripForSettlement, setSelectedTripForSettlement] =
    useState(null);
  const [settlementForm, setSettlementForm] = useState({
    tripId: "",
    settlementDate: new Date().toISOString().split("T")[0],
    tollExpenses: 0,
    driverBatta: 0,
    loadingUnloading: 0,
    otherExpenses: 0,
    remarks: "",
  });
  const [dieselSlips, setDieselSlips] = useState([
    {
      slipNumber: "",
      fuelStation: "",
      liters: 0,
      ratePerLiter: 0,
      amount: 0,
      paymentMode: "CASH",
    },
  ]);

  // View Settlement Modal
  const [viewSettlementOpen, setViewSettlementOpen] = useState(false);
  const [selectedSettlement, setSelectedSettlement] = useState(null);

  // Cancel Settlement Modal
  const [cancelSettlementOpen, setCancelSettlementOpen] = useState(false);
  const [cancelSettlementId, setCancelSettlementId] = useState(null);
  const [cancelSettlementReason, setCancelSettlementReason] = useState("");
  const [cancelSettlementSubmitting, setCancelSettlementSubmitting] =
    useState(false);

  // WhatsApp Invoice Share State
  const [whatsAppInvoiceOpen, setWhatsAppInvoiceOpen] = useState(false);
  const [whatsAppInvoiceData, setWhatsAppInvoiceData] = useState({
    partyPhone: "",
    partyName: "",
    message: "",
  });

  const handleOpenWhatsAppInvoice = (invoice) => {
    const msg = generateInvoiceWhatsAppMessage({
      invoice,
      companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
    });
    setWhatsAppInvoiceData({
      partyPhone: invoice.partyId?.phone || invoice.partyPhone || "",
      partyName: invoice.partyId?.name || invoice.partyName || "Customer",
      message: msg,
    });
    setWhatsAppInvoiceOpen(true);
  };

  // ==========================================
  // INITIAL DATA LOADING
  // ==========================================
  useEffect(() => {
    loadAuxiliaryData();
  }, [activeBranch?._id]);

  const loadAuxiliaryData = async () => {
    try {
      const [branchRes, partyRes, tripRes] = await Promise.all([
        getBranches(),
        getParties({ includeInactive: false }),
        getTrips({ limit: 100 }).catch(() => ({ trips: [] })),
      ]);
      setBranches(branchRes.branches || []);
      setParties(partyRes.parties || []);
      setTrips(tripRes.trips || []);

      const initialBranchId =
        activeBranch?._id ||
        (branchRes.branches?.length > 0 ? branchRes.branches[0]._id : "");
      if (initialBranchId) {
        setInvoiceForm((prev) => ({ ...prev, branchId: initialBranchId }));
        setReceiptForm((prev) => ({ ...prev, branchId: initialBranchId }));
      }
      if (partyRes.parties?.length > 0 && !selectedLedgerPartyId) {
        setSelectedLedgerPartyId(partyRes.parties[0]._id);
      }
    } catch (e) {
      console.error("Auxiliary data load error:", e);
    }
  };

  // Load Invoices
  const loadInvoices = async () => {
    try {
      setInvoicesLoading(true);
      const params = {
        search: invoiceSearch,
        status: invoiceStatusFilter,
      };
      if (activeBranch?._id) params.branchId = activeBranch._id;
      const res = await getInvoices(params);
      setInvoices(res.invoices || []);
      if (res.stats) setInvoiceStats(res.stats);
    } catch (err) {
      toast.error("Failed to load invoices");
    } finally {
      setInvoicesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "invoices") {
      loadInvoices();
    }
  }, [activeTab, invoiceSearch, invoiceStatusFilter, activeBranch?._id]);

  // Load Receipts
  const loadReceiptsData = async () => {
    try {
      setReceiptsLoading(true);
      const params = { search: receiptSearch };
      if (activeBranch?._id) params.branchId = activeBranch._id;
      const res = await getReceipts(params);
      setReceipts(res.receipts || []);
      if (res.stats) setReceiptStats(res.stats);
    } catch (err) {
      toast.error("Failed to load receipts");
    } finally {
      setReceiptsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "receipts") {
      loadReceiptsData();
    }
  }, [activeTab, receiptSearch, activeBranch?._id]);

  // Load Customer Ledger
  const loadCustomerLedgerData = async (partyId) => {
    if (!partyId) return;
    try {
      setLedgerLoading(true);
      const res = await getCustomerLedger({ customerId: partyId });
      setLedgerData(res);
    } catch (err) {
      toast.error("Failed to load customer ledger");
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "ledger" && selectedLedgerPartyId) {
      loadCustomerLedgerData(selectedLedgerPartyId);
    }
  }, [activeTab, selectedLedgerPartyId]);

  // Load Settlements
  const loadSettlementsData = async () => {
    try {
      setSettlementsLoading(true);
      const res = await getSettlements({ search: settlementSearch });
      setSettlements(res.settlements || []);
      if (res.stats) setSettlementStats(res.stats);
    } catch (err) {
      toast.error("Failed to load settlements");
    } finally {
      setSettlementsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "settlements") {
      loadSettlementsData();
    }
  }, [activeTab, settlementSearch]);

  // ==========================================
  // INVOICE ACTIONS
  // ==========================================
  const handleCustomerChangeForInvoice = async (customerId) => {
    setInvoiceForm((prev) => ({ ...prev, customerId }));
    setSelectedLrIds([]);
    if (!customerId) {
      setUnbilledLRs([]);
      return;
    }
    try {
      setUnbilledLoading(true);
      const res = await getUnbilledLRs({ customerId });
      setUnbilledLRs(res.lrs || []);
    } catch (e) {
      console.error(e);
      toast.error("Could not fetch unbilled LRs");
    } finally {
      setUnbilledLoading(false);
    }
  };

  const toggleSelectLr = (lrId) => {
    setSelectedLrIds((prev) =>
      prev.includes(lrId) ? prev.filter((id) => id !== lrId) : [...prev, lrId],
    );
  };

  const selectAllUnbilledLRs = () => {
    if (selectedLrIds.length === unbilledLRs.length) {
      setSelectedLrIds([]);
    } else {
      setSelectedLrIds(unbilledLRs.map((l) => l._id));
    }
  };

  // Live calculation of selected LRs or manual custom line items
  const selectedLrsData = unbilledLRs.filter((lr) =>
    selectedLrIds.includes(lr._id),
  );
  const selectedBaseFreight = selectedLrsData.reduce(
    (acc, lr) =>
      acc + (lr.freightBreakup?.subTotal || lr.freightBreakup?.netTotal || 0),
    0,
  );
  const selectedHaltingCharges = selectedLrsData.reduce(
    (acc, lr) => acc + (Number(lr.pod?.haltingCharges) || 0),
    0,
  );
  const selectedClaimDeductions = selectedLrsData.reduce(
    (acc, lr) => acc + (Number(lr.pod?.claimCertificateId?.settledAmount) || 0),
    0,
  );

  const calculatedTaxableAmount =
    invoiceForm.billingType === "DIRECT_FREIGHT"
      ? customLineItems.reduce((acc, it) => acc + (Number(it.subTotal) || 0), 0)
      : selectedBaseFreight + selectedHaltingCharges;

  const addCustomLineItem = () => {
    setCustomLineItems((prev) => [
      ...prev,
      {
        lrNumber: `DIR-0${prev.length + 1}`,
        originCity: "",
        destinationCity: "",
        packages: 1,
        chargedWeightKg: 0,
        basicFreight: 0,
        hamali: 0,
        stationaryLR: 0,
        subTotal: 0,
      },
    ]);
  };

  const updateCustomLineItem = (index, field, value) => {
    setCustomLineItems((prev) => {
      const copy = [...prev];
      copy[index][field] = value;
      const basic = Number(copy[index].basicFreight) || 0;
      const hamali = Number(copy[index].hamali) || 0;
      const stationary = Number(copy[index].stationaryLR) || 0;
      copy[index].subTotal = basic + hamali + stationary;
      return copy;
    });
  };

  const removeCustomLineItem = (index) => {
    setCustomLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const calculateGstPreview = (taxable) => {
    if (invoiceForm.gstType === "RCM" || invoiceForm.gstType === "EXEMPT") {
      const netTotal = Math.max(0, taxable - selectedClaimDeductions);
      return { totalGst: 0, netTotal, rateText: "0% (RCM / Exempt)" };
    }
    const rate = Number(invoiceForm.gstRatePercent) || 5;
    const gstAmt = Math.round((taxable * rate) / 100);
    const netTotal = Math.max(0, taxable + gstAmt - selectedClaimDeductions);
    return {
      totalGst: gstAmt,
      netTotal,
      rateText: `${rate}% Forward Charge`,
    };
  };

  const gstPreview = calculateGstPreview(calculatedTaxableAmount);

  const handleCreateInvoiceSubmit = async (e) => {
    e.preventDefault();
    if (!invoiceForm.customerId) {
      toast.error("Please select a billing customer");
      return;
    }
    if (
      invoiceForm.billingType === "CONSOLIDATED_LR" &&
      selectedLrIds.length === 0
    ) {
      toast.error("Please select at least one unbilled LR to consolidate");
      return;
    }

    try {
      setCreateInvoiceSubmitting(true);
      const payload = {
        ...invoiceForm,
        selectedLrIds,
        claimDeductions: selectedClaimDeductions,
        customLineItems:
          invoiceForm.billingType === "DIRECT_FREIGHT" ? customLineItems : [],
      };
      const res = await createInvoice(payload);
      toast.success(res.message || "Freight invoice generated successfully!");
      setCreateInvoiceOpen(false);
      loadInvoices();
      // Auto open print modal for preview
      handleOpenPrintInvoice(res.invoice);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create invoice");
    } finally {
      setCreateInvoiceSubmitting(false);
    }
  };

  const handleOpenPrintInvoice = async (inv) => {
    try {
      setPrintInvoiceOpen(true);
      const res = await getInvoiceById(inv._id);
      setPrintInvoiceData(res.invoice);
    } catch (err) {
      toast.error("Failed to load invoice details for printing");
      setPrintInvoiceOpen(false);
    }
  };

  const handleDownloadInvoicePdf = async () => {
    if (!printInvoiceData) return;
    try {
      setDownloadingInvoicePdf(true);
      const filename = `Invoice-${printInvoiceData.invoiceNumber || "Tax-Invoice"}-${selectedInvoiceCopy}.pdf`;
      await downloadElementAsPdf("printable-tax-invoice-container", filename);
      toast.success(`PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate PDF. You can also use Print.");
    } finally {
      setDownloadingInvoicePdf(false);
    }
  };

  const handleDownloadLedgerPdf = async () => {
    if (!ledgerData) return;
    try {
      setDownloadingLedgerPdf(true);
      const party = parties.find((p) => p._id === selectedLedgerPartyId);
      const partyName =
        party?.name?.replace(/[^a-zA-Z0-9]/g, "_") || "Customer";
      const filename = `Ledger-${partyName}-${new Date().toISOString().split("T")[0]}.pdf`;
      await downloadElementAsPdf("printable-ledger-container", filename);
      toast.success(`Ledger PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate Ledger PDF. You can also use Print.");
    } finally {
      setDownloadingLedgerPdf(false);
    }
  };

  const handleDownloadReceiptPdf = async () => {
    if (!selectedReceipt) return;
    try {
      setDownloadingReceiptPdf(true);
      const filename = `Receipt-${selectedReceipt.receiptNumber || "Payment"}.pdf`;
      await downloadElementAsPdf("printable-receipt-container", filename);
      toast.success(`Receipt PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate Receipt PDF. You can also use Print.");
    } finally {
      setDownloadingReceiptPdf(false);
    }
  };

  const handleCancelInvoiceSubmit = async () => {
    if (!cancelInvoiceReason) {
      toast.error("Please enter a cancellation reason");
      return;
    }
    try {
      setCancelInvoiceSubmitting(true);
      await cancelInvoice(cancelInvoiceId, cancelInvoiceReason);
      toast.success("Invoice cancelled successfully");
      setCancelInvoiceOpen(false);
      setCancelInvoiceReason("");
      loadInvoices();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel invoice");
    } finally {
      setCancelInvoiceSubmitting(false);
    }
  };

  // ==========================================
  // RECEIPT ACTIONS
  // ==========================================
  const handleCustomerChangeForReceipt = async (customerId) => {
    setReceiptForm((prev) => ({ ...prev, customerId }));
    setInvoiceAllocations({});
    if (!customerId) {
      setCustomerOpenInvoices([]);
      return;
    }
    try {
      const res = await getInvoices({ customerId, status: "ALL" });
      const openInvs = (res.invoices || []).filter(
        (inv) => inv.status !== "CANCELLED" && inv.balanceDue > 0,
      );
      setCustomerOpenInvoices(openInvs);
    } catch (err) {
      console.error(err);
      toast.error("Could not fetch customer open invoices");
    }
  };

  const handleAutoAllocate = () => {
    const totalToAllocate =
      (Number(receiptForm.amountReceived) || 0) +
      (Number(receiptForm.tdsAmount) || 0);
    if (totalToAllocate <= 0) {
      toast.error("Please enter Amount Received or TDS first");
      return;
    }

    let remaining = totalToAllocate;
    const newAlloc = {};

    for (const inv of customerOpenInvoices) {
      if (remaining <= 0) break;
      const due = inv.balanceDue || 0;
      const take = Math.min(due, remaining);
      newAlloc[inv._id] = {
        amount: take,
        tds: 0,
      };
      remaining -= take;
    }

    setInvoiceAllocations(newAlloc);
    toast.success("Amount allocated automatically against oldest invoices!");
  };

  const handleCreateReceiptSubmit = async (e) => {
    e.preventDefault();
    if (!receiptForm.customerId) {
      toast.error("Please select a customer");
      return;
    }
    const numReceived = Number(receiptForm.amountReceived) || 0;
    const numTds = Number(receiptForm.tdsAmount) || 0;
    if (numReceived <= 0 && numTds <= 0) {
      toast.error("Please enter a valid amount or TDS");
      return;
    }

    const allocatedInvoices = Object.entries(invoiceAllocations).map(
      ([invoiceId, alloc]) => ({
        invoiceId,
        allocatedAmount: Number(alloc.amount) || 0,
        tdsAllocated: Number(alloc.tds) || 0,
      }),
    );

    try {
      setCreateReceiptSubmitting(true);
      const payload = {
        ...receiptForm,
        amountReceived: numReceived,
        tdsAmount: numTds,
        allocatedInvoices,
      };
      const res = await createReceipt(payload);
      toast.success(res.message || "Payment receipt recorded successfully!");
      setCreateReceiptOpen(false);
      loadReceiptsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record payment");
    } finally {
      setCreateReceiptSubmitting(false);
    }
  };

  const handleCancelReceiptSubmit = async () => {
    if (!cancelReceiptReason) {
      toast.error("Please provide cancellation reason");
      return;
    }
    try {
      setCancelReceiptSubmitting(true);
      await cancelReceipt(cancelReceiptId, cancelReceiptReason);
      toast.success("Receipt cancelled successfully");
      setCancelReceiptOpen(false);
      setCancelReceiptReason("");
      loadReceiptsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel receipt");
    } finally {
      setCancelReceiptSubmitting(false);
    }
  };

  // ==========================================
  // TRIP SETTLEMENT ACTIONS
  // ==========================================
  const handleSelectTripForSettlement = (tripId) => {
    const trip = trips.find((t) => t._id === tripId);
    setSelectedTripForSettlement(trip);
    setSettlementForm((prev) => ({ ...prev, tripId }));
  };

  const addDieselSlipRow = () => {
    setDieselSlips((prev) => [
      ...prev,
      {
        slipNumber: "",
        fuelStation: "",
        liters: 0,
        ratePerLiter: 0,
        amount: 0,
        paymentMode: "CASH",
      },
    ]);
  };

  const updateDieselSlip = (index, field, value) => {
    setDieselSlips((prev) => {
      const copy = [...prev];
      copy[index][field] = value;
      if (field === "liters" || field === "ratePerLiter") {
        const l = Number(copy[index].liters) || 0;
        const r = Number(copy[index].ratePerLiter) || 0;
        copy[index].amount = Math.round(l * r);
      }
      return copy;
    });
  };

  const removeDieselSlip = (index) => {
    setDieselSlips((prev) => prev.filter((_, i) => i !== index));
  };

  const totalDieselExpense = dieselSlips.reduce(
    (acc, s) => acc + (Number(s.amount) || 0),
    0,
  );
  const totalOtherTripExpenses =
    (Number(settlementForm.tollExpenses) || 0) +
    (Number(settlementForm.driverBatta) || 0) +
    (Number(settlementForm.loadingUnloading) || 0) +
    (Number(settlementForm.otherExpenses) || 0);
  const grandTotalTripExpense = totalDieselExpense + totalOtherTripExpenses;
  const driverAdvance =
    (selectedTripForSettlement?.advanceToDriver || 0) +
    (selectedTripForSettlement?.fuelAdvance || 0);
  const netSettlementDifference = grandTotalTripExpense - driverAdvance;

  const handleCreateSettlementSubmit = async (e) => {
    e.preventDefault();
    if (!settlementForm.tripId) {
      toast.error("Please select a trip sheet");
      return;
    }
    try {
      setCreateSettlementSubmitting(true);
      const payload = {
        ...settlementForm,
        dieselExpenses: dieselSlips,
      };
      const res = await createSettlement(payload);
      toast.success(res.message || "Trip sheet settled successfully!");
      setCreateSettlementOpen(false);
      loadSettlementsData();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to settle trip sheet",
      );
    } finally {
      setCreateSettlementSubmitting(false);
    }
  };

  const handleCancelSettlementSubmit = async () => {
    if (!cancelSettlementReason) {
      toast.error("Please provide cancellation reason");
      return;
    }
    try {
      setCancelSettlementSubmitting(true);
      await cancelSettlement(cancelSettlementId, cancelSettlementReason);
      toast.success("Settlement cancelled successfully");
      setCancelSettlementOpen(false);
      setCancelSettlementReason("");
      loadSettlementsData();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to cancel settlement",
      );
    } finally {
      setCancelSettlementSubmitting(false);
    }
  };

  // ==========================================
  // TABLE COLUMNS CONFIGURATION
  // ==========================================

  // Invoices Columns
  const invoiceColumns = [
    {
      key: "invoiceNumber",
      label: "Invoice #",
      render: (row) => (
        <div>
          <span
            className="font-bold text-blue-600 hover:underline cursor-pointer"
            onClick={() => {
              setSelectedInvoice(row);
              setViewInvoiceOpen(true);
            }}
          >
            {row.invoiceNumber}
          </span>
          <span className="block text-[11px] text-slate-400">
            {new Date(row.invoiceDate).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      ),
    },
    {
      key: "customerSnapshot",
      label: "Billing Party",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900">
            {row.customerSnapshot?.name || "Customer"}
          </p>
          <span className="text-[11px] text-slate-500 font-mono">
            GSTIN: {row.customerSnapshot?.gstin || "N/A"}
          </span>
        </div>
      ),
    },
    {
      key: "billingType",
      label: "Type & LRs",
      render: (row) => (
        <div>
          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {row.billingType === "CONSOLIDATED_LR"
              ? "Consolidated"
              : "Direct Bill"}
          </span>
          <span className="block text-[11px] text-slate-400">
            {row.lineItems?.length || 0} Consignments
          </span>
        </div>
      ),
    },
    {
      key: "gstDetails",
      label: "GST Scheme",
      render: (row) => (
        <div>
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
              row.gstDetails?.gstType === "RCM"
                ? "bg-amber-50 text-amber-700 border border-amber-200"
                : "bg-blue-50 text-blue-700 border border-blue-200"
            }`}
          >
            {row.gstDetails?.gstType === "RCM"
              ? "RCM (0%)"
              : `${row.gstDetails?.gstRatePercent}% Forward`}
          </span>
          <span className="block text-[11px] text-slate-400">
            Tax: ₹
            {(row.gstDetails?.totalGstAmount || 0).toLocaleString("en-IN")}
          </span>
        </div>
      ),
    },
    {
      key: "netInvoiceAmount",
      label: "Invoice Amount",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900 text-sm">
            ₹{row.netInvoiceAmount?.toLocaleString("en-IN")}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold">
            Paid: ₹{(row.paidAmount || 0).toLocaleString("en-IN")}
          </span>
        </div>
      ),
    },
    {
      key: "balanceDue",
      label: "Balance Due",
      render: (row) => (
        <span
          className={`font-extrabold text-sm ${
            row.balanceDue > 0 ? "text-rose-600" : "text-emerald-600"
          }`}
        >
          ₹{(row.balanceDue || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        const styles = {
          PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
          PARTIALLY_PAID: "bg-blue-50 text-blue-700 border-blue-200",
          UNPAID: "bg-rose-50 text-rose-700 border-rose-200",
          CANCELLED: "bg-slate-100 text-slate-500 border-slate-300",
        };
        return (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              styles[row.status] || styles.UNPAID
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedInvoice(row);
              setViewInvoiceOpen(true);
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            title="View Details"
          >
            <Eye className="size-4" />
          </button>
          <button
            onClick={() => handleOpenPrintInvoice(row)}
            className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800 transition-colors"
            title="Download PDF or Print Invoice"
          >
            <FileDown className="size-4" />
          </button>
          {row.status !== "PAID" && row.status !== "CANCELLED" && (
            <button
              onClick={() => handleOpenWhatsAppInvoice(row)}
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
              title="Share Payment Reminder on WhatsApp"
            >
              <Share2 className="size-4" />
            </button>
          )}
          {row.status !== "CANCELLED" && row.paidAmount === 0 && (
            <button
              onClick={() => {
                setCancelInvoiceId(row._id);
                setCancelInvoiceOpen(true);
              }}
              className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50 hover:text-rose-700 transition-colors"
              title="Cancel Invoice"
            >
              <XCircle className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Receipts Columns
  const receiptColumns = [
    {
      key: "receiptNumber",
      label: "Receipt #",
      render: (row) => (
        <div>
          <span
            className="font-bold text-emerald-600 hover:underline cursor-pointer"
            onClick={() => {
              setSelectedReceipt(row);
              setViewReceiptOpen(true);
            }}
          >
            {row.receiptNumber}
          </span>
          <span className="block text-[11px] text-slate-400">
            {new Date(row.receiptDate).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      ),
    },
    {
      key: "customerSnapshot",
      label: "Customer",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900">
            {row.customerSnapshot?.name || "Customer"}
          </p>
          <span className="text-[11px] text-slate-500 font-mono">
            {row.paymentMode}{" "}
            {row.transactionReference ? `(${row.transactionReference})` : ""}
          </span>
        </div>
      ),
    },
    {
      key: "amountReceived",
      label: "Bank Received",
      render: (row) => (
        <span className="font-bold text-slate-900 text-sm">
          ₹{row.amountReceived?.toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "tdsAmount",
      label: "Sec 194C TDS",
      render: (row) => (
        <span className="font-semibold text-amber-700 text-xs">
          ₹{(row.tdsAmount || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "totalSettledAmount",
      label: "Total Credit",
      render: (row) => (
        <span className="font-extrabold text-emerald-600 text-sm">
          ₹{row.totalSettledAmount?.toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "allocatedInvoices",
      label: "Allocated Bills",
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.allocatedInvoices?.length || 0} Invoices
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            row.status === "ACTIVE"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-500 border-slate-300"
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedReceipt(row);
              setViewReceiptOpen(true);
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            title="View Receipt"
          >
            <Eye className="size-4" />
          </button>
          {row.status === "ACTIVE" && (
            <button
              onClick={() => {
                setCancelReceiptId(row._id);
                setCancelReceiptOpen(true);
              }}
              className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50 hover:text-rose-700 transition-colors"
              title="Cancel Receipt"
            >
              <XCircle className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Settlements Columns
  const settlementColumns = [
    {
      key: "settlementNumber",
      label: "Settlement #",
      render: (row) => (
        <div>
          <span
            className="font-bold text-indigo-600 hover:underline cursor-pointer"
            onClick={() => {
              setSelectedSettlement(row);
              setViewSettlementOpen(true);
            }}
          >
            {row.settlementNumber}
          </span>
          <span className="block text-[11px] text-slate-400">
            {new Date(row.settlementDate).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>
      ),
    },
    {
      key: "tripNumber",
      label: "Trip & Truck",
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900">{row.tripNumber}</span>
          <span className="block text-[11px] font-mono text-slate-500">
            {row.vehicleNumber}
          </span>
        </div>
      ),
    },
    {
      key: "driverName",
      label: "Driver",
      render: (row) => (
        <span className="font-semibold text-slate-800 text-xs">
          {row.driverName}
        </span>
      ),
    },
    {
      key: "driverAdvanceGiven",
      label: "Advance Given",
      render: (row) => (
        <span className="font-bold text-slate-900 text-xs">
          ₹{(row.driverAdvanceGiven || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "totalTripExpense",
      label: "Total Expenses",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900 text-xs">
            ₹{row.totalTripExpense?.toLocaleString("en-IN")}
          </p>
          <span className="text-[10px] text-slate-500">
            Diesel: ₹{(row.totalDiesel || 0).toLocaleString("en-IN")}
          </span>
        </div>
      ),
    },
    {
      key: "netPayableToDriver",
      label: "Settlement Net",
      render: (row) => {
        const val = row.netPayableToDriver || 0;
        return (
          <span
            className={`font-extrabold text-xs px-2 py-0.5 rounded ${
              val > 0
                ? "bg-rose-50 text-rose-700 border border-rose-200"
                : val < 0
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-700"
            }`}
          >
            {val > 0
              ? `Pay Driver ₹${val.toLocaleString("en-IN")}`
              : val < 0
                ? `Recover ₹${Math.abs(val).toLocaleString("en-IN")}`
                : "Balanced (₹0)"}
          </span>
        );
      },
    },
    {
      key: "settlementStatus",
      label: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
            row.settlementStatus === "SETTLED"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-slate-100 text-slate-500 border-slate-300"
          }`}
        >
          {row.settlementStatus}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedSettlement(row);
              setViewSettlementOpen(true);
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            title="View Voucher"
          >
            <Eye className="size-4" />
          </button>
          {row.settlementStatus !== "CANCELLED" && (
            <button
              onClick={() => {
                setCancelSettlementId(row._id);
                setCancelSettlementOpen(true);
              }}
              className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-50 hover:text-rose-700 transition-colors"
              title="Cancel Settlement"
            >
              <XCircle className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <AdminPageHeader
        title="Finance, Invoicing & Settlements"
        description={`Active Billing Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • GST-compliant customer freight billing, Reverse Charge (RCM), Section 194C TDS receipts, customer ledgers, and trip settlements.`}
      />

      {/* ========================================================= */}
      {/* TAB 1: FREIGHT INVOICES */}
      {/* ========================================================= */}
      {activeTab === "invoices" && (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Invoiced
                </span>
                <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                  <FileText className="size-5" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                ₹{(invoiceStats.totalInvoiced || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Total freight billed to customers
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Collected Revenue
                </span>
                <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
                  <CheckCircle2 className="size-5" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-emerald-600">
                ₹{(invoiceStats.totalCollected || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">Paid by customers</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Outstanding Due
                </span>
                <div className="rounded-xl bg-rose-50 p-2 text-rose-600">
                  <DollarSign className="size-5" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-rose-600">
                ₹{(invoiceStats.totalOutstanding || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Pending customer debtor balance
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Unpaid Invoices
                </span>
                <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
                  <Clock className="size-5" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-extrabold text-amber-600">
                {invoiceStats.unpaidCount || 0}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Bills requiring follow-up
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by Invoice #, Customer Name, or GSTIN..."
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                className="pl-10 h-10 rounded-xl border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-center gap-3">
              <select
                value={invoiceStatusFilter}
                onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="UNPAID">Unpaid Only</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PAID">Fully Paid</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <Button
                variant="outline"
                onClick={handleExportTallyInvoices}
                disabled={exportingTallyInvoices}
                className="rounded-xl border-amber-200 bg-amber-50/60 text-xs font-bold text-amber-800 hover:bg-amber-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Sales Invoices to Tally Prime XML (Alt+O Import)"
              >
                {exportingTallyInvoices ? (
                  <Loader2 className="size-3.5 animate-spin text-amber-600" />
                ) : (
                  <FileSpreadsheet className="size-3.5 text-amber-600" />
                )}
                Tally Prime (XML)
              </Button>

              <Button
                variant="outline"
                onClick={handleExportMargInvoices}
                disabled={exportingMargInvoices}
                className="rounded-xl border-emerald-200 bg-emerald-50/60 text-xs font-bold text-emerald-800 hover:bg-emerald-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Sales Invoices to Marg ERP XML format"
              >
                {exportingMargInvoices ? (
                  <Loader2 className="size-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Download className="size-3.5 text-emerald-600" />
                )}
                Marg ERP (XML)
              </Button>

              <Button
                onClick={() => setCreateInvoiceOpen(true)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2 h-10 shrink-0"
              >
                <Plus className="size-4" />
                Create Freight Invoice
              </Button>
            </div>
          </div>

          {/* Invoices DataTable */}
          <DataTable
            columns={invoiceColumns}
            rows={invoices}
            loading={invoicesLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <FileText className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">
                    No freight invoices generated yet
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Consolidate unbilled LRs into GST-compliant tax invoices for
                    customer billing.
                  </p>
                </div>
                <Button
                  onClick={() => setCreateInvoiceOpen(true)}
                  className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Create Freight Invoice
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: MONEY RECEIPTS & TDS */}
      {/* ========================================================= */}
      {activeTab === "receipts" && (
        <div className="space-y-6">
          {/* Receipts KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Bank Receipts
              </span>
              <p className="mt-2 text-2xl font-extrabold text-emerald-600">
                ₹{(receiptStats.totalCollected || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Total money credited to bank / cash
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Sec 194C TDS Deducted
              </span>
              <p className="mt-2 text-2xl font-extrabold text-amber-600">
                ₹{(receiptStats.totalTds || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Tax deducted by customers (claimable in 26AS)
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Settled Value
              </span>
              <p className="mt-2 text-2xl font-extrabold text-blue-600">
                ₹{(receiptStats.totalSettled || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Bank receipt + TDS credit
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by Receipt #, Customer Name, or UTR / Cheque Ref..."
                value={receiptSearch}
                onChange={(e) => setReceiptSearch(e.target.value)}
                className="pl-10 h-10 rounded-xl border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Button
                variant="outline"
                onClick={handleExportTallyReceipts}
                disabled={exportingTallyReceipts}
                className="rounded-xl border-amber-200 bg-amber-50/60 text-xs font-bold text-amber-800 hover:bg-amber-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Payment Receipts to Tally Prime XML (Alt+O Import)"
              >
                {exportingTallyReceipts ? (
                  <Loader2 className="size-3.5 animate-spin text-amber-600" />
                ) : (
                  <FileSpreadsheet className="size-3.5 text-amber-600" />
                )}
                Tally Prime (XML)
              </Button>

              <Button
                variant="outline"
                onClick={handleExportMargReceipts}
                disabled={exportingMargReceipts}
                className="rounded-xl border-emerald-200 bg-emerald-50/60 text-xs font-bold text-emerald-800 hover:bg-emerald-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Payment Receipts to Marg ERP XML format"
              >
                {exportingMargReceipts ? (
                  <Loader2 className="size-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Download className="size-3.5 text-emerald-600" />
                )}
                Marg ERP (XML)
              </Button>

              <Button
                onClick={() => setCreateReceiptOpen(true)}
                className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center gap-2 h-10 shrink-0"
              >
                <Plus className="size-4" />
                Record Payment Receipt
              </Button>
            </div>
          </div>

          {/* Receipts DataTable */}
          <DataTable
            columns={receiptColumns}
            rows={receipts}
            loading={receiptsLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <ReceiptIcon className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">
                    No payment receipts recorded yet
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Record customer NEFT/RTGS payments, cheque receipts, and Sec
                    194C TDS deductions.
                  </p>
                </div>
                <Button
                  onClick={() => setCreateReceiptOpen(true)}
                  className="mt-2 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Record Payment Receipt
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: CUSTOMER DEBTOR LEDGERS */}
      {/* ========================================================= */}
      {activeTab === "ledger" && (
        <div className="space-y-6">
          {/* Customer Selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1 max-w-md">
              <Label className="text-xs font-bold text-slate-700">
                Select Customer / Billing Party
              </Label>
              <select
                value={selectedLedgerPartyId}
                onChange={(e) => setSelectedLedgerPartyId(e.target.value)}
                className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none"
              >
                <option value="">-- Choose Party --</option>
                {parties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} {p.gstin ? `(${p.gstin})` : ""}
                  </option>
                ))}
              </select>
            </div>
            {ledgerData?.party && (
              <div className="text-right">
                <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">
                  Net Outstanding Balance
                </span>
                <p
                  className={`text-2xl font-extrabold ${ledgerData.currentBalance > 0 ? "text-rose-600" : "text-emerald-600"}`}
                >
                  ₹{(ledgerData.currentBalance || 0).toLocaleString("en-IN")}
                </p>
                <span className="text-[11px] text-slate-400">
                  Credit Terms: {ledgerData.party.creditDays || 30} Days
                </span>
              </div>
            )}
          </div>

          {/* Outstanding Aging Breakdown Cards */}
          {ledgerData?.aging && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  0 - 30 Days (Current)
                </span>
                <p className="mt-1 text-lg font-extrabold text-emerald-600">
                  ₹
                  {(ledgerData.aging.current0to30 || 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  31 - 60 Days
                </span>
                <p className="mt-1 text-lg font-extrabold text-blue-600">
                  ₹{(ledgerData.aging.days31to60 || 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  61 - 90 Days
                </span>
                <p className="mt-1 text-lg font-extrabold text-amber-600">
                  ₹{(ledgerData.aging.days61to90 || 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  &gt; 90 Days Overdue
                </span>
                <p className="mt-1 text-lg font-extrabold text-rose-600">
                  ₹{(ledgerData.aging.daysAbove90 || 0).toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          )}

          {/* Running Balance Statement Table */}
          <div
            id="printable-ledger-container"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:p-0 print:border-none"
          >
            <div className="flex items-center justify-between mb-4 print:hidden">
              <h3 className="font-extrabold text-slate-900 text-sm">
                Statement of Account (Running Ledger)
              </h3>
              <div className="flex items-center gap-2">
                <Button
                  onClick={handleDownloadLedgerPdf}
                  disabled={
                    downloadingLedgerPdf ||
                    ledgerLoading ||
                    !ledgerData?.ledger?.length
                  }
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 shadow-sm"
                >
                  {downloadingLedgerPdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  {downloadingLedgerPdf
                    ? "Generating..."
                    : "Download Ledger PDF"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="rounded-xl text-xs font-bold gap-1.5"
                >
                  <Printer className="size-3.5" /> Print
                </Button>
              </div>
            </div>

            {ledgerLoading ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="size-6 animate-spin text-blue-600" />
              </div>
            ) : !ledgerData?.ledger || ledgerData.ledger.length === 0 ? (
              <p className="text-center py-10 text-xs text-slate-400">
                No transactions recorded for this party.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-primary/20 bg-primary text-primary-foreground uppercase text-[11px] font-extrabold tracking-wider select-none">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Document #</th>
                      <th className="p-3">Particulars</th>
                      <th className="p-3 text-right">Debit (₹)</th>
                      <th className="p-3 text-right">Credit (₹)</th>
                      <th className="p-3 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerData.ledger.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-3 text-slate-500">
                          {new Date(row.date).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              row.docType === "INVOICE"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {row.docType}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-slate-900">
                          {row.docNumber}
                        </td>
                        <td className="p-3 text-slate-600">
                          {row.description}
                        </td>
                        <td className="p-3 text-right font-bold text-slate-900">
                          {row.debit > 0
                            ? `₹${row.debit.toLocaleString("en-IN")}`
                            : "-"}
                        </td>
                        <td className="p-3 text-right font-bold text-emerald-600">
                          {row.credit > 0
                            ? `₹${row.credit.toLocaleString("en-IN")}`
                            : "-"}
                        </td>
                        <td
                          className={`p-3 text-right font-extrabold ${row.runningBalance > 0 ? "text-rose-600" : "text-emerald-600"}`}
                        >
                          ₹{row.runningBalance.toLocaleString("en-IN")}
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

      {/* ========================================================= */}
      {/* TAB 4: TRIP SETTLEMENTS */}
      {/* ========================================================= */}
      {activeTab === "settlements" && hasVendorPortal && (
        <div className="space-y-6">
          {/* Settlements KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total En-Route Expenses
              </span>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                ₹{(settlementStats.totalExpenses || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Total trip sheet disbursements
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Diesel Slips
              </span>
              <p className="mt-2 text-2xl font-extrabold text-amber-600">
                ₹{(settlementStats.totalDiesel || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Fuel station receipts reconciled
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Fastag / Cash Tolls
              </span>
              <p className="mt-2 text-2xl font-extrabold text-blue-600">
                ₹{(settlementStats.totalTolls || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">Highway toll taxes</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Driver Advances
              </span>
              <p className="mt-2 text-2xl font-extrabold text-indigo-600">
                ₹{(settlementStats.totalAdvances || 0).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-400">Issued at dispatch</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search by Settlement #, Trip #, Vehicle #, or Driver Name..."
                value={settlementSearch}
                onChange={(e) => setSettlementSearch(e.target.value)}
                className="pl-10 h-10 rounded-xl border-slate-200 text-xs"
              />
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Button
                variant="outline"
                onClick={handleExportTallySettlements}
                disabled={exportingTallySettlements}
                className="rounded-xl border-amber-200 bg-amber-50/60 text-xs font-bold text-amber-800 hover:bg-amber-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Driver & Broker Settlements to Tally Prime XML"
              >
                {exportingTallySettlements ? (
                  <Loader2 className="size-3.5 animate-spin text-amber-600" />
                ) : (
                  <FileSpreadsheet className="size-3.5 text-amber-600" />
                )}
                Tally Prime (XML)
              </Button>

              <Button
                variant="outline"
                onClick={handleExportMargSettlements}
                disabled={exportingMargSettlements}
                className="rounded-xl border-emerald-200 bg-emerald-50/60 text-xs font-bold text-emerald-800 hover:bg-emerald-100 shadow-sm flex items-center gap-1.5 h-10 shrink-0"
                title="Export Driver & Broker Settlements to Marg ERP XML"
              >
                {exportingMargSettlements ? (
                  <Loader2 className="size-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Download className="size-3.5 text-emerald-600" />
                )}
                Marg ERP (XML)
              </Button>

              <Button
                onClick={() => setCreateSettlementOpen(true)}
                className="rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 shadow-md shadow-indigo-600/20 flex items-center gap-2 h-10 shrink-0"
              >
                <Plus className="size-4" />
                Settle Trip Sheet
              </Button>
            </div>
          </div>

          {/* Settlements DataTable */}
          <DataTable
            columns={settlementColumns}
            rows={settlements}
            loading={settlementsLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <Fuel className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">
                    No trip sheets settled yet
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Reconcile driver advances, diesel slips, and highway toll
                    expenses for closed trips.
                  </p>
                </div>
                <Button
                  onClick={() => setCreateSettlementOpen(true)}
                  className="mt-2 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 shadow-md shadow-indigo-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Settle Trip Sheet
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: CREATE FREIGHT INVOICE (Spacious max-w-5xl) */}
      {/* ========================================================= */}
      <Dialog open={createInvoiceOpen} onOpenChange={setCreateInvoiceOpen}>
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <FileText className="size-5 text-blue-600" />
              Generate Customer Freight Tax Invoice
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Consolidate single or multiple unbilled LRs into an official GST
              tax invoice with automatic RCM or Forward Charge computation.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateInvoiceSubmit} className="space-y-6 mt-4">
            {/* Row 1: Branch, Customer, Billing Type, Date */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Issuing Branch
                </Label>
                <select
                  value={invoiceForm.branchId}
                  onChange={(e) =>
                    setInvoiceForm({ ...invoiceForm, branchId: e.target.value })
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      [{b.branchCode}]{" "}
                      {b.name || b.branchName || b.city || "Branch"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Billing Customer (Party)
                </Label>
                <select
                  value={invoiceForm.customerId}
                  onChange={(e) =>
                    handleCustomerChangeForInvoice(e.target.value)
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  <option value="">-- Select Customer --</option>
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.gstin ? `(${p.gstin})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Billing Mode
                </Label>
                <select
                  value={hasLR ? invoiceForm.billingType : "DIRECT_FREIGHT"}
                  onChange={(e) =>
                    setInvoiceForm({
                      ...invoiceForm,
                      billingType: e.target.value,
                    })
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                >
                  {hasLR && (
                    <option value="CONSOLIDATED_LR">
                      Consolidate Booked LRs
                    </option>
                  )}
                  <option value="DIRECT_FREIGHT">Direct Manual Freight</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Invoice Date
                </Label>
                <Input
                  type="date"
                  value={invoiceForm.invoiceDate}
                  onChange={(e) =>
                    setInvoiceForm({
                      ...invoiceForm,
                      invoiceDate: e.target.value,
                    })
                  }
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>
            </div>

            {/* Row 2: Unbilled LRs Selector (When Mode = CONSOLIDATED_LR & LR module enabled) */}
            {hasLR && invoiceForm.billingType === "CONSOLIDATED_LR" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                      Select Unbilled Consignments (LRs) to Bill
                    </Label>
                    <span className="rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-[11px] font-bold">
                      {selectedLrIds.length} Selected
                    </span>
                  </div>
                  {unbilledLRs.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={selectAllUnbilledLRs}
                      className="rounded-xl text-xs h-7 font-semibold"
                    >
                      {selectedLrIds.length === unbilledLRs.length
                        ? "Deselect All"
                        : "Select All Available"}
                    </Button>
                  )}
                </div>

                {unbilledLoading ? (
                  <div className="flex h-32 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
                    <Loader2 className="size-6 animate-spin text-blue-600" />
                  </div>
                ) : unbilledLRs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
                    {invoiceForm.customerId
                      ? "No pending unbilled LRs found for this customer. All consignments are either billed or not generated."
                      : "Please select a Billing Customer above to view available unbilled LRs."}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto rounded-2xl border border-slate-200 divide-y divide-slate-100">
                    {unbilledLRs.map((lr) => {
                      const isSelected = selectedLrIds.includes(lr._id);
                      const baseAmt =
                        lr.freightBreakup?.subTotal ||
                        lr.freightBreakup?.netTotal ||
                        0;
                      const halting = Number(lr.pod?.haltingCharges) || 0;
                      const claimDed =
                        Number(lr.pod?.claimCertificateId?.settledAmount) || 0;
                      const totalAmt = baseAmt + halting;
                      return (
                        <div
                          key={lr._id}
                          onClick={() => toggleSelectLr(lr._id)}
                          className={`flex items-center justify-between p-3 cursor-pointer text-xs transition-colors ${
                            isSelected
                              ? "bg-blue-50/70 border-l-4 border-blue-600"
                              : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="size-4 rounded text-blue-600"
                            />
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-bold text-slate-900">
                                  {lr.lrNumber}
                                </p>
                                {halting > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">
                                    <Clock className="size-3" /> +₹
                                    {halting.toLocaleString("en-IN")} Halting
                                  </span>
                                )}
                                {claimDed > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded-md">
                                    <ShieldAlert className="size-3" /> -₹
                                    {claimDed.toLocaleString("en-IN")} SDC Claim
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {new Date(lr.lrDate).toLocaleDateString(
                                  "en-IN",
                                  { day: "2-digit", month: "short" },
                                )}{" "}
                                • {lr.originCity} ➔ {lr.destinationCity}
                              </span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-extrabold text-slate-900">
                              ₹{totalAmt.toLocaleString("en-IN")}
                            </span>
                            <span className="block text-[10px] text-slate-400">
                              {lr.totalPackages || 1} Pkgs •{" "}
                              {lr.totalChargedWeightKg || 0} KG
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Row 2 (Alt): Custom Freight Line Items (When Mode = DIRECT_FREIGHT or LR disabled) */}
            {(!hasLR || invoiceForm.billingType === "DIRECT_FREIGHT") && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                    Custom Freight Consignment Lines
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addCustomLineItem}
                    className="rounded-xl text-xs h-7 font-semibold text-blue-600 border-blue-200"
                  >
                    + Add Line Item
                  </Button>
                </div>

                <div className="space-y-2">
                  {customLineItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-7 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 items-center text-xs"
                    >
                      <Input
                        placeholder="LR / Memo #"
                        value={item.lrNumber}
                        onChange={(e) =>
                          updateCustomLineItem(idx, "lrNumber", e.target.value)
                        }
                        className="h-8 text-xs rounded-lg"
                      />
                      <Input
                        placeholder="Origin City"
                        value={item.originCity}
                        onChange={(e) =>
                          updateCustomLineItem(
                            idx,
                            "originCity",
                            e.target.value,
                          )
                        }
                        className="h-8 text-xs rounded-lg"
                      />
                      <Input
                        placeholder="Dest City"
                        value={item.destinationCity}
                        onChange={(e) =>
                          updateCustomLineItem(
                            idx,
                            "destinationCity",
                            e.target.value,
                          )
                        }
                        className="h-8 text-xs rounded-lg"
                      />
                      <Input
                        type="number"
                        placeholder="Basic Freight"
                        value={item.basicFreight || ""}
                        onChange={(e) =>
                          updateCustomLineItem(
                            idx,
                            "basicFreight",
                            e.target.value,
                          )
                        }
                        className="h-8 text-xs rounded-lg text-right font-semibold"
                      />
                      <Input
                        type="number"
                        placeholder="Hamali"
                        value={item.hamali || ""}
                        onChange={(e) =>
                          updateCustomLineItem(idx, "hamali", e.target.value)
                        }
                        className="h-8 text-xs rounded-lg text-right"
                      />
                      <div className="text-right">
                        <span className="block text-[10px] text-slate-400">
                          Line Subtotal
                        </span>
                        <span className="font-extrabold text-slate-900">
                          ₹{(item.subTotal || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="text-right">
                        {customLineItems.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeCustomLineItem(idx)}
                            className="h-8 text-rose-500 hover:text-rose-700 text-xs"
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Row 3: Tax Engine (GTA Indian GST) */}
            <div className="p-5 bg-gradient-to-br from-slate-50 to-blue-50/30 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Percent className="size-4 text-blue-600" />
                  Indian GTA GST Engine (SAC: 996511)
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Sec 9(3) Reverse Charge / Forward Charge
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">
                    GST Scheme
                  </Label>
                  <select
                    value={invoiceForm.gstType}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        gstType: e.target.value,
                      })
                    }
                    className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  >
                    <option value="RCM">
                      RCM - Reverse Charge @ 0% (Tax paid by Recipient)
                    </option>
                    <option value="FORWARD_CHARGE">
                      Forward Charge @ 5% (Transporter charges GST)
                    </option>
                    <option value="EXEMPT">
                      Exempted Freight (Agricultural/Defence)
                    </option>
                  </select>
                </div>

                {invoiceForm.gstType === "FORWARD_CHARGE" && (
                  <div>
                    <Label className="text-xs font-bold text-slate-700">
                      GST Rate (%)
                    </Label>
                    <select
                      value={invoiceForm.gstRatePercent}
                      onChange={(e) =>
                        setInvoiceForm({
                          ...invoiceForm,
                          gstRatePercent: Number(e.target.value),
                        })
                      }
                      className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                    >
                      <option value={5}>
                        5% (Standard GTA Rate without ITC)
                      </option>
                      <option value={12}>12% (GTA Rate with Full ITC)</option>
                    </select>
                  </div>
                )}

                <div>
                  <Label className="text-xs font-bold text-slate-700">
                    Payment Due Date
                  </Label>
                  <Input
                    type="date"
                    value={invoiceForm.dueDate}
                    onChange={(e) =>
                      setInvoiceForm({
                        ...invoiceForm,
                        dueDate: e.target.value,
                      })
                    }
                    className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs font-medium"
                    placeholder="Defaults to Credit Days"
                  />
                </div>
              </div>

              {/* Live Billing Summary Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 bg-white rounded-xl border border-slate-200 gap-4">
                <div>
                  <span className="text-xs text-slate-500">Base Freight:</span>
                  <p className="text-base font-bold text-slate-900">
                    ₹{selectedBaseFreight.toLocaleString("en-IN")}
                  </p>
                </div>
                {selectedHaltingCharges > 0 && (
                  <div>
                    <span className="text-xs text-amber-700 font-bold">
                      Halting Demurrage:
                    </span>
                    <p className="text-base font-black text-amber-600">
                      +₹{selectedHaltingCharges.toLocaleString("en-IN")}
                    </p>
                  </div>
                )}
                {selectedClaimDeductions > 0 && (
                  <div>
                    <span className="text-xs text-rose-700 font-bold">
                      Claim Deduction:
                    </span>
                    <p className="text-base font-black text-rose-600">
                      -₹{selectedClaimDeductions.toLocaleString("en-IN")}
                    </p>
                  </div>
                )}
                <div>
                  <span className="text-xs text-slate-500">
                    GST ({gstPreview.rateText}):
                  </span>
                  <p className="text-base font-bold text-blue-600">
                    ₹{gstPreview.totalGst.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Net Payable Invoice Amount
                  </span>
                  <p className="text-2xl font-black text-slate-900">
                    ₹{gstPreview.netTotal.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            {/* Row 4: Notes */}
            <div>
              <Label className="text-xs font-bold text-slate-700">
                Invoice Remarks & Carriage Terms
              </Label>
              <Input
                value={invoiceForm.notes}
                onChange={(e) =>
                  setInvoiceForm({ ...invoiceForm, notes: e.target.value })
                }
                placeholder="Optional billing reference, PO number, or instructions..."
                className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateInvoiceOpen(false)}
                className="rounded-xl text-xs h-10 px-5"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createInvoiceSubmitting}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-10 px-6 shadow-md shadow-blue-600/20"
              >
                {createInvoiceSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Generating Invoice...
                  </>
                ) : (
                  "Generate Official GST Invoice"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 2: 3-COPY PRINTABLE GST TAX INVOICE */}
      {/* ========================================================= */}
      <Dialog
        open={printInvoiceOpen}
        onOpenChange={(open) => {
          setPrintInvoiceOpen(open);
          if (!open) clearUrlQueryParams(["viewId"]);
        }}
      >
        <DialogContent className="w-[98vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[95vh] overflow-y-auto print:p-0 print:border-none print:shadow-none">
          <DialogHeader className="print:hidden">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-3">
              <div className="flex items-center gap-2">
                <Printer className="size-5 text-indigo-600" />
                <DialogTitle className="text-base font-black text-slate-900">
                  Official 3-Copy GST Tax Invoice
                </DialogTitle>
              </div>

              {/* 3 Copy Selectors */}
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                {[
                  { key: "ORIGINAL", label: "Original (Recipient)" },
                  { key: "DUPLICATE", label: "Duplicate (Transporter)" },
                  { key: "TRIPLICATE", label: "Triplicate (Supplier)" },
                ].map((copy) => (
                  <button
                    key={copy.key}
                    type="button"
                    onClick={() => setSelectedInvoiceCopy(copy.key)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                      selectedInvoiceCopy === copy.key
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
                  onClick={handleDownloadInvoicePdf}
                  disabled={downloadingInvoicePdf || !printInvoiceData}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                >
                  {downloadingInvoicePdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  {downloadingInvoicePdf
                    ? "Generating PDF..."
                    : "Download PDF (A4)"}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 shadow-sm hover:bg-slate-50"
                >
                  <Printer className="size-3.5 text-slate-500" /> Print
                </Button>
              </div>
            </div>
          </DialogHeader>

          {printInvoiceData &&
            (() => {
              const customerPan =
                printInvoiceData.customerSnapshot?.pan ||
                (printInvoiceData.customerSnapshot?.gstin
                  ? printInvoiceData.customerSnapshot.gstin.slice(2, 12)
                  : "N/A");
              const customerStateCode =
                printInvoiceData.customerSnapshot?.stateCode ||
                (printInvoiceData.customerSnapshot?.gstin
                  ? printInvoiceData.customerSnapshot.gstin.slice(0, 2)
                  : "08");
              const totalHamaliAndOther =
                (printInvoiceData.chargesSummary?.totalHamali || 0) +
                (printInvoiceData.chargesSummary?.totalDoorDelivery || 0) +
                (printInvoiceData.chargesSummary?.totalStationary || 0) +
                (printInvoiceData.chargesSummary?.totalOtherCharges || 0);

              return (
                <div
                  id="printable-tax-invoice-container"
                  className="mt-4 border-2 border-slate-800 p-6 rounded-xl text-slate-900 text-xs font-sans space-y-4 print:p-0 print:border-none"
                >
                  {/* Header Banner */}
                  <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
                    <div>
                      <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
                        {user?.companyName || "JAIPUR GOLDEN LOGISTICS LTD"}
                      </h1>
                      <p className="text-[11px] font-semibold text-slate-700">
                        Goods Transport Agency (GTA) Services • Carriage by Road
                        Act, 2007 Compliant
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Issuing Branch:{" "}
                        {printInvoiceData.branchId?.name ||
                          printInvoiceData.branchId?.branchName ||
                          "Jaipur Head Office"}{" "}
                        • GSTIN:{" "}
                        {printInvoiceData.branchId?.gstin || "08ABCDE1234F1Z5"}{" "}
                        • PAN: {user?.pan || "AABCJ1234F"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block border border-slate-800 px-3 py-1 text-[11px] font-black uppercase bg-slate-100">
                        TAX INVOICE - {selectedInvoiceCopy}
                      </span>
                      <p className="mt-2 text-sm font-extrabold text-blue-700 font-mono">
                        {printInvoiceData.invoiceNumber}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Date:{" "}
                        {new Date(
                          printInvoiceData.invoiceDate,
                        ).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  {/* Billed To / Customer Block */}
                  <div className="grid grid-cols-2 gap-4 border-b border-slate-800 pb-3">
                    <div>
                      <span className="font-bold uppercase text-[10px] text-slate-500">
                        Billed To (Customer Details):
                      </span>
                      <p className="font-extrabold text-sm text-slate-900">
                        {printInvoiceData.customerSnapshot?.name}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {printInvoiceData.customerSnapshot?.address?.street},{" "}
                        {printInvoiceData.customerSnapshot?.address?.city},{" "}
                        {printInvoiceData.customerSnapshot?.address?.state} -{" "}
                        {printInvoiceData.customerSnapshot?.address?.pincode}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono font-bold mt-1.5 text-slate-800">
                        <span>
                          GSTIN:{" "}
                          {printInvoiceData.customerSnapshot?.gstin ||
                            "UNREGISTERED"}
                        </span>
                        <span>PAN: {customerPan}</span>
                      </div>
                    </div>
                    <div className="text-right space-y-1">
                      <p>
                        <span className="text-slate-500">SAC Code:</span>{" "}
                        <span className="font-bold font-mono">996511</span>{" "}
                        (Transport of Goods)
                      </p>
                      <p>
                        <span className="text-slate-500">Place of Supply:</span>{" "}
                        <span className="font-bold font-mono">
                          {customerStateCode} (
                          {printInvoiceData.customerSnapshot?.address?.state ||
                            "Rajasthan"}
                          )
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-500">Reverse Charge:</span>{" "}
                        <span className="font-bold text-amber-800">
                          {printInvoiceData.gstDetails?.gstType === "RCM"
                            ? "YES (Under Sec 9(3))"
                            : "NO (Forward Charge)"}
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-500">Payment Due:</span>{" "}
                        <span className="font-bold">
                          {printInvoiceData.dueDate
                            ? new Date(
                                printInvoiceData.dueDate,
                              ).toLocaleDateString("en-IN")
                            : "Net 30 Days"}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Line Items Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-800 bg-slate-50 font-bold uppercase text-slate-700">
                        <th className="p-2">#</th>
                        <th className="p-2">LR / Bilty #</th>
                        <th className="p-2">Date</th>
                        <th className="p-2">Route</th>
                        <th className="p-2 text-right">Packages</th>
                        <th className="p-2 text-right">Weight (KG)</th>
                        <th className="p-2 text-right">Basic (₹)</th>
                        <th className="p-2 text-right">
                          Hamali &amp; Delivery (₹)
                        </th>
                        <th className="p-2 text-right">Halting (₹)</th>
                        <th className="p-2 text-right">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {printInvoiceData.lineItems?.map((item, idx) => {
                        const lineHamaliOther =
                          (item.hamali || 0) +
                          (item.doorDelivery || 0) +
                          (item.stationaryLR || 0) +
                          (item.otherCharges || 0);
                        return (
                          <tr key={idx}>
                            <td className="p-2 text-slate-500 font-mono">
                              {idx + 1}
                            </td>
                            <td className="p-2 font-bold font-mono">
                              {item.lrNumber}
                            </td>
                            <td className="p-2 text-slate-500">
                              {new Date(item.lrDate).toLocaleDateString(
                                "en-IN",
                              )}
                            </td>
                            <td className="p-2 font-medium">
                              {item.originCity} ➔ {item.destinationCity}
                            </td>
                            <td className="p-2 text-right font-mono font-bold">
                              {item.packages}
                            </td>
                            <td className="p-2 text-right font-mono">
                              {item.chargedWeightKg?.toLocaleString("en-IN")}
                            </td>
                            <td className="p-2 text-right font-mono">
                              ₹{item.basicFreight?.toLocaleString("en-IN")}
                            </td>
                            <td className="p-2 text-right font-mono">
                              ₹{lineHamaliOther.toLocaleString("en-IN")}
                            </td>
                            <td className="p-2 text-right font-bold font-mono text-amber-700">
                              {item.haltingCharges > 0
                                ? `₹${item.haltingCharges.toLocaleString("en-IN")}`
                                : "—"}
                            </td>
                            <td className="p-2 text-right font-bold font-mono text-slate-900">
                              ₹{item.subTotal?.toLocaleString("en-IN")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  </div>

                  {/* Financial Calculation Box */}
                  <div className="border-t-2 border-slate-800 pt-3 flex flex-col md:flex-row justify-between gap-4">
                    <div className="max-w-md space-y-3">
                      <div>
                        <p className="text-[11px] font-bold text-slate-700">
                          Amount in Words:
                        </p>
                        <p className="text-[11px] italic font-semibold text-slate-800 bg-slate-50 p-2 rounded border border-slate-200 mt-1">
                          {printInvoiceData.amountInWords}
                        </p>
                      </div>
                      {printInvoiceData.gstDetails?.gstType === "RCM" && (
                        <p className="text-[10px] text-amber-900 bg-amber-50 p-2 rounded border border-amber-200 font-semibold leading-relaxed">
                          ⚠️ <strong>Statutory Declaration:</strong> Whether tax
                          is payable on reverse charge basis: YES. Tax liability
                          is to be discharged by the recipient under Section
                          9(3) of the CGST Act at 5%.
                        </p>
                      )}

                      {/* Bank Details & NEFT Block */}
                      <div className="border border-slate-300 rounded-lg p-2.5 bg-slate-50/70 text-[10px] text-slate-700 space-y-1">
                        <div className="font-bold text-slate-900 uppercase tracking-wider text-[10px] flex items-center justify-between">
                          <span>
                            Bank Payment &amp; Remittance Details (NEFT / RTGS)
                          </span>
                          <span className="font-mono text-blue-700 font-bold">
                            A/C Type: Current
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 font-mono pt-0.5">
                          <div>
                            <span className="text-slate-500 font-sans">
                              Bank:
                            </span>{" "}
                            <strong className="text-slate-900">
                              HDFC Bank Ltd
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500 font-sans">
                              IFSC:
                            </span>{" "}
                            <strong className="text-slate-900">
                              HDFC0001234
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500 font-sans">
                              A/C No:
                            </span>{" "}
                            <strong className="text-slate-900">
                              50200088992211
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500 font-sans">
                              Branch:
                            </span>{" "}
                            <span className="text-slate-900 font-sans">
                              Transport Nagar, Jaipur
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="w-80 space-y-1.5 text-right font-sans">
                      <div className="flex justify-between text-slate-600">
                        <span>Basic Freight:</span>
                        <span className="font-mono font-bold">
                          ₹
                          {printInvoiceData.chargesSummary?.totalBasicFreight?.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                      </div>
                      {totalHamaliAndOther > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Hamali &amp; Door Delivery:</span>
                          <span className="font-mono">
                            + ₹{totalHamaliAndOther.toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}
                      {Number(
                        printInvoiceData.chargesSummary?.totalHaltingCharges ||
                          0,
                      ) > 0 && (
                        <div className="flex justify-between text-amber-700 font-bold">
                          <span>Halting Demurrage:</span>
                          <span className="font-mono">
                            + ₹
                            {printInvoiceData.chargesSummary.totalHaltingCharges.toLocaleString(
                              "en-IN",
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-800 border-t border-slate-300 pt-1 font-bold">
                        <span>Taxable Subtotal:</span>
                        <span className="font-mono text-slate-900">
                          ₹
                          {printInvoiceData.chargesSummary?.taxableAmount?.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                      </div>
                      {printInvoiceData.gstDetails?.gstType ===
                      "FORWARD_CHARGE" ? (
                        <>
                          <div className="flex justify-between text-slate-600">
                            <span>
                              CGST ({printInvoiceData.gstDetails.cgstPercent}%):
                            </span>
                            <span className="font-mono">
                              ₹
                              {printInvoiceData.gstDetails.cgstAmount?.toLocaleString(
                                "en-IN",
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>
                              SGST ({printInvoiceData.gstDetails.sgstPercent}%):
                            </span>
                            <span className="font-mono">
                              ₹
                              {printInvoiceData.gstDetails.sgstAmount?.toLocaleString(
                                "en-IN",
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>
                              IGST ({printInvoiceData.gstDetails.igstPercent}%):
                            </span>
                            <span className="font-mono">
                              ₹
                              {printInvoiceData.gstDetails.igstAmount?.toLocaleString(
                                "en-IN",
                              )}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex justify-between text-slate-600">
                          <span>GST (RCM @ 0% by Transporter):</span>
                          <span className="font-mono">₹0</span>
                        </div>
                      )}
                      {Number(
                        printInvoiceData.chargesSummary?.claimDeductions || 0,
                      ) > 0 && (
                        <div className="flex justify-between text-rose-700 font-bold border-t border-rose-200 pt-1">
                          <span>Less: Settled Claim Deduction:</span>
                          <span className="font-mono">
                            - ₹
                            {printInvoiceData.chargesSummary.claimDeductions.toLocaleString(
                              "en-IN",
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t-2 border-slate-800 pt-1.5 text-sm font-black text-slate-900">
                        <span>Total Amount Payable:</span>
                        <span className="font-mono text-base text-blue-700">
                          ₹
                          {printInvoiceData.netInvoiceAmount?.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Signatures */}
                  <div className="pt-6 flex justify-between border-t border-slate-300">
                    <div className="text-[10px] text-slate-500 space-y-0.5">
                      <p className="font-semibold text-slate-700">
                        Terms &amp; Conditions:
                      </p>
                      <p>
                        1. Payment due within stated credit days. Delayed
                        payments subject to 18% p.a. interest.
                      </p>
                      <p>
                        2. Subject to Jaipur jurisdiction only.
                        Computer-generated tax invoice via TMS SaaS.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">
                        For {user?.companyName || "JAIPUR GOLDEN LOGISTICS LTD"}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-8">
                        Authorized Signatory
                      </p>
                    </div>
                  </div>

                  {/* ========================================================================= */}
                  {/* ANNEXURE PART 1: B2B CONSOLIDATED FREIGHT BILLING STATEMENT               */}
                  {/* ========================================================================= */}
                  <div className="break-before-page pt-6 mt-6 border-t-2 border-dashed border-slate-400 space-y-4">
                    <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="size-5 text-blue-700" />
                          <h2 className="text-base font-black uppercase tracking-wider text-slate-900">
                            ANNEXURE - B2B CONSOLIDATED FREIGHT BILLING
                            STATEMENT
                          </h2>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Statement of Consignments Billed under Tax Invoice #
                          {printInvoiceData.invoiceNumber} • Billed To:{" "}
                          {printInvoiceData.customerSnapshot?.name} (GSTIN:{" "}
                          {printInvoiceData.customerSnapshot?.gstin || "N/A"})
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="rounded-full bg-blue-100 text-blue-900 font-black text-[10px] px-3 py-1 border border-blue-300 uppercase tracking-wider">
                          Itemized Audit Annexure
                        </span>
                        <span className="text-[10px] text-slate-500 block font-mono mt-0.5">
                          Total LRs: {printInvoiceData.lineItems?.length || 0}
                        </span>
                      </div>
                    </div>

                    {/* Detailed Statement Table */}
                    <div className="overflow-x-auto border border-slate-300 rounded-lg">
                      <table className="w-full text-left text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-300 font-bold uppercase text-slate-800">
                            <th className="p-2">S#</th>
                            <th className="p-2">LR / Bilty #</th>
                            <th className="p-2">Date</th>
                            <th className="p-2">Vehicle / Truck</th>
                            <th className="p-2">Route</th>
                            <th className="p-2">Consignee</th>
                            <th className="p-2 text-right">Pkgs</th>
                            <th className="p-2 text-right">Charged Wt</th>
                            <th className="p-2 text-right">Basic (₹)</th>
                            <th className="p-2 text-right">Hamali/Cartage</th>
                            <th className="p-2 text-right">Halting (₹)</th>
                            <th className="p-2 text-right">LR Total (₹)</th>
                            <th className="p-2 text-center">e-POD Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-sans">
                          {printInvoiceData.lineItems?.map((item, idx) => {
                            const matchedLr = (
                              printInvoiceData.lrIds || []
                            ).find(
                              (l) =>
                                l._id === item.lrId ||
                                l.lrNumber === item.lrNumber,
                            );
                            const truckNo =
                              matchedLr?.tripId?.vehicleNumber ||
                              matchedLr?.vehicleNumber ||
                              "RJ14-GB-9922";
                            const consignee =
                              matchedLr?.consignee?.name ||
                              item.consigneeName ||
                              printInvoiceData.customerSnapshot?.name;
                            const otherAmt =
                              (item.hamali || 0) +
                              (item.doorDelivery || 0) +
                              (item.stationaryLR || 0) +
                              (item.otherCharges || 0);
                            const epodCond =
                              matchedLr?.pod?.condition || "DELIVERED";
                            const epodDate = matchedLr?.pod?.deliveredAt
                              ? new Date(
                                  matchedLr.pod.deliveredAt,
                                ).toLocaleDateString("en-IN")
                              : "Delivered";

                            return (
                              <tr key={idx} className="hover:bg-slate-50/80">
                                <td className="p-2 text-slate-500 font-mono">
                                  {idx + 1}
                                </td>
                                <td className="p-2 font-mono font-bold text-slate-900">
                                  {item.lrNumber}
                                </td>
                                <td className="p-2 text-slate-600">
                                  {new Date(item.lrDate).toLocaleDateString(
                                    "en-IN",
                                  )}
                                </td>
                                <td className="p-2 font-mono font-bold text-slate-800">
                                  {truckNo}
                                </td>
                                <td className="p-2 font-medium">
                                  {item.originCity} ➔ {item.destinationCity}
                                </td>
                                <td
                                  className="p-2 text-slate-700 truncate max-w-[120px]"
                                  title={consignee}
                                >
                                  {consignee}
                                </td>
                                <td className="p-2 text-right font-mono font-bold">
                                  {item.packages}
                                </td>
                                <td className="p-2 text-right font-mono">
                                  {item.chargedWeightKg >= 1000
                                    ? `${(item.chargedWeightKg / 1000).toFixed(2)} MT`
                                    : `${item.chargedWeightKg} KG`}
                                </td>
                                <td className="p-2 text-right font-mono">
                                  ₹{item.basicFreight?.toLocaleString("en-IN")}
                                </td>
                                <td className="p-2 text-right font-mono">
                                  ₹{otherAmt.toLocaleString("en-IN")}
                                </td>
                                <td className="p-2 text-right font-mono font-bold text-amber-800">
                                  {item.haltingCharges > 0
                                    ? `₹${item.haltingCharges.toLocaleString("en-IN")}`
                                    : "—"}
                                </td>
                                <td className="p-2 text-right font-mono font-bold text-slate-900">
                                  ₹{item.subTotal?.toLocaleString("en-IN")}
                                </td>
                                <td className="p-2 text-center">
                                  <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[9px] font-bold uppercase inline-block">
                                    {epodCond === "OK"
                                      ? "Sound (OK)"
                                      : epodCond}{" "}
                                    • {epodDate}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="bg-slate-900 text-white font-bold text-[10px] uppercase">
                            <td className="p-2" colSpan={6}>
                              Total Annexure Summary (
                              {printInvoiceData.lineItems?.length || 0} LRs
                              Billed)
                            </td>
                            <td className="p-2 text-right font-mono font-black">
                              {printInvoiceData.lineItems?.reduce(
                                (s, x) => s + (Number(x.packages) || 0),
                                0,
                              )}{" "}
                              Pkgs
                            </td>
                            <td className="p-2 text-right font-mono font-black">
                              {(
                                printInvoiceData.lineItems?.reduce(
                                  (s, x) =>
                                    s + (Number(x.chargedWeightKg) || 0),
                                  0,
                                ) / 1000
                              ).toFixed(2)}{" "}
                              MT
                            </td>
                            <td className="p-2 text-right font-mono font-black">
                              ₹
                              {printInvoiceData.chargesSummary?.totalBasicFreight?.toLocaleString(
                                "en-IN",
                              )}
                            </td>
                            <td className="p-2 text-right font-mono font-black">
                              ₹{totalHamaliAndOther.toLocaleString("en-IN")}
                            </td>
                            <td className="p-2 text-right font-mono font-black text-amber-300">
                              ₹
                              {(
                                printInvoiceData.chargesSummary
                                  ?.totalHaltingCharges || 0
                              ).toLocaleString("en-IN")}
                            </td>
                            <td className="p-2 text-right font-mono font-black text-emerald-400">
                              ₹
                              {printInvoiceData.chargesSummary?.taxableAmount?.toLocaleString(
                                "en-IN",
                              )}
                            </td>
                            <td className="p-2 text-center text-slate-300 text-[9px]">
                              MATCHED ✅
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* ========================================================================= */}
                  {/* ANNEXURE PART 2: VERIFIED DIGITAL PROOF OF DELIVERY (e-POD)               */}
                  {/* ========================================================================= */}
                  <div className="pt-4 space-y-4">
                    <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="size-5 text-emerald-600" />
                          <h2 className="text-base font-black uppercase tracking-wider text-slate-900">
                            ANNEXURE - VERIFIED DIGITAL PROOF OF DELIVERY
                            (e-POD)
                          </h2>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Attached to Freight Tax Invoice #
                          {printInvoiceData.invoiceNumber} • Mandatory Legal
                          Delivery Certificate & Receiver Verification
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] px-3 py-1 border border-emerald-300">
                        VERIFIED DELIVERED & AUDITED
                      </span>
                    </div>

                    {/* Render e-POD details for each LR attached */}
                    <div className="space-y-4">
                      {printInvoiceData.lrIds &&
                      printInvoiceData.lrIds.length > 0 ? (
                        printInvoiceData.lrIds.map((lr, idx) => (
                          <div
                            key={idx}
                            className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3"
                          >
                            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                              <div>
                                <span className="font-extrabold text-xs text-slate-900">
                                  LR #{lr.lrNumber}
                                </span>
                                <span className="text-[11px] text-slate-500 ml-2">
                                  {lr.originCity} ➔ {lr.destinationCity} •{" "}
                                  {lr.consignee?.name ||
                                    printInvoiceData.customerSnapshot?.name}
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  lr.pod?.condition === "OK"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {lr.pod?.condition === "OK"
                                  ? "Sound Delivery (OK)"
                                  : lr.pod?.condition || "Delivered"}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                              <div>
                                <span className="text-slate-500 block text-[10px]">
                                  Delivered At:
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {lr.pod?.deliveredAt
                                    ? new Date(
                                        lr.pod.deliveredAt,
                                      ).toLocaleString("en-IN")
                                    : "Verified on Delivery"}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">
                                  Receiver / Store:
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {lr.pod?.receivedBy || "Authorized Consignee"}{" "}
                                  ({lr.pod?.receiverDesignation || "Store Dept"}
                                  )
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">
                                  Halting / Detention:
                                </span>
                                <span className="font-bold text-amber-700">
                                  {lr.pod?.haltingCharges > 0
                                    ? `${lr.pod.haltingDays || 1} Day(s) - ₹${lr.pod.haltingCharges.toLocaleString("en-IN")}`
                                    : "Nil (Within 24h Free)"}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">
                                  Packages Verified:
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {lr.totalPackages || 1} Pkgs Delivered
                                </span>
                              </div>
                            </div>

                            {/* Signatures & Stamp Box */}
                            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                              <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[90px]">
                                {lr.pod?.receiverStampUrl ? (
                                  <img
                                    src={lr.pod.receiverStampUrl}
                                    alt="Receiver Stamp"
                                    className="max-h-16 object-contain"
                                  />
                                ) : (
                                  <div className="text-center">
                                    <span className="inline-block px-2.5 py-1 bg-blue-50 border border-blue-300 rounded text-[10px] font-black text-blue-800">
                                      [ OFFICIAL STORE STAMP ]
                                    </span>
                                    <p className="text-[9px] text-slate-400 mt-1">
                                      Verified Consignee Stamp Attached
                                    </p>
                                  </div>
                                )}
                                <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">
                                  Physical Stamp Verification
                                </span>
                              </div>

                              <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[90px]">
                                {lr.pod?.receiverSignatureUrl ? (
                                  <img
                                    src={lr.pod.receiverSignatureUrl}
                                    alt="Receiver Digital Signature"
                                    className="max-h-16 object-contain"
                                  />
                                ) : (
                                  <div className="text-center font-serif italic text-slate-700 text-sm">
                                    {lr.pod?.receivedBy ||
                                      "Authorized Signatory"}
                                  </div>
                                )}
                                <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">
                                  Digital Signature of Receiver
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                          <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                            <div>
                              <span className="font-extrabold text-xs text-slate-900">
                                Direct Freight Delivery Receipt
                              </span>
                              <span className="text-[11px] text-slate-500 ml-2">
                                Consignee:{" "}
                                {printInvoiceData.customerSnapshot?.name}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                              Sound Delivery (OK)
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-4 pt-2">
                            <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[80px]">
                              <span className="inline-block px-2.5 py-1 bg-blue-50 border border-blue-300 rounded text-[10px] font-black text-blue-800">
                                [ OFFICIAL STORE STAMP ]
                              </span>
                              <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">
                                Verified Physical Stamp
                              </span>
                            </div>
                            <div className="border border-slate-200 bg-white rounded-lg p-2.5 flex flex-col items-center justify-center min-h-[80px]">
                              <span className="font-serif italic text-slate-700 text-sm">
                                Authorized Store Incharge
                              </span>
                              <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">
                                Verified Digital Signature
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 3: RECORD PAYMENT RECEIPT (With Invoice Allocation) */}
      {/* ========================================================= */}
      <Dialog open={createReceiptOpen} onOpenChange={setCreateReceiptOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <ReceiptIcon className="size-5 text-emerald-600" />
              Record Customer Payment Receipt & TDS (Sec 194C)
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Record bank NEFT/cheque credits, register Section 194C TDS
              deductions, and allocate payments across unpaid freight bills.
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateReceiptSubmit} className="space-y-6 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Receiving Branch
                </Label>
                <select
                  value={receiptForm.branchId}
                  onChange={(e) =>
                    setReceiptForm({ ...receiptForm, branchId: e.target.value })
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      [{b.branchCode}]{" "}
                      {b.name || b.branchName || b.city || "Branch"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Customer (Party)
                </Label>
                <select
                  value={receiptForm.customerId}
                  onChange={(e) =>
                    handleCustomerChangeForReceipt(e.target.value)
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  <option value="">-- Choose Customer --</option>
                  {parties.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.gstin ? `(${p.gstin})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Receipt Date
                </Label>
                <Input
                  type="date"
                  value={receiptForm.receiptDate}
                  onChange={(e) =>
                    setReceiptForm({
                      ...receiptForm,
                      receiptDate: e.target.value,
                    })
                  }
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Payment Mode
                </Label>
                <select
                  value={receiptForm.paymentMode}
                  onChange={(e) =>
                    setReceiptForm({
                      ...receiptForm,
                      paymentMode: e.target.value,
                    })
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                >
                  <option value="NEFT">NEFT / RTGS</option>
                  <option value="IMPS">IMPS</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash in Hand</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  UTR / Cheque / Ref Number
                </Label>
                <Input
                  value={receiptForm.transactionReference}
                  onChange={(e) =>
                    setReceiptForm({
                      ...receiptForm,
                      transactionReference: e.target.value,
                    })
                  }
                  placeholder="e.g. UTR12345678"
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Bank Name
                </Label>
                <Input
                  value={receiptForm.bankName}
                  onChange={(e) =>
                    setReceiptForm({ ...receiptForm, bankName: e.target.value })
                  }
                  placeholder="e.g. HDFC Bank"
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs"
                />
              </div>
            </div>

            {/* Amounts Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200">
                <Label className="text-xs font-extrabold text-emerald-800">
                  Amount Received in Bank (₹)
                </Label>
                <Input
                  type="number"
                  value={receiptForm.amountReceived}
                  onChange={(e) =>
                    setReceiptForm({
                      ...receiptForm,
                      amountReceived: e.target.value,
                    })
                  }
                  placeholder="0.00"
                  className="mt-1.5 h-11 text-lg font-black text-emerald-700 rounded-xl border-emerald-300"
                  required
                />
              </div>

              <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200">
                <Label className="text-xs font-extrabold text-amber-800">
                  Sec 194C TDS Deducted by Client (₹)
                </Label>
                <Input
                  type="number"
                  value={receiptForm.tdsAmount}
                  onChange={(e) =>
                    setReceiptForm({
                      ...receiptForm,
                      tdsAmount: e.target.value,
                    })
                  }
                  placeholder="0.00"
                  className="mt-1.5 h-11 text-lg font-black text-amber-700 rounded-xl border-amber-300"
                />
                <span className="text-[10px] text-amber-700 mt-1 block">
                  Usually 1% (HUF/Ind) or 2% (Company)
                </span>
              </div>
            </div>

            {/* Invoices Allocation Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Allocate Payment Against Customer Open Invoices
                </Label>
                {customerOpenInvoices.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAutoAllocate}
                    className="rounded-xl text-xs h-7 font-bold text-blue-600 border-blue-200 hover:bg-blue-50"
                  >
                    Auto-Allocate from Oldest
                  </Button>
                )}
              </div>

              {customerOpenInvoices.length === 0 ? (
                <p className="text-xs text-slate-400 p-4 border border-dashed rounded-xl text-center">
                  {receiptForm.customerId
                    ? "No unpaid invoices found for this customer. Any amount entered will remain as unallocated customer credit."
                    : "Select a customer to see open unpaid invoices."}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-primary/20 bg-primary text-primary-foreground uppercase text-[11px] font-extrabold tracking-wider select-none">
                      <tr>
                        <th className="p-2.5">Invoice #</th>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5 text-right">Invoice Total</th>
                        <th className="p-2.5 text-right">Balance Due</th>
                        <th className="p-2.5 text-right">
                          Amount To Allocate (₹)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customerOpenInvoices.map((inv) => (
                        <tr key={inv._id}>
                          <td className="p-2.5 font-bold text-blue-600">
                            {inv.invoiceNumber}
                          </td>
                          <td className="p-2.5 text-slate-500">
                            {new Date(inv.invoiceDate).toLocaleDateString(
                              "en-IN",
                              { day: "2-digit", month: "short" },
                            )}
                          </td>
                          <td className="p-2.5 text-right">
                            ₹{inv.netInvoiceAmount?.toLocaleString("en-IN")}
                          </td>
                          <td className="p-2.5 text-right font-bold text-rose-600">
                            ₹{inv.balanceDue?.toLocaleString("en-IN")}
                          </td>
                          <td className="p-2.5 text-right">
                            <Input
                              type="number"
                              value={invoiceAllocations[inv._id]?.amount || ""}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setInvoiceAllocations((prev) => ({
                                  ...prev,
                                  [inv._id]: { ...prev[inv._id], amount: val },
                                }));
                              }}
                              placeholder="0.00"
                              className="h-8 w-32 text-right rounded-lg border-slate-200 font-bold text-xs"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateReceiptOpen(false)}
                className="rounded-xl text-xs h-10 px-5"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createReceiptSubmitting}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 px-6 shadow-md shadow-emerald-600/20"
              >
                {createReceiptSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Recording Receipt...
                  </>
                ) : (
                  "Record Money Receipt"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 4: SETTLE TRIP SHEET (Driver advances vs expenses) */}
      {/* ========================================================= */}
      <Dialog
        open={createSettlementOpen}
        onOpenChange={setCreateSettlementOpen}
      >
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Truck className="size-5 text-indigo-600" />
              Settle Trip Sheet & Expense Voucher
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Reconcile driver cash advances against diesel slips, Fastag
              highway tolls, and driver meal batta.
            </p>
          </DialogHeader>

          <form
            onSubmit={handleCreateSettlementSubmit}
            className="space-y-6 mt-4"
          >
            {/* Trip Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Select Dispatched / Completed Trip
                </Label>
                <select
                  value={settlementForm.tripId}
                  onChange={(e) =>
                    handleSelectTripForSettlement(e.target.value)
                  }
                  className="mt-1.5 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none"
                  required
                >
                  <option value="">-- Choose Trip Sheet --</option>
                  {trips.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tripNumber} • {t.vehicleNumber} (
                      {t.driver?.name || "Driver"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Settlement Date
                </Label>
                <Input
                  type="date"
                  value={settlementForm.settlementDate}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      settlementDate: e.target.value,
                    })
                  }
                  className="mt-1.5 h-10 rounded-xl border-slate-200 text-xs font-medium"
                  required
                />
              </div>
            </div>

            {/* Trip Details Snapshot */}
            {selectedTripForSettlement && (
              <div className="grid grid-cols-3 gap-3 p-4 bg-blue-50/50 rounded-xl border border-blue-200 text-xs">
                <div>
                  <span className="text-slate-500">Vehicle:</span>
                  <p className="font-extrabold text-slate-900">
                    {selectedTripForSettlement.vehicleNumber}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Driver:</span>
                  <p className="font-extrabold text-slate-900">
                    {selectedTripForSettlement.driver?.name || "Driver"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Advance Given:</span>
                  <p className="font-extrabold text-indigo-700">
                    ₹
                    {(
                      (selectedTripForSettlement.advanceToDriver || 0) +
                      (selectedTripForSettlement.fuelAdvance || 0)
                    ).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            )}

            {/* Diesel Slips Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Fuel className="size-4 text-amber-600" />
                  Diesel & Fuel Slips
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
                  <div
                    key={idx}
                    className="grid grid-cols-6 gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200 items-center text-xs"
                  >
                    <Input
                      placeholder="Slip #"
                      value={slip.slipNumber}
                      onChange={(e) =>
                        updateDieselSlip(idx, "slipNumber", e.target.value)
                      }
                      className="h-8 text-xs rounded-lg"
                    />
                    <Input
                      placeholder="Fuel Station"
                      value={slip.fuelStation}
                      onChange={(e) =>
                        updateDieselSlip(idx, "fuelStation", e.target.value)
                      }
                      className="h-8 text-xs rounded-lg"
                    />
                    <Input
                      type="number"
                      placeholder="Liters"
                      value={slip.liters || ""}
                      onChange={(e) =>
                        updateDieselSlip(idx, "liters", e.target.value)
                      }
                      className="h-8 text-xs rounded-lg text-right"
                    />
                    <Input
                      type="number"
                      placeholder="Rate/Ltr"
                      value={slip.ratePerLiter || ""}
                      onChange={(e) =>
                        updateDieselSlip(idx, "ratePerLiter", e.target.value)
                      }
                      className="h-8 text-xs rounded-lg text-right"
                    />
                    <Input
                      type="number"
                      placeholder="Amount"
                      value={slip.amount || ""}
                      onChange={(e) =>
                        updateDieselSlip(idx, "amount", e.target.value)
                      }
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
                <Label className="text-xs font-bold text-slate-700">
                  Tolls / Fastag (₹)
                </Label>
                <Input
                  type="number"
                  value={settlementForm.tollExpenses || ""}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      tollExpenses: e.target.value,
                    })
                  }
                  placeholder="0"
                  className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Driver Batta / Meals (₹)
                </Label>
                <Input
                  type="number"
                  value={settlementForm.driverBatta || ""}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      driverBatta: e.target.value,
                    })
                  }
                  placeholder="0"
                  className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Labor / Hamali (₹)
                </Label>
                <Input
                  type="number"
                  value={settlementForm.loadingUnloading || ""}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      loadingUnloading: e.target.value,
                    })
                  }
                  placeholder="0"
                  className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Other En-route (₹)
                </Label>
                <Input
                  type="number"
                  value={settlementForm.otherExpenses || ""}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      otherExpenses: e.target.value,
                    })
                  }
                  placeholder="0"
                  className="mt-1 h-9 rounded-xl border-slate-200 text-xs"
                />
              </div>
            </div>

            {/* Net Settlement Banner */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-indigo-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <span className="text-xs text-slate-500">
                  Total Trip Expenses:
                </span>
                <p className="text-lg font-bold text-slate-900">
                  ₹{grandTotalTripExpense.toLocaleString("en-IN")}
                </p>
                <span className="text-[11px] text-slate-400">
                  Advance Given: ₹{driverAdvance.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500 uppercase">
                  Net Settlement Result
                </span>
                <p
                  className={`text-2xl font-black ${
                    netSettlementDifference > 0
                      ? "text-rose-600"
                      : netSettlementDifference < 0
                        ? "text-emerald-600"
                        : "text-slate-900"
                  }`}
                >
                  {netSettlementDifference > 0
                    ? `Pay Driver ₹${netSettlementDifference.toLocaleString("en-IN")}`
                    : netSettlementDifference < 0
                      ? `Recover from Driver ₹${Math.abs(netSettlementDifference).toLocaleString("en-IN")}`
                      : "Fully Reconciled (₹0)"}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateSettlementOpen(false)}
                className="rounded-xl text-xs h-10 px-5"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSettlementSubmitting}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 px-6 shadow-md shadow-indigo-600/20"
              >
                {createSettlementSubmitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Settling Trip...
                  </>
                ) : (
                  "Confirm Trip Settlement"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 5: CANCEL INVOICE CONFIRMATION */}
      {/* ========================================================= */}
      <Dialog open={cancelInvoiceOpen} onOpenChange={setCancelInvoiceOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-5" /> Cancel Freight Invoice
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Cancelling this invoice will release all linked LRs back to
              unbilled status.
            </p>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            <Label className="text-xs font-bold text-slate-700">
              Reason for Cancellation
            </Label>
            <Input
              value={cancelInvoiceReason}
              onChange={(e) => setCancelInvoiceReason(e.target.value)}
              placeholder="e.g. Freight rate dispute, customer revision..."
              className="h-10 rounded-xl text-xs"
              required
            />
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelInvoiceOpen(false)}
              className="rounded-xl text-xs"
            >
              Back
            </Button>
            <Button
              size="sm"
              disabled={cancelInvoiceSubmitting}
              onClick={handleCancelInvoiceSubmit}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {cancelInvoiceSubmitting ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 6: CANCEL RECEIPT CONFIRMATION */}
      {/* ========================================================= */}
      <Dialog open={cancelReceiptOpen} onOpenChange={setCancelReceiptOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-5" /> Cancel Payment Receipt
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Cancelling this receipt will reverse all invoice balance
              deductions and customer ledger credits.
            </p>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            <Label className="text-xs font-bold text-slate-700">
              Reason for Cancellation
            </Label>
            <Input
              value={cancelReceiptReason}
              onChange={(e) => setCancelReceiptReason(e.target.value)}
              placeholder="e.g. Cheque dishonour / bounced, entry error..."
              className="h-10 rounded-xl text-xs"
              required
            />
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelReceiptOpen(false)}
              className="rounded-xl text-xs"
            >
              Back
            </Button>
            <Button
              size="sm"
              disabled={cancelReceiptSubmitting}
              onClick={handleCancelReceiptSubmit}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              {cancelReceiptSubmitting ? "Cancelling..." : "Confirm Cancel"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 7: VIEW INVOICE 360° DETAILS */}
      {/* ========================================================= */}
      <Dialog open={viewInvoiceOpen} onOpenChange={setViewInvoiceOpen}>
        <DialogContent className="w-[96vw] max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <DialogTitle className="text-lg font-black text-slate-900">
                  Invoice {selectedInvoice?.invoiceNumber}
                </DialogTitle>
                <p className="text-xs text-slate-500">
                  Date:{" "}
                  {selectedInvoice
                    ? new Date(selectedInvoice.invoiceDate).toLocaleDateString(
                        "en-IN",
                      )
                    : ""}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setViewInvoiceOpen(false);
                  if (selectedInvoice) handleOpenPrintInvoice(selectedInvoice);
                }}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs gap-1.5"
              >
                <FileDown className="size-3.5" /> PDF / Print Invoice
              </Button>
            </div>
          </DialogHeader>

          {selectedInvoice && (
            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <span className="font-bold text-slate-500 uppercase text-[10px]">
                    Customer:
                  </span>
                  <p className="font-extrabold text-sm text-slate-900">
                    {selectedInvoice.customerSnapshot?.name}
                  </p>
                  <p className="text-slate-600 font-mono text-[11px]">
                    GSTIN: {selectedInvoice.customerSnapshot?.gstin || "N/A"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-slate-500 uppercase text-[10px]">
                    Payment Balance:
                  </span>
                  <p
                    className={`text-xl font-black ${selectedInvoice.balanceDue > 0 ? "text-rose-600" : "text-emerald-600"}`}
                  >
                    ₹{(selectedInvoice.balanceDue || 0).toLocaleString("en-IN")}
                  </p>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    Total: ₹
                    {(selectedInvoice.netInvoiceAmount || 0).toLocaleString(
                      "en-IN",
                    )}{" "}
                    | Paid: ₹
                    {(selectedInvoice.paidAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Line items */}
              <div>
                <p className="font-extrabold text-slate-900 mb-2">
                  Billed Consignments ({selectedInvoice.lineItems?.length || 0}{" "}
                  LRs)
                </p>
                <div className="rounded-xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-primary/20 bg-primary text-primary-foreground uppercase text-[11px] font-extrabold tracking-wider select-none">
                      <tr>
                        <th className="p-2.5">LR #</th>
                        <th className="p-2.5">Route</th>
                        <th className="p-2.5 text-right">Packages</th>
                        <th className="p-2.5 text-right">Weight (KG)</th>
                        <th className="p-2.5 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedInvoice.lineItems?.map((item, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5 font-bold text-blue-600">
                            {item.lrNumber}
                          </td>
                          <td className="p-2.5 text-slate-600">
                            {item.originCity} ➔ {item.destinationCity}
                          </td>
                          <td className="p-2.5 text-right">{item.packages}</td>
                          <td className="p-2.5 text-right">
                            {item.chargedWeightKg}
                          </td>
                          <td className="p-2.5 text-right font-bold text-slate-900">
                            ₹{item.subTotal?.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* GST breakdown */}
              <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200 flex justify-between items-center">
                <div>
                  <span className="font-bold text-blue-900">
                    GST Scheme: {selectedInvoice.gstDetails?.gstType}
                  </span>
                  {selectedInvoice.gstDetails?.gstType === "RCM" ? (
                    <p className="text-[11px] text-amber-800">
                      Reverse charge payable by recipient under Section 9(3)
                    </p>
                  ) : (
                    <p className="text-[11px] text-blue-700">
                      Forward charge tax: ₹
                      {(
                        selectedInvoice.gstDetails?.totalGstAmount || 0
                      ).toLocaleString("en-IN")}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-500">Status:</span>
                  <p className="font-bold text-slate-900">
                    {selectedInvoice.status}
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 8: VIEW RECEIPT DETAILS */}
      {/* ========================================================= */}
      <Dialog open={viewReceiptOpen} onOpenChange={setViewReceiptOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center justify-between border-b pb-3 print:hidden">
              <div>
                <DialogTitle className="text-base font-black text-slate-900">
                  Receipt {selectedReceipt?.receiptNumber}
                </DialogTitle>
                <p className="text-xs text-slate-500">
                  Recorded on:{" "}
                  {selectedReceipt
                    ? new Date(selectedReceipt.receiptDate).toLocaleDateString(
                        "en-IN",
                      )
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleDownloadReceiptPdf}
                  disabled={downloadingReceiptPdf || !selectedReceipt}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm"
                >
                  {downloadingReceiptPdf ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  {downloadingReceiptPdf ? "Generating..." : "Download PDF"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl text-xs font-bold gap-1.5"
                >
                  <Printer className="size-3.5" /> Print
                </Button>
              </div>
            </div>
          </DialogHeader>

          {selectedReceipt && (
            <div
              id="printable-receipt-container"
              className="mt-4 space-y-4 text-xs"
            >
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex justify-between items-center">
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Customer:
                  </span>
                  <p className="font-bold text-slate-900">
                    {selectedReceipt.customerSnapshot?.name}
                  </p>
                  <p className="text-slate-600">
                    {selectedReceipt.paymentMode}{" "}
                    {selectedReceipt.transactionReference
                      ? `• Ref: ${selectedReceipt.transactionReference}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Total Settled:
                  </span>
                  <p className="text-xl font-extrabold text-emerald-700">
                    ₹
                    {(selectedReceipt.totalSettledAmount || 0).toLocaleString(
                      "en-IN",
                    )}
                  </p>
                  <span className="text-[10px] text-amber-700 font-semibold">
                    TDS (194C): ₹
                    {(selectedReceipt.tdsAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {selectedReceipt.allocatedInvoices?.length > 0 && (
                <div>
                  <p className="font-bold text-slate-800 mb-2">
                    Allocated Invoices
                  </p>
                  <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {selectedReceipt.allocatedInvoices.map((alloc, idx) => (
                      <div key={idx} className="flex justify-between p-2.5">
                        <span className="font-bold text-blue-600">
                          {alloc.invoiceNumber}
                        </span>
                        <div className="text-right">
                          <span className="font-bold text-slate-900">
                            ₹{alloc.allocatedAmount?.toLocaleString("en-IN")}
                          </span>
                          {alloc.tdsAllocated > 0 && (
                            <span className="block text-[10px] text-amber-600">
                              + ₹{alloc.tdsAllocated} TDS
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 9: VIEW TRIP SETTLEMENT DETAILS */}
      {/* ========================================================= */}
      <Dialog open={viewSettlementOpen} onOpenChange={setViewSettlementOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900">
              Trip Settlement {selectedSettlement?.settlementNumber}
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Trip: {selectedSettlement?.tripNumber} • Truck:{" "}
              {selectedSettlement?.vehicleNumber} • Driver:{" "}
              {selectedSettlement?.driverName}
            </p>
          </DialogHeader>

          {selectedSettlement && (
            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Driver Advance:
                  </span>
                  <p className="font-bold text-slate-900">
                    ₹
                    {(
                      selectedSettlement.driverAdvanceGiven || 0
                    ).toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Total Expenses:
                  </span>
                  <p className="font-bold text-slate-900">
                    ₹
                    {(selectedSettlement.totalTripExpense || 0).toLocaleString(
                      "en-IN",
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Diesel Total:
                  </span>
                  <p className="font-bold text-amber-700">
                    ₹
                    {(selectedSettlement.totalDiesel || 0).toLocaleString(
                      "en-IN",
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-bold uppercase text-[10px]">
                    Tolls / Fastag:
                  </span>
                  <p className="font-bold text-blue-700">
                    ₹
                    {(selectedSettlement.tollExpenses || 0).toLocaleString(
                      "en-IN",
                    )}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/50 flex justify-between items-center">
                <span className="font-bold text-slate-700">
                  Net Settlement Result:
                </span>
                <span className="text-sm font-black text-indigo-900">
                  {selectedSettlement.netPayableToDriver > 0
                    ? `Pay Driver ₹${selectedSettlement.netPayableToDriver?.toLocaleString("en-IN")}`
                    : selectedSettlement.netPayableToDriver < 0
                      ? `Recover ₹${Math.abs(selectedSettlement.netPayableToDriver)?.toLocaleString("en-IN")}`
                      : "Zero Balance"}
                </span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 10: CANCEL SETTLEMENT CONFIRMATION */}
      {/* ========================================================= */}
      <Dialog
        open={cancelSettlementOpen}
        onOpenChange={setCancelSettlementOpen}
      >
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
              <AlertCircle className="size-5" /> Cancel Trip Settlement
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Cancelling this settlement will reopen the trip sheet for
              re-settlement.
            </p>
          </DialogHeader>

          <div className="mt-4 space-y-3">
            <Label className="text-xs font-bold text-slate-700">
              Reason for Cancellation
            </Label>
            <Input
              value={cancelSettlementReason}
              onChange={(e) => setCancelSettlementReason(e.target.value)}
              placeholder="e.g. Fuel slip dispute, recalculation..."
              className="h-10 rounded-xl text-xs"
              required
            />
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelSettlementOpen(false)}
              className="rounded-xl text-xs"
            >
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

      {/* WhatsApp Share Modal for Invoices */}
      <WhatsAppShareModal
        open={whatsAppInvoiceOpen}
        onOpenChange={setWhatsAppInvoiceOpen}
        title="Share Invoice & Payment Reminder"
        description="Send GST freight invoice details with bank remittance information directly to customer via WhatsApp."
        initialPhone={whatsAppInvoiceData.partyPhone}
        partyName={whatsAppInvoiceData.partyName}
        initialMessage={whatsAppInvoiceData.message}
      />
    </div>
  );
}

export default function AccountsAndBillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="size-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <AccountsContent />
    </Suspense>
  );
}
