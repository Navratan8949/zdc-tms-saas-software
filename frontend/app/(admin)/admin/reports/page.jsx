"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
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
  BarChart3,
  FileSpreadsheet,
  Download,
  Printer,
  Calendar,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Percent,
  Truck,
  ShieldCheck,
  Building2,
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ArrowUpRight,
  FileText,
  BadgeAlert,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { toast } from "sonner";
import {
  getGstr1Report,
  getTds194cReport,
  getCustomerAgingReport,
  getVehiclePnlReport,
  getCompanyPnlReport,
  getBrokerSettlements,
  createBrokerSettlement,
} from "@/service/report.service";
import { TruckPnlStatementModal } from "@/components/admin/truck-pnl-statement-modal";

function ReportsContent() {
  const searchParams = useSearchParams();
  const params = useParams();
  const router = useRouter();
  const user = useSelector(selectUser);
  const { hasFleet, hasVendorPortal } = useCompanyModules();

  const activeTab = params?.tab || searchParams.get("tab") || "gstr1";

  // Tab guard: if tab is disabled, redirect to gstr1
  useEffect(() => {
    if (activeTab === "pnl" && !hasFleet) {
      router.replace("/admin/reports?tab=gstr1");
    } else if (activeTab === "broker" && !hasVendorPortal) {
      router.replace("/admin/reports?tab=gstr1");
    }
  }, [activeTab, hasFleet, hasVendorPortal, router]);

  // Date Filters
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1); // 1st of current month
    return d.toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);

  // Tab Data States
  const [gstr1Data, setGstr1Data] = useState({ summary: {}, rows: [] });
  const [tdsData, setTdsData] = useState({
    summary: {},
    customerTds: [],
    brokerTds: [],
  });
  const [tdsSubTab, setTdsSubTab] = useState("customer"); // 'customer' | 'broker'
  const [agingData, setAgingData] = useState({ summary: {}, rows: [] });
  const [selectedAgingCustomer, setSelectedAgingCustomer] = useState(null);
  const [pnlData, setPnlData] = useState({ summary: {}, rows: [], routes: [] });
  const [companyPnlData, setCompanyPnlData] = useState({
    summary: {},
    breakdown: {},
    monthlyTrend: [],
  });
  const [selectedPnlVehicle, setSelectedPnlVehicle] = useState(null);
  const [pnlSubView, setPnlSubView] = useState("vehicles"); // 'vehicles' | 'routes' | 'company'
  const [brokerTrips, setBrokerTrips] = useState([]);

  // Broker Settlement Modal State
  const [brokerModalOpen, setBrokerModalOpen] = useState(false);
  const [selectedTripForSettlement, setSelectedTripForSettlement] = useState(null);
  const [settlementForm, setSettlementForm] = useState({
    brokerName: "",
    brokerPan: "",
    agreedFreight: 0,
    advanceDeducted: 0,
    dieselDeducted: 0,
    tollOrOtherDeducted: 0,
    shortageClaimDeducted: 0,
    tdsRate: 1, // 1% for individual/transporter
    remarks: "",
  });
  const [submittingSettlement, setSubmittingSettlement] = useState(false);

  // Load Data based on active tab
  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === "gstr1") {
        const res = await getGstr1Report({ startDate, endDate });
        if (res.success) setGstr1Data(res.data);
      } else if (activeTab === "tds") {
        const res = await getTds194cReport({ startDate, endDate });
        if (res.success) setTdsData(res.data);
      } else if (activeTab === "aging") {
        const res = await getCustomerAgingReport();
        if (res.success) setAgingData(res.data);
      } else if (activeTab === "pnl") {
        const [vehRes, compRes] = await Promise.all([
          getVehiclePnlReport({ startDate, endDate }),
          getCompanyPnlReport({ startDate, endDate }),
        ]);
        if (vehRes.success) setPnlData(vehRes.data);
        if (compRes.success) setCompanyPnlData(compRes.data);
      } else if (activeTab === "broker") {
        const res = await getBrokerSettlements({ startDate, endDate });
        if (res.success) setBrokerTrips(res.data || []);
      }
    } catch (error) {
      console.error("Failed to load report data:", error);
      toast.error("Could not load report data. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab, startDate, endDate]);

  const setTab = (tab) => {
    router.push(`/admin/reports?tab=${tab}`);
  };

  // Preset Date Range Helper
  const applyDatePreset = (preset) => {
    const today = new Date();
    if (preset === "this-month") {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(first.toISOString().split("T")[0]);
      setEndDate(today.toISOString().split("T")[0]);
    } else if (preset === "last-month") {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      setStartDate(first.toISOString().split("T")[0]);
      setEndDate(last.toISOString().split("T")[0]);
    } else if (preset === "fy-current") {
      const year = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
      setStartDate(`${year}-04-01`);
      setEndDate(today.toISOString().split("T")[0]);
    } else if (preset === "all") {
      setStartDate("2024-01-01");
      setEndDate(today.toISOString().split("T")[0]);
    }
  };

  // Generic CSV Downloader
  const downloadCSV = (headers, rows, filename) => {
    if (!rows || rows.length === 0) {
      toast.info("No records to export.");
      return;
    }
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        headers.join(","),
        ...rows.map((row) =>
          row
            .map((cell) => {
              const str = String(cell ?? "").replace(/"/g, '""');
              return `"${str}"`;
            })
            .join(",")
        ),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV file downloaded successfully!");
  };

  // Export Handlers for each tab
  const handleExportGstr1 = () => {
    const headers = [
      "Invoice Number",
      "Invoice Date",
      "Customer Name",
      "Customer GSTIN",
      "Place of Supply",
      "HSN/SAC",
      "Taxable Value (INR)",
      "GST Rate (%)",
      "CGST (INR)",
      "SGST (INR)",
      "IGST (INR)",
      "Total GST (INR)",
      "Net Invoice Value (INR)",
      "Reverse Charge (Y/N)",
      "GST Type",
    ];
    const rows = (gstr1Data.rows || []).map((r) => [
      r.invoiceNumber,
      new Date(r.invoiceDate).toLocaleDateString("en-IN"),
      r.customerName,
      r.customerGstin || "UNREGISTERED",
      r.placeOfSupply,
      r.hsnSac,
      r.taxableAmount,
      r.gstRatePercent,
      r.cgstAmount,
      r.sgstAmount,
      r.igstAmount,
      r.totalGstAmount,
      r.netInvoiceAmount,
      r.reverseCharge,
      r.gstType,
    ]);
    downloadCSV(headers, rows, "GSTR1_Freight_Sales_Register");
  };

  const handleExportTds = () => {
    if (tdsSubTab === "customer") {
      const headers = [
        "Invoice Number",
        "Invoice Date",
        "Customer Name",
        "Customer PAN",
        "Gross Freight (INR)",
        "TDS Section",
        "TDS Rate (%)",
        "TDS Deducted (INR)",
        "Net Received (INR)",
      ];
      const rows = (tdsData.customerTds || []).map((r) => [
        r.docNumber,
        new Date(r.docDate).toLocaleDateString("en-IN"),
        r.partyName,
        r.partyPan,
        r.grossAmount,
        r.tdsSection,
        r.tdsRatePercent,
        r.tdsAmount,
        r.netReceived,
      ]);
      downloadCSV(headers, rows, "Section_194C_Customer_TDS_Receivable");
    } else {
      const headers = [
        "Settlement Number",
        "Date",
        "Trip Number",
        "Vehicle Number",
        "Broker / Transporter",
        "Broker PAN",
        "Gross Agreed Freight (INR)",
        "TDS Section",
        "TDS Rate (%)",
        "TDS Withheld (INR)",
        "Net Paid (INR)",
      ];
      const rows = (tdsData.brokerTds || []).map((r) => [
        r.docNumber,
        new Date(r.docDate).toLocaleDateString("en-IN"),
        r.tripNumber,
        r.vehicleNumber,
        r.partyName,
        r.partyPan,
        r.grossAmount,
        r.tdsSection,
        r.tdsRatePercent,
        r.tdsAmount,
        r.netPaid,
      ]);
      downloadCSV(headers, rows, "Section_194C_Broker_TDS_Withheld");
    }
  };

  const handleExportAging = () => {
    const headers = [
      "Customer / Party",
      "GSTIN",
      "Phone",
      "Credit Limit (INR)",
      "Total Outstanding (INR)",
      "0-30 Days (Current)",
      "31-60 Days",
      "61-90 Days",
      "90+ Days Overdue",
      "Unpaid Invoices Count",
    ];
    const rows = (agingData.rows || []).map((r) => [
      r.partyName,
      r.gstin || "N/A",
      r.phone || "N/A",
      r.creditLimit,
      r.totalOutstanding,
      r.bucket0To30,
      r.bucket31To60,
      r.bucket61To90,
      r.bucket90Plus,
      r.invoicesCount,
    ]);
    downloadCSV(headers, rows, "Customer_Outstanding_Aging_Analysis");
  };

  const handleExportPnl = () => {
    const headers = [
      "Vehicle Number",
      "Vehicle Type",
      "Ownership",
      "Trips Completed",
      "KM Run",
      "Freight Revenue (INR)",
      "Fuel Cost (INR)",
      "Maintenance Cost (INR)",
      "Driver Batta & Toll (INR)",
      "Total Operating Cost (INR)",
      "Net Profit (INR)",
      "Profit Margin (%)",
      "Cost Per KM (INR)",
    ];
    const rows = (pnlData.rows || []).map((r) => [
      r.vehicleNumber,
      r.vehicleType,
      r.ownership,
      r.tripsCount,
      r.totalKmRun,
      r.freightRevenue,
      r.fuelCost,
      r.maintenanceCost,
      r.driverAllowancesAndToll,
      r.totalOperatingCost,
      r.netProfit,
      r.profitMarginPercent,
      r.costPerKm,
    ]);
    downloadCSV(headers, rows, "Vehicle_Profit_and_Loss_Report");
  };

  // Open Broker Settlement Dialog
  const handleOpenBrokerModal = (trip) => {
    setSelectedTripForSettlement(trip);
    const agreed = trip.marketVehicleDetails?.agreedFreight || 0;
    const advance = trip.advanceToDriver || trip.marketVehicleDetails?.advancePaid || 0;
    const diesel = trip.fuelAdvance || 0;
    setSettlementForm({
      brokerName: trip.marketVehicleDetails?.brokerName || trip.driver?.name || "",
      brokerPan: trip.marketVehicleDetails?.brokerPan || "",
      agreedFreight: agreed,
      advanceDeducted: advance,
      dieselDeducted: diesel,
      tollOrOtherDeducted: 0,
      shortageClaimDeducted: 0,
      tdsRate: 1, // standard GTA 194C
      remarks: "",
    });
    setBrokerModalOpen(true);
  };

  // Live calculation for broker net payable
  const calculatedBrokerNet = useMemo(() => {
    const freight = Number(settlementForm.agreedFreight || 0);
    const adv = Number(settlementForm.advanceDeducted || 0);
    const diesel = Number(settlementForm.dieselDeducted || 0);
    const toll = Number(settlementForm.tollOrOtherDeducted || 0);
    const shortage = Number(settlementForm.shortageClaimDeducted || 0);
    const rate = Number(settlementForm.tdsRate || 0);
    const tds = freight > 0 ? (freight * rate) / 100 : 0;
    const net = Math.max(0, freight - adv - diesel - toll - shortage - tds);
    return { tds, net };
  }, [settlementForm]);

  // Submit Broker Settlement
  const handleSubmitBrokerSettlement = async (e) => {
    e.preventDefault();
    if (!selectedTripForSettlement) return;
    setSubmittingSettlement(true);
    try {
      const res = await createBrokerSettlement({
        tripId: selectedTripForSettlement._id,
        ...settlementForm,
      });
      if (res.success) {
        toast.success("Broker Settlement Voucher generated successfully!");
        setBrokerModalOpen(false);
        fetchData();
      }
    } catch (err) {
      console.error("Settlement error:", err);
      toast.error(err.response?.data?.message || "Failed to create settlement.");
    } finally {
      setSubmittingSettlement(false);
    }
  };

  // Filtered rows for each tab based on search query
  const filteredGstr1Rows = useMemo(() => {
    if (!searchQuery) return gstr1Data.rows || [];
    const q = searchQuery.toLowerCase();
    return (gstr1Data.rows || []).filter(
      (r) =>
        r.invoiceNumber?.toLowerCase().includes(q) ||
        r.customerName?.toLowerCase().includes(q) ||
        (r.customerGstin && r.customerGstin.toLowerCase().includes(q))
    );
  }, [gstr1Data, searchQuery]);

  const filteredCustomerTds = useMemo(() => {
    const list = tdsData.customerTds || [];
    if (!searchQuery) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (r) =>
        r.docNumber?.toLowerCase().includes(q) ||
        r.partyName?.toLowerCase().includes(q) ||
        (r.partyPan && r.partyPan.toLowerCase().includes(q))
    );
  }, [tdsData.customerTds, searchQuery]);

  const filteredBrokerTds = useMemo(() => {
    const list = tdsData.brokerTds || [];
    if (!searchQuery) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (r) =>
        r.docNumber?.toLowerCase().includes(q) ||
        r.partyName?.toLowerCase().includes(q) ||
        (r.partyPan && r.partyPan.toLowerCase().includes(q)) ||
        (r.vehicleNumber && r.vehicleNumber.toLowerCase().includes(q))
    );
  }, [tdsData.brokerTds, searchQuery]);

  const filteredAgingRows = useMemo(() => {
    if (!searchQuery) return agingData.rows || [];
    const q = searchQuery.toLowerCase();
    return (agingData.rows || []).filter(
      (r) =>
        r.partyName?.toLowerCase().includes(q) ||
        (r.gstin && r.gstin.toLowerCase().includes(q))
    );
  }, [agingData, searchQuery]);

  const filteredPnlRows = useMemo(() => {
    if (!searchQuery) return pnlData.rows || [];
    const q = searchQuery.toLowerCase();
    return (pnlData.rows || []).filter((r) =>
      r.vehicleNumber?.toLowerCase().includes(q)
    );
  }, [pnlData, searchQuery]);

  const filteredPnlRoutes = useMemo(() => {
    if (!searchQuery) return pnlData.routes || [];
    const q = searchQuery.toLowerCase();
    return (pnlData.routes || []).filter(
      (r) =>
        r.routeKey?.toLowerCase().includes(q) ||
        r.originCity?.toLowerCase().includes(q) ||
        r.destinationCity?.toLowerCase().includes(q)
    );
  }, [pnlData, searchQuery]);

  const filteredBrokerTrips = useMemo(() => {
    if (!searchQuery) return brokerTrips || [];
    const q = searchQuery.toLowerCase();
    return (brokerTrips || []).filter(
      (r) =>
        r.tripNumber?.toLowerCase().includes(q) ||
        r.vehicleNumber?.toLowerCase().includes(q) ||
        (r.marketVehicleDetails?.brokerName &&
          r.marketVehicleDetails.brokerName.toLowerCase().includes(q)) ||
        (r.destinationCity && r.destinationCity.toLowerCase().includes(q))
    );
  }, [brokerTrips, searchQuery]);

  // =========================================================
  // DATATABLE COLUMN DEFINITIONS
  // =========================================================

  // GSTR-1 Columns
  const gstr1Columns = useMemo(
    () => [
      {
        key: "invoiceNumber",
        label: "Invoice # & Date",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.invoiceNumber}</div>
            <div className="text-[11px] font-normal text-slate-500">
              {new Date(row.invoiceDate).toLocaleDateString("en-IN")}
            </div>
          </div>
        ),
      },
      {
        key: "customerName",
        label: "Customer & GSTIN",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900 line-clamp-1">{row.customerName}</div>
            <div className="text-[11px] font-mono text-slate-500">
              {row.customerGstin ? (
                <span className="text-blue-600 font-bold">{row.customerGstin}</span>
              ) : (
                <span className="text-slate-400 italic">B2C (Unregistered)</span>
              )}
            </div>
          </div>
        ),
      },
      {
        key: "placeOfSupply",
        label: "Place of Supply",
        render: (row) => (
          <span>
            <span className="font-bold text-slate-800">{row.placeOfSupply}</span>{" "}
            <span className="text-slate-500">({row.stateName})</span>
          </span>
        ),
      },
      {
        key: "hsnSac",
        label: "HSN/SAC",
        render: (row) => (
          <span className="font-mono font-semibold text-slate-700">{row.hsnSac}</span>
        ),
      },
      {
        key: "taxableAmount",
        label: "Taxable (₹)",
        render: (row) => (
          <span className="font-semibold text-slate-900">
            ₹{row.taxableAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "gstRatePercent",
        label: "Rate",
        render: (row) => (
          <span className="font-bold text-slate-600">{row.gstRatePercent}%</span>
        ),
      },
      {
        key: "cgstAmount",
        label: "CGST",
        render: (row) => (
          <span className="text-slate-600">₹{row.cgstAmount?.toLocaleString("en-IN")}</span>
        ),
      },
      {
        key: "sgstAmount",
        label: "SGST",
        render: (row) => (
          <span className="text-slate-600">₹{row.sgstAmount?.toLocaleString("en-IN")}</span>
        ),
      },
      {
        key: "igstAmount",
        label: "IGST",
        render: (row) => (
          <span className="text-slate-600">₹{row.igstAmount?.toLocaleString("en-IN")}</span>
        ),
      },
      {
        key: "netInvoiceAmount",
        label: "Net Total (₹)",
        render: (row) => (
          <span className="font-black text-slate-900">
            ₹{row.netInvoiceAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "reverseCharge",
        label: "RCM",
        render: (row) =>
          row.reverseCharge === "Y" ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-700">
              YES (RCM)
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
              Forward
            </span>
          ),
      },
    ],
    []
  );

  // Customer TDS Columns
  const customerTdsColumns = useMemo(
    () => [
      {
        key: "docNumber",
        label: "Doc # & Date",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.docNumber}</div>
            <div className="text-[11px] font-normal text-slate-500">
              {new Date(row.docDate).toLocaleDateString("en-IN")}
            </div>
          </div>
        ),
      },
      {
        key: "partyName",
        label: "Customer Name",
        render: (row) => <span className="font-bold text-slate-900">{row.partyName}</span>,
      },
      {
        key: "partyPan",
        label: "PAN Number",
        render: (row) =>
          row.partyPan &&
          row.partyPan !== "PAN NOT PROVIDED" &&
          row.partyPan !== "PAN REQUIRED" ? (
            <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-bold font-mono">
              {row.partyPan}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 font-bold flex items-center gap-1 w-fit">
              <BadgeAlert className="size-3" /> Missing PAN (20% Risk)
            </span>
          ),
      },
      {
        key: "grossAmount",
        label: "Gross Freight (₹)",
        render: (row) => (
          <span className="font-semibold text-slate-800">
            ₹{row.grossAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "tdsSection",
        label: "Section",
        render: (row) => (
          <span className="font-bold text-slate-600">{row.tdsSection}</span>
        ),
      },
      {
        key: "tdsRatePercent",
        label: "TDS Rate",
        render: (row) => (
          <span className="font-bold text-slate-700">{row.tdsRatePercent}%</span>
        ),
      },
      {
        key: "tdsAmount",
        label: "TDS Amount (₹)",
        render: (row) => (
          <span className="font-black text-rose-600">
            ₹{row.tdsAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "netReceived",
        label: "Net Settled (₹)",
        render: (row) => (
          <span className="font-black text-slate-900">
            ₹{(row.netReceived || 0)?.toLocaleString("en-IN")}
          </span>
        ),
      },
    ],
    []
  );

  // Broker TDS Columns
  const brokerTdsColumns = useMemo(
    () => [
      {
        key: "docNumber",
        label: "Settlement # & Date",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.docNumber}</div>
            <div className="text-[11px] font-normal text-slate-500">
              {new Date(row.docDate).toLocaleDateString("en-IN")}
            </div>
          </div>
        ),
      },
      {
        key: "partyName",
        label: "Broker / Transporter",
        render: (row) => <span className="font-bold text-slate-900">{row.partyName}</span>,
      },
      {
        key: "partyPan",
        label: "Broker PAN",
        render: (row) =>
          row.partyPan &&
          row.partyPan !== "PAN NOT PROVIDED" &&
          row.partyPan !== "PAN REQUIRED" ? (
            <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-bold font-mono">
              {row.partyPan}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 font-bold flex items-center gap-1 w-fit">
              <BadgeAlert className="size-3" /> Missing PAN (20% Risk)
            </span>
          ),
      },
      {
        key: "vehicleNumber",
        label: "Vehicle #",
        render: (row) => (
          <span className="font-bold font-mono text-purple-800">
            {row.vehicleNumber || "N/A"}
          </span>
        ),
      },
      {
        key: "grossAmount",
        label: "Gross Agreed (₹)",
        render: (row) => (
          <span className="font-semibold text-slate-800">
            ₹{row.grossAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "tdsSection",
        label: "Section",
        render: (row) => (
          <span className="font-bold text-slate-600">{row.tdsSection}</span>
        ),
      },
      {
        key: "tdsRatePercent",
        label: "TDS Rate",
        render: (row) => (
          <span className="font-bold text-slate-700">{row.tdsRatePercent}%</span>
        ),
      },
      {
        key: "tdsAmount",
        label: "TDS Withheld (₹)",
        render: (row) => (
          <span className="font-black text-rose-600">
            ₹{row.tdsAmount?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "netPaid",
        label: "Net Paid (₹)",
        render: (row) => (
          <span className="font-black text-slate-900">
            ₹{(row.netPaid || 0)?.toLocaleString("en-IN")}
          </span>
        ),
      },
    ],
    []
  );

  // Customer Aging Columns
  const agingColumns = useMemo(
    () => [
      {
        key: "partyName",
        label: "Customer / Party Name",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.partyName}</div>
            <div className="text-[11px] font-normal text-slate-500">
              Terms: {row.creditPeriodDays} Days
            </div>
          </div>
        ),
      },
      {
        key: "gstin",
        label: "GSTIN & Phone",
        render: (row) => (
          <div className="font-mono">
            <div>{row.gstin || "N/A"}</div>
            <div className="text-[11px] text-slate-500 font-sans">{row.phone || "-"}</div>
          </div>
        ),
      },
      {
        key: "creditLimit",
        label: "Credit Limit",
        render: (row) => (
          <span className="text-slate-600">
            {row.creditLimit ? `₹${row.creditLimit?.toLocaleString("en-IN")}` : "Uncapped"}
          </span>
        ),
      },
      {
        key: "totalOutstanding",
        label: "Total Outstanding (₹)",
        render: (row) => (
          <span className="font-black text-slate-900 text-sm">
            ₹{row.totalOutstanding?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "bucket0To30",
        label: "0-30 Days",
        render: (row) => (
          <span className="font-semibold text-emerald-600">
            ₹{row.bucket0To30?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "bucket31To60",
        label: "31-60 Days",
        render: (row) => (
          <span className="font-semibold text-blue-600">
            ₹{row.bucket31To60?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "bucket61To90",
        label: "61-90 Days",
        render: (row) => (
          <span className="font-semibold text-amber-600">
            ₹{row.bucket61To90?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "bucket90Plus",
        label: "90+ Days",
        render: (row) => (
          <span className="font-black text-rose-600">
            ₹{row.bucket90Plus?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "invoicesCount",
        label: "Invoices",
        render: (row) => (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
            {row.invoicesCount} inv
          </span>
        ),
      },
      {
        key: "action",
        label: "Action",
        render: (row) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedAgingCustomer(row)}
            className="rounded-lg h-7 px-2.5 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:bg-blue-50"
          >
            Inspect Invoices
          </Button>
        ),
      },
    ],
    []
  );

  // Vehicle P&L Columns
  const pnlColumns = useMemo(
    () => [
      {
        key: "vehicleNumber",
        label: "Truck # & Model",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.vehicleNumber}</div>
            <div className="text-[11px] font-normal text-slate-500">{row.vehicleType}</div>
          </div>
        ),
      },
      {
        key: "ownership",
        label: "Ownership",
        render: (row) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              row.ownership === "OWNED"
                ? "bg-blue-50 text-blue-700"
                : "bg-purple-50 text-purple-700"
            }`}
          >
            {row.ownership}
          </span>
        ),
      },
      {
        key: "tripsCount",
        label: "Trips",
        render: (row) => <span className="font-bold text-slate-700">{row.tripsCount}</span>,
      },
      {
        key: "totalKmRun",
        label: "KM Run",
        render: (row) => (
          <span className="font-semibold text-slate-600">
            {row.totalKmRun?.toLocaleString("en-IN")} KM
          </span>
        ),
      },
      {
        key: "freightRevenue",
        label: "Freight Revenue (₹)",
        render: (row) => (
          <span className="font-black text-emerald-700 text-sm">
            ₹{row.freightRevenue?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "fuelCost",
        label: "Fuel Cost (₹)",
        render: (row) => (
          <span className="text-slate-600">₹{row.fuelCost?.toLocaleString("en-IN")}</span>
        ),
      },
      {
        key: "maintenanceCost",
        label: "Maintenance (₹)",
        render: (row) => (
          <span className="text-slate-600">₹{row.maintenanceCost?.toLocaleString("en-IN")}</span>
        ),
      },
      {
        key: "driverAllowancesAndToll",
        label: "Driver & Toll (₹)",
        render: (row) => (
          <span className="text-slate-600">
            ₹{row.driverAllowancesAndToll?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "totalOperatingCost",
        label: "Total Cost (₹)",
        render: (row) => (
          <span className="font-bold text-slate-900">
            ₹{row.totalOperatingCost?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "netProfit",
        label: "Net Profit (₹)",
        render: (row) => (
          <span
            className={`font-black text-sm ${
              row.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ₹{row.netProfit?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "profitMarginPercent",
        label: "Margin %",
        render: (row) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              row.profitMarginPercent >= 20
                ? "bg-emerald-100 text-emerald-800"
                : row.profitMarginPercent > 0
                ? "bg-blue-100 text-blue-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            {row.profitMarginPercent}%
          </span>
        ),
      },
      {
        key: "costPerKm",
        label: "Cost / KM",
        render: (row) => (
          <span className="font-mono text-slate-700">
            {row.costPerKm > 0 ? `₹${row.costPerKm}/KM` : "-"}
          </span>
        ),
      },
      {
        key: "actions",
        label: "P&L Statement",
        render: (row) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedPnlVehicle(row)}
            className="rounded-lg h-7 px-2 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-indigo-200 shadow-xs flex items-center gap-1.5"
          >
            <FileText className="size-3 text-indigo-600" />
            Audit Statement
          </Button>
        ),
      },
    ],
    []
  );

  // Corridor & Route Lane Profitability Columns
  const routeColumns = useMemo(
    () => [
      {
        key: "routeKey",
        label: "Corridor / Lane",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <span>{row.originCity}</span>
              <span className="text-slate-400 font-normal">➔</span>
              <span className="text-indigo-700 font-extrabold">{row.destinationCity}</span>
            </div>
            <div className="text-[11px] font-mono text-slate-500">
              Avg Distance: ~{row.totalKmRun > 0 && row.tripsCount > 0 ? Math.round(row.totalKmRun / row.tripsCount) : 300} KM / trip
            </div>
          </div>
        ),
      },
      {
        key: "tripsCount",
        label: "Trips Dispatched",
        render: (row) => (
          <span className="font-bold text-slate-800 px-2 py-0.5 bg-slate-100 rounded-md">
            {row.tripsCount} Trips
          </span>
        ),
      },
      {
        key: "totalKmRun",
        label: "Total Fleet KM",
        render: (row) => (
          <span className="font-mono text-slate-600">
            {row.totalKmRun?.toLocaleString("en-IN")} KM
          </span>
        ),
      },
      {
        key: "freightRevenue",
        label: "Corridor Revenue (₹)",
        render: (row) => (
          <span className="font-black text-emerald-700 text-sm">
            ₹{row.freightRevenue?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "fuelCost",
        label: "Diesel Expense (₹)",
        render: (row) => (
          <span className="text-slate-600 font-mono">
            ₹{row.fuelCost?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "driverAllowancesAndToll",
        label: "Toll & Wages (₹)",
        render: (row) => (
          <span className="text-slate-600 font-mono">
            ₹{row.driverAllowancesAndToll?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "totalOperatingCost",
        label: "Operating Cost (₹)",
        render: (row) => (
          <span className="font-bold text-slate-900 font-mono">
            ₹{row.totalOperatingCost?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "netProfit",
        label: "Net Corridor Profit (₹)",
        render: (row) => (
          <span
            className={`font-black text-sm ${
              row.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            ₹{row.netProfit?.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "profitMarginPercent",
        label: "Corridor Margin %",
        render: (row) => (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              row.profitMarginPercent >= 20
                ? "bg-emerald-100 text-emerald-800"
                : row.profitMarginPercent > 0
                ? "bg-blue-100 text-blue-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            {row.profitMarginPercent}%
          </span>
        ),
      },
      {
        key: "costPerKm",
        label: "Cost / KM",
        render: (row) => (
          <span className="font-mono text-slate-700">
            {row.costPerKm > 0 ? `₹${row.costPerKm}/KM` : "-"}
          </span>
        ),
      },
    ],
    []
  );

  // Broker Trips Columns
  const brokerColumns = useMemo(
    () => [
      {
        key: "tripNumber",
        label: "Trip # & Date",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">{row.tripNumber}</div>
            <div className="text-[11px] font-normal text-slate-500">
              {new Date(row.tripDate).toLocaleDateString("en-IN")}
            </div>
          </div>
        ),
      },
      {
        key: "vehicleNumber",
        label: "Vehicle #",
        render: (row) => (
          <span className="font-mono font-bold text-purple-800">{row.vehicleNumber}</span>
        ),
      },
      {
        key: "route",
        label: "Route (Origin → Destination)",
        render: (row) => (
          <span>
            <span className="font-bold text-slate-800">
              {row.originBranchId?.branchCode || "Origin"}
            </span>{" "}
            → <span className="font-bold text-slate-800">{row.destinationCity}</span>
          </span>
        ),
      },
      {
        key: "broker",
        label: "Broker / Transporter",
        render: (row) => (
          <div>
            <div className="font-bold text-slate-900">
              {row.marketVehicleDetails?.brokerName || row.driver?.name || "Broker"}
            </div>
            <div className="text-[11px] font-mono text-slate-500">
              PAN: {row.marketVehicleDetails?.brokerPan || "Not set"}
            </div>
          </div>
        ),
      },
      {
        key: "agreedFreight",
        label: "Agreed Hire (₹)",
        render: (row) => (
          <span className="font-semibold text-slate-800">
            ₹{(row.marketVehicleDetails?.agreedFreight || 0).toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "advance",
        label: "Advance Given (₹)",
        render: (row) => (
          <span className="text-slate-600">
            ₹{(row.advanceToDriver || row.marketVehicleDetails?.advancePaid || 0).toLocaleString(
              "en-IN"
            )}
          </span>
        ),
      },
      {
        key: "fuelAdvance",
        label: "Fuel Deducted (₹)",
        render: (row) => (
          <span className="text-slate-600">
            ₹{(row.fuelAdvance || 0).toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "balance",
        label: "Net Balance Due (₹)",
        render: (row) => {
          const agreed = row.marketVehicleDetails?.agreedFreight || 0;
          const advance =
            row.advanceToDriver || row.marketVehicleDetails?.advancePaid || 0;
          const fuel = row.fuelAdvance || 0;
          const balance = Math.max(0, agreed - advance - fuel);
          return (
            <span className="font-black text-slate-900 text-sm">
              ₹{balance.toLocaleString("en-IN")}
            </span>
          );
        },
      },
      {
        key: "settlementStatus",
        label: "Settlement Status",
        render: (row) => {
          const isSettled =
            row.isSettled || row.marketVehicleDetails?.settlementStatus === "SETTLED";
          return isSettled ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 flex items-center justify-center gap-1 w-fit">
              <CheckCircle2 className="size-3" /> SETTLED
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 flex items-center justify-center gap-1 w-fit">
              <Clock className="size-3" /> PENDING
            </span>
          );
        },
      },
      {
        key: "action",
        label: "Action",
        render: (row) => {
          const isSettled =
            row.isSettled || row.marketVehicleDetails?.settlementStatus === "SETTLED";
          return isSettled ? (
            <span className="text-[11px] text-slate-400 font-semibold italic">
              Voucher Done
            </span>
          ) : (
            <Button
              size="sm"
              onClick={() => handleOpenBrokerModal(row)}
              className="h-7 px-3 text-[11px] font-bold rounded-lg bg-purple-600 hover:bg-purple-700 text-white shadow-sm"
            >
              Settle Freight
            </Button>
          );
        },
      },
    ],
    []
  );

  return (
    <div className="space-y-6 pb-20">
      {/* Page Header */}
      <AdminPageHeader
        title="Financial & Tax Reports"
        description="Comprehensive audit-ready GSTR-1 sales register, Section 194C TDS tracking, customer aging, vehicle P&L, and market truck broker settlements."
      />

      {/* Date Filter & Preset Ribbon & Global Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Box */}
          <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
            <Search className="size-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder={
                activeTab === "aging"
                  ? "Filter customer or GSTIN..."
                  : activeTab === "pnl"
                  ? "Search by vehicle number..."
                  : "Search doc #, customer, vehicle..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
            />
          </div>

          {/* Date Picker (Hidden for Aging tab as it evaluates current open balances) */}
          {activeTab !== "aging" && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm text-xs">
              <Calendar className="size-4 text-slate-500 shrink-0" />
              <span className="font-bold text-slate-700">Period:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent text-xs text-slate-800 focus:outline-none font-medium cursor-pointer"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent text-xs text-slate-800 focus:outline-none font-medium cursor-pointer"
              />
            </div>
          )}

          {/* Quick Date Presets */}
          {activeTab !== "aging" && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => applyDatePreset("this-month")}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition"
              >
                This Month
              </button>
              <button
                onClick={() => applyDatePreset("last-month")}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition"
              >
                Last Month
              </button>
              <button
                onClick={() => applyDatePreset("fy-current")}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition"
              >
                FY 25-26
              </button>
              <button
                onClick={() => applyDatePreset("all")}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm transition"
              >
                All Time
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={fetchData}
            disabled={loading}
            className="rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              if (activeTab === "gstr1") handleExportGstr1();
              else if (activeTab === "tds") handleExportTds();
              else if (activeTab === "aging") handleExportAging();
              else if (activeTab === "pnl") handleExportPnl();
              else toast.info("Export available from specific reports");
            }}
            className="rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center gap-1.5"
          >
            <Download className="size-3.5 text-slate-500" />
            Export CA Excel / CSV
          </Button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: GSTR-1 FREIGHT SALES REGISTER (HSN 9965) */}
      {/* ========================================================= */}
      {activeTab === "gstr1" && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Freight Taxable Value
              </p>
              <p className="text-2xl font-black text-slate-900">
                ₹{(gstr1Data.summary?.totalTaxable || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Across {gstr1Data.summary?.totalInvoices || 0} valid freight invoices
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-blue-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                Total GST (CGST + SGST + IGST)
              </p>
              <p className="text-2xl font-black text-blue-700">
                ₹{(gstr1Data.summary?.totalGst || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-blue-600/80 font-medium">
                IGST: ₹{(gstr1Data.summary?.totalIgst || 0).toLocaleString("en-IN")} | Central/State: ₹
                {(
                  (gstr1Data.summary?.totalCgst || 0) + (gstr1Data.summary?.totalSgst || 0)
                ).toLocaleString("en-IN")}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                Gross Invoice Billed Value
              </p>
              <p className="text-2xl font-black text-emerald-700">
                ₹{(gstr1Data.summary?.totalInvoiceValue || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-emerald-600/80 font-medium">
                Total revenue booked under HSN 9965
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-purple-600 uppercase tracking-wider">
                RCM vs Forward Charge
              </p>
              <div className="flex items-center gap-3 mt-1">
                <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-800 font-extrabold text-xs">
                  {gstr1Data.summary?.rcmCount || 0} RCM Invoices
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs">
                  {gstr1Data.summary?.forwardChargeCount || 0} Forward
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium">
                RCM discharged by Recipient under Sec 9(3)
              </p>
            </div>
          </div>

          {/* GSTR-1 Section Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                GSTR-1 Outward Supply Register (CA File Ready)
              </h3>
              <p className="text-xs text-slate-500">
                Compliant with GST Portal JSON/Excel template for Goods Transport Agency (GTA) filings.
              </p>
            </div>
            <span className="text-xs font-extrabold px-3 py-1 bg-blue-50 text-blue-700 rounded-xl border border-blue-200">
              {filteredGstr1Rows.length} Invoices
            </span>
          </div>

          {/* Standard Vibrant Orange Header DataTable */}
          <DataTable
            columns={gstr1Columns}
            rows={filteredGstr1Rows}
            loading={loading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <FileSpreadsheet className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No sales invoices found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    No outward freight invoices registered for the selected date period.
                  </p>
                </div>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: SECTION 194C TDS REGISTER */}
      {/* ========================================================= */}
      {activeTab === "tds" && (
        <div className="space-y-4">
          {/* Sub-tab switcher matching Masters button style */}
          <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTdsSubTab("customer")}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition shadow-sm ${
                  tdsSubTab === "customer"
                    ? "bg-blue-600 text-white shadow-blue-500/20"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <ShieldCheck className="size-3.5" /> Customer TDS Deducted (Receivable Tax Credit)
              </button>
              <button
                onClick={() => setTdsSubTab("broker")}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition shadow-sm ${
                  tdsSubTab === "broker"
                    ? "bg-blue-600 text-white shadow-blue-500/20"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Truck className="size-3.5" /> Market Truck Broker TDS Withheld (Liability to Deposit)
              </button>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              Section 194C of Income Tax Act 1961
            </span>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                Total Customer TDS Deducted (Asset)
              </p>
              <p className="text-2xl font-black text-emerald-800">
                ₹{(tdsData.summary?.totalCustomerTdsReceivable || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-emerald-600 font-medium">
                {tdsData.summary?.customerTdsCount || 0} Invoices with TDS deductions (Claim in 26AS)
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-purple-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-purple-600 uppercase tracking-wider">
                Total Broker TDS Withheld (Liability)
              </p>
              <p className="text-2xl font-black text-purple-800">
                ₹{(tdsData.summary?.totalBrokerTdsPayable || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-purple-600 font-medium">
                {tdsData.summary?.brokerTdsCount || 0} Hired market truck payments with 1%/2% TDS
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Net TDS Differential
              </p>
              <p className="text-2xl font-black text-slate-900">
                ₹{(tdsData.summary?.netTdsDifference || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Excess credit receivable against income tax
              </p>
            </div>
          </div>

          {/* TDS Section Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {tdsSubTab === "customer"
                  ? "Inward 194C TDS Register (Customers / Clients)"
                  : "Outward 194C TDS Withholding Register (Market Transporters)"}
              </h3>
              <p className="text-xs text-slate-500">
                Ready for Form 26AS reconciliation and quarterly Form 26Q filing.
              </p>
            </div>
            <span className="text-xs font-extrabold px-3 py-1 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200">
              {tdsSubTab === "customer" ? filteredCustomerTds.length : filteredBrokerTds.length} Records
            </span>
          </div>

          {/* Standard Vibrant Orange Header DataTable */}
          <DataTable
            columns={tdsSubTab === "customer" ? customerTdsColumns : brokerTdsColumns}
            rows={tdsSubTab === "customer" ? filteredCustomerTds : filteredBrokerTds}
            loading={loading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <ShieldCheck className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No 194C TDS records found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    No TDS deductions recorded in this date range.
                  </p>
                </div>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: CUSTOMER AGING ANALYSIS */}
      {/* ========================================================= */}
      {activeTab === "aging" && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Receivables
              </p>
              <p className="text-2xl font-black text-slate-900">
                ₹{(agingData.summary?.totalReceivables || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Across {agingData.summary?.totalCustomersCount || 0} clients
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                0-30 Days (Current)
              </p>
              <p className="text-2xl font-black text-emerald-700">
                ₹{(agingData.summary?.totalBucket0To30 || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-emerald-600 font-medium">Healthy within credit terms</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-blue-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                31-60 Days
              </p>
              <p className="text-2xl font-black text-blue-700">
                ₹{(agingData.summary?.totalBucket31To60 || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-blue-600 font-medium">Soft reminder needed</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-amber-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-amber-600 uppercase tracking-wider">
                61-90 Days
              </p>
              <p className="text-2xl font-black text-amber-700">
                ₹{(agingData.summary?.totalBucket61To90 || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-amber-600 font-medium">Strict follow-up required</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-rose-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-rose-600 uppercase tracking-wider">
                90+ Days (High Risk)
              </p>
              <p className="text-2xl font-black text-rose-700">
                ₹{(agingData.summary?.totalBucket90Plus || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-rose-600 font-medium">
                {agingData.summary?.overdue90Ratio || 0}% of total receivables
              </p>
            </div>
          </div>

          {/* Aging Section Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Customer Outstanding Aging Summary
              </h3>
              <p className="text-xs text-slate-500">
                Sorted by highest total outstanding due. Click on any party to inspect unpaid invoices.
              </p>
            </div>
            <span className="text-xs font-extrabold px-3 py-1 bg-amber-50 text-amber-700 rounded-xl border border-amber-200">
              {filteredAgingRows.length} Customers
            </span>
          </div>

          {/* Standard Vibrant Orange Header DataTable */}
          <DataTable
            columns={agingColumns}
            rows={filteredAgingRows}
            loading={loading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                  <Clock className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No outstanding balances found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    All customer freight invoices are fully settled.
                  </p>
                </div>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: VEHICLE & FLEET P&L */}
      {/* ========================================================= */}
      {activeTab === "pnl" && hasFleet && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Fleet Freight Revenue
              </p>
              <p className="text-2xl font-black text-slate-900">
                ₹{(pnlData.summary?.totalFleetRevenue || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                From {pnlData.summary?.activeVehiclesAnalyzed || 0} active commercial trucks
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-rose-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-rose-600 uppercase tracking-wider">
                Total Operating Expenses
              </p>
              <p className="text-2xl font-black text-rose-700">
                ₹{(pnlData.summary?.totalFleetOperatingCost || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-rose-600 font-medium">
                Fuel: ₹{(pnlData.summary?.totalFleetFuel || 0).toLocaleString("en-IN")} | Maint: ₹
                {(pnlData.summary?.totalFleetMaint || 0).toLocaleString("en-IN")}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-emerald-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
                Fleet Net Operating Profit
              </p>
              <p className="text-2xl font-black text-emerald-700">
                ₹{(pnlData.summary?.totalFleetNetProfit || 0).toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-emerald-600 font-medium">
                Gross freight minus operating expenditure
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-indigo-100 shadow-sm space-y-1">
              <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                Fleet Profit Margin %
              </p>
              <p className="text-2xl font-black text-indigo-700">
                {pnlData.summary?.fleetMarginPercent || 0}%
              </p>
              <p className="text-[11px] text-indigo-600 font-medium">
                Average operational return on freight
              </p>
            </div>
          </div>

          {/* Sub-view View Mode Toggle & Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPnlSubView("vehicles")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  pnlSubView === "vehicles"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Truck className="size-3.5" />
                Truck Fleet Asset P&amp;L ({filteredPnlRows.length})
              </button>
              <button
                type="button"
                onClick={() => setPnlSubView("routes")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  pnlSubView === "routes"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <TrendingUp className="size-3.5" />
                Corridor &amp; Route Lane Profitability ({filteredPnlRoutes.length})
              </button>
              <button
                type="button"
                onClick={() => setPnlSubView("company")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  pnlSubView === "company"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Building2 className="size-3.5" />
                Company Net P&amp;L Statement
              </button>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-slate-500 font-medium">
                {pnlSubView === "vehicles"
                  ? "Audit each commercial vehicle's direct operating contribution & margins"
                  : pnlSubView === "routes"
                  ? "Analyze high-margin freight corridors vs high diesel/toll burn routes"
                  : "Overall Company Profit & Loss (Freight Revenue minus Fleet, Payroll, Office & Loan EMIs)"}
              </span>
            </div>
          </div>

          {pnlSubView === "company" ? (
            <div className="space-y-4">
              {/* Company Net P&L Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Freight Revenue (Excl. GST)
                  </p>
                  <p className="text-xl font-black text-slate-900 font-mono mt-1">
                    ₹{Number(companyPnlData.summary?.freightRevenueExclGst || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Collected: ₹{Number(companyPnlData.summary?.totalCollected || 0).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Direct Fleet Operating Cost
                  </p>
                  <p className="text-xl font-black text-amber-600 font-mono mt-1">
                    ₹{Number(companyPnlData.summary?.directOperatingCosts || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Fuel, Maintenance, Tolls &amp; Market Hire
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Overheads, Payroll &amp; EMIs
                  </p>
                  <p className="text-xl font-black text-rose-600 font-mono mt-1">
                    ₹{Number(companyPnlData.summary?.overheadAndFinanceCosts || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Office, Staff/Driver Salary &amp; Loan EMIs
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-xs ${
                    (companyPnlData.summary?.netCompanyProfit || 0) >= 0
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-rose-200 bg-rose-50/70"
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase text-slate-600">
                    Net Company Profit / Loss
                  </p>
                  <p
                    className={`text-xl font-black font-mono mt-1 ${
                      (companyPnlData.summary?.netCompanyProfit || 0) >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    ₹{Number(companyPnlData.summary?.netCompanyProfit || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] font-bold text-slate-600 mt-1">
                    Net Margin: {companyPnlData.summary?.netMarginPercent || 0}%
                  </p>
                </div>
              </div>

              {/* Expense Category Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                    Direct Trip &amp; Fleet Costs
                  </h4>
                  {[
                    ["Diesel & Fuel Expenses", companyPnlData.breakdown?.fuelCost],
                    ["Vehicle Maintenance & Repairs", companyPnlData.breakdown?.maintenanceCost],
                    ["Highway, Toll & Trip Cash", companyPnlData.breakdown?.highwayTollCost],
                    ["Market Truck Hire (Brokers)", companyPnlData.breakdown?.marketHireCost],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between text-xs py-1">
                      <span className="text-slate-600 font-medium">{label}</span>
                      <span className="font-mono font-bold text-slate-900">
                        ₹{Number(val || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2">
                    Office, Payroll &amp; Financing Costs
                  </h4>
                  {[
                    ["Office & Branch Expenses", companyPnlData.breakdown?.officeCost],
                    ["Staff Payroll (Office & Hub)", companyPnlData.breakdown?.staffPayrollCost],
                    ["Driver Salary & Payroll", companyPnlData.breakdown?.driverPayrollCost],
                    ["Vehicle Loan EMIs Paid", companyPnlData.breakdown?.loanEmiPaid],
                  ].map(([label, val]) => (
                    <div key={label} className="flex justify-between text-xs py-1">
                      <span className="text-slate-600 font-medium">{label}</span>
                      <span className="font-mono font-bold text-slate-900">
                        ₹{Number(val || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Monthly Trend Table */}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                    Month-by-Month Profit &amp; Loss Trend
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {(companyPnlData.monthlyTrend || []).length} months
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-4 text-left">Month</th>
                        <th className="py-2.5 px-4 text-right">Freight Revenue</th>
                        <th className="py-2.5 px-4 text-right">Direct Fleet Cost</th>
                        <th className="py-2.5 px-4 text-right">Overheads &amp; EMIs</th>
                        <th className="py-2.5 px-4 text-right">Net Profit / Loss</th>
                        <th className="py-2.5 px-4 text-right">Margin %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(companyPnlData.monthlyTrend || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No monthly financial entries in selected date range.
                          </td>
                        </tr>
                      ) : (
                        (companyPnlData.monthlyTrend || []).map((m) => (
                          <tr key={m.month} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 font-bold text-slate-800">{m.label}</td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                              ₹{Number(m.revenue || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-amber-700">
                              ₹{Number(m.directCost || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-rose-700">
                              ₹{Number(m.overheadCost || 0).toLocaleString("en-IN")}
                            </td>
                            <td
                              className={`py-2.5 px-4 text-right font-mono font-black ${
                                m.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                              }`}
                            >
                              ₹{Number(m.netProfit || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold">
                              {m.marginPercent}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : pnlSubView === "vehicles" ? (
            <DataTable
              columns={pnlColumns}
              rows={filteredPnlRows}
              loading={loading}
              empty={
                <div className="flex flex-col items-center justify-center gap-3 py-6">
                  <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                    <TrendingUp className="size-6" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-sm">No vehicle operating records</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      No trips or vehicle expense vouchers found in this period.
                    </p>
                  </div>
                </div>
              }
            />
          ) : (
            <DataTable
              columns={routeColumns}
              rows={filteredPnlRoutes}
              loading={loading}
              empty={
                <div className="flex flex-col items-center justify-center gap-3 py-6">
                  <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                    <TrendingUp className="size-6" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-sm">No route corridor records</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      No dispatched trips found across lanes in this period.
                    </p>
                  </div>
                </div>
              }
            />
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 5: MARKET VEHICLE BROKER SETTLEMENTS */}
      {/* ========================================================= */}
      {activeTab === "broker" && hasVendorPortal && (
        <div className="space-y-4">
          {/* Broker Section Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Market Hired Vehicle & Broker Freight Settlements
              </h3>
              <p className="text-xs text-slate-500">
                Manage trips dispatched with hired/attached vehicles, verify advances and fuel deductions, and issue 194C TDS vouchers.
              </p>
            </div>
            <span className="text-xs font-extrabold px-3 py-1 bg-purple-50 text-purple-700 rounded-xl border border-purple-200">
              {filteredBrokerTrips.length} Market Trips
            </span>
          </div>

          {/* Standard Vibrant Orange Header DataTable */}
          <DataTable
            columns={brokerColumns}
            rows={filteredBrokerTrips}
            loading={loading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100">
                  <Truck className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No market vehicle trips found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    No trips dispatched with hired market vehicles found in this date range.
                  </p>
                </div>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: INSPECT CUSTOMER AGING INVOICES */}
      {/* ========================================================= */}
      <Dialog
        open={Boolean(selectedAgingCustomer)}
        onOpenChange={(open) => !open && setSelectedAgingCustomer(null)}
      >
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="size-5 text-blue-600" />
              {selectedAgingCustomer?.partyName} - Open Receivables
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Total Outstanding: ₹{selectedAgingCustomer?.totalOutstanding?.toLocaleString("en-IN")}{" "}
              across {selectedAgingCustomer?.invoicesCount} invoices
            </p>
          </DialogHeader>

          <div className="mt-4 max-h-[400px] overflow-auto border border-slate-200 rounded-xl">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-primary text-primary-foreground font-extrabold uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="p-3">Invoice #</th>
                  <th className="p-3">Invoice Date</th>
                  <th className="p-3 text-center">Age (Days)</th>
                  <th className="p-3 text-right">Billed (₹)</th>
                  <th className="p-3 text-right">Balance Due (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedAgingCustomer?.invoices?.map((inv) => (
                  <tr key={inv.invoiceId} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-900">{inv.invoiceNumber}</td>
                    <td className="p-3 text-slate-600">
                      {new Date(inv.invoiceDate).toLocaleDateString("en-IN")}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          inv.ageDays > 90
                            ? "bg-rose-100 text-rose-800"
                            : inv.ageDays > 60
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {inv.ageDays} Days
                      </span>
                    </td>
                    <td className="p-3 text-right text-slate-700">
                      ₹{inv.netInvoiceAmount?.toLocaleString("en-IN")}
                    </td>
                    <td className="p-3 text-right font-black text-rose-600">
                      ₹{inv.balanceDue?.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedAgingCustomer(null)}
              className="rounded-xl text-xs font-bold"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 2: BROKER FREIGHT SETTLEMENT VOUCHER */}
      {/* ========================================================= */}
      <Dialog open={brokerModalOpen} onOpenChange={setBrokerModalOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-purple-700 flex items-center gap-2">
              <Truck className="size-5" />
              Settle Market Truck Hire Freight
            </DialogTitle>
            <p className="text-xs text-slate-500">
              Trip #{selectedTripForSettlement?.tripNumber} • Vehicle #{selectedTripForSettlement?.vehicleNumber}
            </p>
          </DialogHeader>

          <form onSubmit={handleSubmitBrokerSettlement} className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Broker / Transporter Name</Label>
                <Input
                  value={settlementForm.brokerName}
                  onChange={(e) =>
                    setSettlementForm({ ...settlementForm, brokerName: e.target.value })
                  }
                  className="h-9 rounded-xl text-xs mt-1"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Broker PAN Number (194C)</Label>
                <Input
                  value={settlementForm.brokerPan}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      brokerPan: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="e.g. ABCDE1234F"
                  className="h-9 rounded-xl text-xs mt-1 font-mono uppercase"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Agreed Hire Freight (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={settlementForm.agreedFreight}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      agreedFreight: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl text-xs mt-1 font-bold text-slate-900"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Advance Given (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={settlementForm.advanceDeducted}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      advanceDeducted: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl text-xs mt-1 text-slate-700"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Diesel Slip Deductions (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={settlementForm.dieselDeducted}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      dieselDeducted: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl text-xs mt-1 text-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Toll & Other Exp (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={settlementForm.tollOrOtherDeducted}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      tollOrOtherDeducted: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl text-xs mt-1 text-slate-700"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Damage / Shortage Claim (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={settlementForm.shortageClaimDeducted}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      shortageClaimDeducted: Number(e.target.value),
                    })
                  }
                  className="h-9 rounded-xl text-xs mt-1 text-rose-600 font-semibold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">TDS Rate (Sec 194C)</Label>
                <select
                  value={settlementForm.tdsRate}
                  onChange={(e) =>
                    setSettlementForm({
                      ...settlementForm,
                      tdsRate: Number(e.target.value),
                    })
                  }
                  className="h-9 w-full rounded-xl text-xs border border-slate-200 mt-1 px-2.5 font-bold text-slate-800 bg-white"
                >
                  <option value={1}>1% - Transporter / Individual / HUF</option>
                  <option value={2}>2% - Corporate Transport Company</option>
                  <option value={0}>0% - Form 15J / Declaration</option>
                </select>
              </div>
            </div>

            {/* Net Calculation Summary Box */}
            <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Agreed Gross Freight:</span>
                <span className="font-bold text-slate-900">
                  ₹{Number(settlementForm.agreedFreight || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Total Deductions (Advance + Fuel + Toll + Shortage):</span>
                <span className="font-semibold text-rose-600">
                  - ₹
                  {(
                    Number(settlementForm.advanceDeducted || 0) +
                    Number(settlementForm.dieselDeducted || 0) +
                    Number(settlementForm.tollOrOtherDeducted || 0) +
                    Number(settlementForm.shortageClaimDeducted || 0)
                  ).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Section 194C TDS Deducted ({settlementForm.tdsRate}%):</span>
                <span className="font-semibold text-rose-600">
                  - ₹{calculatedBrokerNet.tds?.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="border-t border-purple-200 pt-1.5 flex justify-between items-center text-sm font-black text-purple-900">
                <span>Net Payable to Broker / Truck Owner:</span>
                <span className="text-base text-purple-800">
                  ₹{calculatedBrokerNet.net?.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Remarks / UTR Reference</Label>
              <Input
                value={settlementForm.remarks}
                onChange={(e) =>
                  setSettlementForm({ ...settlementForm, remarks: e.target.value })
                }
                placeholder="e.g. Paid via NEFT UTR #12345678"
                className="h-9 rounded-xl text-xs mt-1"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBrokerModalOpen(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={submittingSettlement}
                className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md"
              >
                {submittingSettlement ? "Generating Voucher..." : "Generate Settlement Voucher"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL 3: TRUCK OPERATING P&L AUDIT STATEMENT */}
      {/* ========================================================= */}
      <TruckPnlStatementModal
        open={Boolean(selectedPnlVehicle)}
        onOpenChange={(open) => !open && setSelectedPnlVehicle(null)}
        vehicle={selectedPnlVehicle}
        company={
          typeof user?.companyId === "object"
            ? user?.companyId
            : {
                name: "JAIPUR GOLDEN LOGISTICS LTD",
                gstin: "08AABCJ1234F1Z5",
                phone: "+91 98290 12345 / 0141-2345678",
                address: "Plot 12-14, Transport Nagar, NH-48 Bypass, Jaipur, Rajasthan - 302003",
              }
        }
        dateRange={{ startDate, endDate }}
      />
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[500px]">
          <Loader2 className="size-8 text-blue-600 animate-spin" />
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
