"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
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
  Truck,
  User,
  Plus,
  Search,
  Eye,
  Pencil,
  Power,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Phone,
  FileText,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Building,
  Fuel,
  Wrench,
  Gauge,
  TrendingUp,
  DollarSign,
  AlertCircle,
  FileCheck,
  Upload,
  ExternalLink,
  ChevronRight,
  Trash2,
  Clock,
  Sparkles,
  MapPin,
  XCircle,
  FileSpreadsheet,
  Download,
  Radio,
  Disc,
  Boxes,
  WalletCards,
} from "lucide-react";
import { MaintenanceJobCardModal } from "@/components/admin/maintenance-job-card-modal";
import { FuelVoucherModal } from "@/components/admin/fuel-voucher-modal";
import { DriverKhataModal } from "@/components/admin/driver-khata-modal";
import { VehicleChallansModal } from "@/components/admin/vehicle-challans-modal";

const HighwayRadarMap = dynamic(
  () => import("@/components/admin/highway-radar-map").then((m) => m.HighwayRadarMap),
  { ssr: false }
);
const FleetTiresTab = dynamic(
  () => import("@/components/admin/fleet-tires-tab").then((m) => m.FleetTiresTab),
  { ssr: false }
);
const FleetInventoryTab = dynamic(
  () => import("@/components/admin/fleet-inventory-tab").then((m) => m.FleetInventoryTab),
  { ssr: false }
);
const FleetDriverPayrollTab = dynamic(
  () => import("@/components/admin/fleet-driver-payroll-tab").then((m) => m.FleetDriverPayrollTab),
  { ssr: false }
);
import {
  getVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  toggleVehicleStatus,
  bulkImportVehicles,
  exportVehicles,
  getComplianceOverview,
  getVehiclePnl,
  getDrivers,
  getDriverById,
  createDriver,
  updateDriver,
  toggleDriverStatus,
  getFuelLogs,
  createFuelLog,
  deleteFuelLog,
  getMaintenanceRecords,
  createMaintenanceRecord,
  deleteMaintenanceRecord,
} from "@/service/fleet.service";
import { BulkImportModal, exportToCSV } from "@/components/admin/bulk-import-modal";
import api from "@/service/api";
import { toast } from "sonner";
import { clearUrlQueryParams } from "@/lib/utils";
import { useSelector } from "react-redux";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { selectUser } from "@/redux/features/userSlice";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";

function FleetVehiclesContent({ initialTab }) {
  const user = useSelector(selectUser);
  const [kycModalResult, setKycModalResult] = useState(null);
  const activeBranch = useSelector(selectActiveBranch);
  const searchParams = useSearchParams();
  const params = useParams();
  const tabParam = initialTab || params?.tab || searchParams.get("tab");

  const {
    hasPayroll,
    hasFuel,
    hasMaintenance,
    hasTires,
    hasInventory,
  } = useCompanyModules();

  const [activeTab, setActiveTab] = useState(
    ["vehicles", "compliance", "drivers", "payroll", "fuel", "maintenance", "tires", "inventory"].includes(tabParam)
      ? tabParam
      : "vehicles"
  );

  useEffect(() => {
    if (tabParam) {
      if (tabParam === "payroll" && !hasPayroll) setActiveTab("vehicles");
      else if (tabParam === "fuel" && !hasFuel) setActiveTab("vehicles");
      else if (tabParam === "maintenance" && !hasMaintenance) setActiveTab("vehicles");
      else if (tabParam === "tires" && !hasTires) setActiveTab("vehicles");
      else if (tabParam === "inventory" && !hasInventory) setActiveTab("vehicles");
      else if (["vehicles", "compliance", "drivers", "payroll", "fuel", "maintenance", "tires", "inventory"].includes(tabParam)) {
        setActiveTab(tabParam);
      }
    }
  }, [tabParam, hasPayroll, hasFuel, hasMaintenance, hasTires, hasInventory]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState(null, "", url.toString());
    }
  };

  // ================= TAB 1: VEHICLES STATE =================
  const [vehicles, setVehicles] = useState([]);
  const [totalVehiclesCount, setTotalVehiclesCount] = useState(0);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [vehicleSearch, setVehicleSearch] = useState("");

  useEffect(() => {
    const qSearch = searchParams.get("search");
    if (qSearch) setVehicleSearch(qSearch);
  }, [searchParams]);

  useEffect(() => {
    const qViewId = searchParams.get("viewId");
    if (qViewId && vehicles.length > 0) {
      const found = vehicles.find((v) => v._id === qViewId);
      if (found) handleOpen360(found);
    }
  }, [searchParams, vehicles]);
  const [ownershipFilter, setOwnershipFilter] = useState("ALL");
  const [complianceFilter, setComplianceFilter] = useState("ALL");
  const [includeInactiveVehicles, setIncludeInactiveVehicles] = useState(false);
  const [showFleetRadarMap, setShowFleetRadarMap] = useState(false);

  // Vehicle Modals
  const [createVehicleOpen, setCreateVehicleOpen] = useState(false);
  const [createVehicleSubmitting, setCreateVehicleSubmitting] = useState(false);
  const [importVehiclesOpen, setImportVehiclesOpen] = useState(false);

  const sampleVehicleHeaders = [
    "vehicleNumber",
    "ownershipType",
    "bodyType",
    "vehicleType",
    "payloadCapacityKg",
    "grossVehicleWeightKg",
    "tareWeightKg",
    "rcNumber",
    "chassisNumber",
    "engineNumber",
    "driverName",
    "driverPhone",
  ];

  const sampleVehicleRows = [
    [
      "RJ14-GB-9901",
      "OWNED",
      "CONTAINER_32FT_MXL",
      "32 Ft Multi-Axle Container",
      "15000",
      "25000",
      "10000",
      "RC-RJ14-9901",
      "MAT5460293J128",
      "ENG9983421B",
      "Rajesh Gurjar",
      "9829012345",
    ],
    [
      "MH12-RN-4422",
      "MARKET",
      "OPEN_BODY",
      "24 Ft Open Body Taurus",
      "21000",
      "35000",
      "14000",
      "RC-MH12-4422",
      "MAT9834112K871",
      "ENG4412998C",
      "Suresh Shinde",
      "9730129844",
    ],
  ];

  const validateVehicleRow = (row) => {
    if (!row.vehicleNumber || !row.vehicleNumber.trim()) {
      return { valid: false, error: "Missing vehicle number" };
    }
    return { valid: true };
  };

  const handleExportVehicles = async () => {
    try {
      toast.loading("Exporting fleet vehicles...", { id: "export-vehicles" });
      const res = await exportVehicles();
      if (res?.data && res.data.length > 0) {
        exportToCSV(`Fleet_Vehicles_${new Date().toISOString().split("T")[0]}`, res.data);
        toast.success(`Exported ${res.data.length} vehicles successfully!`, { id: "export-vehicles" });
      } else {
        toast.error("No vehicles found to export.", { id: "export-vehicles" });
      }
    } catch (err) {
      toast.error("Failed to export vehicles", { id: "export-vehicles" });
    }
  };
  const [vehicleForm, setVehicleForm] = useState({
    vehicleNumber: "",
    vehicleType: "32 Ft Multi-Axle Container",
    bodyType: "CONTAINER_32FT_MXL",
    ownershipType: "OWNED",
    payloadCapacityKg: 15000,
    grossVehicleWeightKg: 25000,
    tareWeightKg: 10000,
    rcNumber: "",
    chassisNumber: "",
    engineNumber: "",
    fitnessExpiry: "",
    fitnessCertNumber: "",
    fitnessDocUrl: "",
    nationalPermitExpiry: "",
    permitNumber: "",
    permitType: "ALL_INDIA_NP",
    permitDocUrl: "",
    insuranceExpiry: "",
    insurancePolicyNumber: "",
    insuranceCompany: "",
    insuranceType: "COMPREHENSIVE",
    insuranceDocUrl: "",
    roadTaxExpiry: "",
    roadTaxTokenNumber: "",
    roadTaxDocUrl: "",
    pucExpiry: "",
    pucCertNumber: "",
    pucDocUrl: "",
    speedGovernorExpiry: "",
    gpsDeviceId: "",
    gpsVendor: "",
    currentOdometer: 0,
    benchmarkMileageKmpl: 4.0,
    driverName: "",
    driverPhone: "",
  });

  const [editVehicleOpen, setEditVehicleOpen] = useState(false);
  const [verifyingRc, setVerifyingRc] = useState(false);

  const handleVerifyVehicleRc = async () => {
    const vehicleNumber = String(vehicleForm.vehicleNumber || "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]/g, "");
    if (vehicleNumber.length < 8) {
      toast.error("Please enter a valid Vehicle Registration Number first");
      return;
    }
    setVerifyingRc(true);
    try {
      const res = await api.post("/gst/verify-rc", { vehicleNumber });
      const d = res.data?.data || {};
      setVehicleForm((prev) => ({
        ...prev,
        vehicleNumber: d.vehicleNumber || vehicleNumber,
        rcNumber: prev.rcNumber || d.vehicleNumber || vehicleNumber,
        chassisNumber: prev.chassisNumber || d.chassisNumber || "",
        engineNumber: prev.engineNumber || d.engineNumber || "",
        grossVehicleWeightKg:
          d.capacityTons && prev.grossVehicleWeightKg === 25000
            ? Math.round(d.capacityTons * 1000)
            : prev.grossVehicleWeightKg,
        fitnessExpiry: prev.fitnessExpiry || (d.fitnessExpiry ? d.fitnessExpiry.slice(0, 10) : ""),
        nationalPermitExpiry:
          prev.nationalPermitExpiry || (d.permitExpiry ? d.permitExpiry.slice(0, 10) : ""),
        permitNumber: prev.permitNumber || d.permitNumber || "",
        insuranceExpiry:
          prev.insuranceExpiry || (d.insuranceExpiry ? d.insuranceExpiry.slice(0, 10) : ""),
        insurancePolicyNumber: prev.insurancePolicyNumber || d.insurancePolicyNumber || "",
        insuranceCompany: prev.insuranceCompany || d.insuranceCompany || "",
        pucExpiry: prev.pucExpiry || (d.pucExpiry ? d.pucExpiry.slice(0, 10) : ""),
        pucCertNumber: prev.pucCertNumber || d.pucNumber || "",
      }));
      toast.success(res.data?.message || "Vehicle RC verified!");
      setKycModalResult({
        type: "RC",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid Vehicle Registration format");
    } finally {
      setVerifyingRc(false);
    }
  };
  const [editVehicleSubmitting, setEditVehicleSubmitting] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  // Vehicle 360 Modal
  const [view360Open, setView360Open] = useState(false);
  const [view360Vehicle, setView360Vehicle] = useState(null);
  const [view360Pnl, setView360Pnl] = useState(null);
  const [view360Tab, setView360Tab] = useState("overview"); // "overview" | "compliance" | "pnl" | "fuel" | "maintenance"
  const [loading360, setLoading360] = useState(false);

  // ================= TAB 2: COMPLIANCE RADAR STATE =================
  const [complianceData, setComplianceData] = useState({
    stats: {
      totalVehicles: 0,
      expiredCount: 0,
      critical7DaysCount: 0,
      expiring30DaysCount: 0,
      compliantCount: 0,
    },
    expiredList: [],
    expiringSoonList: [],
  });
  const [complianceLoading, setComplianceLoading] = useState(false);

  // ================= TAB 3: DRIVERS STATE =================
  const [drivers, setDrivers] = useState([]);
  const [totalDriversCount, setTotalDriversCount] = useState(0);
  const [driversLoading, setDriversLoading] = useState(true);
  const [driverSearch, setDriverSearch] = useState("");
  const [driverTypeFilter, setDriverTypeFilter] = useState("ALL");
  const [includeInactiveDrivers, setIncludeInactiveDrivers] = useState(false);

  const [createDriverOpen, setCreateDriverOpen] = useState(false);
  const [createDriverSubmitting, setCreateDriverSubmitting] = useState(false);
  const [verifyingDl, setVerifyingDl] = useState(false);
  const [driverForm, setDriverForm] = useState({
    name: "",
    phone: "",
    altPhone: "",
    dob: "",
    licenseNumber: "",
    licenseExpiry: "",
    licenseClass: "HGMV",
    issuingRTO: "",
    licenseDocUrl: "",
    aadhaarNumber: "",
    aadhaarDocUrl: "",
    medicalFitnessDate: "",
    bloodGroup: "UNKNOWN",
    emergencyContactName: "",
    emergencyContactPhone: "",
    assignedVehicleNumber: "",
    driverType: "PERMANENT",
    address: "",
  });

  const [editDriverOpen, setEditDriverOpen] = useState(false);
  const [khataOpen, setKhataOpen] = useState(false);
  const [selectedKhataDriver, setSelectedKhataDriver] = useState(null);
  const [challansOpen, setChallansOpen] = useState(false);
  const [selectedChallanVehicle, setSelectedChallanVehicle] = useState(null);

  const handleVerifyDriverLicense = async () => {
    const dlNumber = String(driverForm.licenseNumber || "").trim().toUpperCase().replace(/[\s-]/g, "");
    if (dlNumber.length < 13) {
      toast.error("Please enter a valid Driving License number first");
      return;
    }
    setVerifyingDl(true);
    try {
      const res = await api.post("/gst/verify-dl", {
        dlNumber,
        dob: driverForm.dob || undefined,
      });
      const d = res.data?.data || {};
      const matchedClass = Array.isArray(d.covList)
        ? d.covList.find((c) => ["HGMV", "HMV", "TRANS", "LMV"].includes(String(c).toUpperCase()))
        : null;
      setDriverForm((prev) => ({
        ...prev,
        licenseNumber: d.dlNumber || dlNumber,
        name: prev.name || d.name || "",
        licenseExpiry: prev.licenseExpiry || (d.expiryDate ? d.expiryDate.slice(0, 10) : ""),
        issuingRTO: prev.issuingRTO || d.rto || (d.stateCode && d.rtoCode ? `${d.stateCode}-${d.rtoCode}` : ""),
        address: prev.address || d.address || "",
        licenseClass: matchedClass ? matchedClass.toUpperCase() : prev.licenseClass,
      }));
      toast.success(res.data?.message || "Driving License verified!");
      setKycModalResult({
        type: "DL",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid Driving License format");
    } finally {
      setVerifyingDl(false);
    }
  };
  const [editDriverSubmitting, setEditDriverSubmitting] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);

  // ================= TAB 4: FUEL LOGS STATE =================
  const [fuelLogs, setFuelLogs] = useState([]);
  const [fuelStats, setFuelStats] = useState({
    totalLitres: 0,
    totalAmount: 0,
    avgMileage: 0,
    avgRate: 0,
    totalFills: 0,
  });
  const [fuelLoading, setFuelLoading] = useState(false);
  const [fuelVehicleFilter, setFuelVehicleFilter] = useState("");
  const [createFuelOpen, setCreateFuelOpen] = useState(false);
  const [selectedFuelForVoucher, setSelectedFuelForVoucher] = useState(null);
  const [fuelVoucherModalOpen, setFuelVoucherModalOpen] = useState(false);
  const [createFuelSubmitting, setCreateFuelSubmitting] = useState(false);
  const [uploadingFuelSlip, setUploadingFuelSlip] = useState(false);
  const [fuelForm, setFuelForm] = useState({
    vehicleId: "",
    driverId: "",
    driverName: "",
    fuelDate: new Date().toISOString().split("T")[0],
    odometerReading: 0,
    litresFilled: 0,
    fuelRatePerLitre: 89.5,
    fuelStationName: "",
    fuelType: "DIESEL",
    paymentMode: "PETRO_CARD",
    isFullTank: true,
    slipNumber: "",
    slipPhotoUrl: "",
    notes: "",
  });

  // ================= TAB 5: MAINTENANCE STATE =================
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [selectedMaintForJobCard, setSelectedMaintForJobCard] = useState(null);
  const [jobCardModalOpen, setJobCardModalOpen] = useState(false);
  const [maintenanceStats, setMaintenanceStats] = useState({
    totalExpense: 0,
    totalPartsCost: 0,
    totalLaborCost: 0,
    scheduledCount: 0,
    breakdownCount: 0,
    totalJobs: 0,
  });
  const [maintenanceLoading, setMaintenanceLoading] = useState(false);
  const [maintVehicleFilter, setMaintVehicleFilter] = useState("");
  const [maintTypeFilter, setMaintTypeFilter] = useState("ALL");
  const [createMaintOpen, setCreateMaintOpen] = useState(false);
  const [createMaintSubmitting, setCreateMaintSubmitting] = useState(false);
  const [uploadingMaintBill, setUploadingMaintBill] = useState(false);
  const [maintForm, setMaintForm] = useState({
    vehicleId: "",
    serviceType: "SCHEDULED_SERVICE",
    serviceDate: new Date().toISOString().split("T")[0],
    odometerReading: 0,
    workshopType: "THIRD_PARTY_GARAGE",
    workshopName: "",
    mechanicName: "",
    workDescription: "",
    laborCost: 0,
    partsCost: 0,
    taxAmount: 0,
    billNumber: "",
    billPhotoUrl: "",
    nextServiceDueKm: 0,
    nextServiceDueDate: "",
    notes: "",
  });
  const [maintParts, setMaintParts] = useState([
    { partName: "", quantity: 1, unitCost: 0 },
  ]);

  // Load Vehicles
  const loadVehiclesData = async () => {
    try {
      setVehiclesLoading(true);
      const params = {};
      const branchId =
        activeBranch?._id ||
        (typeof window !== "undefined"
          ? localStorage.getItem("tms_active_branch_id")
          : null);
      if (branchId) params.branchId = branchId;
      if (vehicleSearch) params.search = vehicleSearch;
      if (ownershipFilter !== "ALL") params.ownershipType = ownershipFilter;
      if (complianceFilter !== "ALL") params.complianceStatus = complianceFilter;
      if (includeInactiveVehicles) params.includeInactive = "true";

      const res = await getVehicles(params);
      const list = res.vehicles || [];
      setVehicles(list);
      if (!vehicleSearch && ownershipFilter === "ALL" && complianceFilter === "ALL") {
        setTotalVehiclesCount(list.length);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load fleet vehicles");
    } finally {
      setVehiclesLoading(false);
    }
  };

  // Load Compliance Overview
  const loadComplianceData = async () => {
    try {
      setComplianceLoading(true);
      const params = {};
      const branchId =
        activeBranch?._id ||
        (typeof window !== "undefined"
          ? localStorage.getItem("tms_active_branch_id")
          : null);
      if (branchId) params.branchId = branchId;
      const res = await getComplianceOverview(params);
      if (res.stats) {
        setComplianceData(res);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load compliance radar");
    } finally {
      setComplianceLoading(false);
    }
  };

  // Load Drivers
  const loadDriversData = async () => {
    try {
      setDriversLoading(true);
      const params = {};
      const branchId =
        activeBranch?._id ||
        (typeof window !== "undefined"
          ? localStorage.getItem("tms_active_branch_id")
          : null);
      if (branchId) params.branchId = branchId;
      if (driverSearch) params.search = driverSearch;
      if (driverTypeFilter !== "ALL") params.driverType = driverTypeFilter;
      if (includeInactiveDrivers) params.includeInactive = "true";

      const res = await getDrivers(params);
      const list = res.drivers || [];
      setDrivers(list);
      if (!driverSearch && driverTypeFilter === "ALL") {
        setTotalDriversCount(list.length);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load commercial drivers");
    } finally {
      setDriversLoading(false);
    }
  };

  // Load Fuel Logs
  const loadFuelData = async () => {
    try {
      setFuelLoading(true);
      const params = {};
      const branchId =
        activeBranch?._id ||
        (typeof window !== "undefined"
          ? localStorage.getItem("tms_active_branch_id")
          : null);
      if (branchId) params.branchId = branchId;
      if (fuelVehicleFilter) params.vehicleId = fuelVehicleFilter;
      const res = await getFuelLogs(params);
      setFuelLogs(res.fuelLogs || []);
      if (res.stats) setFuelStats(res.stats);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load fuel fill logs");
    } finally {
      setFuelLoading(false);
    }
  };

  // Load Maintenance Records
  const loadMaintenanceData = async () => {
    try {
      setMaintenanceLoading(true);
      const params = {};
      const branchId =
        activeBranch?._id ||
        (typeof window !== "undefined"
          ? localStorage.getItem("tms_active_branch_id")
          : null);
      if (branchId) params.branchId = branchId;
      if (maintVehicleFilter) params.vehicleId = maintVehicleFilter;
      if (maintTypeFilter !== "ALL") params.serviceType = maintTypeFilter;
      const res = await getMaintenanceRecords(params);
      setMaintenanceRecords(res.records || []);
      if (res.stats) setMaintenanceStats(res.stats);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load maintenance records");
    } finally {
      setMaintenanceLoading(false);
    }
  };

  // 1. Initial mount and branch change: ALWAYS load vehicles & drivers so tab badges and cross-tab selectors are immediately populated
  useEffect(() => {
    loadVehiclesData();
    loadDriversData();

    const handleBranchChange = () => {
      loadVehiclesData();
      loadDriversData();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("tms:branchChange", handleBranchChange);
      return () => window.removeEventListener("tms:branchChange", handleBranchChange);
    }
  }, [activeBranch?._id]);

  // 2. Active tab data loading (isolated per tab and stabilized by branch ID)
  useEffect(() => {
    if (activeTab === "vehicles") {
      loadVehiclesData();
    }
  }, [activeTab, ownershipFilter, complianceFilter, includeInactiveVehicles]);

  useEffect(() => {
    if (activeTab === "drivers") {
      loadDriversData();
    }
  }, [activeTab, driverTypeFilter, includeInactiveDrivers]);

  useEffect(() => {
    if (activeTab === "compliance") {
      loadComplianceData();
    }
  }, [activeTab, activeBranch?._id]);

  useEffect(() => {
    if (activeTab === "fuel") {
      loadFuelData();
    }
  }, [activeTab, fuelVehicleFilter, activeBranch?._id]);

  useEffect(() => {
    if (activeTab === "maintenance") {
      loadMaintenanceData();
    }
  }, [activeTab, maintVehicleFilter, maintTypeFilter, activeBranch?._id]);

  // Debounced search for vehicles
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === "vehicles") loadVehiclesData();
    }, 350);
    return () => clearTimeout(timer);
  }, [vehicleSearch]);

  // Debounced search for drivers
  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === "drivers") loadDriversData();
    }, 350);
    return () => clearTimeout(timer);
  }, [driverSearch]);

  // Generic File Upload Handler
  const handleFileUpload = async (file, onUploaded) => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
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
      onUploaded(fullUrl);
      toast.success("Document uploaded successfully!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "File upload failed");
    }
  };

  // ================= VEHICLE ACTIONS =================
  const handleCreateVehicle = async (e) => {
    e.preventDefault();
    setCreateVehicleSubmitting(true);
    try {
      await createVehicle({ ...vehicleForm, branchId: activeBranch?._id || vehicleForm.branchId });
      toast.success(`Vehicle ${vehicleForm.vehicleNumber.toUpperCase()} registered successfully!`);
      setCreateVehicleOpen(false);
      loadVehiclesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register vehicle");
    } finally {
      setCreateVehicleSubmitting(false);
    }
  };

  const handleOpenEditVehicle = (v) => {
    setSelectedVehicle(v);
    setVehicleForm({
      vehicleNumber: v.vehicleNumber,
      vehicleType: v.vehicleType || "32 Ft Multi-Axle Container",
      bodyType: v.bodyType || "CONTAINER_32FT_MXL",
      ownershipType: v.ownershipType || "OWNED",
      payloadCapacityKg: v.payloadCapacityKg || 15000,
      grossVehicleWeightKg: v.grossVehicleWeightKg || 25000,
      tareWeightKg: v.tareWeightKg || 10000,
      rcNumber: v.rcNumber || "",
      chassisNumber: v.chassisNumber || "",
      engineNumber: v.engineNumber || "",
      fitnessExpiry: v.fitnessExpiry ? new Date(v.fitnessExpiry).toISOString().split("T")[0] : "",
      fitnessCertNumber: v.fitnessCertNumber || "",
      fitnessDocUrl: v.fitnessDocUrl || "",
      nationalPermitExpiry: v.nationalPermitExpiry ? new Date(v.nationalPermitExpiry).toISOString().split("T")[0] : "",
      permitNumber: v.permitNumber || "",
      permitType: v.permitType || "ALL_INDIA_NP",
      permitDocUrl: v.permitDocUrl || "",
      insuranceExpiry: v.insuranceExpiry ? new Date(v.insuranceExpiry).toISOString().split("T")[0] : "",
      insurancePolicyNumber: v.insurancePolicyNumber || "",
      insuranceCompany: v.insuranceCompany || "",
      insuranceType: v.insuranceType || "COMPREHENSIVE",
      insuranceDocUrl: v.insuranceDocUrl || "",
      roadTaxExpiry: v.roadTaxExpiry ? new Date(v.roadTaxExpiry).toISOString().split("T")[0] : "",
      roadTaxTokenNumber: v.roadTaxTokenNumber || "",
      roadTaxDocUrl: v.roadTaxDocUrl || "",
      pucExpiry: v.pucExpiry ? new Date(v.pucExpiry).toISOString().split("T")[0] : "",
      pucCertNumber: v.pucCertNumber || "",
      pucDocUrl: v.pucDocUrl || "",
      speedGovernorExpiry: v.speedGovernorExpiry ? new Date(v.speedGovernorExpiry).toISOString().split("T")[0] : "",
      gpsDeviceId: v.gpsDeviceId || "",
      gpsVendor: v.gpsVendor || "",
      currentOdometer: v.currentOdometer || 0,
      benchmarkMileageKmpl: v.benchmarkMileageKmpl || 4.0,
      driverName: v.driverName || "",
      driverPhone: v.driverPhone || "",
    });
    setEditVehicleOpen(true);
  };

  const handleUpdateVehicle = async (e) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    setEditVehicleSubmitting(true);
    try {
      await updateVehicle(selectedVehicle._id, vehicleForm);
      toast.success(`Vehicle ${selectedVehicle.vehicleNumber} updated successfully!`);
      setEditVehicleOpen(false);
      loadVehiclesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update vehicle");
    } finally {
      setEditVehicleSubmitting(false);
    }
  };

  const handleToggleVehicleStatus = async (v) => {
    try {
      await toggleVehicleStatus(v._id);
      toast.success(`Vehicle ${v.vehicleNumber} ${v.isActive ? "deactivated" : "reactivated"}`);
      loadVehiclesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  // Open Vehicle 360° Profile & P&L Drawer
  const handleOpen360 = async (v) => {
    setView360Vehicle(v);
    setView360Open(true);
    setView360Tab("overview");
    setLoading360(true);
    try {
      const pnlData = await getVehiclePnl(v._id);
      setView360Pnl(pnlData?.pnl || null);
    } catch (err) {
      toast.error("Could not load vehicle P&L analysis");
    } finally {
      setLoading360(false);
    }
  };

  // ================= DRIVER ACTIONS =================
  const handleCreateDriver = async (e) => {
    e.preventDefault();
    setCreateDriverSubmitting(true);
    try {
      await createDriver({ ...driverForm, branchId: activeBranch?._id || driverForm.branchId });
      toast.success(`Driver ${driverForm.name} registered successfully!`);
      setCreateDriverOpen(false);
      loadDriversData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register driver");
    } finally {
      setCreateDriverSubmitting(false);
    }
  };

  const handleOpenEditDriver = (d) => {
    setSelectedDriver(d);
    setDriverForm({
      name: d.name,
      phone: d.phone,
      altPhone: d.altPhone || "",
      licenseNumber: d.licenseNumber,
      licenseExpiry: d.licenseExpiry ? new Date(d.licenseExpiry).toISOString().split("T")[0] : "",
      licenseClass: d.licenseClass || "HGMV",
      issuingRTO: d.issuingRTO || "",
      licenseDocUrl: d.licenseDocUrl || "",
      aadhaarNumber: d.aadhaarNumber || "",
      aadhaarDocUrl: d.aadhaarDocUrl || "",
      medicalFitnessDate: d.medicalFitnessDate ? new Date(d.medicalFitnessDate).toISOString().split("T")[0] : "",
      bloodGroup: d.bloodGroup || "UNKNOWN",
      emergencyContactName: d.emergencyContactName || "",
      emergencyContactPhone: d.emergencyContactPhone || "",
      assignedVehicleNumber: d.assignedVehicleNumber || "",
      driverType: d.driverType || "PERMANENT",
      address: d.address || "",
    });
    setEditDriverOpen(true);
  };

  const handleUpdateDriver = async (e) => {
    e.preventDefault();
    if (!selectedDriver) return;
    setEditDriverSubmitting(true);
    try {
      await updateDriver(selectedDriver._id, driverForm);
      toast.success(`Driver ${selectedDriver.name} updated successfully!`);
      setEditDriverOpen(false);
      loadDriversData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update driver");
    } finally {
      setEditDriverSubmitting(false);
    }
  };

  const handleToggleDriverStatus = async (d) => {
    try {
      await toggleDriverStatus(d._id);
      toast.success(`Driver ${d.name} ${d.isActive ? "deactivated" : "reactivated"}`);
      loadDriversData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  // ================= FUEL ACTIONS =================
  const handleCreateFuelLog = async (e) => {
    e.preventDefault();
    setCreateFuelSubmitting(true);
    try {
      await createFuelLog({ ...fuelForm, branchId: activeBranch?._id || fuelForm.branchId });
      toast.success("Diesel fuel fill recorded successfully!");
      setCreateFuelOpen(false);
      loadFuelData();
      loadVehiclesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record fuel log");
    } finally {
      setCreateFuelSubmitting(false);
    }
  };

  const handleDeleteFuelLog = async (id) => {
    if (!confirm("Are you sure you want to delete this fuel record?")) return;
    try {
      await deleteFuelLog(id);
      toast.success("Fuel log deleted");
      loadFuelData();
    } catch (err) {
      toast.error("Failed to delete fuel log");
    }
  };

  // ================= MAINTENANCE ACTIONS =================
  const handleAddPart = () => {
    setMaintParts([...maintParts, { partName: "", quantity: 1, unitCost: 0 }]);
  };

  const handleRemovePart = (index) => {
    setMaintParts(maintParts.filter((_, i) => i !== index));
  };

  const handlePartChange = (index, field, value) => {
    const updated = [...maintParts];
    updated[index][field] = value;
    setMaintParts(updated);
  };

  const handleCreateMaintenance = async (e) => {
    e.preventDefault();
    setCreateMaintSubmitting(true);
    try {
      await createMaintenanceRecord({
        ...maintForm,
        branchId: activeBranch?._id || maintForm.branchId,
        partsReplaced: maintParts.filter((p) => p.partName.trim()),
      });
      toast.success("Maintenance & workshop service record logged!");
      setCreateMaintOpen(false);
      loadMaintenanceData();
      loadVehiclesData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to log maintenance");
    } finally {
      setCreateMaintSubmitting(false);
    }
  };

  const handleDeleteMaintenance = async (id) => {
    if (!confirm("Are you sure you want to delete this service record?")) return;
    try {
      await deleteMaintenanceRecord(id);
      toast.success("Maintenance record deleted");
      loadMaintenanceData();
    } catch (err) {
      toast.error("Failed to delete record");
    }
  };

  // ================= DATA TABLES COLUMNS =================

  // 1. Vehicles Columns
  const vehicleColumns = [
    {
      key: "vehicleNumber",
      label: "Truck # & Body",
      render: (r) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-slate-900 text-xs">
              {r.vehicleNumber}
            </span>
            {r.branchId?.branchCode && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                {r.branchId.branchCode}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">{r.vehicleType}</span>
        </div>
      ),
    },
    {
      key: "ownershipType",
      label: "Ownership",
      render: (r) => {
        const tone =
          r.ownershipType === "OWNED"
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : r.ownershipType === "ATTACHED"
            ? "bg-blue-50 text-blue-700 border-blue-200"
            : "bg-amber-50 text-amber-700 border-amber-200";
        return (
          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border uppercase ${tone}`}>
            {r.ownershipType}
          </span>
        );
      },
    },
    {
      key: "docHealth",
      label: "Compliance Radar",
      render: (r) => {
        const h = r.docHealth || { status: "COMPLIANT", tone: "emerald" };
        if (h.status === "EXPIRED") {
          return (
            <div className="flex flex-col">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 w-fit">
                <AlertCircle className="size-3" /> Expired Documents
              </span>
              <span className="text-[10px] text-rose-600 mt-0.5 truncate max-w-[180px]">
                {h.expiredDocs?.[0] || "Renewal Required"}
              </span>
            </div>
          );
        }
        if (h.status === "CRITICAL_7_DAYS") {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 w-fit">
              <AlertTriangle className="size-3" /> Due in &le; 7 Days
            </span>
          );
        }
        if (h.status === "EXPIRING_30_DAYS") {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 w-fit">
              <Clock className="size-3" /> Due in &le; 30 Days
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 w-fit">
            <CheckCircle2 className="size-3" /> 100% Compliant
          </span>
        );
      },
    },
    {
      key: "odometer",
      label: "Odometer & Mileage",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-800">
            {(r.currentOdometer || 0).toLocaleString()} KM
          </span>
          <span className="text-[10px] text-slate-400">
            Target: {r.benchmarkMileageKmpl || 4.0} KM/L
          </span>
        </div>
      ),
    },
    {
      key: "driver",
      label: "Pilot Driver",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-800">{r.driverName || "Unassigned"}</span>
          <span className="text-[11px] text-slate-400">{r.driverPhone || "-"}</span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Truck Status",
      render: (r) => (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border uppercase ${
          r.status === "ON_TRIP"
            ? "bg-blue-50 text-blue-700 border-blue-200"
            : r.status === "MAINTENANCE"
            ? "bg-rose-50 text-rose-700 border-rose-200"
            : "bg-emerald-50 text-emerald-700 border-emerald-200"
        }`}>
          {r.status}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleOpen360(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="Vehicle 360° & P&L"
          >
            <Eye className="size-3.5" />
          </button>
          <button
            onClick={() => {
              setSelectedChallanVehicle(r);
              setChallansOpen(true);
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
            title="Traffic E-Challan Tracker"
          >
            <ShieldAlert className="size-3.5" />
          </button>
          <button
            onClick={() => handleOpenEditVehicle(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition"
            title="Edit Vehicle & Compliance"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            onClick={() => handleToggleVehicleStatus(r)}
            className={`flex size-7 items-center justify-center rounded-lg border transition ${
              r.isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600"
                : "border-rose-200 bg-rose-50 text-rose-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600"
            }`}
            title={r.isActive ? "Deactivate Vehicle" : "Reactivate Vehicle"}
          >
            <Power className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 2. Drivers Columns
  const driverColumns = [
    {
      key: "name",
      label: "Driver Name & Mobile",
      render: (r) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-900 text-xs">{r.name}</span>
            {r.branchId?.branchCode && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                {r.branchId.branchCode}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Phone className="size-3" /> {r.phone}
          </span>
        </div>
      ),
    },
    {
      key: "licenseNumber",
      label: "Commercial License",
      render: (r) => {
        const isExpired = r.licenseExpiry && new Date(r.licenseExpiry) < new Date();
        return (
          <div className="flex flex-col text-xs">
            <span className="font-mono font-bold text-blue-700">{r.licenseNumber}</span>
            <span className={`text-[10px] font-bold ${isExpired ? "text-rose-600" : "text-slate-400"}`}>
              {isExpired ? "EXPIRED" : "Valid up to"}:{" "}
              {r.licenseExpiry ? new Date(r.licenseExpiry).toLocaleDateString() : "-"}
            </span>
          </div>
        );
      },
    },
    {
      key: "driverType",
      label: "Staff Type",
      render: (r) => (
        <span className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border uppercase bg-slate-100 text-slate-700 border-slate-200">
          {r.driverType}
        </span>
      ),
    },
    {
      key: "assignedVehicle",
      label: "Assigned Truck",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          {r.assignedVehicleNumber || "Floating Pool"}
        </span>
      ),
    },
    {
      key: "rating",
      label: "Safety & Rating",
      render: (r) => (
        <div className="flex items-center gap-1 text-xs">
          <span className="font-bold text-amber-600">★ {r.rating || 4.5}</span>
          <span className="text-slate-400 text-[10px]">({r.tripsCompleted || 0} trips)</span>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedKhataDriver(r);
              setKhataOpen(true);
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition"
            title="Driver Running Khata / Ledger"
          >
            <WalletCards className="size-3.5" />
          </button>
          <button
            onClick={() => handleOpenEditDriver(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 transition"
            title="Edit Driver Details"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            onClick={() => handleToggleDriverStatus(r)}
            className={`flex size-7 items-center justify-center rounded-lg border transition ${
              r.isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600"
                : "border-rose-200 bg-rose-50 text-rose-600 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600"
            }`}
            title={r.isActive ? "Deactivate Driver" : "Reactivate Driver"}
          >
            <Power className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 3. Fuel Columns
  const fuelColumns = [
    {
      key: "fuelDate",
      label: "Date & Slip #",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 text-xs">
            {new Date(r.fuelDate).toLocaleDateString()}
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Slip: {r.slipNumber || "N/A"}
          </span>
        </div>
      ),
    },
    {
      key: "vehicle",
      label: "Truck & Driver",
      render: (r) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-blue-700 text-xs">
              {r.vehicleNumber}
            </span>
            {r.branchId?.branchCode && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                {r.branchId.branchCode}
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">{r.driverName || "-"}</span>
        </div>
      ),
    },
    {
      key: "odometer",
      label: "Odometer & Run",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-800">
            {r.odometerReading.toLocaleString()} KM
          </span>
          {r.deltaKm > 0 && (
            <span className="text-[10px] text-slate-500">
              Run: +{r.deltaKm.toLocaleString()} KM
            </span>
          )}
        </div>
      ),
    },
    {
      key: "litres",
      label: "Litres & Rate",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-900">{r.litresFilled} L</span>
          <span className="text-[10px] text-slate-400">@ ₹{r.fuelRatePerLitre}/L</span>
        </div>
      ),
    },
    {
      key: "totalAmount",
      label: "Total ₹ & Mode",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-black text-slate-900">
            ₹{r.totalAmount.toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] text-slate-400 uppercase">{r.paymentMode}</span>
        </div>
      ),
    },
    {
      key: "mileage",
      label: "KM/Litre Mileage",
      render: (r) => {
        if (!r.isFullTank || r.mileageKmpl <= 0) {
          return <span className="text-[11px] text-slate-400">Partial fill</span>;
        }
        return (
          <div className="flex flex-col">
            <span className={`text-xs font-black ${
              r.isAbnormalMileage ? "text-rose-600" : "text-emerald-700"
            }`}>
              {r.mileageKmpl} KM/L
            </span>
            {r.isAbnormalMileage && (
              <span className="text-[10px] text-rose-600 font-bold">
                Low Mileage Alert
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedFuelForVoucher(r);
              setFuelVoucherModalOpen(true);
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300 transition"
            title="Print Petrol Pump Fuel Voucher & Slip"
          >
            <FileText className="size-3.5" />
          </button>
          {r.slipPhotoUrl && (
            <a
              href={r.slipPhotoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600"
              title="View Fuel Slip"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
          <button
            onClick={() => handleDeleteFuelLog(r._id)}
            className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            title="Delete Fuel Log"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // 4. Maintenance Columns
  const maintColumns = [
    {
      key: "serviceDate",
      label: "Date & Job #",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900 text-xs">
            {new Date(r.serviceDate).toLocaleDateString()}
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Bill: {r.billNumber || "N/A"}
          </span>
        </div>
      ),
    },
    {
      key: "vehicle",
      label: "Truck #",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-bold text-slate-900 text-xs">
            {r.vehicleNumber}
          </span>
          {r.branchId?.branchCode && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {r.branchId.branchCode}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "serviceType",
      label: "Service Type",
      render: (r) => (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold border uppercase ${
          r.serviceType === "SCHEDULED_SERVICE" || r.serviceType === "ENGINE_OIL_CHANGE"
            ? "bg-blue-50 text-blue-700 border-blue-200"
            : r.serviceType === "BREAKDOWN_REPAIR"
            ? "bg-rose-50 text-rose-700 border-rose-200"
            : "bg-amber-50 text-amber-700 border-amber-200"
        }`}>
          {r.serviceType.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "workshop",
      label: "Workshop & Odo",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-800">{r.workshopName || "In-House"}</span>
          <span className="text-[10px] text-slate-400">
            At {r.odometerReading.toLocaleString()} KM
          </span>
        </div>
      ),
    },
    {
      key: "workDescription",
      label: "Work Performed",
      render: (r) => (
        <p className="text-xs text-slate-700 line-clamp-1 max-w-xs" title={r.workDescription}>
          {r.workDescription}
        </p>
      ),
    },
    {
      key: "totalBillAmount",
      label: "Total Bill ₹",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-black text-slate-900">
            ₹{r.totalBillAmount.toLocaleString("en-IN")}
          </span>
          <span className="text-[10px] text-slate-400">
            Parts: ₹{r.partsCost} | Labor: ₹{r.laborCost}
          </span>
        </div>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setSelectedMaintForJobCard(r);
              setJobCardModalOpen(true);
            }}
            className="flex size-7 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:border-indigo-300 transition"
            title="Print Official Workshop Job Card & Service Sheet"
          >
            <FileText className="size-3.5" />
          </button>
          {r.billPhotoUrl && (
            <a
              href={r.billPhotoUrl}
              target="_blank"
              rel="noreferrer"
              className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600"
              title="View Invoice Scan"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}
          <button
            onClick={() => handleDeleteMaintenance(r._id)}
            className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            title="Delete Record"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Fleet Intelligence & Operations"
        description={`Active Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • Comprehensive asset management: trucks, drivers, document compliance radar, fuel tracking, and preventive maintenance.`}
      />

      {activeBranch && (
        <div className="flex items-center gap-2 rounded-xl bg-blue-50/80 px-3.5 py-1.5 text-xs font-semibold text-blue-800 border border-blue-200/80 shadow-xs">
          <MapPin className="size-3.5 text-blue-600 shrink-0" />
          <span>Active Hub Context: <strong>[{activeBranch.branchCode}] {activeBranch.name}</strong></span>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 1: FLEET TRUCKS & VEHICLES */}
      {/* ========================================================= */}
      {activeTab === "vehicles" && (
        <div className="space-y-4">
          {/* KPI Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Fleet
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <Truck className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 mt-2">{totalVehiclesCount || vehicles.length}</div>
              <span className="text-[11px] text-slate-400">Total registered trucks</span>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Company Owned
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Building className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-900 mt-2">
                {vehicles.filter((v) => v.ownershipType === "OWNED").length}
              </div>
              <span className="text-[11px] text-emerald-700">Primary company assets</span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                  Market / Attached
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Truck className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-900 mt-2">
                {vehicles.filter((v) => v.ownershipType !== "OWNED").length}
              </div>
              <span className="text-[11px] text-amber-700">Vendor & hired trucks</span>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
                  On Highway
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Gauge className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-blue-900 mt-2">
                {vehicles.filter((v) => v.status === "ON_TRIP").length}
              </div>
              <span className="text-[11px] text-blue-700">Active trip transit</span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by truck #, driver, or RC..."
                  value={vehicleSearch}
                  onChange={(e) => setVehicleSearch(e.target.value)}
                  className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
                />
              </div>

              <select
                value={ownershipFilter}
                onChange={(e) => setOwnershipFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Ownership Types</option>
                <option value="OWNED">Company Owned</option>
                <option value="ATTACHED">Attached Fleet</option>
                <option value="MARKET">Market Hired Truck</option>
              </select>

              <select
                value={complianceFilter}
                onChange={(e) => setComplianceFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Compliance States</option>
                <option value="COMPLIANT">100% Compliant</option>
                <option value="EXPIRING_30_DAYS">Expiring in 30 Days</option>
                <option value="CRITICAL_7_DAYS">Critical (7 Days)</option>
                <option value="EXPIRED">Expired Documents</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInactiveVehicles}
                  onChange={(e) => setIncludeInactiveVehicles(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show Deactivated</span>
              </label>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={() => setShowFleetRadarMap(!showFleetRadarMap)}
                className={`rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  showFleetRadarMap
                    ? "bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-sm"
                }`}
                title="Toggle Live Fleet Highway Radar Map"
              >
                <Radio className={`size-3.5 ${showFleetRadarMap ? "text-emerald-600 animate-pulse" : "text-slate-500"}`} />
                {showFleetRadarMap ? "Hide Radar Map" : "Live Highway Radar"}
              </Button>

              <Button
                variant="outline"
                onClick={handleExportVehicles}
                className="rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center gap-1.5"
                title="Export all vehicles as CSV"
              >
                <Download className="size-3.5 text-slate-500" /> Export CSV
              </Button>
              <Button
                variant="outline"
                onClick={() => setImportVehiclesOpen(true)}
                className="rounded-xl border-orange-200 bg-orange-50/50 text-xs font-bold text-orange-700 hover:bg-orange-100/60 shadow-sm flex items-center gap-1.5"
                title="Bulk import fleet trucks from CSV"
              >
                <FileSpreadsheet className="size-3.5 text-orange-600" /> Import CSV
              </Button>
              <Button
                onClick={() => setCreateVehicleOpen(true)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2 shrink-0"
              >
                <Plus className="size-4" /> Add Vehicle to Fleet
              </Button>
            </div>
          </div>

          {/* Live Fleet Highway Radar Map */}
          {showFleetRadarMap && (
            <div className="mb-6">
              <HighwayRadarMap
                branchId={activeBranch?._id}
                activeBranchName={activeBranch?.name}
              />
            </div>
          )}

          {/* Table */}
          <DataTable
            columns={vehicleColumns}
            rows={vehicles}
            loading={vehiclesLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Truck className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No vehicles registered in fleet yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Register company-owned, attached, or market trucks to start dispatching trips.</p>
                </div>
                <Button
                  onClick={() => setCreateVehicleOpen(true)}
                  className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Add Vehicle to Fleet
                </Button>
              </div>
            }
          />
        </div>
      )}



      {/* ========================================================= */}
      {/* TAB 2: DOCUMENT COMPLIANCE RADAR */}
      {/* ========================================================= */}
      {activeTab === "compliance" && (
        <div className="space-y-6">
          {/* Radar KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
                Expired Documents
              </span>
              <p className="mt-2 text-3xl font-black text-rose-600">
                {complianceData.stats.expiredCount}
              </p>
              <p className="mt-1 text-xs text-rose-700 font-medium">Blocks invalid trip dispatch</p>
            </div>

            <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-orange-800">
                Critical (&le; 7 Days)
              </span>
              <p className="mt-2 text-3xl font-black text-orange-600">
                {complianceData.stats.critical7DaysCount}
              </p>
              <p className="mt-1 text-xs text-orange-700 font-medium">Immediate renewal urgent</p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Expiring (&le; 30 Days)
              </span>
              <p className="mt-2 text-3xl font-black text-amber-600">
                {complianceData.stats.expiring30DaysCount}
              </p>
              <p className="mt-1 text-xs text-amber-700 font-medium">Schedule RTO & insurance renewal</p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                100% Compliant Fleet
              </span>
              <p className="mt-2 text-3xl font-black text-emerald-600">
                {complianceData.stats.compliantCount}
              </p>
              <p className="mt-1 text-xs text-emerald-700 font-medium">All certificates valid</p>
            </div>
          </div>

          {/* Expired Action List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <AlertCircle className="size-4 text-rose-600" />
                Vehicles Requiring Immediate Renewal
              </h3>
              <span className="text-xs font-bold text-slate-400">
                {complianceData.expiredList.length} Vehicles Affected
              </span>
            </div>

            {complianceData.expiredList.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="size-8 text-emerald-500 mx-auto" />
                <p className="font-bold text-slate-800 text-sm mt-2">Zero Expired Documents</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  All active trucks have valid Fitness, Permits, Insurance, and PUC certificates.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {complianceData.expiredList.map((item) => (
                  <div
                    key={item._id}
                    className="p-4 rounded-xl border border-rose-200 bg-rose-50/30 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-mono font-black text-sm text-slate-900">
                        {item.vehicleNumber}
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">Driver: {item.driverName || "Unassigned"}</p>
                      <ul className="mt-2 space-y-1">
                        {item.issues?.map((issue, idx) => (
                          <li key={idx} className="text-xs text-rose-700 font-bold flex items-center gap-1.5">
                            <span className="size-1.5 rounded-full bg-rose-600" />
                            {issue}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        const target = vehicles.find((v) => v._id === item._id);
                        if (target) handleOpenEditVehicle(target);
                      }}
                      className="rounded-lg bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 shrink-0"
                    >
                      Renew
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}



      {/* ========================================================= */}
      {/* TAB 3: COMMERCIAL DRIVERS */}
      {/* ========================================================= */}
      {activeTab === "drivers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by driver name, phone, or license..."
                  value={driverSearch}
                  onChange={(e) => setDriverSearch(e.target.value)}
                  className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
                />
              </div>

              <select
                value={driverTypeFilter}
                onChange={(e) => setDriverTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Driver Types</option>
                <option value="PERMANENT">Permanent Staff</option>
                <option value="CONTRACT">Contract Staff</option>
                <option value="MARKET">Market / Trip-Based</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInactiveDrivers}
                  onChange={(e) => setIncludeInactiveDrivers(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show Deactivated Drivers</span>
              </label>
            </div>

            <Button
              onClick={() => setCreateDriverOpen(true)}
              className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2 shrink-0"
            >
              <Plus className="size-4" /> Add Commercial Driver
            </Button>
          </div>

          <DataTable
            columns={driverColumns}
            rows={drivers}
            loading={driversLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <User className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No commercial drivers registered yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Add drivers with valid commercial licenses to assign to trips.</p>
                </div>
                <Button
                  onClick={() => setCreateDriverOpen(true)}
                  className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Add Commercial Driver
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB: DRIVER MONTHLY SALARY & INCENTIVE PAYROLL */}
      {/* ========================================================= */}
      {hasPayroll && activeTab === "payroll" && (
        <FleetDriverPayrollTab />
      )}

      {/* ========================================================= */}
      {/* TAB 4: FUEL LOGS & MILEAGE */}
      {/* ========================================================= */}
      {hasFuel && activeTab === "fuel" && (
        <div className="space-y-4">
          {/* Fuel KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Diesel Filled
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {fuelStats.totalLitres.toLocaleString()} L
              </div>
              <span className="text-[11px] text-slate-400">Total volume across fleet</span>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                Total Fuel Expense
              </span>
              <div className="text-2xl font-black text-emerald-900 mt-2">
                ₹{fuelStats.totalAmount.toLocaleString("en-IN")}
              </div>
              <span className="text-[11px] text-emerald-700">Diesel cost logged</span>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
                Fleet Avg Mileage
              </span>
              <div className="text-2xl font-black text-blue-900 mt-2">
                {fuelStats.avgMileage} KM/L
              </div>
              <span className="text-[11px] text-blue-700">Calculated on full-tank fills</span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                Avg Diesel Rate
              </span>
              <div className="text-2xl font-black text-amber-900 mt-2">
                ₹{fuelStats.avgRate}/L
              </div>
              <span className="text-[11px] text-amber-700">Pump weighted average</span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <select
                value={fuelVehicleFilter}
                onChange={(e) => setFuelVehicleFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="">All Vehicles</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.vehicleNumber} ({v.vehicleType})
                  </option>
                ))}
              </select>
            </div>

            <Button
              onClick={() => {
                setFuelForm({
                  ...fuelForm,
                  vehicleId: vehicles[0]?._id || "",
                  driverName: vehicles[0]?.driverName || "",
                });
                setCreateFuelOpen(true);
              }}
              className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm flex items-center gap-2 shrink-0"
            >
              <Plus className="size-4" /> Log Fuel Fill
            </Button>
          </div>

          {/* DataTable */}
          <DataTable
            columns={fuelColumns}
            rows={fuelLogs}
            loading={fuelLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <Fuel className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No diesel fuel logs recorded yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Log petrol pump fills, odometer readings, and track fleet mileage performance.</p>
                </div>
                <Button
                  onClick={() => setCreateFuelOpen(true)}
                  className="mt-2 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" /> Log Fuel Fill
                </Button>
              </div>
            }
          />
        </div>
      )}



      {/* ========================================================= */}
      {/* TAB 5: PREVENTIVE MAINTENANCE */}
      {/* ========================================================= */}
      {hasMaintenance && activeTab === "maintenance" && (
        <div className="space-y-4">
          {/* Maintenance KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Total Maintenance
              </span>
              <div className="text-2xl font-black text-slate-900 mt-2">
                ₹{maintenanceStats.totalExpense.toLocaleString("en-IN")}
              </div>
              <span className="text-[11px] text-slate-400">Total garage billings</span>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
                Scheduled Services
              </span>
              <div className="text-2xl font-black text-blue-900 mt-2">
                {maintenanceStats.scheduledCount}
              </div>
              <span className="text-[11px] text-blue-700">Oil change & greasing</span>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                Breakdown Repairs
              </span>
              <div className="text-2xl font-black text-rose-600 mt-2">
                {maintenanceStats.breakdownCount}
              </div>
              <span className="text-[11px] text-rose-700">Roadside emergency jobs</span>
            </div>

            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm">
              <span className="text-xs font-bold text-indigo-800 uppercase tracking-wider">
                Parts vs Labor
              </span>
              <div className="text-2xl font-black text-indigo-900 mt-2">
                ₹{maintenanceStats.totalPartsCost.toLocaleString("en-IN")}
              </div>
              <span className="text-[11px] text-indigo-700">
                Labor: ₹{maintenanceStats.totalLaborCost.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <select
                value={maintVehicleFilter}
                onChange={(e) => setMaintVehicleFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="">All Vehicles</option>
                {vehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.vehicleNumber} ({v.vehicleType})
                  </option>
                ))}
              </select>

              <select
                value={maintTypeFilter}
                onChange={(e) => setMaintTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Service Types</option>
                <option value="SCHEDULED_SERVICE">Scheduled Service</option>
                <option value="ENGINE_OIL_CHANGE">Engine Oil Change</option>
                <option value="BREAKDOWN_REPAIR">Breakdown Repair</option>
                <option value="TIRE_REPLACEMENT">Tire Replacement</option>
                <option value="BRAKE_OVERHAUL">Brake Overhaul</option>
                <option value="ROUTINE_INSPECTION">Routine Inspection</option>
              </select>
            </div>

            <Button
              onClick={() => {
                setMaintForm({
                  ...maintForm,
                  vehicleId: vehicles[0]?._id || "",
                });
                setCreateMaintOpen(true);
              }}
              className="rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 shadow-sm flex items-center gap-2 shrink-0"
            >
              <Plus className="size-4" /> Log Service & Repairs
            </Button>
          </div>

          {/* DataTable */}
          <DataTable
            columns={maintColumns}
            rows={maintenanceRecords}
            loading={maintenanceLoading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <Wrench className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No maintenance records logged yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Track workshop job sheets, parts replaced, and preventive engine oil schedules.</p>
                </div>
                <Button
                  onClick={() => setCreateMaintOpen(true)}
                  className="mt-2 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 shadow-md shadow-indigo-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" /> Log Service & Repairs
                </Button>
              </div>
            }
          />
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 6: TIRE LIFECYCLE (360°) & CHASSIS MAPPING */}
      {/* ========================================================= */}
      {hasTires && activeTab === "tires" && (
        <FleetTiresTab activeBranch={activeBranch} vehicles={vehicles} />
      )}

      {/* ========================================================= */}
      {/* TAB 7: WORKSHOP SPARE PARTS INVENTORY */}
      {/* ========================================================= */}
      {hasInventory && activeTab === "inventory" && (
        <FleetInventoryTab activeBranch={activeBranch} vehicles={vehicles} />
      )}

      {/* ========================================================= */}
      {/* MODAL: CREATE VEHICLE (Spacious max-w-5xl) */}
      {/* ========================================================= */}
      <Dialog open={createVehicleOpen} onOpenChange={setCreateVehicleOpen}>
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Truck className="size-6 text-blue-600" />
              Register New Vehicle with Compliance Records
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateVehicle} className="space-y-6 mt-4">
            {/* Step 1: Specs */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1. Vehicle Identity & Technical Specifications
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Vehicle Number *</Label>
                  <div className="flex gap-1.5">
                    <Input
                      required
                      placeholder="e.g. RJ14GC5521"
                      value={vehicleForm.vehicleNumber}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          vehicleNumber: e.target.value.toUpperCase().replace(/[\s-]/g, ""),
                        })
                      }
                      className="uppercase font-mono font-bold flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={verifyingRc || (vehicleForm.vehicleNumber || "").length < 8}
                      onClick={handleVerifyVehicleRc}
                      className="border-slate-200 text-xs font-bold shrink-0"
                    >
                      {verifyingRc ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <>
                          <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                          Verify RC
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Body Type</Label>
                  <select
                    value={vehicleForm.bodyType}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, bodyType: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                  >
                    <option value="CONTAINER_32FT_MXL">32 Ft Container Multi-Axle</option>
                    <option value="CONTAINER_32FT_SXL">32 Ft Container Single-Axle</option>
                    <option value="OPEN_BODY">Open Body Truck</option>
                    <option value="TRAILER_40FT">40 Ft High Bed Trailer</option>
                    <option value="FLATBED">Flatbed Carrier</option>
                    <option value="TANKER">Liquid Tanker</option>
                    <option value="LCV_PICKUP">LCV / Tata Ace Pickup</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Ownership Type</Label>
                  <select
                    value={vehicleForm.ownershipType}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, ownershipType: e.target.value })}
                    className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                  >
                    <option value="OWNED">Company Owned Asset</option>
                    <option value="ATTACHED">Attached Fleet Vehicle</option>
                    <option value="MARKET">Market Hired Truck</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Payload Capacity (Kg)</Label>
                  <Input
                    type="number"
                    value={vehicleForm.payloadCapacityKg}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, payloadCapacityKg: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Gross Weight (GVW Kg)</Label>
                  <Input
                    type="number"
                    value={vehicleForm.grossVehicleWeightKg}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, grossVehicleWeightKg: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">RC Number</Label>
                  <Input
                    placeholder="Registration Certificate #"
                    value={vehicleForm.rcNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, rcNumber: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Current Odometer (KM)</Label>
                  <Input
                    type="number"
                    value={vehicleForm.currentOdometer}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, currentOdometer: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Benchmark KM/L</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={vehicleForm.benchmarkMileageKmpl}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, benchmarkMileageKmpl: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Document Compliance Radar */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" />
                2. Legal Compliance Documents & Expiry Dates
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Fitness */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">Fitness Certificate</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Expiry Date</Label>
                    <Input
                      type="date"
                      value={vehicleForm.fitnessExpiry}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, fitnessExpiry: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Certificate #</Label>
                    <Input
                      placeholder="Cert #"
                      value={vehicleForm.fitnessCertNumber}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, fitnessCertNumber: e.target.value })}
                    />
                  </div>
                  <div className="pt-1">
                    <label className="text-[11px] font-bold text-blue-600 cursor-pointer flex items-center gap-1">
                      <Upload className="size-3" /> Upload Scan
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setVehicleForm((p) => ({ ...p, fitnessDocUrl: url })))}
                      />
                    </label>
                    {vehicleForm.fitnessDocUrl && <span className="text-[10px] text-emerald-600 font-bold block mt-1">✓ Attached</span>}
                  </div>
                </div>

                {/* National Permit */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">National / State Permit</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Expiry Date</Label>
                    <Input
                      type="date"
                      value={vehicleForm.nationalPermitExpiry}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, nationalPermitExpiry: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Permit #</Label>
                    <Input
                      placeholder="NP #"
                      value={vehicleForm.permitNumber}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, permitNumber: e.target.value })}
                    />
                  </div>
                  <div className="pt-1">
                    <label className="text-[11px] font-bold text-blue-600 cursor-pointer flex items-center gap-1">
                      <Upload className="size-3" /> Upload Scan
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setVehicleForm((p) => ({ ...p, permitDocUrl: url })))}
                      />
                    </label>
                    {vehicleForm.permitDocUrl && <span className="text-[10px] text-emerald-600 font-bold block mt-1">✓ Attached</span>}
                  </div>
                </div>

                {/* Insurance Policy */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">Insurance Policy</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Expiry Date</Label>
                    <Input
                      type="date"
                      value={vehicleForm.insuranceExpiry}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Policy # & Insurer</Label>
                    <Input
                      placeholder="e.g. New India - 310200..."
                      value={vehicleForm.insurancePolicyNumber}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, insurancePolicyNumber: e.target.value })}
                    />
                  </div>
                  <div className="pt-1">
                    <label className="text-[11px] font-bold text-blue-600 cursor-pointer flex items-center gap-1">
                      <Upload className="size-3" /> Upload Scan
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setVehicleForm((p) => ({ ...p, insuranceDocUrl: url })))}
                      />
                    </label>
                    {vehicleForm.insuranceDocUrl && <span className="text-[10px] text-emerald-600 font-bold block mt-1">✓ Attached</span>}
                  </div>
                </div>

                {/* Road Tax */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">Road Tax Validity</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Valid Upto</Label>
                    <Input
                      type="date"
                      value={vehicleForm.roadTaxExpiry}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, roadTaxExpiry: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Token Number</Label>
                    <Input
                      placeholder="Tax Token #"
                      value={vehicleForm.roadTaxTokenNumber}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, roadTaxTokenNumber: e.target.value })}
                    />
                  </div>
                </div>

                {/* PUC Certificate */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">PUC (Pollution Certificate)</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Expiry Date</Label>
                    <Input
                      type="date"
                      value={vehicleForm.pucExpiry}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, pucExpiry: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">PUC Number</Label>
                    <Input
                      placeholder="PUC #"
                      value={vehicleForm.pucCertNumber}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, pucCertNumber: e.target.value })}
                    />
                  </div>
                </div>

                {/* Driver Assignment */}
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-800">Pilot Driver Allocation</span>
                  <div>
                    <Label className="text-[11px] text-slate-500">Driver Name</Label>
                    <Input
                      placeholder="Full Name"
                      value={vehicleForm.driverName}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, driverName: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500">Contact Number</Label>
                    <Input
                      placeholder="Mobile Phone"
                      value={vehicleForm.driverPhone}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, driverPhone: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateVehicleOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createVehicleSubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20"
              >
                {createVehicleSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save & Register Truck"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL: EDIT VEHICLE & COMPLIANCE */}
      {/* ========================================================= */}
      <Dialog open={editVehicleOpen} onOpenChange={setEditVehicleOpen}>
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Update Vehicle & Renew Compliance: {selectedVehicle?.vehicleNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateVehicle} className="space-y-6 mt-4">
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Payload (Kg)</Label>
                  <Input
                    type="number"
                    value={vehicleForm.payloadCapacityKg}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, payloadCapacityKg: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Current Odometer (KM)</Label>
                  <Input
                    type="number"
                    value={vehicleForm.currentOdometer}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, currentOdometer: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Driver Name</Label>
                  <Input
                    value={vehicleForm.driverName}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverName: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Driver Phone</Label>
                  <Input
                    value={vehicleForm.driverPhone}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, driverPhone: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Document Expiry & Renewals
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <Label className="text-xs font-bold text-slate-800">Fitness Expiry</Label>
                  <Input
                    type="date"
                    value={vehicleForm.fitnessExpiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, fitnessExpiry: e.target.value })}
                  />
                  <Input
                    placeholder="Cert #"
                    value={vehicleForm.fitnessCertNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, fitnessCertNumber: e.target.value })}
                  />
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <Label className="text-xs font-bold text-slate-800">Permit Expiry</Label>
                  <Input
                    type="date"
                    value={vehicleForm.nationalPermitExpiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, nationalPermitExpiry: e.target.value })}
                  />
                  <Input
                    placeholder="Permit #"
                    value={vehicleForm.permitNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, permitNumber: e.target.value })}
                  />
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
                  <Label className="text-xs font-bold text-slate-800">Insurance Expiry</Label>
                  <Input
                    type="date"
                    value={vehicleForm.insuranceExpiry}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                  />
                  <Input
                    placeholder="Policy #"
                    value={vehicleForm.insurancePolicyNumber}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, insurancePolicyNumber: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditVehicleOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={editVehicleSubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20"
              >
                {editVehicleSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save Changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL: VEHICLE 360° DRAWER & P&L REPORT */}
      {/* ========================================================= */}
      <Dialog
        open={view360Open}
        onOpenChange={(open) => {
          setView360Open(open);
          if (!open) clearUrlQueryParams(["viewId"]);
        }}
      >
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          {view360Vehicle && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-2xl font-black font-mono text-slate-900">
                      {view360Vehicle.vehicleNumber}
                    </h3>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                      {view360Vehicle.ownershipType}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                      {view360Vehicle.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {view360Vehicle.vehicleType} • Capacity: {view360Vehicle.payloadCapacityKg} Kg • Current Odometer:{" "}
                    {(view360Vehicle.currentOdometer || 0).toLocaleString()} KM
                  </p>
                </div>
              </div>

              {/* Sub-Tabs Navigation */}
              <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                <button
                  onClick={() => setView360Tab("overview")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    view360Tab === "overview" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Overview & Specs
                </button>
                <button
                  onClick={() => setView360Tab("pnl")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    view360Tab === "pnl" ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Financial P&L
                </button>
                <button
                  onClick={() => setView360Tab("compliance")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    view360Tab === "compliance" ? "bg-rose-600 text-white" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Compliance Certificates
                </button>
              </div>

              {/* Sub-Tab 1: Overview */}
              {view360Tab === "overview" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">Registration</span>
                    <p className="text-xs font-bold text-slate-800">RC: {view360Vehicle.rcNumber || "N/A"}</p>
                    <p className="text-xs text-slate-600">Engine: {view360Vehicle.engineNumber || "N/A"}</p>
                    <p className="text-xs text-slate-600">Chassis: {view360Vehicle.chassisNumber || "N/A"}</p>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">Weight & Fuel</span>
                    <p className="text-xs text-slate-800">Gross Weight: {view360Vehicle.grossVehicleWeightKg || 25000} Kg</p>
                    <p className="text-xs text-slate-600">Tare Weight: {view360Vehicle.tareWeightKg || 10000} Kg</p>
                    <p className="text-xs text-slate-600">Target Mileage: {view360Vehicle.benchmarkMileageKmpl || 4.0} KM/L</p>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase">Assigned Driver</span>
                    <p className="text-xs font-bold text-slate-800">{view360Vehicle.driverName || "No assigned pilot"}</p>
                    <p className="text-xs text-slate-600">Phone: {view360Vehicle.driverPhone || "N/A"}</p>
                  </div>
                </div>
              )}

              {/* Sub-Tab 2: Financial P&L */}
              {view360Tab === "pnl" && (
                <div className="space-y-4">
                  {loading360 ? (
                    <div className="p-12 text-center">
                      <Loader2 className="size-8 animate-spin mx-auto text-blue-600" />
                      <p className="text-xs text-slate-500 mt-2">Computing vehicle P&L from trips, fuel, and repairs...</p>
                    </div>
                  ) : view360Pnl ? (
                    <div className="space-y-4">
                      {/* P&L Cards */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200">
                          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">Total Revenue</span>
                          <p className="text-2xl font-black text-blue-900 mt-1">
                            ₹{view360Pnl.totalRevenue.toLocaleString("en-IN")}
                          </p>
                          <span className="text-[11px] text-blue-600">From completed trips</span>
                        </div>

                        <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200">
                          <span className="text-xs font-bold uppercase tracking-wider text-rose-700">Operating Expenses</span>
                          <p className="text-2xl font-black text-rose-900 mt-1">
                            ₹{view360Pnl.expenses.totalExpenses.toLocaleString("en-IN")}
                          </p>
                          <span className="text-[11px] text-rose-600">Fuel, Tolls & Maintenance</span>
                        </div>

                        <div className={`p-4 rounded-2xl border ${
                          view360Pnl.netProfit >= 0
                            ? "bg-emerald-50/50 border-emerald-200 text-emerald-900"
                            : "bg-rose-50/50 border-rose-200 text-rose-900"
                        }`}>
                          <span className="text-xs font-bold uppercase tracking-wider">Net Operating Profit</span>
                          <p className="text-2xl font-black mt-1">
                            ₹{view360Pnl.netProfit.toLocaleString("en-IN")}
                          </p>
                          <span className="text-[11px] font-bold">
                            Margin: {view360Pnl.profitMarginPercent}%
                          </span>
                        </div>
                      </div>

                      {/* Expenses Breakdown */}
                      <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          Expense Breakdown
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-slate-500">Diesel Fuel</span>
                            <p className="font-bold text-slate-900 mt-1">₹{view360Pnl.expenses.fuel.toLocaleString()}</p>
                            <span className="text-[10px] text-slate-400">{view360Pnl.expenses.fuelLitres} L</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-slate-500">Driver Advances</span>
                            <p className="font-bold text-slate-900 mt-1">₹{view360Pnl.expenses.driverAdvance.toLocaleString()}</p>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-slate-500">Highway Tolls</span>
                            <p className="font-bold text-slate-900 mt-1">₹{view360Pnl.expenses.tolls.toLocaleString()}</p>
                          </div>
                          <div className="p-3 bg-white rounded-xl border border-slate-200">
                            <span className="text-slate-500">Repairs & Workshop</span>
                            <p className="font-bold text-slate-900 mt-1">₹{view360Pnl.expenses.maintenance.toLocaleString()}</p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                          <span>
                            Total KMs Run: <strong className="text-slate-900">{view360Pnl.operationalMetrics.totalKmRun} KM</strong>
                          </span>
                          <span>
                            Revenue/KM: <strong className="text-blue-700">₹{view360Pnl.operationalMetrics.revenuePerKm}</strong>
                          </span>
                          <span>
                            Cost/KM: <strong className="text-rose-700">₹{view360Pnl.operationalMetrics.costPerKm}</strong>
                          </span>
                          <span>
                            Profit/KM: <strong className="text-emerald-700">₹{view360Pnl.operationalMetrics.profitPerKm}</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Sub-Tab 3: Compliance */}
              {view360Tab === "compliance" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-700">Fitness Certificate</span>
                    <p className="text-slate-500 mt-0.5">
                      Expiry: {view360Vehicle.fitnessExpiry ? new Date(view360Vehicle.fitnessExpiry).toLocaleDateString() : "Not Recorded"}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-700">National Permit</span>
                    <p className="text-slate-500 mt-0.5">
                      Expiry: {view360Vehicle.nationalPermitExpiry ? new Date(view360Vehicle.nationalPermitExpiry).toLocaleDateString() : "Not Recorded"}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-700">Insurance Policy</span>
                    <p className="text-slate-500 mt-0.5">
                      Expiry: {view360Vehicle.insuranceExpiry ? new Date(view360Vehicle.insuranceExpiry).toLocaleDateString() : "Not Recorded"}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="font-bold text-slate-700">PUC Certificate</span>
                    <p className="text-slate-500 mt-0.5">
                      Expiry: {view360Vehicle.pucExpiry ? new Date(view360Vehicle.pucExpiry).toLocaleDateString() : "Not Recorded"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL: CREATE DRIVER */}
      {/* ========================================================= */}
      <Dialog open={createDriverOpen} onOpenChange={setCreateDriverOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <User className="size-6 text-blue-600" />
              Register Commercial Driver with License Verification
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateDriver} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Driver Full Name *</Label>
                <Input
                  required
                  placeholder="e.g. Ramesh Singh"
                  value={driverForm.name}
                  onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Mobile Phone *</Label>
                <Input
                  required
                  placeholder="e.g. 9829012345"
                  value={driverForm.phone}
                  onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Staff Type</Label>
                <select
                  value={driverForm.driverType}
                  onChange={(e) => setDriverForm({ ...driverForm, driverType: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="PERMANENT">Permanent Staff</option>
                  <option value="CONTRACT">Contract Staff</option>
                  <option value="MARKET">Market / Trip-Based</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <Label className="text-xs font-bold text-slate-700">Commercial DL Number *</Label>
                <div className="flex gap-1.5">
                  <Input
                    required
                    placeholder="e.g. RJ1420190001234"
                    value={driverForm.licenseNumber}
                    onChange={(e) =>
                      setDriverForm({
                        ...driverForm,
                        licenseNumber: e.target.value.toUpperCase().replace(/[\s-]/g, ""),
                      })
                    }
                    className="uppercase font-mono font-bold flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingDl || (driverForm.licenseNumber || "").length < 13}
                    onClick={handleVerifyDriverLicense}
                    className="border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingDl ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify DL
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Driver DOB (For Live Verify)</Label>
                <Input
                  type="date"
                  value={driverForm.dob}
                  onChange={(e) => setDriverForm({ ...driverForm, dob: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">License Expiry Date *</Label>
                <Input
                  type="date"
                  required
                  value={driverForm.licenseExpiry}
                  onChange={(e) => setDriverForm({ ...driverForm, licenseExpiry: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <Label className="text-xs font-bold text-slate-700">DL Class</Label>
                <select
                  value={driverForm.licenseClass}
                  onChange={(e) => setDriverForm({ ...driverForm, licenseClass: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="HGMV">HGMV (Heavy Goods Motor Vehicle)</option>
                  <option value="HMV">HMV (Heavy Motor Vehicle)</option>
                  <option value="TRANS">TRANS (Transport Vehicle)</option>
                  <option value="LMV">LMV (Light Motor Vehicle)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Aadhaar Number</Label>
                <Input
                  placeholder="12-digit UID"
                  value={driverForm.aadhaarNumber}
                  onChange={(e) => setDriverForm({ ...driverForm, aadhaarNumber: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Blood Group</Label>
                <select
                  value={driverForm.bloodGroup}
                  onChange={(e) => setDriverForm({ ...driverForm, bloodGroup: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="UNKNOWN">Unknown</option>
                  <option value="A+">A+</option>
                  <option value="B+">B+</option>
                  <option value="O+">O+</option>
                  <option value="AB+">AB+</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Assigned Truck #</Label>
                <Input
                  placeholder="e.g. RJ14GC5521"
                  value={driverForm.assignedVehicleNumber}
                  onChange={(e) => setDriverForm({ ...driverForm, assignedVehicleNumber: e.target.value })}
                  className="uppercase font-mono"
                />
              </div>
            </div>

            {/* Document Scans Upload */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] font-bold text-slate-600 block mb-1">Commercial Driver License Scan</Label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-sm">
                    <Upload className="size-3.5 text-blue-600" />
                    <span>Upload License</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setDriverForm((p) => ({ ...p, licenseDocUrl: url })))}
                    />
                  </label>
                  {driverForm.licenseDocUrl && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" /> Attached
                    </span>
                  )}
                </div>
              </div>

              <div>
                <Label className="text-[11px] font-bold text-slate-600 block mb-1">Aadhaar Card Scan</Label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shadow-sm">
                    <Upload className="size-3.5 text-blue-600" />
                    <span>Upload Aadhaar</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setDriverForm((p) => ({ ...p, aadhaarDocUrl: url })))}
                    />
                  </label>
                  {driverForm.aadhaarDocUrl && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" /> Attached
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDriverOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createDriverSubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20"
              >
                {createDriverSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save Driver"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL: LOG FUEL FILL */}
      {/* ========================================================= */}
      <Dialog open={createFuelOpen} onOpenChange={setCreateFuelOpen}>
        <DialogContent className="w-[96vw] max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Fuel className="size-6 text-emerald-600" />
              Record Diesel Fuel Fill & Mileage Slip
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateFuelLog} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Vehicle *</Label>
                <select
                  required
                  value={fuelForm.vehicleId}
                  onChange={(e) => {
                    const sel = vehicles.find((v) => v._id === e.target.value);
                    setFuelForm({
                      ...fuelForm,
                      vehicleId: e.target.value,
                      driverName: sel?.driverName || "",
                      odometerReading: sel?.currentOdometer || 0,
                    });
                  }}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="">-- Choose Truck --</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.vehicleNumber} ({v.ownershipType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Fuel Date</Label>
                <Input
                  type="date"
                  value={fuelForm.fuelDate}
                  onChange={(e) => setFuelForm({ ...fuelForm, fuelDate: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Odometer Reading (KM) *</Label>
                <Input
                  type="number"
                  required
                  value={fuelForm.odometerReading}
                  onChange={(e) => setFuelForm({ ...fuelForm, odometerReading: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Litres Filled *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={fuelForm.litresFilled}
                  onChange={(e) => setFuelForm({ ...fuelForm, litresFilled: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Rate per Litre (₹) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={fuelForm.fuelRatePerLitre}
                  onChange={(e) => setFuelForm({ ...fuelForm, fuelRatePerLitre: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Total Fuel Amount (₹)</Label>
                <div className="h-9 rounded-md border border-slate-200 bg-slate-100 px-3 flex items-center font-black text-slate-900 text-sm">
                  ₹{Math.round((Number(fuelForm.litresFilled) || 0) * (Number(fuelForm.fuelRatePerLitre) || 0)).toLocaleString("en-IN")}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Petrol Pump / Station</Label>
                <Input
                  placeholder="e.g. HPCL Shambhu Border"
                  value={fuelForm.fuelStationName}
                  onChange={(e) => setFuelForm({ ...fuelForm, fuelStationName: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Payment Mode</Label>
                <select
                  value={fuelForm.paymentMode}
                  onChange={(e) => setFuelForm({ ...fuelForm, paymentMode: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="PETRO_CARD">Petro Card (HPCL / IOCL)</option>
                  <option value="CREDIT_PUMP">Credit Pump Khata</option>
                  <option value="CASH">Driver Cash</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="FASTAG_WALLET">FASTag Fuel Wallet</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Slip Number</Label>
                <Input
                  placeholder="Invoice / Slip #"
                  value={fuelForm.slipNumber}
                  onChange={(e) => setFuelForm({ ...fuelForm, slipNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fuelForm.isFullTank}
                  onChange={(e) => setFuelForm({ ...fuelForm, isFullTank: e.target.checked })}
                  className="rounded text-emerald-600"
                />
                <span>Full Tank Fill (Enables accurate KM/Litre mileage calculation)</span>
              </label>
            </div>

            <div>
              <label className="text-xs font-bold text-blue-600 cursor-pointer flex items-center gap-1.5 w-fit">
                <Upload className="size-4" /> Upload Pump Slip Scan / Photo
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setFuelForm((p) => ({ ...p, slipPhotoUrl: url })))}
                />
              </label>
              {fuelForm.slipPhotoUrl && (
                <span className="text-xs text-emerald-600 font-bold block mt-1">
                  ✓ Fuel slip attached
                </span>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateFuelOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createFuelSubmitting}
                className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
              >
                {createFuelSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save Fuel Entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================= */}
      {/* MODAL: LOG MAINTENANCE & REPAIRS */}
      {/* ========================================================= */}
      <Dialog open={createMaintOpen} onOpenChange={setCreateMaintOpen}>
        <DialogContent className="w-[96vw] max-w-4xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Wrench className="size-6 text-indigo-600" />
              Log Preventive Maintenance & Workshop Repairs
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateMaintenance} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Vehicle *</Label>
                <select
                  required
                  value={maintForm.vehicleId}
                  onChange={(e) => {
                    const sel = vehicles.find((v) => v._id === e.target.value);
                    setMaintForm({
                      ...maintForm,
                      vehicleId: e.target.value,
                      odometerReading: sel?.currentOdometer || 0,
                    });
                  }}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="">-- Choose Truck --</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.vehicleNumber} ({v.ownershipType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Service Category</Label>
                <select
                  value={maintForm.serviceType}
                  onChange={(e) => setMaintForm({ ...maintForm, serviceType: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="SCHEDULED_SERVICE">Scheduled Routine Service</option>
                  <option value="ENGINE_OIL_CHANGE">Engine Oil & Filter Change</option>
                  <option value="BREAKDOWN_REPAIR">Highway Breakdown Repair</option>
                  <option value="TIRE_REPLACEMENT">Tire Replacement & Wheel Alignment</option>
                  <option value="BRAKE_OVERHAUL">Brake Shoes & Air Valve</option>
                  <option value="ELECTRICAL_BATTERY">Battery & Electrical Repair</option>
                  <option value="GREASING_SUSPENSION">Chassis Greasing & Suspension</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Odometer at Service (KM) *</Label>
                <Input
                  type="number"
                  required
                  value={maintForm.odometerReading}
                  onChange={(e) => setMaintForm({ ...maintForm, odometerReading: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Workshop / Garage Name</Label>
                <Input
                  placeholder="e.g. Tata Motors Authorized Dealer"
                  value={maintForm.workshopName}
                  onChange={(e) => setMaintForm({ ...maintForm, workshopName: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Workshop Type</Label>
                <select
                  value={maintForm.workshopType}
                  onChange={(e) => setMaintForm({ ...maintForm, workshopType: e.target.value })}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="THIRD_PARTY_GARAGE">Third Party Garage</option>
                  <option value="AUTHORIZED_DEALER">Authorized Dealer</option>
                  <option value="IN_HOUSE">In-House Workshop</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Garage Bill #</Label>
                <Input
                  placeholder="Invoice #"
                  value={maintForm.billNumber}
                  onChange={(e) => setMaintForm({ ...maintForm, billNumber: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Bill / Job Card Photo</Label>
                <div className="flex items-center gap-2 mt-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-sm">
                    <Upload className="size-3.5 text-blue-600" />
                    <span>Upload Bill Scan</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], (url) => setMaintForm((p) => ({ ...p, billPhotoUrl: url })))}
                    />
                  </label>
                  {maintForm.billPhotoUrl && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="size-3.5" /> Attached
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Work Description *</Label>
              <Input
                required
                placeholder="Details of service, repairs performed, and parts replaced..."
                value={maintForm.workDescription}
                onChange={(e) => setMaintForm({ ...maintForm, workDescription: e.target.value })}
              />
            </div>

            {/* Dynamic Parts Table */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Parts & Consumables Replaced
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddPart}
                  className="h-7 text-xs font-bold gap-1"
                >
                  <Plus className="size-3" /> Add Part Item
                </Button>
              </div>

              {maintParts.map((part, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Part Name (e.g. Engine Oil 15W40)"
                    value={part.partName}
                    onChange={(e) => handlePartChange(idx, "partName", e.target.value)}
                    className="flex-1 text-xs"
                  />
                  <Input
                    type="number"
                    placeholder="Qty"
                    value={part.quantity}
                    onChange={(e) => handlePartChange(idx, "quantity", e.target.value)}
                    className="w-20 text-xs"
                  />
                  <Input
                    type="number"
                    placeholder="Unit Cost"
                    value={part.unitCost}
                    onChange={(e) => handlePartChange(idx, "unitCost", e.target.value)}
                    className="w-24 text-xs"
                  />
                  <span className="text-xs font-bold text-slate-700 w-24 text-right">
                    ₹{(Number(part.quantity || 1) * Number(part.unitCost || 0)).toLocaleString()}
                  </span>
                  {maintParts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePart(idx)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Labor / Mechanic Charges (₹)</Label>
                <Input
                  type="number"
                  value={maintForm.laborCost}
                  onChange={(e) => setMaintForm({ ...maintForm, laborCost: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">GST / Tax Amount (₹)</Label>
                <Input
                  type="number"
                  value={maintForm.taxAmount}
                  onChange={(e) => setMaintForm({ ...maintForm, taxAmount: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Next Service Due (KM)</Label>
                <Input
                  type="number"
                  placeholder="e.g. +10,000 KM"
                  value={maintForm.nextServiceDueKm}
                  onChange={(e) => setMaintForm({ ...maintForm, nextServiceDueKm: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateMaintOpen(false)}
                className="rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMaintSubmitting}
                className="rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700 shadow-md shadow-indigo-600/20"
              >
                {createMaintSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Save Service Record"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= BULK IMPORT VEHICLES MODAL ================= */}
      <BulkImportModal
        open={importVehiclesOpen}
        onOpenChange={setImportVehiclesOpen}
        title="Bulk Import Fleet Vehicles"
        description="Upload a CSV file containing vehicle registration numbers, ownership, capacity, and driver assignments."
        sampleHeaders={sampleVehicleHeaders}
        sampleRows={sampleVehicleRows}
        templateFilename="fleet_vehicles_template"
        validateRow={validateVehicleRow}
        onImport={bulkImportVehicles}
        onSuccess={() => {
          // Re-fetch vehicles
          const params = {};
          if (ownershipFilter !== "ALL") params.ownershipType = ownershipFilter;
          if (complianceFilter !== "ALL") params.complianceState = complianceFilter;
          if (vehicleSearch) params.search = vehicleSearch;
          if (includeInactiveVehicles) params.includeInactive = true;
          getVehicles(params)
            .then((res) => setVehicles(res.vehicles || []))
            .catch(() => {});
        }}
      />

      {/* ================= WORKSHOP JOB CARD & SERVICE SHEET MODAL ================= */}
      <MaintenanceJobCardModal
        open={jobCardModalOpen}
        onOpenChange={setJobCardModalOpen}
        record={selectedMaintForJobCard}
        company={user?.companyId}
      />

      {/* ================= PETROL PUMP FUEL VOUCHER & DIESEL SLIP MODAL ================= */}
      <FuelVoucherModal
        open={fuelVoucherModalOpen}
        onOpenChange={setFuelVoucherModalOpen}
        log={selectedFuelForVoucher}
        company={user?.companyId}
      />
      <DriverKhataModal
        open={khataOpen}
        onOpenChange={setKhataOpen}
        driver={selectedKhataDriver}
      />
      <VehicleChallansModal
        open={challansOpen}
        onOpenChange={setChallansOpen}
        vehicle={selectedChallanVehicle}
      />
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </div>
  );
}

export default function FleetVehiclesPage({ initialTab } = {}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
            <Loader2 className="size-5 animate-spin text-blue-600" />
            Loading Fleet Intelligence Hub...
          </div>
        </div>
      }
    >
      <FleetVehiclesContent initialTab={initialTab} />
    </Suspense>
  );
}
