"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { useParams, useSearchParams } from "next/navigation";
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
  Truck,
  Search,
  Eye,
  Send,
  PackageCheck,
  Printer,
  Download,
  FileDown,
  XCircle,
  Loader2,
  Calendar,
  MapPin,
  User,
  Phone,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  Building2,
  ExternalLink,
  ImageIcon,
  Share2,
  ShieldCheck,
  RefreshCw,
  Radio,
  ShieldAlert,
  Receipt,
  CheckCheck,
  Clock,
  Repeat,
  Wallet,
  CreditCard,
  Handshake,
  PieChart,
  Scale,
} from "lucide-react";
import { PartLoadCostModal } from "@/components/admin/part-load-cost-modal";
import { WhatsAppShareModal } from "@/components/admin/whatsapp-share-modal";
import { TripDeliveryEpodModal } from "@/components/admin/trip-delivery-epod-modal";
import { DriverTripSettlementModal } from "@/components/admin/driver-trip-settlement-modal";

const HighwayRadarMap = dynamic(
  () => import("@/components/admin/highway-radar-map").then((m) => m.HighwayRadarMap),
  { ssr: false }
);
const FastagTollRadarTab = dynamic(
  () => import("@/components/admin/fastag-toll-radar-tab").then((m) => m.FastagTollRadarTab),
  { ssr: false }
);
const MarketTrucksTab = dynamic(
  () => import("@/components/admin/market-trucks-tab").then((m) => m.MarketTrucksTab),
  { ssr: false }
);
const LorryHireAgreementModal = dynamic(
  () => import("@/components/admin/lorry-hire-agreement-modal").then((m) => m.LorryHireAgreementModal),
  { ssr: false }
);
const EpodPrintableModal = dynamic(
  () => import("@/components/admin/epod-printable-modal").then((m) => m.EpodPrintableModal),
  { ssr: false }
);
const ClaimCertificatePrintableModal = dynamic(
  () => import("@/components/admin/claim-certificate-printable-modal").then((m) => m.ClaimCertificatePrintableModal),
  { ssr: false }
);
const DriverSettlementPrintableModal = dynamic(
  () => import("@/components/admin/driver-settlement-printable-modal").then((m) => m.DriverSettlementPrintableModal),
  { ssr: false }
);
const TripEpodsClaimsTab = dynamic(
  () => import("@/components/admin/trip-epods-claims-tab").then((m) => m.TripEpodsClaimsTab),
  { ssr: false }
);
const TripLoadingChallanModal = dynamic(
  () => import("@/components/admin/trip-loading-challan-modal").then((m) => m.TripLoadingChallanModal),
  { ssr: false }
);
const TripEwayPartBModal = dynamic(
  () => import("@/components/admin/trip-eway-partb-modal").then((m) => m.TripEwayPartBModal),
  { ssr: false }
);
const TripTransshipmentModal = dynamic(
  () => import("@/components/admin/trip-transshipment-modal").then((m) => m.TripTransshipmentModal),
  { ssr: false }
);
import { getClaims, settleClaim } from "@/service/claim.service";
import { getSettlementById } from "@/service/account.service";
import {
  generateTripDispatchWhatsAppMessage,
  generateTripPodWhatsAppMessage,
} from "@/lib/whatsapp-share";
import {
  getTrips,
  getTripById,
  getAvailableLRs,
  createTrip,
  dispatchTrip,
  deliverTrip,
  cancelTrip,
  updateEwayPartB,
  transshipTrip,
} from "@/service/trip.service";
import { getBranches } from "@/service/branch.service";
import { getRoutes } from "@/service/master.service";
import { getVehicles, getDrivers } from "@/service/fleet.service";
import { getBrokers } from "@/service/broker.service";
import api from "@/service/api";
import { toast } from "sonner";
import { clearUrlQueryParams } from "@/lib/utils";
import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { downloadElementAsPdf } from "@/lib/pdf-download";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import {
  QuickAddVehicleModal,
  QuickAddDriverModal,
  QuickAddBrokerModal,
  QuickAddRouteModal,
} from "@/components/admin/quick-add-modals";

export default function TripsDispatchPage() {
  const user = useSelector(selectUser);
  const activeBranch = useSelector(selectActiveBranch);
  const { hasVendorPortal, hasFastag, hasGPS, hasDelivery, hasLR, hasFleet, hasExpenses } = useCompanyModules();
  const canCreateVehicle = hasFleet && canAccessAdminPath(user, "/admin/fleet");
  const canCreateDriver = hasFleet && canAccessAdminPath(user, "/admin/fleet/drivers");
  const canCreateBroker = canAccessAdminPath(user, "/admin/masters/brokers");
  const canCreateRoute = canAccessAdminPath(user, "/admin/masters/routes");

  const [quickVehicleOpen, setQuickVehicleOpen] = useState(false);
  const [quickDriverOpen, setQuickDriverOpen] = useState(false);
  const [quickBrokerOpen, setQuickBrokerOpen] = useState(false);
  const [quickRouteOpen, setQuickRouteOpen] = useState(false);

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [fleetVehicles, setFleetVehicles] = useState([]);
  const [fleetDrivers, setFleetDrivers] = useState([]);
  const [brokers, setBrokers] = useState([]);

  // Filters & Tabs
  const params = useParams();
  const searchParams = useSearchParams();
  const routeTab = params?.tab;
  const resolveTripsTab = (t) => {
    if (t === "dispatches" || t === "trips") return "trips";
    if (t === "radar" && hasGPS) return "radar";
    if (t === "fastag" && hasFastag) return "fastag";
    if (t === "claims" && hasDelivery) return "claims";
    if (t === "market" && hasVendorPortal) return "market";
    return "trips";
  };
  const [activeTab, setActiveTab] = useState(() => resolveTripsTab(routeTab)); // "trips" | "radar" | "fastag" | "claims" | "market"

  useEffect(() => {
    if (routeTab) {
      setActiveTab(resolveTripsTab(routeTab));
    }
  }, [routeTab, hasGPS, hasFastag, hasDelivery, hasVendorPortal]);
  const [radarSelectedVehicle, setRadarSelectedVehicle] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Auto-filter and open 360° Trip Details modal when navigated from Cmd+K Global Search
  useEffect(() => {
    const qSearch = searchParams.get("search");
    const qViewId = searchParams.get("viewId");
    if (qSearch) setSearch(qSearch);
    if (qViewId) {
      handleOpenView({ _id: qViewId });
    }
  }, [searchParams]);

  // KPI Stats
  const [stats, setStats] = useState({
    total: 0,
    planned: 0,
    dispatched: 0,
    completed: 0,
    cancelled: 0,
  });

  // Create Trip Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [availableLRs, setAvailableLRs] = useState([]);
  const [loadingLRs, setLoadingLRs] = useState(false);
  const [selectedLRIds, setSelectedLRIds] = useState([]);

  const [selectedVehicleCompliance, setSelectedVehicleCompliance] = useState(null);

  const [tripForm, setTripForm] = useState({
    originBranchId: "",
    destinationBranchId: "",
    destinationCity: "",
    vehicleNumber: "",
    vehicleType: "32 Ft Multi-Axle Container",
    isMarketVehicle: false,
    marketVehicleDetails: {
      brokerName: "",
      brokerPhone: "",
      brokerPan: "",
      brokerAddress: "",
      agreedFreight: 0,
      advancePaid: 0,
      fuelAdvance: 0,
      fuelStationName: "",
      fuelSlipNumber: "",
      tdsRate: 1,
    },
    driver: { name: "", phone: "", licenseNumber: "" },
    advanceToDriver: 0,
    fuelAdvance: 0,
    odometerStart: 0,
    notes: "",
    complianceOverride: false,
  });

  // View Details Modal State
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewTrip, setViewTrip] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Dispatch Modal State
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [dispatchTripData, setDispatchTripData] = useState(null);
  const [dispatchForm, setDispatchForm] = useState({
    advanceToDriver: 0,
    fuelAdvance: 0,
    odometerStart: 0,
  });
  const [dispatchSubmitting, setDispatchSubmitting] = useState(false);

  // Delivery & Digital POD Upload Modal State
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveryTripData, setDeliveryTripData] = useState(null);

  // Printable Loading Challan Modal State
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printTripData, setPrintTripData] = useState(null);
  const [downloadingManifestPdf, setDownloadingManifestPdf] = useState(false);

  // Lorry Hire Agreement (LHA) Modal State
  const [printLhaModalOpen, setPrintLhaModalOpen] = useState(false);
  const [printLhaTripData, setPrintLhaTripData] = useState(null);

  // Cancel Trip Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTripData, setCancelTripData] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // WhatsApp Share State
  const [whatsAppTripOpen, setWhatsAppTripOpen] = useState(false);
  const [whatsAppTripData, setWhatsAppTripData] = useState({
    driverPhone: "",
    driverName: "",
    message: "",
  });

  // E-Way Bill Part-B State
  const [ewayModalOpen, setEwayModalOpen] = useState(false);
  const [selectedTripForEway, setSelectedTripForEway] = useState(null);
  const [ewayForm, setEwayForm] = useState({
    newVehicleNumber: "",
    reason: "TRANSSHIPMENT",
    fromPlace: "",
    remarks: "",
  });

  // Truck-to-Truck Transshipment 1-Click Modal State
  const [transshipModalOpen, setTransshipModalOpen] = useState(false);
  const [selectedTripForTransship, setSelectedTripForTransship] = useState(null);
  const [transshipSubmitting, setTransshipSubmitting] = useState(false);
  const [transshipForm, setTransshipForm] = useState({
    newVehicleNumber: "",
    newVehicleType: "",
    newDriverName: "",
    newDriverPhone: "",
    newDriverLicense: "",
    reason: "BREAKDOWN",
    location: "",
    remarks: "",
  });

  // e-POD & Claims State
  const [claimsList, setClaimsList] = useState([]);
  const [claimsLoading, setClaimsLoading] = useState(false);
  const [claimsStats, setClaimsStats] = useState({
    totalCertificates: 0,
    reportedPending: 0,
    settledClaims: 0,
    totalClaimedValue: 0,
    totalSettledValue: 0,
    totalHaltingBilled: 0,
    totalShortPackages: 0,
    totalDamagedPackages: 0,
  });
  const [claimSearch, setClaimSearch] = useState("");
  const [claimTypeFilter, setClaimTypeFilter] = useState("ALL");
  const [claimStatusFilter, setClaimStatusFilter] = useState("ALL");

  // Printable Modals State
  const [selectedClaimForPrint, setSelectedClaimForPrint] = useState(null);
  const [claimPrintModalOpen, setClaimPrintModalOpen] = useState(false);
  const [selectedTripForEpod, setSelectedTripForEpod] = useState(null);
  const [epodPrintModalOpen, setEpodPrintModalOpen] = useState(false);

  // Driver Trip Settlement State
  const [driverSettlementModalOpen, setDriverSettlementModalOpen] = useState(false);
  const [selectedTripForDriverSettlement, setSelectedTripForDriverSettlement] = useState(null);
  const [driverSettlementPrintModalOpen, setDriverSettlementPrintModalOpen] = useState(false);
  const [selectedSettlementForPrint, setSelectedSettlementForPrint] = useState(null);

  // Part-Load (PTL) Cost Allocation Modal State
  const [partLoadModalOpen, setPartLoadModalOpen] = useState(false);
  const [selectedTripForPartLoad, setSelectedTripForPartLoad] = useState(null);

  // Overload Override State for Create Trip Modal
  const [overloadOverride, setOverloadOverride] = useState(false);
  const [overloadOverrideReason, setOverloadOverrideReason] = useState("");

  const handleOpenDriverSettlement = async (trip) => {
    if (trip.isSettled && trip.settlementId) {
      try {
        const sId = typeof trip.settlementId === "object" ? trip.settlementId._id : trip.settlementId;
        const res = await getSettlementById(sId);
        if (res.settlement) {
          setSelectedSettlementForPrint(res.settlement);
          setSelectedTripForDriverSettlement(trip);
          setDriverSettlementPrintModalOpen(true);
          return;
        }
      } catch (err) {
        console.error("Fetch settlement error:", err);
      }
    }
    setSelectedSettlementForPrint(null);
    setSelectedTripForDriverSettlement(trip);
    setDriverSettlementModalOpen(true);
  };

  const handleDriverSettlementSuccess = (newSettlement) => {
    loadTripsData();
    if (newSettlement) {
      setSelectedSettlementForPrint(newSettlement);
      setDriverSettlementPrintModalOpen(true);
    }
  };

  // Settle Claim Modal State
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [activeClaimToSettle, setActiveClaimToSettle] = useState(null);
  const [settleForm, setSettleForm] = useState({
    settledAmount: 0,
    settlementNotes: "",
    liabilityAssignedTo: "TRANSPORTER",
  });
  const [settlingSubmitting, setSettlingSubmitting] = useState(false);
  const [ewaySubmitting, setEwaySubmitting] = useState(false);
  const [ewaySuccessSlip, setEwaySuccessSlip] = useState(null);

  const handleOpenEwayModal = (trip) => {
    setSelectedTripForEway(trip);
    setEwayForm({
      newVehicleNumber: "",
      reason: "TRANSSHIPMENT",
      fromPlace: trip.destinationCity || "Highway Transit Point",
      remarks: "",
    });
    setEwaySuccessSlip(null);
    setEwayModalOpen(true);
  };

  const handleEwaySubmit = async (e) => {
    e.preventDefault();
    if (!selectedTripForEway) return;
    setEwaySubmitting(true);
    try {
      const res = await updateEwayPartB(selectedTripForEway._id, ewayForm);
      toast.success(res.message || "E-Way Bill Part-B updated successfully!");
      setEwaySuccessSlip({
        tripNumber: selectedTripForEway.tripNumber,
        previousVehicle: selectedTripForEway.vehicleNumber,
        newVehicle: ewayForm.newVehicleNumber.toUpperCase().trim(),
        reason: ewayForm.reason,
        fromPlace: ewayForm.fromPlace,
        date: new Date(),
        lrs: selectedTripForEway.lrIds || [],
      });
      loadTripsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update Part-B");
    } finally {
      setEwaySubmitting(false);
    }
  };

  const handleOpenTransship = (trip) => {
    setSelectedTripForTransship(trip);
    setTransshipForm({
      newVehicleNumber: "",
      newVehicleType: "",
      newDriverName: "",
      newDriverPhone: "",
      newDriverLicense: "",
      reason: "BREAKDOWN",
      location: trip.destinationCity || "Highway Transit Point",
      remarks: "",
    });
    setTransshipModalOpen(true);
  };

  const handleTransshipSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTripForTransship || !transshipForm.newVehicleNumber.trim()) {
      toast.error("Please select or enter a replacement vehicle number");
      return;
    }
    setTransshipSubmitting(true);
    try {
      const res = await transshipTrip(selectedTripForTransship._id, transshipForm);
      toast.success(
        res.message ||
          `Cargo transshipped to ${transshipForm.newVehicleNumber.toUpperCase()}!`
      );
      setTransshipModalOpen(false);
      loadTripsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to transship cargo");
    } finally {
      setTransshipSubmitting(false);
    }
  };

  const handleOpenWhatsAppTrip = (trip) => {
    const isDelivered = trip.status === "DELIVERED";
    const msg = isDelivered
      ? generateTripPodWhatsAppMessage({
          trip,
          companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
        })
      : generateTripDispatchWhatsAppMessage({
          trip,
          companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
        });
    setWhatsAppTripData({
      title: isDelivered
        ? `Share Delivery POD (Trip #${trip.tripNumber})`
        : "Share Highway Trip Dispatch Notice",
      driverPhone: isDelivered
        ? trip.deliveryAcknowledgment?.receiverPhone || trip.driver?.phone || ""
        : trip.driver?.phone || "",
      driverName: isDelivered
        ? trip.deliveryAcknowledgment?.receivedBy || trip.driver?.name || "Consignee"
        : trip.driver?.name || "Pilot Driver",
      message: msg,
    });
    setWhatsAppTripOpen(true);
  };

  // Load Trips
  const loadTripsData = async (forceSpinner = false) => {
    try {
      if (forceSpinner || trips.length === 0) {
        setLoading(true);
      }
      const params = {};
      if (search) params.search = search;
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (activeBranch?._id) params.branchId = activeBranch._id;

      const res = await getTrips(params);
      setTrips(res.trips || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load trips");
    } finally {
      setLoading(false);
    }
  };

  // Initial Data
  useEffect(() => {
    const fetchInit = async () => {
      try {
        const [bRes, rRes, vRes, dRes, brkRes] = await Promise.all([
          getBranches(),
          getRoutes(),
          getVehicles().catch(() => ({ vehicles: [] })),
          getDrivers().catch(() => ({ drivers: [] })),
          getBrokers({ isActive: true }).catch(() => ({ brokers: [] })),
        ]);
        const branchList = bRes.branches || [];
        setBranches(branchList);
        setRoutes(rRes.routes || []);
        setFleetVehicles(vRes.vehicles || []);
        setFleetDrivers(dRes.drivers || []);
        setBrokers(brkRes.brokers || []);

        const initialBranchId = activeBranch?._id || (branchList.length > 0 ? branchList[0]._id : "");
        if (initialBranchId && !tripForm.originBranchId) {
          setTripForm((prev) => ({ ...prev, originBranchId: initialBranchId }));
        }
      } catch (err) {
        console.error("Init masters error:", err);
      }
    };
    fetchInit();
  }, [activeBranch?._id]);

  useEffect(() => {
    loadTripsData();
  }, [search, statusFilter, activeBranch?._id]);

  // Load Claims Data
  const loadClaimsData = async () => {
    try {
      setClaimsLoading(true);
      const params = {};
      if (claimSearch) params.search = claimSearch;
      if (claimTypeFilter !== "ALL") params.certificateType = claimTypeFilter;
      if (claimStatusFilter !== "ALL") params.status = claimStatusFilter;
      if (activeBranch?._id) params.branchId = activeBranch._id;

      const res = await getClaims(params);
      setClaimsList(res.claims || []);
      if (res.stats) setClaimsStats(res.stats);
    } catch (err) {
      console.error("Load claims error:", err);
    } finally {
      setClaimsLoading(false);
    }
  };

  useEffect(() => {
    loadClaimsData();
  }, [claimSearch, claimTypeFilter, claimStatusFilter, activeBranch?._id]);

  const handleSettleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!activeClaimToSettle) return;
    try {
      setSettlingSubmitting(true);
      await settleClaim(activeClaimToSettle._id, settleForm);
      toast.success(`Claim #${activeClaimToSettle.certificateNumber} settled successfully!`);
      setSettleModalOpen(false);
      loadClaimsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to settle claim");
    } finally {
      setSettlingSubmitting(false);
    }
  };

  // Highway Motion Stats for Tab Header
  const highwayTrips = useMemo(() => {
    return trips.filter((t) => t.status === "DISPATCHED" || t.status === "IN_TRANSIT");
  }, [trips]);

  const movingHighwayCount = useMemo(() => {
    return highwayTrips.filter(
      (t) => t.currentLocation?.motionState === "MOVING" && (t.currentLocation?.speedKmh || 0) > 0
    ).length;
  }, [highwayTrips]);

  const haltedHighwayCount = useMemo(() => {
    return highwayTrips.filter(
      (t) => !(t.currentLocation?.motionState === "MOVING" && (t.currentLocation?.speedKmh || 0) > 0)
    ).length;
  }, [highwayTrips]);

  // Load available LRs when Origin Branch changes in Create Modal
  useEffect(() => {
    if (!createModalOpen || !tripForm.originBranchId) return;

    const fetchLRs = async () => {
      setLoadingLRs(true);
      try {
        const list = await getAvailableLRs({
          branchId: tripForm.originBranchId,
          destinationCity: tripForm.destinationCity,
        });
        setAvailableLRs(list);
        setSelectedLRIds([]);
      } catch (err) {
        toast.error("Failed to load available LRs for loading");
      } finally {
        setLoadingLRs(false);
      }
    };
    fetchLRs();
  }, [createModalOpen, tripForm.originBranchId, tripForm.destinationCity]);

  // Handle LR selection in Create Modal
  const toggleLRSelection = (id) => {
    setSelectedLRIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllLRs = () => {
    if (selectedLRIds.length === availableLRs.length) {
      setSelectedLRIds([]);
    } else {
      setSelectedLRIds(availableLRs.map((lr) => lr._id));
    }
  };

  // Calculate live loaded totals and truck payload capacity
  const selectedLRsData = availableLRs.filter((lr) => selectedLRIds.includes(lr._id));
  const selectedWeightKg = selectedLRsData.reduce(
    (sum, lr) => sum + (lr.totalChargedWeightKg || lr.totalActualWeightKg || 0),
    0
  );
  const selectedPackages = selectedLRsData.reduce(
    (sum, lr) => sum + (lr.totalPackages || 0),
    0
  );

  const selectedVehicleObj = fleetVehicles.find((v) => v.vehicleNumber === tripForm.vehicleNumber);
  const currentVehicleCapacityKg = Number(
    selectedVehicleObj?.payloadCapacityKg ||
    (selectedVehicleObj?.capacityInTons ? selectedVehicleObj.capacityInTons * 1000 : 15000)
  );
  const capacityUtilizationPercent = currentVehicleCapacityKg > 0
    ? Math.round((selectedWeightKg / currentVehicleCapacityKg) * 100)
    : 0;
  const isTripOverloaded = selectedWeightKg > currentVehicleCapacityKg;
  const overloadKg = Math.max(0, selectedWeightKg - currentVehicleCapacityKg);

  // Create Trip Handler
  const handleCreateTripSubmit = async (e) => {
    e.preventDefault();
    if (selectedLRIds.length === 0) {
      toast.error("Please select at least 1 Lorry Receipt (LR) to load into this truck.");
      return;
    }

    if (isTripOverloaded && !overloadOverride) {
      toast.error(
        `Overload Blocked: Total cargo weight (${selectedWeightKg.toLocaleString()} kg) exceeds truck payload capacity (${currentVehicleCapacityKg.toLocaleString()} kg) by ${overloadKg.toLocaleString()} kg (${capacityUtilizationPercent}%). Under Section 114/194 of Motor Vehicles Act, supervisor authorization override is required.`
      );
      return;
    }

    setCreateSubmitting(true);
    try {
      const payload = {
        ...tripForm,
        lrIds: selectedLRIds,
        overloadOverride: isTripOverloaded ? overloadOverride : false,
        overloadOverrideReason: isTripOverloaded && overloadOverride ? overloadOverrideReason : "",
      };
      const res = await createTrip(payload);
      toast.success(res.message || "Trip Sheet generated successfully!");
      setCreateModalOpen(false);
      setOverloadOverride(false);
      setOverloadOverrideReason("");
      loadTripsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create trip");
    } finally {
      setCreateSubmitting(false);
    }
  };

  // View Trip
  const handleOpenView = async (trip) => {
    setViewTrip(null);
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const full = await getTripById(trip._id);
      setViewTrip(full);
    } catch (err) {
      toast.error("Failed to fetch complete trip details");
    } finally {
      setViewLoading(false);
    }
  };

  // Dispatch Action
  const handleOpenDispatch = (trip) => {
    setDispatchTripData(trip);
    setDispatchForm({
      advanceToDriver: trip.advanceToDriver || 0,
      fuelAdvance: trip.fuelAdvance || 0,
      odometerStart: trip.odometerStart || 0,
    });
    setDispatchModalOpen(true);
  };

  const handleDispatchSubmit = async (e) => {
    e.preventDefault();
    if (!dispatchTripData) return;
    setDispatchSubmitting(true);
    try {
      await dispatchTrip(dispatchTripData._id, dispatchForm);
      toast.success(`Trip #${dispatchTripData.tripNumber} dispatched! Cargo is In-Transit.`);
      setDispatchModalOpen(false);
      loadTripsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to dispatch trip");
    } finally {
      setDispatchSubmitting(false);
    }
  };

  // Delivery & POD Action
  const handleOpenDelivery = (trip) => {
    setDeliveryTripData(trip);
    setDeliveryModalOpen(true);
  };

  const handleDeliverySubmit = async (formData) => {
    if (!deliveryTripData) return;
    try {
      const res = await deliverTrip(deliveryTripData._id, formData);
      toast.success(res.message || `Trip #${deliveryTripData.tripNumber} marked as DELIVERED!`);
      setDeliveryModalOpen(false);
      loadTripsData();
      loadClaimsData();

      // Trigger instant WhatsApp Delivery POD Share Modal
      const podMsg = generateTripPodWhatsAppMessage({
        trip: {
          ...deliveryTripData,
          status: "DELIVERED",
          deliveryAcknowledgment: {
            deliveredAt: new Date(),
            receivedBy: formData.receivedBy,
            receiverPhone: formData.receiverPhone,
            condition: formData.condition,
            podUrl: formData.podUrl || formData.receiverStampUrl || formData.receiverSignatureUrl,
          },
        },
        companyName: user?.companyId?.name || "Jaipur Golden Logistics Ltd",
      });
      setWhatsAppTripData({
        title: `Instant Delivery POD Share (Trip #${deliveryTripData.tripNumber})`,
        driverPhone: formData.receiverPhone || deliveryTripData.driver?.phone || "",
        driverName: formData.receivedBy || "Consignee",
        message: podMsg,
      });
      setWhatsAppTripOpen(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to record delivery");
      throw err;
    }
  };

  // Print Loading Challan Action
  const handleOpenPrint = async (trip) => {
    try {
      const full = await getTripById(trip._id);
      setPrintTripData(full);
      setPrintModalOpen(true);
    } catch (err) {
      toast.error("Failed to load loading sheet for print");
    }
  };

  const handleDownloadManifestPdf = async () => {
    if (!printTripData) return;
    try {
      setDownloadingManifestPdf(true);
      const filename = `Trip-Manifest-${printTripData.tripNumber || "Challan"}.pdf`;
      await downloadElementAsPdf("printable-trip-manifest-container", filename);
      toast.success(`Manifest PDF downloaded: ${filename}`);
    } catch (err) {
      toast.error("Failed to generate Manifest PDF. You can also use Print.");
    } finally {
      setDownloadingManifestPdf(false);
    }
  };

  // Print LHA (Lorry Hire Agreement) Action
  const handleOpenPrintLha = async (trip) => {
    try {
      const full = await getTripById(trip._id);
      setPrintLhaTripData(full);
      setPrintLhaModalOpen(true);
    } catch (err) {
      toast.error("Failed to load LHA details for print");
    }
  };

  // Cancel Trip Action
  const handleOpenCancel = (trip) => {
    setCancelTripData(trip);
    setCancelReason("");
    setCancelModalOpen(true);
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelTripData || !cancelReason.trim()) {
      toast.error("Cancellation reason is required");
      return;
    }
    setCancelSubmitting(true);
    try {
      await cancelTrip(cancelTripData._id, { cancellationReason: cancelReason });
      toast.success(`Trip #${cancelTripData.tripNumber} cancelled. LRs restored to queue.`);
      setCancelModalOpen(false);
      loadTripsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to cancel trip");
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Claim Columns definition for DataTable
  const claimColumns = [
    {
      key: "certificateNumber",
      label: "Certificate # & Date",
      render: (c) => (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-300 text-xs w-fit">
              {c.certificateNumber}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                c.certificateType === "DETENTION_HALTING" ||
                (c.shortPackages === 0 && c.damagedPackages === 0 && c.totalHaltingCharges > 0)
                  ? "bg-blue-100 text-blue-800 border border-blue-200"
                  : c.certificateType === "DAMAGE"
                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                  : "bg-amber-100 text-amber-800 border border-amber-200"
              }`}
            >
              {c.certificateType === "DETENTION_HALTING" ||
              (c.shortPackages === 0 && c.damagedPackages === 0 && c.totalHaltingCharges > 0)
                ? "HALTING DEMURRAGE"
                : c.certificateType}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            <Calendar className="size-3" />
            {c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-IN") : "Today"}
          </span>
        </div>
      ),
    },
    {
      key: "tripNumber",
      label: "Trip & LR Ref",
      render: (c) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700 text-xs">{c.tripNumber}</span>
          <span className="text-[11px] text-slate-500 mt-0.5">
            LR: <span className="font-mono font-semibold">{c.lrNumber || "N/A"}</span>
          </span>
        </div>
      ),
    },
    {
      key: "vehicleAndRoute",
      label: "Truck & Route",
      render: (c) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-bold text-slate-900">
            {c.vehicleNumber}{" "}
            <span className="text-[11px] text-slate-500 font-normal">
              ({c.originCity} ➔ {c.destinationCity})
            </span>
          </p>
          {c.consigneeName ? (
            <p className="text-[11px] text-slate-600 truncate max-w-[200px]">
              To: <span className="font-semibold text-slate-800">{c.consigneeName}</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 italic">Direct Delivery / Godown</p>
          )}
        </div>
      ),
    },
    {
      key: "discrepancy",
      label: "Discrepancy / Demurrage",
      render: (c) => (
        <div className="flex flex-wrap gap-1 text-xs">
          {c.shortPackages > 0 && (
            <span className="bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
              {c.shortPackages} Pkgs Short
            </span>
          )}
          {c.damagedPackages > 0 && (
            <span className="bg-rose-50 text-rose-800 border border-rose-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
              {c.damagedPackages} Damaged
            </span>
          )}
          {c.totalHaltingCharges > 0 && (
            <span className="bg-blue-50 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded text-[10px] font-bold">
              {c.haltingDaysBilled}d Halting (₹{c.totalHaltingCharges.toLocaleString("en-IN")})
            </span>
          )}
          {c.shortPackages === 0 && c.damagedPackages === 0 && c.totalHaltingCharges === 0 && (
            <span className="text-slate-400 text-xs">No physical damage</span>
          )}
        </div>
      ),
    },
    {
      key: "claimValues",
      label: "Claimed / Settled",
      render: (c) => (
        <div className="text-xs">
          <p className="font-bold text-rose-700">
            Claim: ₹{(c.claimedAmount || 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Settled:{" "}
            <span className="font-extrabold text-emerald-700">
              {c.status === "SETTLED"
                ? `₹${(c.settledAmount || 0).toLocaleString("en-IN")}`
                : "Pending"}
            </span>
          </p>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (c) => {
        let badge = "bg-rose-50 text-rose-700 border-rose-200 animate-pulse";
        if (c.status === "SETTLED") badge = "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (c.status === "UNDER_REVIEW") badge = "bg-amber-50 text-amber-700 border-amber-200";

        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border uppercase tracking-wider ${badge}`}
          >
            {c.status}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      render: (c) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedClaimForPrint(c);
              setClaimPrintModalOpen(true);
            }}
            className="h-7 px-2 rounded-lg text-xs font-bold text-rose-700 border-rose-200 hover:bg-rose-50 flex items-center gap-1"
            title="Print Shortage & Damage Certificate"
          >
            <Printer className="size-3.5" /> SDC
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const tripObj = c.tripId && typeof c.tripId === "object" ? c.tripId : { _id: c.tripId, tripNumber: c.tripNumber };
              setSelectedTripForEpod(tripObj);
              setEpodPrintModalOpen(true);
            }}
            className="h-7 px-2 rounded-lg text-xs font-bold text-emerald-700 border-emerald-200 hover:bg-emerald-50 flex items-center gap-1"
            title="View & Print Verified Digital e-POD"
          >
            <PackageCheck className="size-3.5" /> e-POD
          </Button>

          {c.status !== "SETTLED" && (
            <Button
              size="sm"
              onClick={() => {
                setActiveClaimToSettle(c);
                setSettleForm({
                  settledAmount: c.claimedAmount || 0,
                  settlementNotes: `Settled claim on ${new Date().toLocaleDateString("en-IN")}`,
                  liabilityAssignedTo: c.liabilityAssignedTo || "TRANSPORTER",
                });
                setSettleModalOpen(true);
              }}
              className="h-7 px-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-sm"
              title="Settle Claim & Liability"
            >
              <CheckCheck className="size-3.5" /> Settle
            </Button>
          )}
        </div>
      ),
    },
  ];

  // Columns definition
  const columns = [
    {
      key: "tripNumber",
      label: "Trip # & Date",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 text-xs w-fit">
            {r.tripNumber}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            <Calendar className="size-3" />
            {new Date(r.tripDate).toLocaleDateString()}
          </span>
        </div>
      ),
    },
    {
      key: "vehicle",
      label: "Truck & Type",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-slate-900 text-xs">
            {r.vehicleNumber}
          </span>
          <span className="text-[11px] text-slate-500">{r.vehicleType}</span>
          {r.isMarketVehicle && (
            <span className="inline-block mt-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 w-fit">
              Hired Market Truck
            </span>
          )}
        </div>
      ),
    },
    {
      key: "route",
      label: "Hub ➔ Destination",
      render: (r) => (
        <div className="flex flex-col text-xs">
          <span className="font-bold text-slate-800">
            {r.originBranchId?.name || "Hub"} ➔ {r.destinationCity}
          </span>
          <span className="text-slate-400 text-[11px]">
            Branch Code: {r.originBranchId?.branchCode || "-"}
          </span>
        </div>
      ),
    },
    {
      key: "driver",
      label: "Assigned Driver",
      render: (r) => (
        <div className="flex flex-col text-xs text-slate-700">
          <span className="font-bold text-slate-900 flex items-center gap-1">
            <User className="size-3 text-slate-400" />
            {r.driver?.name}
          </span>
          <span className="text-slate-500 text-[11px] flex items-center gap-1">
            <Phone className="size-3 text-slate-400" />
            {r.driver?.phone || "No phone"}
          </span>
        </div>
      ),
    },
    {
      key: "cargo",
      label: "Loaded Cargo",
      render: (r) => {
        const cap = r.vehicleCapacityKg || 15000;
        const wt = r.totalWeightKg || 0;
        const pct = r.capacityUtilizationPercent || (cap > 0 ? Math.round((wt / cap) * 100) : 0);
        const isOver = r.isOverloaded || wt > cap;

        return (
          <div className="flex flex-col text-xs">
            <span className="font-bold text-slate-900">
              {hasLR ? `${r.lrIds?.length || 0} LRs (${r.totalPackages || 0} pkgs)` : `${r.totalPackages || 0} pkgs (Direct Load)`}
            </span>
            <span className="text-blue-700 font-semibold text-[11px]">
              {wt.toLocaleString()} kg Payload
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                  isOver
                    ? "bg-rose-50 text-rose-700 border-rose-300 font-black"
                    : pct >= 85
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {pct}% Cap
              </span>
              {isOver && (
                <span className="text-[9px] font-black uppercase tracking-wider bg-rose-600 text-white px-1.5 py-0.2 rounded shadow-xs">
                  OVERLOAD
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "advance",
      label: "Driver Advance",
      render: (r) => (
        <div className="flex flex-col text-xs font-mono">
          <span className="font-bold text-slate-900">
            ₹{(r.advanceToDriver || 0).toLocaleString()}
          </span>
          {r.fuelAdvance > 0 && (
            <span className="text-[10px] text-slate-500">
              Fuel: ₹{r.fuelAdvance.toLocaleString()}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "profitability",
      label: "Trip P&L (Est.)",
      render: (r) => {
        const totalFreight = (r.lrIds || []).reduce(
          (sum, lr) => sum + (lr.freightBreakup?.netTotal || 0),
          0
        );
        const totalAdvances = (r.advanceToDriver || 0) + (r.fuelAdvance || 0);
        const netMargin = totalFreight - totalAdvances;
        const isProfitable = netMargin >= 0;

        return (
          <div className="flex flex-col text-xs font-mono">
            <span className="font-bold text-slate-800">
              ₹{totalFreight.toLocaleString()}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                  isProfitable
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {isProfitable ? "+₹" : "-₹"}
                {Math.abs(netMargin).toLocaleString()}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      label: "Trip Status",
      render: (r) => {
        let badge = "bg-slate-100 text-slate-700 border-slate-200";
        if (r.status === "PLANNED")
          badge = "bg-amber-50 text-amber-800 border-amber-200";
        if (r.status === "DISPATCHED" || r.status === "IN_TRANSIT")
          badge = "bg-blue-50 text-blue-800 border-blue-200";
        if (r.status === "COMPLETED")
          badge = "bg-emerald-50 text-emerald-800 border-emerald-200";
        if (r.status === "CANCELLED")
          badge = "bg-rose-50 text-rose-800 border-rose-200";

        return (
          <div className="flex flex-col gap-1">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold border uppercase tracking-wider w-fit ${badge}`}>
              {r.status}
            </span>
            {hasGPS && (r.status === "DISPATCHED" || r.status === "IN_TRANSIT") && (
              <button
                type="button"
                onClick={() => {
                  setRadarSelectedVehicle(r.vehicleNumber);
                  setActiveTab("radar");
                }}
                className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 hover:underline w-fit"
                title="View on Live Highway Radar Map"
              >
                <Radio className="size-2.5 text-emerald-600 animate-pulse" /> Live Tracking
              </button>
            )}
            {hasDelivery && r.deliveryAcknowledgment?.podUrl && (
              <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                <CheckCircle2 className="size-3" /> POD Attached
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
        <div className="flex items-center gap-1.5 flex-wrap min-w-[140px] max-w-[200px]">
          {/* View Manifest */}
          <button
            onClick={() => handleOpenView(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition"
            title="View Trip Manifest 360°"
          >
            <Eye className="size-3.5" />
          </button>

          {/* Part-Load (PTL) Shared Trip Cost Allocation */}
          {hasLR && (
            <button
              onClick={() => {
                setSelectedTripForPartLoad(r);
                setPartLoadModalOpen(true);
              }}
              className={`flex size-7 items-center justify-center rounded-lg border transition shadow-xs ${
                r.partLoadCostAllocation?.isAllocated
                  ? "border-teal-400 bg-teal-50 text-teal-700 hover:bg-teal-100"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700"
              }`}
              title="Part-Load (PTL) Shared Trip Cost Allocation Engine"
            >
              <PieChart className="size-3.5" />
            </button>
          )}

          {/* Track Live on Highway Radar */}
          {hasGPS && (r.status === "DISPATCHED" || r.status === "IN_TRANSIT") && (
            <button
              onClick={() => {
                setRadarSelectedVehicle(r.vehicleNumber);
                setActiveTab("radar");
              }}
              className="flex size-7 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition shadow-sm"
              title="Track Live on Highway Radar Map"
            >
              <Radio className="size-3.5 text-emerald-600 animate-pulse" />
            </button>
          )}

          {/* Dispatch Truck */}
          {r.status === "PLANNED" && (
            <button
              onClick={() => handleOpenDispatch(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition"
              title="Dispatch Truck"
            >
              <Send className="size-3.5" />
            </button>
          )}

          {/* Delivery & POD */}
          {hasDelivery && (r.status === "DISPATCHED" || r.status === "IN_TRANSIT" || r.status === "PLANNED") && (
            <button
              onClick={() => handleOpenDelivery(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
              title="Record Delivery & Upload POD"
            >
              <PackageCheck className="size-3.5" />
            </button>
          )}

          {/* Print Manifest Challan */}
          <button
            onClick={() => handleOpenPrint(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition"
            title="Download PDF or Print Loading Challan"
          >
            <FileDown className="size-3.5" />
          </button>

          {/* Print LHA Agreement for Hired Market Truck */}
          {hasVendorPortal && r.isMarketVehicle && (
            <button
              onClick={() => handleOpenPrintLha(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-400 transition"
              title="Print LHA (Lorry Hire Agreement) Challan"
            >
              <FileText className="size-3.5 text-amber-700" />
            </button>
          )}

          {/* WhatsApp Dispatch Notice */}
          <button
            onClick={() => handleOpenWhatsAppTrip(r)}
            className="flex size-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
            title="Share Highway Dispatch via WhatsApp"
          >
            <Share2 className="size-3.5" />
          </button>

          {/* View & Print Verified e-POD */}
          {hasDelivery && r.status === "COMPLETED" && (
            <button
              onClick={() => {
                setSelectedTripForEpod(r);
                setEpodPrintModalOpen(true);
              }}
              className="flex size-7 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400 transition"
              title="View & Print Verified e-POD Certificate"
            >
              <PackageCheck className="size-3.5 text-emerald-700" />
            </button>
          )}

          {/* Settle Driver Expenses / Hisaab Parchi */}
          {hasExpenses && r.status === "COMPLETED" && (
            <button
              onClick={() => handleOpenDriverSettlement(r)}
              className={`flex size-7 items-center justify-center rounded-lg border transition ${
                r.isSettled
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                  : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
              title={
                r.isSettled
                  ? "Print Official Driver Hisaab Parchi"
                  : "Settle Driver Trip Expenses & Issue Hisaab Parchi"
              }
            >
              <Wallet className="size-3.5" />
            </button>
          )}

          {/* Truck-to-Truck Transshipment (1-Click Breakdown / Vehicle Swap) */}
          {(r.status === "DISPATCHED" || r.status === "IN_TRANSIT") && (
            <button
              onClick={() => handleOpenTransship(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition"
              title="Transship Cargo (Breakdown / Swap Vehicle)"
            >
              <Repeat className="size-3.5" />
            </button>
          )}

          {/* E-Way Bill Part-B Update */}
          {(r.status === "DISPATCHED" || r.status === "IN_TRANSIT" || r.status === "PLANNED") && (
            <button
              onClick={() => handleOpenEwayModal(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100 transition"
              title="Update E-Way Bill Part-B (Transshipment / Breakdown)"
            >
              <ShieldCheck className="size-3.5" />
            </button>
          )}

          {/* Cancel Trip */}
          {r.status !== "COMPLETED" && r.status !== "CANCELLED" && (
            <button
              onClick={() => handleOpenCancel(r)}
              className="flex size-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition"
              title="Cancel Trip"
            >
              <XCircle className="size-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Trip Dispatch & Loading Manifest"
        description={`Active Origin Hub: [${activeBranch?.branchCode || "HO"}] ${activeBranch?.name || "Head Office"} • Consolidate booked LRs into truck loading sheets, dispatch drivers, track transit, and record digital Proof of Delivery (POD).`}
      />

      {/* DEDICATED TAB 1: LIVE HIGHWAY RADAR MAP */}
      {hasGPS && activeTab === "radar" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm">
                <Radio className="size-5 animate-pulse" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  Live Fleet Highway Radar Control Tower
                  <span className="rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700">
                    100% Free OpenStreetMap
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time NH-48 corridor GPS telemetry, live highway speeds, rest stop halts &amp; driver calling.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRadarSelectedVehicle(null);
                  setActiveTab("trips");
                }}
                className="rounded-xl text-xs font-bold text-slate-700 border-slate-200 hover:bg-slate-50"
              >
                Switch to Trip Sheets Table
              </Button>
              <Button
                size="sm"
                onClick={() => setCreateModalOpen(true)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
              >
                <Plus className="size-3.5" />
                Create Trip Sheet
              </Button>
            </div>
          </div>

          <HighwayRadarMap
            branchId={activeBranch?._id}
            activeBranchName={activeBranch?.name}
            preselectedVehicleNumber={radarSelectedVehicle}
            onClearVehicle={() => setRadarSelectedVehicle(null)}
            fullHeight={true}
            onCreateTrip={() => setCreateModalOpen(true)}
          />
        </div>
      )}

      {/* DEDICATED TAB: FASTAG TOLL RADAR & NETC AUTO-SYNC */}
      {hasFastag && activeTab === "fastag" && (
        <FastagTollRadarTab fleetVehicles={fleetVehicles} />
      )}

      {/* DEDICATED TAB 2: TRIP SHEETS & DISPATCH CONSOLE */}
      {activeTab === "trips" && (
        <>
          {/* KPI Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Total Trips
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <Truck className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {stats.total}
              </div>
              <span className="text-[11px] text-slate-400">All trip sheets generated</span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                  Planned Loading
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Calendar className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-amber-900 mt-2">
                {stats.planned}
              </div>
              <span className="text-[11px] text-amber-700">Ready for truck dispatch</span>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">
                  In-Transit Trucks
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                  <Send className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-blue-900 mt-2">
                {stats.dispatched}
              </div>
              <span className="text-[11px] text-blue-700">Trucks currently on highway</span>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Delivered & Closed
                </span>
                <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <PackageCheck className="size-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-emerald-900 mt-2">
                {stats.completed}
              </div>
              <span className="text-[11px] text-emerald-700">Delivered with POD verified</span>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by Trip #, Truck #, Driver, or City..."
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
                <option value="PLANNED">Planned (Pending Dispatch)</option>
                <option value="DISPATCHED">Dispatched / In-Transit</option>
                <option value="COMPLETED">Delivered & Closed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasGPS && (
                <Button
                  variant="outline"
                  onClick={() => setActiveTab("radar")}
                  className="rounded-xl text-xs font-bold transition flex items-center gap-1.5 h-9 bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 shadow-sm"
                  title="View Live Fleet Highway Radar Map"
                >
                  <Radio className="size-3.5 text-emerald-600 animate-pulse" />
                  Live Highway Radar
                </Button>
              )}

              <Button
                onClick={() => setCreateModalOpen(true)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-2 h-9 shrink-0"
              >
                <Plus className="size-4" />
                Create Trip Sheet &amp; Manifest
              </Button>
            </div>
          </div>

          {/* Clean Data Table */}
          <DataTable
            columns={columns}
            rows={trips}
            loading={loading}
            empty={
              <div className="flex flex-col items-center justify-center gap-3 py-6">
                <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Truck className="size-6" />
                </div>
                <div className="text-center">
                  <p className="font-bold text-slate-800 text-sm">No trips or manifests created yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Consolidate booked LRs into truck loading sheets, dispatch drivers, and track PODs.</p>
                </div>
                <Button
                  onClick={() => setCreateModalOpen(true)}
                  className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-2"
                >
                  <Plus className="size-4" />
                  Create Trip Sheet &amp; Manifest
                </Button>
              </div>
            }
          />
        </>
      )}

      {/* ================= DEDICATED TAB 3: e-PODs & CLAIMS CENTER ================= */}
      {hasDelivery && activeTab === "claims" && (
        <TripEpodsClaimsTab
          claimsStats={claimsStats}
          claimSearch={claimSearch}
          setClaimSearch={setClaimSearch}
          claimTypeFilter={claimTypeFilter}
          setClaimTypeFilter={setClaimTypeFilter}
          claimStatusFilter={claimStatusFilter}
          setClaimStatusFilter={setClaimStatusFilter}
          loadClaimsData={loadClaimsData}
          claimColumns={claimColumns}
          claimsList={claimsList}
          claimsLoading={claimsLoading}
        />
      )}

      {/* ================= DEDICATED TAB 5: MARKET TRUCK CHALLANS & LHAs ================= */}
      {hasVendorPortal && activeTab === "market" && (
        <MarketTrucksTab
          trips={trips}
          company={user?.companyId}
          onRefresh={loadTripsData}
        />
      )}

      {/* ================= CREATE TRIP & MANIFEST MODAL ================= */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="w-[96vw] max-w-5xl bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Truck className="size-5 text-blue-600" />
              Generate Trip Sheet & Truck Loading Manifest
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTripSubmit} className="space-y-6 mt-4">
            {/* Step 1: Route & Origin Branch */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                1. Trip Route & Origin Hub
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Origin Branch *</Label>
                  <select
                    required
                    value={tripForm.originBranchId}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, originBranchId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  >
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name} ({b.branchCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-700">Destination City *</Label>
                    {canCreateRoute && (
                      <button
                        type="button"
                        onClick={() => setQuickRouteOpen(true)}
                        className="text-[10px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded border border-blue-200 transition"
                      >
                        + Add Route
                      </button>
                    )}
                  </div>
                  <Input
                    required
                    list="destCitiesList"
                    placeholder="e.g. Mumbai, Delhi, Ahmedabad"
                    value={tripForm.destinationCity}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, destinationCity: e.target.value })
                    }
                    className="mt-1 border-slate-200 bg-white text-xs"
                  />
                  <datalist id="destCitiesList">
                    {routes.map((r) => (
                      <option key={r._id} value={r.destinationCity} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Destination Branch (Optional)</Label>
                  <select
                    value={tripForm.destinationBranchId}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, destinationBranchId: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                  >
                    <option value="">Direct Destination / No Branch</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name} ({b.branchCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Vehicle & Driver Details */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider block">
                  2. Truck & Commercial Driver Assignment
                </span>
                {hasFleet && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-slate-500 font-bold">Quick Fleet Pick:</span>
                    <select
                      onChange={(e) => {
                        const sel = fleetVehicles.find((v) => v.vehicleNumber === e.target.value);
                        if (sel) {
                          setSelectedVehicleCompliance(sel.docHealth || null);
                          setTripForm((prev) => ({
                            ...prev,
                            vehicleNumber: sel.vehicleNumber,
                            vehicleType: sel.vehicleType,
                            isMarketVehicle: sel.ownershipType === "MARKET",
                            driver: {
                              ...prev.driver,
                              name: sel.driverName || prev.driver.name,
                              phone: sel.driverPhone || prev.driver.phone,
                            },
                          }));
                        } else {
                          setSelectedVehicleCompliance(null);
                        }
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-blue-700 shadow-sm"
                    >
                      <option value="">Select from Registered Fleet ({fleetVehicles.length})...</option>
                      {fleetVehicles.map((v) => (
                        <option key={v._id} value={v.vehicleNumber}>
                          {v.vehicleNumber} - {v.vehicleType} ({v.ownershipType}) {v.docHealth?.status === "EXPIRED" ? "⚠️ [EXPIRED]" : ""}
                        </option>
                      ))}
                    </select>
                    {canCreateVehicle && (
                      <button
                        type="button"
                        onClick={() => setQuickVehicleOpen(true)}
                        className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-700 transition"
                      >
                        + Quick Add Vehicle
                      </button>
                    )}
                  </div>
                )}
              </div>

              {selectedVehicleCompliance?.status === "EXPIRED" && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="size-4 text-rose-600 shrink-0" />
                    Document Compliance Warning: {selectedVehicleCompliance.expiredDocs?.[0] || "Expired Document"}
                  </span>
                  <label className="flex items-center gap-1 text-[11px] text-rose-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={tripForm.complianceOverride}
                      onChange={(e) => setTripForm({ ...tripForm, complianceOverride: e.target.checked })}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    Emergency Dispatch Override
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Vehicle / Truck Number *</Label>
                  <Input
                    required
                    placeholder="e.g. RJ-14-GA-9821"
                    value={tripForm.vehicleNumber}
                    onChange={(e) =>
                      setTripForm({
                        ...tripForm,
                        vehicleNumber: e.target.value.toUpperCase(),
                      })
                    }
                    className="mt-1 h-10 border-slate-200 bg-white text-xs uppercase font-mono font-bold shadow-sm"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Vehicle Body / Size</Label>
                  <select
                    value={tripForm.vehicleType}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, vehicleType: e.target.value })
                    }
                    className="mt-1 w-full h-10 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm"
                  >
                    <option value="32 Ft Multi-Axle Container">32 Ft Multi-Axle Container (14-18 Ton)</option>
                    <option value="32 Ft Single-Axle Container">32 Ft Single-Axle Container (7-9 Ton)</option>
                    <option value="20 Ft Closed Container">20 Ft Closed Container</option>
                    <option value="Taurus 16 Ton Open Body">Taurus 16 Ton Open Body</option>
                    <option value="Taurus 21 Ton Multi-Axle">Taurus 21 Ton Multi-Axle</option>
                    <option value="14 Ft Open Eicher">14 Ft Open Eicher (4 Ton)</option>
                    <option value="Pickup / Tata Ace (1.5 Ton)">Pickup / Tata Ace (1.5 Ton)</option>
                    <option value="40 Ft Flatbed Trailer">40 Ft Flatbed Trailer</option>
                  </select>
                </div>

                {hasVendorPortal && (
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={tripForm.isMarketVehicle}
                        onChange={(e) =>
                          setTripForm({ ...tripForm, isMarketVehicle: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Hired Market Truck (Vendor Vehicle)</span>
                    </label>
                  </div>
                )}

                {/* LHA (Lorry Hire Agreement) Parameters for Market Vehicle */}
                {hasVendorPortal && tripForm.isMarketVehicle && (
                  <div className="col-span-1 md:col-span-3 rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-4 shadow-sm animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="flex size-6 items-center justify-center rounded-lg bg-amber-500 text-white font-black text-xs">
                          LHA
                        </span>
                        <div>
                          <h4 className="text-xs font-black uppercase text-amber-950 tracking-wider">
                            Lorry Hire Agreement (LHA) &amp; Broker Terms
                          </h4>
                          <p className="text-[10px] text-amber-800">
                            Automatic LHA Challan sequence and payment schedule for hired market truck
                          </p>
                        </div>
                      </div>
                      <span className="rounded-md bg-amber-200/80 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 border border-amber-400">
                        Sec 194C TDS Compliant
                      </span>
                    </div>

                    {/* Saved Broker Master Quick Selector */}
                    <div className="bg-amber-100/70 p-3 rounded-xl border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Handshake className="size-4 text-amber-900" />
                        <span className="text-xs font-bold text-amber-950">
                          Select Saved Broker from Master:
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <select
                          className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
                          value={tripForm.marketVehicleDetails?.brokerId || ""}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            if (!selectedId) {
                              setTripForm((prev) => ({
                                ...prev,
                                marketVehicleDetails: {
                                  ...prev.marketVehicleDetails,
                                  brokerId: "",
                                },
                              }));
                              return;
                            }
                            const b = brokers.find((brk) => brk._id === selectedId);
                            if (b) {
                              let tds = 1;
                              if (b.tdsSection194C === "COMPANY_2PCT") tds = 2;
                              else if (b.tdsSection194C === "EXEMPT_DECLARATION_0PCT") tds = 0;
                              else if (b.pan && b.pan.length >= 4 && b.pan[3] !== "P") tds = 2;

                              setTripForm((prev) => ({
                                ...prev,
                                marketVehicleDetails: {
                                  ...prev.marketVehicleDetails,
                                  brokerId: b._id,
                                  brokerName: b.name || "",
                                  brokerPhone: b.phone || "",
                                  brokerPan: b.pan || "",
                                  brokerAddress: b.address || "",
                                  tdsRate: tds,
                                },
                              }));
                            }
                          }}
                        >
                          <option value="">-- Choose Saved Broker (or enter below) --</option>
                          {brokers.map((b) => (
                            <option key={b._id} value={b._id}>
                              {b.name} ({b.pan || "No PAN"} • {b.phone || "No Phone"})
                            </option>
                          ))}
                        </select>
                        {canCreateBroker && (
                          <button
                            type="button"
                            onClick={() => setQuickBrokerOpen(true)}
                            className="h-9 rounded-lg border border-amber-400 bg-white hover:bg-amber-50 px-2.5 text-[11px] font-bold text-amber-900 transition shrink-0"
                          >
                            + Quick Add Broker
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Broker Particulars Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Broker / Supplier Firm *</Label>
                        <Input
                          required={tripForm.isMarketVehicle}
                          placeholder="e.g. Shree Balaji Roadways"
                          value={tripForm.marketVehicleDetails?.brokerName || ""}
                          onChange={(e) =>
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                brokerName: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 h-9 border-amber-200 bg-white text-xs shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Broker Mobile / WhatsApp</Label>
                        <Input
                          placeholder="e.g. 9829012345"
                          value={tripForm.marketVehicleDetails?.brokerPhone || ""}
                          onChange={(e) =>
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                brokerPhone: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Broker PAN Card</Label>
                        <Input
                          placeholder="e.g. AAACP1234F"
                          value={tripForm.marketVehicleDetails?.brokerPan || ""}
                          onChange={(e) => {
                            const pan = e.target.value.toUpperCase().trim();
                            let autoTds = 1;
                            if (pan.length >= 4 && pan[3] !== "P") autoTds = 2;
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                brokerPan: pan,
                                tdsRate: autoTds,
                              },
                            }));
                          }}
                          className="mt-1 h-9 border-amber-200 bg-white text-xs uppercase font-mono shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Broker Hub / Yard Address</Label>
                        <Input
                          placeholder="e.g. Transport Nagar, Jaipur"
                          value={tripForm.marketVehicleDetails?.brokerAddress || ""}
                          onChange={(e) =>
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                brokerAddress: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 h-9 border-amber-200 bg-white text-xs shadow-sm"
                        />
                      </div>
                    </div>

                    {/* Freight & Advances Breakdown */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs pt-1 border-t border-amber-200/80">
                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Agreed Hire Freight (₹) *</Label>
                        <Input
                          type="number"
                          min="0"
                          required={tripForm.isMarketVehicle}
                          placeholder="0"
                          value={tripForm.marketVehicleDetails?.agreedFreight || ""}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                agreedFreight: val,
                              },
                            }));
                          }}
                          className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono font-bold text-slate-900 shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Cash Advance at Loading (₹)</Label>
                        <Input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={tripForm.marketVehicleDetails?.advancePaid || ""}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setTripForm((prev) => ({
                              ...prev,
                              advanceToDriver: val,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                advancePaid: val,
                              },
                            }));
                          }}
                          className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">Diesel Advance Slip (₹)</Label>
                        <Input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={tripForm.marketVehicleDetails?.fuelAdvance || ""}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setTripForm((prev) => ({
                              ...prev,
                              fuelAdvance: val,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                fuelAdvance: val,
                              },
                            }));
                          }}
                          className="mt-1 h-9 border-amber-200 bg-white text-xs font-mono shadow-sm"
                        />
                      </div>

                      <div>
                        <Label className="text-[11px] font-bold text-amber-950">TDS Deduction (Sec 194C)</Label>
                        <select
                          value={tripForm.marketVehicleDetails?.tdsRate ?? 1}
                          onChange={(e) =>
                            setTripForm((prev) => ({
                              ...prev,
                              marketVehicleDetails: {
                                ...prev.marketVehicleDetails,
                                tdsRate: Number(e.target.value),
                              },
                            }))
                          }
                          className="mt-1 w-full h-9 rounded-xl border border-amber-200 bg-white px-2 py-1 text-xs text-slate-900 shadow-sm"
                        >
                          <option value={1}>1% (Individual / Prop. PAN)</option>
                          <option value={2}>2% (Company / Firm PAN)</option>
                          <option value={0}>0% (Exempt Sec 194C(6) Declared)</option>
                        </select>
                      </div>
                    </div>

                    {/* Fuel Station Details if Diesel Advance given */}
                    {(Number(tripForm.marketVehicleDetails?.fuelAdvance) > 0 || Number(tripForm.fuelAdvance) > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                        <div>
                          <Label className="text-[11px] font-medium text-amber-900">Diesel Pump Station Name</Label>
                          <Input
                            placeholder="e.g. IOCL Behror Highway Fuel Hub"
                            value={tripForm.marketVehicleDetails?.fuelStationName || ""}
                            onChange={(e) =>
                              setTripForm((prev) => ({
                                ...prev,
                                marketVehicleDetails: {
                                  ...prev.marketVehicleDetails,
                                  fuelStationName: e.target.value,
                                },
                              }))
                            }
                            className="mt-1 h-8 border-amber-200 bg-white text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] font-medium text-amber-900">Fuel Slip / Coupon Number</Label>
                          <Input
                            placeholder="e.g. SLIP-8842"
                            value={tripForm.marketVehicleDetails?.fuelSlipNumber || ""}
                            onChange={(e) =>
                              setTripForm((prev) => ({
                                ...prev,
                                marketVehicleDetails: {
                                  ...prev.marketVehicleDetails,
                                  fuelSlipNumber: e.target.value,
                                },
                              }))
                            }
                            className="mt-1 h-8 border-amber-200 bg-white text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}

                    {/* Live Financial Calculation Card */}
                    {(() => {
                      const agreed = Number(tripForm.marketVehicleDetails?.agreedFreight) || 0;
                      const cash = Number(tripForm.marketVehicleDetails?.advancePaid) || 0;
                      const diesel = Number(tripForm.marketVehicleDetails?.fuelAdvance) || 0;
                      const rate = Number(tripForm.marketVehicleDetails?.tdsRate) || 0;
                      const tds = Math.round((agreed * rate) / 100);
                      const bal = Math.max(0, agreed - cash - diesel - tds);

                      return (
                        <div className="rounded-xl bg-amber-950 text-white p-3 space-y-1.5 shadow-inner">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-amber-300 font-bold">LHA Financial Breakdown:</span>
                            <span className="text-[11px] text-amber-400 font-mono">
                              Total Agreed: ₹{agreed.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-amber-200/90 font-mono border-t border-amber-900/60 pt-1.5">
                            <span>Cash: -₹{cash.toLocaleString("en-IN")}</span>
                            <span>Diesel: -₹{diesel.toLocaleString("en-IN")}</span>
                            <span>TDS ({rate}%): -₹{tds.toLocaleString("en-IN")}</span>
                            <span className="text-emerald-400 font-bold text-xs bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/40">
                              Balance at Unloading: ₹{bal.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700">Driver Assignment</span>
                  {hasFleet && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        onChange={(e) => {
                          const sel = fleetDrivers.find((d) => d._id === e.target.value);
                          if (sel) {
                            setTripForm((prev) => ({
                              ...prev,
                              driver: {
                                name: sel.name,
                                phone: sel.phone,
                                licenseNumber: sel.licenseNumber,
                              },
                            }));
                          }
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-indigo-700 shadow-sm"
                      >
                        <option value="">Select from Registered Drivers ({fleetDrivers.length})...</option>
                        {fleetDrivers.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.name} ({d.phone}) - DL: {d.licenseNumber}
                          </option>
                        ))}
                      </select>
                      {canCreateDriver && (
                        <button
                          type="button"
                          onClick={() => setQuickDriverOpen(true)}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-700 transition"
                        >
                          + Quick Add Driver
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-xs font-bold text-slate-700">Driver Full Name *</Label>
                    <Input
                      required
                      placeholder="e.g. Ramesh Kumar"
                      value={tripForm.driver.name}
                      onChange={(e) =>
                        setTripForm({
                          ...tripForm,
                          driver: { ...tripForm.driver, name: e.target.value },
                        })
                      }
                      className="mt-1 h-10 border-slate-200 bg-white text-xs shadow-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-bold text-slate-700">Driver Mobile Phone</Label>
                    <Input
                      placeholder="9876543210"
                      value={tripForm.driver.phone}
                      onChange={(e) =>
                        setTripForm({
                          ...tripForm,
                          driver: { ...tripForm.driver, phone: e.target.value },
                        })
                      }
                      className="mt-1 h-10 border-slate-200 bg-white text-xs font-mono shadow-sm"
                    />
                  </div>

                  <div>
                    <Label className="text-xs font-bold text-slate-700">Driving License #</Label>
                    <Input
                      placeholder="DL-1420110012345"
                      value={tripForm.driver.licenseNumber}
                      onChange={(e) =>
                        setTripForm({
                          ...tripForm,
                          driver: {
                            ...tripForm.driver,
                            licenseNumber: e.target.value.toUpperCase(),
                          },
                        })
                      }
                      className="mt-1 h-10 border-slate-200 bg-white text-xs font-mono uppercase shadow-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Cash Advance to Driver (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={tripForm.advanceToDriver}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, advanceToDriver: e.target.value })
                    }
                    className="mt-1 border-slate-200 bg-white text-xs font-mono"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Diesel / Fuel Advance (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={tripForm.fuelAdvance}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, fuelAdvance: e.target.value })
                    }
                    className="mt-1 border-slate-200 bg-white text-xs font-mono"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">Start Odometer Reading (km)</Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={tripForm.odometerStart}
                    onChange={(e) =>
                      setTripForm({ ...tripForm, odometerStart: e.target.value })
                    }
                    className="mt-1 border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Consignment LR Loading Selection (only when LR module is enabled) */}
            {hasLR && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider block">
                    3. Select Consignments (LRs) to Load
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Showing generated LRs available at selected origin branch.
                  </p>
                </div>

                {availableLRs.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={selectAllLRs}
                    className="rounded-xl text-xs font-bold border-slate-200"
                  >
                    {selectedLRIds.length === availableLRs.length
                      ? "Deselect All"
                      : "Select All LRs"}
                  </Button>
                )}
              </div>

              {loadingLRs ? (
                <div className="py-8 flex items-center justify-center text-slate-500 gap-2 text-xs">
                  <Loader2 className="size-5 animate-spin text-blue-600" />
                  Loading available consignments...
                </div>
              ) : availableLRs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50">
                  No pending LRs found for this origin branch. Please issue an LR first from the LR / Bilty module.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-auto max-h-60">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold sticky top-0">
                      <tr>
                        <th className="p-2.5 w-10 text-center"></th>
                        <th className="p-2.5">LR # & Date</th>
                        <th className="p-2.5">Shipper ➔ Receiver</th>
                        <th className="p-2.5">Packages</th>
                        <th className="p-2.5 text-right">Weight (kg)</th>
                        <th className="p-2.5 text-right">Freight (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {availableLRs.map((lr) => {
                        const isChecked = selectedLRIds.includes(lr._id);
                        return (
                          <tr
                            key={lr._id}
                            onClick={() => toggleLRSelection(lr._id)}
                            className={`cursor-pointer transition hover:bg-blue-50/50 ${
                              isChecked ? "bg-blue-50" : ""
                            }`}
                          >
                            <td className="p-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                            </td>
                            <td className="p-2.5 font-mono font-bold text-blue-700">
                              {lr.lrNumber}
                              <div className="text-[10px] text-slate-400 font-normal">
                                {new Date(lr.lrDate).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="p-2.5">
                              <div className="font-semibold text-slate-900">
                                {lr.consignor?.name}
                              </div>
                              <div className="text-slate-500 text-[10px]">
                                ➔ {lr.consignee?.name} ({lr.destinationCity})
                              </div>
                            </td>
                            <td className="p-2.5 font-semibold text-slate-700">
                              {lr.totalPackages} pkgs
                            </td>
                            <td className="p-2.5 text-right font-mono font-semibold text-slate-800">
                              {(lr.totalChargedWeightKg || lr.totalActualWeightKg || 0).toLocaleString()} kg
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                              ₹{(lr.freightBreakup?.netTotal || 0).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Selection Summary Bar */}
              <div className="rounded-xl bg-blue-50 p-3 flex flex-wrap items-center justify-between gap-3 border border-blue-200">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 text-[10px] block uppercase font-bold">Selected LRs</span>
                    <span className="text-base font-black text-blue-700">{selectedLRIds.length}</span>
                  </div>
                  <div className="border-l border-blue-200 pl-4">
                    <span className="text-slate-500 text-[10px] block uppercase font-bold">Total Packages</span>
                    <span className="text-base font-black text-slate-900">{selectedPackages} pkgs</span>
                  </div>
                  <div className="border-l border-blue-200 pl-4">
                    <span className="text-slate-500 text-[10px] block uppercase font-bold">Total Weight</span>
                    <span className="text-base font-black text-slate-900">{selectedWeightKg.toLocaleString()} kg</span>
                  </div>
                </div>

                <span className="text-[11px] font-semibold text-blue-800">
                  ⚡ Atomic sequence: <strong>TRIP/0001</strong> initialized upon submission.
                </span>
              </div>

              {/* Truck Payload Capacity & Overload Blocker Widget (Blueprint Checklist #7 & Section 6) */}
              <div
                className={`rounded-xl p-3.5 border transition-all ${
                  isTripOverloaded
                    ? "bg-rose-50/80 border-rose-300 shadow-sm"
                    : capacityUtilizationPercent >= 85
                    ? "bg-amber-50/70 border-amber-300"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                  <div className="flex items-center gap-2">
                    <Scale className={`size-4 ${isTripOverloaded ? "text-rose-600" : "text-slate-700"}`} />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Truck Payload Capacity Utilization (MVA Compliance)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-medium">
                      Rated Limit:{" "}
                      <strong className="font-mono text-slate-800">
                        {currentVehicleCapacityKg.toLocaleString()} kg
                      </strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono border ${
                        isTripOverloaded
                          ? "bg-rose-100 text-rose-800 border-rose-300 animate-pulse"
                          : capacityUtilizationPercent >= 85
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-emerald-100 text-emerald-800 border-emerald-300"
                      }`}
                    >
                      {capacityUtilizationPercent}% {isTripOverloaded ? "OVERLOAD" : "Loaded"}
                    </span>
                  </div>
                </div>

                {/* Visual Progress Bar */}
                <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden shadow-inner flex">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isTripOverloaded
                        ? "bg-gradient-to-r from-amber-500 to-rose-600"
                        : capacityUtilizationPercent >= 85
                        ? "bg-gradient-to-r from-blue-500 to-amber-500"
                        : "bg-gradient-to-r from-blue-500 to-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, capacityUtilizationPercent)}%` }}
                  />
                  {isTripOverloaded && (
                    <div
                      className="h-full bg-rose-700 animate-pulse"
                      style={{ width: `${Math.min(100, capacityUtilizationPercent - 100)}%` }}
                      title={`Excess Overload: ${overloadKg.toLocaleString()} kg`}
                    />
                  )}
                </div>

                {/* Overload Alert & Supervisor Override Panel */}
                {isTripOverloaded && (
                  <div className="mt-3 p-3 rounded-lg bg-white border border-rose-300 space-y-2 text-xs">
                    <div className="flex items-start gap-2 text-rose-700">
                      <AlertTriangle className="size-4 shrink-0 mt-0.5 text-rose-600" />
                      <div>
                        <span className="font-extrabold block">
                          CRITICAL OVERLOAD: Cargo payload ({selectedWeightKg.toLocaleString()} kg) exceeds registered truck limit ({currentVehicleCapacityKg.toLocaleString()} kg) by +{overloadKg.toLocaleString()} kg!
                        </span>
                        <p className="text-[11px] text-rose-600 mt-0.5">
                          Under Motor Vehicles Act Section 114/194, transport authorities will impound overloaded vehicles at highway weighbridges. Trip dispatch is locked by default.
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={overloadOverride}
                          onChange={(e) => setOverloadOverride(e.target.checked)}
                          className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                        />
                        <span className="text-xs font-bold text-rose-900">
                          Supervisor Overload Override Authorization
                        </span>
                      </label>

                      {overloadOverride && (
                        <input
                          type="text"
                          required={overloadOverride}
                          placeholder="State authorization reason / permit number..."
                          value={overloadOverrideReason}
                          onChange={(e) => setOverloadOverrideReason(e.target.value)}
                          className="h-8 rounded-lg border border-rose-300 bg-rose-50/50 px-2.5 text-xs text-rose-900 placeholder:text-rose-400 focus:outline-none focus:ring-1 focus:ring-rose-500 flex-1 max-w-sm"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createSubmitting || (hasLR && selectedLRIds.length === 0)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md flex items-center gap-2"
              >
                {createSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Generating Trip Manifest...
                  </>
                ) : (
                  <>
                    <Truck className="size-4" />
                    Generate Loading Manifest ({selectedLRIds.length} LRs)
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= FULL QUICK-ADD MASTER MODALS ================= */}
      <QuickAddVehicleModal
        open={quickVehicleOpen}
        onOpenChange={setQuickVehicleOpen}
        onCreated={(created) => {
          setFleetVehicles((prev) => [created, ...prev]);
          setSelectedVehicleCompliance(created.docHealth || null);
          setTripForm((prev) => ({
            ...prev,
            vehicleNumber: created.vehicleNumber,
            vehicleType: created.vehicleType || prev.vehicleType,
            isMarketVehicle: created.ownershipType === "MARKET",
            driver: {
              ...prev.driver,
              name: created.driverName || prev.driver.name,
              phone: created.driverPhone || prev.driver.phone,
            },
          }));
        }}
      />

      <QuickAddDriverModal
        open={quickDriverOpen}
        onOpenChange={setQuickDriverOpen}
        vehicles={fleetVehicles}
        onCreated={(created) => {
          setFleetDrivers((prev) => [created, ...prev]);
          setTripForm((prev) => ({
            ...prev,
            driver: {
              name: created.name,
              phone: created.phone || "",
              licenseNumber: created.licenseNumber || "",
            },
          }));
        }}
      />

      <QuickAddBrokerModal
        open={quickBrokerOpen}
        onOpenChange={setQuickBrokerOpen}
        onCreated={(created) => {
          setBrokers((prev) => [created, ...prev]);
          let tds = 1;
          if (created.tdsCategory === "COMPANY_2PCT") tds = 2;
          else if (created.tdsCategory === "EXEMPT_DECLARATION_0PCT") tds = 0;
          setTripForm((prev) => ({
            ...prev,
            isMarketVehicle: true,
            marketVehicleDetails: {
              ...prev.marketVehicleDetails,
              brokerId: created._id,
              brokerName: created.name || "",
              brokerPhone: created.phone || "",
              brokerPan: created.pan || "",
              tdsRate: tds,
            },
          }));
        }}
      />

      <QuickAddRouteModal
        open={quickRouteOpen}
        onOpenChange={setQuickRouteOpen}
        onCreated={(created) => {
          setRoutes((prev) => [created, ...prev]);
          setTripForm((prev) => ({
            ...prev,
            destinationCity: created.destinationCity || prev.destinationCity,
          }));
        }}
      />

      {/* ================= VIEW 360° TRIP MANIFEST MODAL ================= */}
      <Dialog
        open={viewModalOpen}
        onOpenChange={(open) => {
          setViewModalOpen(open);
          if (!open) clearUrlQueryParams(["viewId"]);
        }}
      >
        <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Truck className="size-5 text-blue-600" />
                Trip Sheet & Loading Manifest Profile
              </span>
              {viewTrip?.status && (
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 uppercase">
                  {viewTrip.status}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {viewLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="size-7 animate-spin text-blue-600" />
              <span>Loading complete trip manifest...</span>
            </div>
          ) : viewTrip ? (
            <div className="space-y-6 mt-4">
              {/* Header Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-base font-extrabold text-blue-700">
                    #{viewTrip.tripNumber}
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Date: {new Date(viewTrip.tripDate).toLocaleDateString()} • Created By: {viewTrip.createdBy?.name || "Dispatcher"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-800 block">
                    {viewTrip.originBranchId?.name} ➔ {viewTrip.destinationCity}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Branch Code: {viewTrip.originBranchId?.branchCode}
                  </span>
                </div>
              </div>

              {/* Truck & Driver Specifications */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <span className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
                    <Truck className="size-4 text-blue-600" /> Vehicle Specification
                  </span>
                  <div className="text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="text-slate-400">Truck Number:</span>{" "}
                      <span className="font-mono font-bold text-slate-900">{viewTrip.vehicleNumber}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">Body Type:</span>{" "}
                      <span className="font-medium">{viewTrip.vehicleType}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">Ownership:</span>{" "}
                      <span className="font-medium">{viewTrip.isMarketVehicle ? "Hired Market Vehicle" : "Company Fleet"}</span>
                    </p>
                    {viewTrip.isMarketVehicle && (
                      <>
                        <p>
                          <span className="text-slate-400">LHA #:</span>{" "}
                          <span className="font-mono font-bold text-amber-800">
                            {viewTrip.marketVehicleDetails?.lhaNumber || "Generated on Dispatch"}
                          </span>
                        </p>
                        <p>
                          <span className="text-slate-400">Broker:</span>{" "}
                          <span className="font-bold text-slate-900">
                            {viewTrip.marketVehicleDetails?.brokerName || "Direct Market Vehicle"}
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <span className="text-xs font-bold text-slate-900 uppercase flex items-center gap-1.5">
                    <User className="size-4 text-blue-600" /> Driver & Advances
                  </span>
                  <div className="text-xs text-slate-700 space-y-1">
                    <p>
                      <span className="text-slate-400">Driver Name:</span>{" "}
                      <span className="font-bold">{viewTrip.driver?.name}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">Driver Phone:</span>{" "}
                      <span className="font-medium">{viewTrip.driver?.phone || "N/A"}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">License:</span>{" "}
                      <span className="font-mono">{viewTrip.driver?.licenseNumber || "N/A"}</span>
                    </p>
                    <p>
                      <span className="text-slate-400">Driver Advance:</span>{" "}
                      <span className="font-mono font-bold text-slate-900">₹{(viewTrip.advanceToDriver || 0).toLocaleString()}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Loaded Consignments Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 uppercase">
                    Consignment Manifest ({viewTrip.lrIds?.length || 0} LRs Loaded)
                  </span>
                  <span className="text-xs font-bold text-blue-700">
                    Total: {viewTrip.totalPackages} pkgs • {(viewTrip.totalWeightKg || 0).toLocaleString()} kg
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full min-w-[500px] text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">LR #</th>
                        <th className="p-2.5">Consignor ➔ Consignee</th>
                        <th className="p-2.5">Packages</th>
                        <th className="p-2.5 text-right">Weight (kg)</th>
                        <th className="p-2.5 text-right">Freight</th>
                        <th className="p-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewTrip.lrIds?.map((lr) => (
                        <tr key={lr._id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-mono font-bold text-blue-700">
                            {lr.lrNumber}
                          </td>
                          <td className="p-2.5">
                            <span className="font-medium text-slate-900 block">{lr.consignor?.name}</span>
                            <span className="text-[10px] text-slate-400">➔ {lr.consignee?.name}</span>
                          </td>
                          <td className="p-2.5">{lr.totalPackages} pkgs</td>
                          <td className="p-2.5 text-right font-mono font-medium">
                            {(lr.totalChargedWeightKg || lr.totalActualWeightKg || 0).toLocaleString()} kg
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            ₹{(lr.freightBreakup?.netTotal || 0).toLocaleString()}
                          </td>
                          <td className="p-2.5 text-center">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 uppercase">
                              {lr.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Delivery & Proof of Delivery (POD) Section */}
              {viewTrip.deliveryAcknowledgment?.deliveredAt && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900 uppercase flex items-center gap-1.5">
                      <FileCheck className="size-4 text-emerald-600" /> Delivery Acknowledgment & POD Record
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      Condition: {viewTrip.deliveryAcknowledgment.condition}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
                    <div>
                      <span className="text-slate-400">Delivered On:</span>{" "}
                      <span className="font-semibold">
                        {new Date(viewTrip.deliveryAcknowledgment.deliveredAt).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Received By:</span>{" "}
                      <span className="font-semibold">{viewTrip.deliveryAcknowledgment.receivedBy || "Authorized Receiver"}</span>
                    </div>
                    {viewTrip.deliveryAcknowledgment.receiverRemarks && (
                      <div className="col-span-2">
                        <span className="text-slate-400">Receiver Remarks:</span>{" "}
                        <span className="font-medium">{viewTrip.deliveryAcknowledgment.receiverRemarks}</span>
                      </div>
                    )}
                  </div>

                  {viewTrip.deliveryAcknowledgment.podUrl && (
                    <div className="pt-2 border-t border-emerald-200/60 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800 block mb-1.5">
                          Attached Physical Proof of Delivery (POD):
                        </span>
                        <a
                          href={viewTrip.deliveryAcknowledgment.podUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl bg-white border border-emerald-300 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm hover:bg-emerald-50 transition"
                        >
                          <ImageIcon className="size-4 text-emerald-600" />
                          View Signed Scanned POD Document
                          <ExternalLink className="size-3" />
                        </a>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOpenWhatsAppTrip(viewTrip)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs gap-1.5 shadow-sm"
                      >
                        <Share2 className="size-3.5" />
                        Share POD on WhatsApp
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                {viewTrip.isMarketVehicle && (
                  <Button
                    variant="outline"
                    onClick={() => handleOpenPrintLha(viewTrip)}
                    className="rounded-xl border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs font-bold flex items-center gap-1.5 shadow-sm"
                  >
                    <FileText className="size-3.5 text-amber-700" /> Print LHA Agreement
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => handleOpenPrint(viewTrip)}
                  className="rounded-xl border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <FileDown className="size-3.5" /> PDF / Print Manifest
                </Button>
                <Button
                  onClick={() => setViewModalOpen(false)}
                  className="rounded-xl bg-slate-900 text-xs font-bold text-white"
                >
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* ================= DISPATCH TRUCK MODAL ================= */}
      <Dialog open={dispatchModalOpen} onOpenChange={setDispatchModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Send className="size-5 text-amber-600" />
              Dispatch Truck: #{dispatchTripData?.tripNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleDispatchSubmit} className="space-y-4 mt-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <p>
                <span className="text-slate-400">Truck:</span>{" "}
                <span className="font-mono font-bold text-slate-900">{dispatchTripData?.vehicleNumber}</span>
              </p>
              <p>
                <span className="text-slate-400">Destination:</span>{" "}
                <span className="font-bold text-slate-800">{dispatchTripData?.destinationCity}</span>
              </p>
              <p>
                <span className="text-slate-400">Driver:</span>{" "}
                <span className="font-semibold">{dispatchTripData?.driver?.name} ({dispatchTripData?.driver?.phone})</span>
              </p>
              <p>
                <span className="text-slate-400">Loaded Cargo:</span>{" "}
                <span className="font-semibold">{dispatchTripData?.lrIds?.length || 0} LRs ({dispatchTripData?.totalWeightKg} kg)</span>
              </p>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Driver Cash Advance (₹)</Label>
              <Input
                type="number"
                min="0"
                value={dispatchForm.advanceToDriver}
                onChange={(e) =>
                  setDispatchForm({ ...dispatchForm, advanceToDriver: e.target.value })
                }
                className="mt-1 border-slate-200 bg-white text-xs font-mono"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Fuel / Diesel Advance (₹)</Label>
              <Input
                type="number"
                min="0"
                value={dispatchForm.fuelAdvance}
                onChange={(e) =>
                  setDispatchForm({ ...dispatchForm, fuelAdvance: e.target.value })
                }
                className="mt-1 border-slate-200 bg-white text-xs font-mono"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Start Odometer Reading (km)</Label>
              <Input
                type="number"
                min="0"
                value={dispatchForm.odometerStart}
                onChange={(e) =>
                  setDispatchForm({ ...dispatchForm, odometerStart: e.target.value })
                }
                className="mt-1 border-slate-200 bg-white text-xs font-mono"
              />
            </div>

            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 border border-amber-200">
              ⚡ Dispatching this trip will mark all loaded consignments as <strong>In-Transit</strong> on highways.
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDispatchModalOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={dispatchSubmitting}
                className="rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-700 flex items-center gap-1.5"
              >
                {dispatchSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <Send className="size-3.5" /> Confirm Departure
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MULTI-FACTOR DIGITAL e-POD & CLAIMS MODAL ================= */}
      <TripDeliveryEpodModal
        open={deliveryModalOpen}
        onOpenChange={setDeliveryModalOpen}
        trip={deliveryTripData}
        onDeliveryComplete={handleDeliverySubmit}
      />

      {/* ================= SETTLE CLAIM MODAL ================= */}
      <Dialog open={settleModalOpen} onOpenChange={setSettleModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <CheckCheck className="size-5 text-emerald-600" />
              Settle Discrepancy #{activeClaimToSettle?.certificateNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSettleClaimSubmit} className="space-y-4 mt-2">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
              <p><span className="text-slate-500">Trip #:</span> <span className="font-bold">{activeClaimToSettle?.tripNumber}</span></p>
              <p><span className="text-slate-500">Consignee:</span> <span className="font-semibold">{activeClaimToSettle?.consigneeName}</span></p>
              <p><span className="text-slate-500">Original Claimed:</span> <span className="font-bold text-rose-700">₹{(activeClaimToSettle?.claimedAmount || 0).toLocaleString("en-IN")}</span></p>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Settled Recovery Amount (₹) *</Label>
              <Input
                type="number"
                min="0"
                required
                value={settleForm.settledAmount}
                onChange={(e) => setSettleForm({ ...settleForm, settledAmount: Number(e.target.value) })}
                className="mt-1 text-xs rounded-xl font-bold text-emerald-700"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Determined Liability Attribution *</Label>
              <select
                value={settleForm.liabilityAssignedTo}
                onChange={(e) => setSettleForm({ ...settleForm, liabilityAssignedTo: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-800 font-semibold"
              >
                <option value="TRANSPORTER">Transporter Account (Company Loss)</option>
                <option value="DRIVER">Driver Liability (Deduct from Driver Settlement)</option>
                <option value="MARKET_BROKER">Market Broker (Deduct from LHA Settlement)</option>
                <option value="CONSIGNOR_PACKAGING">Consignor Faulty Packaging (Dispute Waived)</option>
                <option value="INSURANCE_CLAIM">Marine Insurance Claim Approved</option>
              </select>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Settlement Notes / Agreement Ref</Label>
              <Input
                placeholder="e.g. Settled with consignee at 50% replacement value"
                value={settleForm.settlementNotes}
                onChange={(e) => setSettleForm({ ...settleForm, settlementNotes: e.target.value })}
                className="mt-1 text-xs rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSettleModalOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={settlingSubmitting}
                className="rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 flex items-center gap-1.5"
              >
                {settlingSubmitting ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />}
                Confirm Settlement
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= PRINTABLE e-POD MODAL ================= */}
      <EpodPrintableModal
        open={epodPrintModalOpen}
        onOpenChange={setEpodPrintModalOpen}
        trip={selectedTripForEpod}
        company={user?.companyId}
      />

      {/* ================= PRINTABLE SHORTAGE & DAMAGE CERTIFICATE (SDC) ================= */}
      <ClaimCertificatePrintableModal
        open={claimPrintModalOpen}
        onOpenChange={setClaimPrintModalOpen}
        claim={selectedClaimForPrint}
        company={user?.companyId}
      />

      {/* ================= DRIVER TRIP EXPENSE SETTLEMENT MODAL ================= */}
      <DriverTripSettlementModal
        open={driverSettlementModalOpen}
        onOpenChange={(val) => {
          setDriverSettlementModalOpen(val);
          if (!val) setSelectedSettlementForPrint(null);
        }}
        trip={selectedTripForDriverSettlement}
        existingSettlement={selectedSettlementForPrint}
        onSettlementSuccess={handleDriverSettlementSuccess}
      />

      {/* ================= PRINTABLE DRIVER SETTLEMENT SHEET (HISAAB PARCHI) ================= */}
      <DriverSettlementPrintableModal
        open={driverSettlementPrintModalOpen}
        onOpenChange={setDriverSettlementPrintModalOpen}
        settlement={selectedSettlementForPrint}
        companyName={user?.companyId?.name || "Jaipur Golden Logistics Ltd"}
        onEdit={(st) => {
          setDriverSettlementPrintModalOpen(false);
          setSelectedTripForDriverSettlement(
            st.tripId && typeof st.tripId === "object"
              ? st.tripId
              : {
                  _id: st.tripId,
                  tripNumber: st.tripNumber,
                  vehicleNumber: st.vehicleNumber,
                  driverName: st.driverName,
                }
          );
          setSelectedSettlementForPrint(st);
          setDriverSettlementModalOpen(true);
        }}
      />

      {/* ================= PRINT LOADING CHALLAN MODAL ================= */}
      <TripLoadingChallanModal
        open={printModalOpen}
        onOpenChange={setPrintModalOpen}
        printTripData={printTripData}
        companyName={user?.companyId?.name}
        downloadingManifestPdf={downloadingManifestPdf}
        onDownloadPdf={handleDownloadManifestPdf}
      />

      {/* ================= CANCEL TRIP MODAL ================= */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-rose-600">
              <XCircle className="size-5" />
              Cancel Trip Sheet: #{cancelTripData?.tripNumber}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCancelSubmit} className="space-y-4 mt-3">
            <p className="text-xs text-slate-600">
              Are you sure you want to cancel this trip? All {cancelTripData?.lrIds?.length || 0} loaded Lorry Receipts will be unlinked and returned to the unassigned queue.
            </p>

            <div>
              <Label className="text-xs font-bold text-slate-700">Reason for Cancellation *</Label>
              <Input
                required
                placeholder="e.g. Truck breakdown, Driver unavailable, Route change"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="mt-1 border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelModalOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Never Mind
              </Button>
              <Button
                type="submit"
                disabled={cancelSubmitting || !cancelReason.trim()}
                className="rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700"
              >
                {cancelSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Confirm Cancellation"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= WHATSAPP TRIP SHARE MODAL ================= */}
      <WhatsAppShareModal
        open={whatsAppTripOpen}
        onOpenChange={setWhatsAppTripOpen}
        title={whatsAppTripData.title || "Share Highway Dispatch via WhatsApp"}
        defaultPhone={whatsAppTripData.driverPhone}
        consignorPhone={whatsAppTripData.driverPhone}
        consignorName={whatsAppTripData.driverName || "Driver / Receiver"}
        initialMessage={whatsAppTripData.message}
      />

      {/* ================= E-WAY BILL PART-B UPDATE MODAL ================= */}
      <TripEwayPartBModal
        open={ewayModalOpen}
        onOpenChange={setEwayModalOpen}
        selectedTripForEway={selectedTripForEway}
        companyName={user?.companyId?.name}
        ewaySuccessSlip={ewaySuccessSlip}
        ewayForm={ewayForm}
        setEwayForm={setEwayForm}
        ewaySubmitting={ewaySubmitting}
        onSubmit={handleEwaySubmit}
      />

      {/* ================= LORRY HIRE AGREEMENT (LHA) MODAL ================= */}
      <LorryHireAgreementModal
        open={printLhaModalOpen}
        onOpenChange={setPrintLhaModalOpen}
        trip={printLhaTripData}
        company={user?.companyId}
      />

      {/* ================= PART-LOAD (PTL) COST ALLOCATION MODAL ================= */}
      <PartLoadCostModal
        open={partLoadModalOpen}
        onOpenChange={setPartLoadModalOpen}
        trip={selectedTripForPartLoad}
        onSuccess={() => {
          loadTripsData();
        }}
      />

      {/* ================= TRUCK-TO-TRUCK TRANSSHIPMENT 1-CLICK MODAL ================= */}
      <TripTransshipmentModal
        open={transshipModalOpen}
        onOpenChange={setTransshipModalOpen}
        selectedTripForTransship={selectedTripForTransship}
        fleetVehicles={fleetVehicles}
        fleetDrivers={fleetDrivers}
        transshipForm={transshipForm}
        setTransshipForm={setTransshipForm}
        transshipSubmitting={transshipSubmitting}
        onSubmit={handleTransshipSubmit}
      />
    </div>
  );
}

