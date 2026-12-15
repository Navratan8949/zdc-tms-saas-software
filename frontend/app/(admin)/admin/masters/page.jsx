"use client";
import { useState, useEffect, Suspense } from "react";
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
  Users,
  Package,
  MapPin,
  Search,
  Plus,
  Eye,
  Pencil,
  Power,
  Loader2,
  Building2,
  Phone,
  Mail,
  CreditCard,
  Layers,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Truck,
  FileSpreadsheet,
  Download,
  Handshake,
} from "lucide-react";
import { MastersBrokersTab } from "@/components/admin/masters-brokers-tab";
import { MastersRateContractsTab } from "@/components/admin/masters-rate-contracts-tab";
import {
  getParties,
  createParty,
  updateParty,
  deleteParty,
  bulkImportParties,
  exportParties,
  getCommodities,
  createCommodity,
  updateCommodity,
  deleteCommodity,
  getRoutes,
  createRoute,
  updateRoute,
  deleteRoute,
} from "@/service/master.service";
import { BulkImportModal, exportToCSV } from "@/components/admin/bulk-import-modal";
import { toast } from "sonner";
import api from "@/service/api";
import { useCompanyModules } from "@/hooks/useCompanyModules";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";

function MastersPageContent() {
  const { hasVendorPortal, hasQuotation, hasFleet } = useCompanyModules();
  const [kycModalResult, setKycModalResult] = useState(null);
  const [verifyingPartyGst, setVerifyingPartyGst] = useState(false);
  const [verifyingPartyPan, setVerifyingPartyPan] = useState(false);

  const handleVerifyPartyPan = async (formState, setFormState) => {
    const pan = String(formState?.pan || "").trim().toUpperCase();
    if (pan.length !== 10) {
      toast.error("Please enter a 10-character PAN first");
      return;
    }
    setVerifyingPartyPan(true);
    try {
      const res = await api.post("/gst/verify-pan", {
        pan,
        name: formState.name,
      });
      const d = res.data?.data || {};
      setFormState((prev) => ({
        ...prev,
        pan,
        name: prev.name || d.registeredName || "",
      }));
      toast.success(res.data?.message || "PAN verified!");
      setKycModalResult({
        type: "PAN",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid PAN");
    } finally {
      setVerifyingPartyPan(false);
    }
  };

  const handleVerifyPartyGst = async (formState, setFormState) => {
    const gstin = String(formState?.gstin || "").trim().toUpperCase();
    if (gstin.length !== 15) {
      toast.error("Please enter a 15-character GSTIN first");
      return;
    }
    setVerifyingPartyGst(true);
    try {
      const res = await api.post("/gst/verify", {
        gstin,
        businessName: formState.name,
      });
      const d = res.data?.data || {};
      setFormState((prev) => ({
        ...prev,
        gstin,
        pan: prev.pan || d.pan || "",
        name: prev.name || d.tradeName || d.legalName || "",
        address: {
          ...(prev.address || {}),
          line1: prev.address?.line1 || d.address || "",
          city: prev.address?.city || d.city || "",
          state: prev.address?.state || d.stateName || d.state || "",
          pincode: prev.address?.pincode || d.pincode || "",
        },
      }));
      toast.success(res.data?.message || "GSTIN verified!");
      setKycModalResult({
        type: "GST",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid GSTIN");
    } finally {
      setVerifyingPartyGst(false);
    }
  };
  const searchParams = useSearchParams();
  const params = useParams();
  const tabParam = params?.tab || searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    ["parties", "commodities", "routes", "brokers", "contracts"].includes(tabParam)
      ? tabParam
      : "parties"
  );

  useEffect(() => {
    if (tabParam && ["parties", "commodities", "routes", "brokers", "contracts"].includes(tabParam)) {
      if (tabParam === "brokers" && !hasVendorPortal) {
        setActiveTab("parties");
      } else if (tabParam === "contracts" && !hasQuotation) {
        setActiveTab("parties");
      } else {
        setActiveTab(tabParam);
      }
    }
  }, [tabParam, hasVendorPortal, hasQuotation]);

  // ================= TAB 1: PARTIES STATE =================
  const [parties, setParties] = useState([]);
  const [partiesLoading, setPartiesLoading] = useState(true);
  const [partySearch, setPartySearch] = useState("");
  const [partyTypeFilter, setPartyTypeFilter] = useState("ALL");
  const [includeInactiveParties, setIncludeInactiveParties] = useState(false);

  // Party Modals
  const [createPartyOpen, setCreatePartyOpen] = useState(false);
  const [createPartySubmitting, setCreatePartySubmitting] = useState(false);
  const [partyForm, setPartyForm] = useState({
    name: "",
    partyType: "BOTH",
    contactPerson: "",
    phone: "",
    email: "",
    gstin: "",
    pan: "",
    address: { street: "", city: "", state: "", pincode: "" },
    defaultPaymentMode: "TBB",
    creditLimit: 0,
    creditDays: 30,
  });

  const [editPartyOpen, setEditPartyOpen] = useState(false);
  const [editPartySubmitting, setEditPartySubmitting] = useState(false);
  const [selectedParty, setSelectedParty] = useState(null);
  const [editPartyForm, setEditPartyForm] = useState({
    name: "",
    partyType: "BOTH",
    contactPerson: "",
    phone: "",
    email: "",
    gstin: "",
    pan: "",
    address: { street: "", city: "", state: "", pincode: "" },
    defaultPaymentMode: "TBB",
    creditLimit: 0,
    creditDays: 30,
    isActive: true,
  });

  const [viewPartyOpen, setViewPartyOpen] = useState(false);
  const [viewPartyData, setViewPartyData] = useState(null);
  const [importPartiesOpen, setImportPartiesOpen] = useState(false);

  const samplePartyHeaders = [
    "name",
    "partyType",
    "contactPerson",
    "phone",
    "email",
    "gstin",
    "pan",
    "address",
    "city",
    "state",
    "pincode",
    "defaultPaymentMode",
    "creditLimit",
    "creditDays",
  ];

  const samplePartyRows = [
    [
      "Reliance Logistics Consignee",
      "CONSIGNEE",
      "Amit Patel",
      "9876543211",
      "amit@reliance.com",
      "08AABCR1234M1Z5",
      "AABCR1234M",
      "Phase 2 RIICO Industrial Area",
      "Jaipur",
      "Rajasthan",
      "302013",
      "TBB",
      "500000",
      "30",
    ],
    [
      "Tata Steel Consignor",
      "CONSIGNOR",
      "Vikas Sharma",
      "9876543210",
      "vikas@tatasteel.com",
      "27AAACT2727Q1ZW",
      "AAACT2727Q",
      "Kalinganagar Complex",
      "Mumbai",
      "Maharashtra",
      "400001",
      "PAID",
      "1000000",
      "45",
    ],
  ];

  const validatePartyRow = (row) => {
    if (!row.name || !row.name.trim()) {
      return { valid: false, error: "Missing party name" };
    }
    return { valid: true };
  };

  const handleExportParties = async () => {
    try {
      toast.loading("Exporting parties...", { id: "export-parties" });
      const res = await exportParties();
      if (res?.data && res.data.length > 0) {
        exportToCSV(`Parties_Master_${new Date().toISOString().split("T")[0]}`, res.data);
        toast.success(`Exported ${res.data.length} parties successfully!`, { id: "export-parties" });
      } else {
        toast.error("No parties found to export.", { id: "export-parties" });
      }
    } catch (err) {
      toast.error("Failed to export parties", { id: "export-parties" });
    }
  };

  // ================= TAB 2: COMMODITIES STATE =================
  const [commodities, setCommodities] = useState([]);
  const [commoditiesLoading, setCommoditiesLoading] = useState(true);
  const [commoditySearch, setCommoditySearch] = useState("");
  const [commodityCategoryFilter, setCommodityCategoryFilter] = useState("");
  const [includeInactiveCommodities, setIncludeInactiveCommodities] = useState(false);

  // Commodity Modals
  const [createCommodityOpen, setCreateCommodityOpen] = useState(false);
  const [createCommoditySubmitting, setCreateCommoditySubmitting] = useState(false);
  const [commodityForm, setCommodityForm] = useState({
    name: "",
    category: "GENERAL",
    packagingType: "BAGS",
    unitOfMeasure: "KG",
    hsnCode: "",
    isHazardous: false,
    standardRatePerUnit: 0,
  });

  const [editCommodityOpen, setEditCommodityOpen] = useState(false);
  const [editCommoditySubmitting, setEditCommoditySubmitting] = useState(false);
  const [selectedCommodity, setSelectedCommodity] = useState(null);
  const [editCommodityForm, setEditCommodityForm] = useState({
    name: "",
    category: "GENERAL",
    packagingType: "BAGS",
    unitOfMeasure: "KG",
    hsnCode: "",
    isHazardous: false,
    standardRatePerUnit: 0,
    isActive: true,
  });

  // ================= TAB 3: ROUTES STATE =================
  const [routes, setRoutes] = useState([]);
  const [routesLoading, setRoutesLoading] = useState(true);
  const [routeSearch, setRouteSearch] = useState("");
  const [includeInactiveRoutes, setIncludeInactiveRoutes] = useState(false);

  // Route Modals
  const [createRouteOpen, setCreateRouteOpen] = useState(false);
  const [createRouteSubmitting, setCreateRouteSubmitting] = useState(false);
  const [routeForm, setRouteForm] = useState({
    originCity: "",
    destinationCity: "",
    distanceKm: 0,
    transitHours: 24,
    viaCheckpointsText: "",
    standardFtlRate: 0,
    standardPtlRatePerKg: 0,
  });

  const [editRouteOpen, setEditRouteOpen] = useState(false);
  const [editRouteSubmitting, setEditRouteSubmitting] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [editRouteForm, setEditRouteForm] = useState({
    originCity: "",
    destinationCity: "",
    distanceKm: 0,
    transitHours: 24,
    viaCheckpointsText: "",
    standardFtlRate: 0,
    standardPtlRatePerKg: 0,
    isActive: true,
  });

  // ================= LOADERS =================
  const loadPartiesList = async () => {
    try {
      setPartiesLoading(true);
      const res = await getParties({
        search: partySearch,
        partyType: partyTypeFilter,
        includeInactive: includeInactiveParties,
      });
      setParties(res.parties || []);
    } catch (err) {
      toast.error("Failed to load parties");
    } finally {
      setPartiesLoading(false);
    }
  };

  const loadCommoditiesList = async () => {
    try {
      setCommoditiesLoading(true);
      const res = await getCommodities({
        search: commoditySearch,
        category: commodityCategoryFilter,
        includeInactive: includeInactiveCommodities,
      });
      setCommodities(res.commodities || []);
    } catch (err) {
      toast.error("Failed to load commodities");
    } finally {
      setCommoditiesLoading(false);
    }
  };

  const loadRoutesList = async () => {
    try {
      setRoutesLoading(true);
      const res = await getRoutes({
        search: routeSearch,
        includeInactive: includeInactiveRoutes,
      });
      setRoutes(res.routes || []);
    } catch (err) {
      toast.error("Failed to load routes");
    } finally {
      setRoutesLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "parties") loadPartiesList();
  }, [activeTab, partySearch, partyTypeFilter, includeInactiveParties]);

  useEffect(() => {
    if (activeTab === "commodities") loadCommoditiesList();
  }, [activeTab, commoditySearch, commodityCategoryFilter, includeInactiveCommodities]);

  useEffect(() => {
    if (activeTab === "routes") loadRoutesList();
  }, [activeTab, routeSearch, includeInactiveRoutes]);

  // ================= PARTY HANDLERS =================
  const handleCreateParty = async (e) => {
    e.preventDefault();
    setCreatePartySubmitting(true);
    try {
      await createParty(partyForm);
      toast.success(`Party '${partyForm.name}' added successfully!`);
      setCreatePartyOpen(false);
      setPartyForm({
        name: "",
        partyType: "BOTH",
        contactPerson: "",
        phone: "",
        email: "",
        gstin: "",
        pan: "",
        address: { street: "", city: "", state: "", pincode: "" },
        defaultPaymentMode: "TBB",
        creditLimit: 0,
        creditDays: 30,
      });
      loadPartiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create party");
    } finally {
      setCreatePartySubmitting(false);
    }
  };

  const handleOpenEditParty = (p) => {
    setSelectedParty(p);
    setEditPartyForm({
      name: p.name || "",
      partyType: p.partyType || "BOTH",
      contactPerson: p.contactPerson || "",
      phone: p.phone || "",
      email: p.email || "",
      gstin: p.gstin || "",
      pan: p.pan || "",
      address: {
        street: p.address?.street || "",
        city: p.address?.city || "",
        state: p.address?.state || "",
        pincode: p.address?.pincode || "",
      },
      defaultPaymentMode: p.defaultPaymentMode || "TBB",
      creditLimit: p.creditLimit || 0,
      creditDays: p.creditDays || 30,
      isActive: p.isActive !== false,
    });
    setEditPartyOpen(true);
  };

  const handleEditPartySubmit = async (e) => {
    e.preventDefault();
    if (!selectedParty) return;
    setEditPartySubmitting(true);
    try {
      await updateParty(selectedParty._id, editPartyForm);
      toast.success(`Party '${editPartyForm.name}' updated successfully!`);
      setEditPartyOpen(false);
      loadPartiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update party");
    } finally {
      setEditPartySubmitting(false);
    }
  };

  const handleTogglePartyStatus = async (p) => {
    const actionLabel = p.isActive !== false ? "deactivate" : "activate";
    if (!confirm(`Are you sure you want to ${actionLabel} party '${p.name}'?`)) return;
    try {
      const res = await deleteParty(p._id);
      toast.success(res.message || "Party status updated");
      loadPartiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  // ================= COMMODITY HANDLERS =================
  const handleCreateCommodity = async (e) => {
    e.preventDefault();
    setCreateCommoditySubmitting(true);
    try {
      await createCommodity(commodityForm);
      toast.success(`Commodity '${commodityForm.name}' created!`);
      setCreateCommodityOpen(false);
      setCommodityForm({
        name: "",
        category: "GENERAL",
        packagingType: "BAGS",
        unitOfMeasure: "KG",
        hsnCode: "",
        isHazardous: false,
        standardRatePerUnit: 0,
      });
      loadCommoditiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create commodity");
    } finally {
      setCreateCommoditySubmitting(false);
    }
  };

  const handleOpenEditCommodity = (c) => {
    setSelectedCommodity(c);
    setEditCommodityForm({
      name: c.name || "",
      category: c.category || "GENERAL",
      packagingType: c.packagingType || "BAGS",
      unitOfMeasure: c.unitOfMeasure || "KG",
      hsnCode: c.hsnCode || "",
      isHazardous: !!c.isHazardous,
      standardRatePerUnit: c.standardRatePerUnit || 0,
      isActive: c.isActive !== false,
    });
    setEditCommodityOpen(true);
  };

  const handleEditCommoditySubmit = async (e) => {
    e.preventDefault();
    if (!selectedCommodity) return;
    setEditCommoditySubmitting(true);
    try {
      await updateCommodity(selectedCommodity._id, editCommodityForm);
      toast.success(`Commodity '${editCommodityForm.name}' updated!`);
      setEditCommodityOpen(false);
      loadCommoditiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update commodity");
    } finally {
      setEditCommoditySubmitting(false);
    }
  };

  const handleToggleCommodityStatus = async (c) => {
    const actionLabel = c.isActive !== false ? "deactivate" : "activate";
    if (!confirm(`Are you sure you want to ${actionLabel} commodity '${c.name}'?`)) return;
    try {
      const res = await deleteCommodity(c._id);
      toast.success(res.message || "Commodity status updated");
      loadCommoditiesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  // ================= ROUTE HANDLERS =================
  const handleCreateRoute = async (e) => {
    e.preventDefault();
    setCreateRouteSubmitting(true);
    try {
      const viaCheckpoints = routeForm.viaCheckpointsText
        ? routeForm.viaCheckpointsText.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      await createRoute({
        originCity: routeForm.originCity,
        destinationCity: routeForm.destinationCity,
        distanceKm: Number(routeForm.distanceKm),
        transitHours: Number(routeForm.transitHours),
        viaCheckpoints,
        standardFtlRate: Number(routeForm.standardFtlRate),
        standardPtlRatePerKg: Number(routeForm.standardPtlRatePerKg),
      });

      toast.success(`Route '${routeForm.originCity} ➔ ${routeForm.destinationCity}' created!`);
      setCreateRouteOpen(false);
      setRouteForm({
        originCity: "",
        destinationCity: "",
        distanceKm: 0,
        transitHours: 24,
        viaCheckpointsText: "",
        standardFtlRate: 0,
        standardPtlRatePerKg: 0,
      });
      loadRoutesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create route");
    } finally {
      setCreateRouteSubmitting(false);
    }
  };

  const handleOpenEditRoute = (r) => {
    setSelectedRoute(r);
    setEditRouteForm({
      originCity: r.originCity || "",
      destinationCity: r.destinationCity || "",
      distanceKm: r.distanceKm || 0,
      transitHours: r.transitHours || 24,
      viaCheckpointsText: (r.viaCheckpoints || []).join(", "),
      standardFtlRate: r.standardFtlRate || 0,
      standardPtlRatePerKg: r.standardPtlRatePerKg || 0,
      isActive: r.isActive !== false,
    });
    setEditRouteOpen(true);
  };

  const handleEditRouteSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRoute) return;
    setEditRouteSubmitting(true);
    try {
      const viaCheckpoints = editRouteForm.viaCheckpointsText
        ? editRouteForm.viaCheckpointsText.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      await updateRoute(selectedRoute._id, {
        originCity: editRouteForm.originCity,
        destinationCity: editRouteForm.destinationCity,
        distanceKm: Number(editRouteForm.distanceKm),
        transitHours: Number(editRouteForm.transitHours),
        viaCheckpoints,
        standardFtlRate: Number(editRouteForm.standardFtlRate),
        standardPtlRatePerKg: Number(editRouteForm.standardPtlRatePerKg),
        isActive: editRouteForm.isActive,
      });

      toast.success("Route updated successfully!");
      setEditRouteOpen(false);
      loadRoutesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update route");
    } finally {
      setEditRouteSubmitting(false);
    }
  };

  const handleToggleRouteStatus = async (r) => {
    const actionLabel = r.isActive !== false ? "deactivate" : "activate";
    if (
      !confirm(
        `Are you sure you want to ${actionLabel} route '${r.originCity} ➔ ${r.destinationCity}'?`
      )
    ) {
      return;
    }
    try {
      const res = await deleteRoute(r._id);
      toast.success(res.message || "Route status updated");
      loadRoutesList();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to toggle status");
    }
  };

  // ================= COLUMNS CONFIG =================
  const partyColumns = [
    {
      key: "name",
      label: "Party & Contact Person",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">{r.name}</span>
          <span className="text-xs text-slate-500">
            {r.contactPerson ? `${r.contactPerson} • ` : ""}
            {r.phone || "-"}
          </span>
        </div>
      ),
    },
    {
      key: "partyType",
      label: "Party Type",
      render: (r) => {
        let badgeColor = "bg-blue-50 text-blue-700 border-blue-200";
        if (r.partyType === "CONSIGNOR") badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (r.partyType === "CONSIGNEE") badgeColor = "bg-indigo-50 text-indigo-700 border-indigo-200";
        if (r.partyType === "BILLING_PARTY") badgeColor = "bg-amber-50 text-amber-700 border-amber-200";

        return (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold border ${badgeColor}`}>
            {r.partyType}
          </span>
        );
      },
    },
    {
      key: "gstin",
      label: "GSTIN & PAN",
      render: (r) => (
        <div className="flex flex-col font-mono text-xs">
          <span className="font-bold text-slate-800">{r.gstin || "Unregistered"}</span>
          <span className="text-slate-400 text-[10px]">{r.pan || "-"}</span>
        </div>
      ),
    },
    {
      key: "location",
      label: "City & State",
      render: (r) => (
        <span className="text-xs text-slate-700 font-medium">
          {[r.address?.city, r.address?.state].filter(Boolean).join(", ") || "-"}
        </span>
      ),
    },
    {
      key: "paymentMode",
      label: "Default Billing",
      render: (r) => (
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono font-bold text-slate-700">
          {r.defaultPaymentMode}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive !== false ? "Active" : "Inactive"}
        </span>
      ),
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
              setViewPartyData(r);
              setViewPartyOpen(true);
            }}
            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
            title="View 360° Profile"
          >
            <Eye className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEditParty(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Edit Party Details"
          >
            <Pencil className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleTogglePartyStatus(r)}
            className={`h-8 w-8 p-0 ${
              r.isActive !== false
                ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
            }`}
            title={r.isActive !== false ? "Deactivate Party" : "Activate Party"}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const commodityColumns = [
    {
      key: "name",
      label: "Commodity & Category",
      render: (r) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-900">{r.name}</span>
          <span className="text-xs text-blue-600 font-semibold">{r.category}</span>
        </div>
      ),
    },
    {
      key: "packagingType",
      label: "Packaging & UOM",
      render: (r) => (
        <div className="flex flex-col text-xs text-slate-700">
          <span className="font-semibold">{r.packagingType}</span>
          <span className="text-slate-400 font-mono text-[11px]">UOM: {r.unitOfMeasure}</span>
        </div>
      ),
    },
    {
      key: "hsnCode",
      label: "HSN Code",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-800">
          {r.hsnCode || "-"}
        </span>
      ),
    },
    {
      key: "standardRate",
      label: "Standard Rate",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-slate-900">
          {r.standardRatePerUnit > 0 ? `₹${r.standardRatePerUnit} / ${r.unitOfMeasure}` : "Dynamic Rate"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive !== false ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEditCommodity(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Edit Commodity"
          >
            <Pencil className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggleCommodityStatus(r)}
            className={`h-8 w-8 p-0 ${
              r.isActive !== false
                ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
            }`}
            title={r.isActive !== false ? "Deactivate" : "Activate"}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const routeColumns = [
    {
      key: "route",
      label: "Origin ➔ Destination",
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">{r.originCity}</span>
          <ArrowRight className="size-3.5 text-blue-600" />
          <span className="font-bold text-slate-900">{r.destinationCity}</span>
        </div>
      ),
    },
    {
      key: "distance",
      label: "Distance & Transit",
      render: (r) => (
        <div className="flex flex-col text-xs font-mono">
          <span className="font-bold text-slate-800">{r.distanceKm} KM</span>
          <span className="text-slate-500 font-sans text-[11px]">~{r.transitHours} Hours</span>
        </div>
      ),
    },
    {
      key: "viaCheckpoints",
      label: "Via Checkpoints",
      render: (r) => (
        <div className="flex flex-wrap gap-1 max-w-xs">
          {r.viaCheckpoints && r.viaCheckpoints.length > 0 ? (
            r.viaCheckpoints.map((cp, idx) => (
              <span
                key={idx}
                className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 font-medium"
              >
                {cp}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-400">Direct Highway</span>
          )}
        </div>
      ),
    },
    {
      key: "rates",
      label: "Base Standard Rates",
      render: (r) => (
        <div className="flex flex-col font-mono text-xs">
          <span className="text-slate-900 font-bold">FTL: ₹{r.standardFtlRate || 0}</span>
          <span className="text-slate-500 text-[10px]">PTL: ₹{r.standardPtlRatePerKg || 0}/kg</span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
            r.isActive !== false
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-rose-50 text-rose-700 border border-rose-200"
          }`}
        >
          {r.isActive !== false ? "Active Lane" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleOpenEditRoute(r)}
            className="h-8 w-8 p-0 text-slate-600 hover:text-amber-600 hover:bg-amber-50"
            title="Edit Route"
          >
            <Pencil className="size-4" />
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleToggleRouteStatus(r)}
            className={`h-8 w-8 p-0 ${
              r.isActive !== false
                ? "text-slate-600 hover:text-rose-600 hover:bg-rose-50"
                : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
            }`}
            title={r.isActive !== false ? "Deactivate" : "Activate"}
          >
            <Power className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  const MASTER_HEADERS = {
    parties: {
      title: "Parties (Shippers & Receivers)",
      description: "Manage Consignors, Consignees, and Billing Parties with GSTIN, credit limits, and contacts.",
    },
    commodities: {
      title: "Commodity & Goods Catalog",
      description: "Standardized HSN codes, packaging types, and hazardous/fragile freight classifications.",
    },
    routes: {
      title: "Routes & Transport Lanes",
      description: "Origin-destination corridors, highway distances, transit days, and standard lane rates.",
    },
    brokers: {
      title: "Brokers & Fleet Suppliers",
      description: "Attached/market truck brokers, TDS categories, PAN details, and supplier ledger links.",
    },
    contracts: {
      title: "Rate Contracts & Price Matrix",
      description: "Party-wise contracted lane rates, per-KG/per-ton slabs, and minimum freight rules.",
    },
  };
  const headerMeta = params?.tab && MASTER_HEADERS[activeTab]
    ? MASTER_HEADERS[activeTab]
    : {
        title: "Transport Masters Directory",
        description: "Core operational registry for Shippers (Consignors), Receivers (Consignees), Commodities, and Transport Routes.",
      };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={headerMeta.title}
        description={headerMeta.description}
      />

      {/* ================= TAB 1: PARTIES ================= */}
      {activeTab === "parties" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by party name, phone, GSTIN, or city..."
                  value={partySearch}
                  onChange={(e) => setPartySearch(e.target.value)}
                  className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
                />
              </div>

              <select
                value={partyTypeFilter}
                onChange={(e) => setPartyTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Party Types</option>
                <option value="CONSIGNOR">Consignors (Shippers)</option>
                <option value="CONSIGNEE">Consignees (Receivers)</option>
                <option value="BILLING_PARTY">Billing Accounts</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInactiveParties}
                  onChange={(e) => setIncludeInactiveParties(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show Deactivated Parties</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={handleExportParties}
                className="rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-sm flex items-center gap-1.5"
                title="Export all parties as CSV"
              >
                <Download className="size-3.5 text-slate-500" /> Export CSV
              </Button>
              <Button
                variant="outline"
                onClick={() => setImportPartiesOpen(true)}
                className="rounded-xl border-orange-200 bg-orange-50/50 text-xs font-bold text-orange-700 hover:bg-orange-100/60 shadow-sm flex items-center gap-1.5"
                title="Bulk import parties from CSV"
              >
                <FileSpreadsheet className="size-3.5 text-orange-600" /> Import CSV
              </Button>
              <Button
                onClick={() => setCreatePartyOpen(true)}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
              >
                <Plus className="size-4" /> Add New Party
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <DataTable
              columns={partyColumns}
              rows={parties}
              loading={partiesLoading}
              empty={
                <div className="flex flex-col items-center justify-center gap-3 py-6">
                  <div className="size-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                    <Users className="size-6" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-sm">No parties registered yet</p>
                    <p className="text-xs text-slate-400 mt-0.5">Register consignors (shippers), consignees (receivers), and corporate billing accounts.</p>
                  </div>
                  <Button
                    onClick={() => setCreatePartyOpen(true)}
                    className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-1.5"
                  >
                    <Plus className="size-4" /> Add New Party
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      )}

      {/* ================= TAB 2: COMMODITIES ================= */}
      {activeTab === "commodities" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by commodity name or HSN code..."
                  value={commoditySearch}
                  onChange={(e) => setCommoditySearch(e.target.value)}
                  className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
                />
              </div>

              <select
                value={commodityCategoryFilter}
                onChange={(e) => setCommodityCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 shadow-sm focus:outline-none cursor-pointer"
              >
                <option value="">All Categories</option>
                <option value="INDUSTRIAL">Industrial</option>
                <option value="FMCG">FMCG</option>
                <option value="AGRICULTURE">Agriculture</option>
                <option value="TEXTILES">Textiles</option>
                <option value="ELECTRONICS">Electronics</option>
                <option value="CHEMICALS">Chemicals</option>
                <option value="PHARMACEUTICALS">Pharmaceuticals</option>
                <option value="GENERAL">General</option>
              </select>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInactiveCommodities}
                  onChange={(e) => setIncludeInactiveCommodities(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show Inactive Commodities</span>
              </label>
            </div>

            <Button
              onClick={() => setCreateCommodityOpen(true)}
              className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
            >
              <Plus className="size-4" /> Add Commodity
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <DataTable
              columns={commodityColumns}
              rows={commodities}
              loading={commoditiesLoading}
              empty={
                <div className="flex flex-col items-center justify-center gap-3 py-6">
                  <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                    <Package className="size-6" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-sm">No commodities registered yet</p>
                    <p className="text-xs text-slate-400 mt-0.5">Define standard goods, HSN codes, and package types for automated bilty intake.</p>
                  </div>
                  <Button
                    onClick={() => setCreateCommodityOpen(true)}
                    className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-1.5"
                  >
                    <Plus className="size-4" /> Add Commodity
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      )}

      {/* ================= TAB 3: ROUTES ================= */}
      {activeTab === "routes" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="flex items-center gap-2 max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm flex-1">
                <Search className="size-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search by origin or destination city..."
                  value={routeSearch}
                  onChange={(e) => setRouteSearch(e.target.value)}
                  className="bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none flex-1 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeInactiveRoutes}
                  onChange={(e) => setIncludeInactiveRoutes(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Show Inactive Lanes</span>
              </label>
            </div>

            <Button
              onClick={() => setCreateRouteOpen(true)}
              className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-sm flex items-center gap-1.5"
            >
              <Plus className="size-4" /> Add Route Lane
            </Button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <DataTable
              columns={routeColumns}
              rows={routes}
              loading={routesLoading}
              empty={
                <div className="flex flex-col items-center justify-center gap-3 py-6">
                  <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                    <MapPin className="size-6" />
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-slate-800 text-sm">No transport routes configured</p>
                    <p className="text-xs text-slate-400 mt-0.5">Register origin-destination pairs, standard highway distance in KM, and transit duration.</p>
                  </div>
                  <Button
                    onClick={() => setCreateRouteOpen(true)}
                    className="mt-2 rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700 shadow-md shadow-blue-600/20 flex items-center gap-1.5"
                  >
                    <Plus className="size-4" /> Add Route Lane
                  </Button>
                </div>
              }
            />
          </div>
        </div>
      )}

      {/* ================= TAB 4: BROKERS & FLEET SUPPLIERS ================= */}
      {hasVendorPortal && activeTab === "brokers" && <MastersBrokersTab />}

      {/* ================= TAB 5: RATE CONTRACTS & PRICE MATRIX ================= */}
      {hasQuotation && activeTab === "contracts" && <MastersRateContractsTab />}

      {/* ================= CREATE PARTY MODAL ================= */}
      <Dialog open={createPartyOpen} onOpenChange={setCreatePartyOpen}>
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Users className="size-5 text-blue-600" />
              Register New Party (Shipper / Consignee)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateParty} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Party Business Name</Label>
                <Input
                  required
                  placeholder="e.g. Reliance Retail Logistics Ltd"
                  value={partyForm.name}
                  onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Party Classification</Label>
                <select
                  value={partyForm.partyType}
                  onChange={(e) => setPartyForm({ ...partyForm, partyType: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="BOTH">Both (Consignor & Consignee)</option>
                  <option value="CONSIGNOR">Consignor (Shipper Only)</option>
                  <option value="CONSIGNEE">Consignee (Receiver Only)</option>
                  <option value="BILLING_PARTY">Third-Party Billing Account</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Contact Person</Label>
                <Input
                  placeholder="e.g. Ramesh Patel"
                  value={partyForm.contactPerson}
                  onChange={(e) => setPartyForm({ ...partyForm, contactPerson: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Mobile Phone</Label>
                <Input
                  placeholder="e.g. 9876543210"
                  value={partyForm.phone}
                  onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Email Address</Label>
                <Input
                  type="email"
                  placeholder="billing@party.com"
                  value={partyForm.email}
                  onChange={(e) => setPartyForm({ ...partyForm, email: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">GSTIN Number</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    maxLength={15}
                    placeholder="15-character GSTIN"
                    value={partyForm.gstin}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingPartyGst || (partyForm.gstin || "").length !== 15}
                    onClick={() => handleVerifyPartyGst(partyForm, setPartyForm)}
                    className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                  >
                    {verifyingPartyGst ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">PAN Number</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    maxLength={10}
                    placeholder="10-character PAN"
                    value={partyForm.pan}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingPartyPan || (partyForm.pan || "").length !== 10}
                    onClick={() => handleVerifyPartyPan(partyForm, setPartyForm)}
                    className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                  >
                    {verifyingPartyPan ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Physical / Factory Address
              </p>
              <div>
                <Label className="text-[11px] text-slate-600">Street / Plot / Warehouse</Label>
                <Input
                  placeholder="Plot 42, Transport Nagar"
                  value={partyForm.address.street}
                  onChange={(e) =>
                    setPartyForm({
                      ...partyForm,
                      address: { ...partyForm.address, street: e.target.value },
                    })
                  }
                  className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-[11px] text-slate-600">City</Label>
                  <Input
                    placeholder="City"
                    value={partyForm.address.city}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        address: { ...partyForm.address, city: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">State</Label>
                  <Input
                    placeholder="State"
                    value={partyForm.address.state}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        address: { ...partyForm.address, state: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Pincode</Label>
                  <Input
                    placeholder="Pincode"
                    value={partyForm.address.pincode}
                    onChange={(e) =>
                      setPartyForm({
                        ...partyForm,
                        address: { ...partyForm.address, pincode: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Default Payment Mode</Label>
                <select
                  value={partyForm.defaultPaymentMode}
                  onChange={(e) =>
                    setPartyForm({ ...partyForm, defaultPaymentMode: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="TBB">TBB (To Be Billed / Credit)</option>
                  <option value="PAID">PAID (Advance Cash/Bank)</option>
                  <option value="TO-PAY">TO-PAY (Collect on Delivery)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Credit Limit (₹)</Label>
                <Input
                  type="number"
                  placeholder="0 = Unlimited"
                  value={partyForm.creditLimit}
                  onChange={(e) =>
                    setPartyForm({ ...partyForm, creditLimit: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Credit Terms (Days)</Label>
                <Input
                  type="number"
                  value={partyForm.creditDays}
                  onChange={(e) =>
                    setPartyForm({ ...partyForm, creditDays: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreatePartyOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createPartySubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
              >
                {createPartySubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Create Party Master"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= EDIT PARTY MODAL ================= */}
      <Dialog open={editPartyOpen} onOpenChange={setEditPartyOpen}>
        <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Edit Party Master: {selectedParty?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditPartySubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Party Business Name</Label>
                <Input
                  required
                  value={editPartyForm.name}
                  onChange={(e) => setEditPartyForm({ ...editPartyForm, name: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Party Classification</Label>
                <select
                  value={editPartyForm.partyType}
                  onChange={(e) => setEditPartyForm({ ...editPartyForm, partyType: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="BOTH">Both (Consignor & Consignee)</option>
                  <option value="CONSIGNOR">Consignor (Shipper Only)</option>
                  <option value="CONSIGNEE">Consignee (Receiver Only)</option>
                  <option value="BILLING_PARTY">Third-Party Billing Account</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Contact Person</Label>
                <Input
                  value={editPartyForm.contactPerson}
                  onChange={(e) =>
                    setEditPartyForm({ ...editPartyForm, contactPerson: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Mobile Phone</Label>
                <Input
                  value={editPartyForm.phone}
                  onChange={(e) => setEditPartyForm({ ...editPartyForm, phone: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Email Address</Label>
                <Input
                  type="email"
                  value={editPartyForm.email}
                  onChange={(e) => setEditPartyForm({ ...editPartyForm, email: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">GSTIN Number</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    maxLength={15}
                    value={editPartyForm.gstin}
                    onChange={(e) =>
                      setEditPartyForm({
                        ...editPartyForm,
                        gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingPartyGst || (editPartyForm.gstin || "").length !== 15}
                    onClick={() => handleVerifyPartyGst(editPartyForm, setEditPartyForm)}
                    className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                  >
                    {verifyingPartyGst ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">PAN Number</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    maxLength={10}
                    value={editPartyForm.pan}
                    onChange={(e) =>
                      setEditPartyForm({
                        ...editPartyForm,
                        pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingPartyPan || (editPartyForm.pan || "").length !== 10}
                    onClick={() => handleVerifyPartyPan(editPartyForm, setEditPartyForm)}
                    className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                  >
                    {verifyingPartyPan ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Address
              </p>
              <div>
                <Label className="text-[11px] text-slate-600">Street</Label>
                <Input
                  value={editPartyForm.address.street}
                  onChange={(e) =>
                    setEditPartyForm({
                      ...editPartyForm,
                      address: { ...editPartyForm.address, street: e.target.value },
                    })
                  }
                  className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-[11px] text-slate-600">City</Label>
                  <Input
                    value={editPartyForm.address.city}
                    onChange={(e) =>
                      setEditPartyForm({
                        ...editPartyForm,
                        address: { ...editPartyForm.address, city: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">State</Label>
                  <Input
                    value={editPartyForm.address.state}
                    onChange={(e) =>
                      setEditPartyForm({
                        ...editPartyForm,
                        address: { ...editPartyForm.address, state: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-slate-600">Pincode</Label>
                  <Input
                    value={editPartyForm.address.pincode}
                    onChange={(e) =>
                      setEditPartyForm({
                        ...editPartyForm,
                        address: { ...editPartyForm.address, pincode: e.target.value },
                      })
                    }
                    className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Default Payment Mode</Label>
                <select
                  value={editPartyForm.defaultPaymentMode}
                  onChange={(e) =>
                    setEditPartyForm({ ...editPartyForm, defaultPaymentMode: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="TBB">TBB (To Be Billed / Credit)</option>
                  <option value="PAID">PAID (Advance Cash/Bank)</option>
                  <option value="TO-PAY">TO-PAY (Collect on Delivery)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Credit Limit (₹)</Label>
                <Input
                  type="number"
                  value={editPartyForm.creditLimit}
                  onChange={(e) =>
                    setEditPartyForm({ ...editPartyForm, creditLimit: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-xs font-bold text-slate-700">Credit Terms (Days)</Label>
                <Input
                  type="number"
                  value={editPartyForm.creditDays}
                  onChange={(e) =>
                    setEditPartyForm({ ...editPartyForm, creditDays: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editPartyForm.isActive}
                  onChange={(e) =>
                    setEditPartyForm({ ...editPartyForm, isActive: e.target.checked })
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Active Account Status</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditPartyOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={editPartySubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {editPartySubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= VIEW PARTY 360° MODAL ================= */}
      <Dialog open={viewPartyOpen} onOpenChange={setViewPartyOpen}>
        <DialogContent className="max-w-xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Building2 className="size-5 text-blue-600" />
                Party Profile: {viewPartyData?.name}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                  viewPartyData?.isActive !== false
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {viewPartyData?.isActive !== false ? "Active" : "Inactive"}
              </span>
            </DialogTitle>
          </DialogHeader>

          {viewPartyData && (
            <div className="space-y-4 mt-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Party Type:</span>
                  <span className="font-bold text-blue-700">{viewPartyData.partyType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Contact Person:</span>
                  <span className="font-bold text-slate-800">
                    {viewPartyData.contactPerson || "Not recorded"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone & Email:</span>
                  <span className="font-bold text-slate-800 font-mono">
                    {viewPartyData.phone || "-"} • {viewPartyData.email || "-"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">GSTIN:</span>
                  <span className="font-bold font-mono text-slate-900">
                    {viewPartyData.gstin || "Unregistered"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">PAN:</span>
                  <span className="font-bold font-mono text-slate-900">
                    {viewPartyData.pan || "-"}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <p className="font-bold text-slate-900 uppercase">Address & Billing Terms</p>
                <p className="text-slate-700">
                  {viewPartyData.address?.street || "No street address"}
                  <br />
                  {[
                    viewPartyData.address?.city,
                    viewPartyData.address?.state,
                    viewPartyData.address?.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "City N/A"}
                </p>
                <div className="flex justify-between pt-2 border-t border-slate-100">
                  <span className="text-slate-500">Default Billing Mode:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {viewPartyData.defaultPaymentMode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Credit Limit & Days:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {viewPartyData.creditLimit > 0
                      ? `₹${viewPartyData.creditLimit.toLocaleString()}`
                      : "Unlimited"}{" "}
                    • {viewPartyData.creditDays} Days
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  onClick={() => setViewPartyOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ================= CREATE COMMODITY MODAL ================= */}
      <Dialog open={createCommodityOpen} onOpenChange={setCreateCommodityOpen}>
        <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Package className="size-5 text-blue-600" />
              Add Commodity / Goods Catalog
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateCommodity} className="space-y-4 mt-4">
            <div>
              <Label className="text-xs font-bold text-slate-700">Commodity Name</Label>
              <Input
                required
                placeholder="e.g. Cotton Yarn Cones, Automobile Bearings"
                value={commodityForm.name}
                onChange={(e) => setCommodityForm({ ...commodityForm, name: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Category</Label>
                <select
                  value={commodityForm.category}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, category: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="GENERAL">General Goods</option>
                  <option value="INDUSTRIAL">Industrial Goods</option>
                  <option value="FMCG">FMCG & Consumer Goods</option>
                  <option value="TEXTILES">Textiles & Garments</option>
                  <option value="AGRICULTURE">Agricultural Produce</option>
                  <option value="ELECTRONICS">Electronics & Electrical</option>
                  <option value="CHEMICALS">Chemicals (Hazardous)</option>
                  <option value="PHARMACEUTICALS">Pharmaceuticals</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Packaging Type</Label>
                <select
                  value={commodityForm.packagingType}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, packagingType: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="BAGS">Bags / Gunny Sacks</option>
                  <option value="BOXES">Corrugated Boxes / Cartons</option>
                  <option value="DRUMS">Drums / Barrels</option>
                  <option value="BUNDLES">Bundles</option>
                  <option value="ROLLS">Rolls / Coils</option>
                  <option value="PALLETS">Pallets</option>
                  <option value="CRATES">Wooden Crates</option>
                  <option value="LOOSE">Loose / Bulk Cargo</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Unit (UOM)</Label>
                <select
                  value={commodityForm.unitOfMeasure}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, unitOfMeasure: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="KG">Kilogram (KG)</option>
                  <option value="TON">Metric Ton</option>
                  <option value="QUINTAL">Quintal</option>
                  <option value="CBM">CBM (Volumetric)</option>
                  <option value="PIECES">Pieces</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">HSN Code</Label>
                <Input
                  placeholder="e.g. 5205"
                  value={commodityForm.hsnCode}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, hsnCode: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Standard Rate (₹)</Label>
                <Input
                  type="number"
                  placeholder="0 = dynamic"
                  value={commodityForm.standardRatePerUnit}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, standardRatePerUnit: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-rose-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commodityForm.isHazardous}
                  onChange={(e) =>
                    setCommodityForm({ ...commodityForm, isHazardous: e.target.checked })
                  }
                  className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                <span>Hazardous / Inflammable Cargo</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateCommodityOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createCommoditySubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {createCommoditySubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Save Commodity"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= EDIT COMMODITY MODAL ================= */}
      <Dialog open={editCommodityOpen} onOpenChange={setEditCommodityOpen}>
        <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Edit Commodity: {selectedCommodity?.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditCommoditySubmit} className="space-y-4 mt-4">
            <div>
              <Label className="text-xs font-bold text-slate-700">Commodity Name</Label>
              <Input
                required
                value={editCommodityForm.name}
                onChange={(e) =>
                  setEditCommodityForm({ ...editCommodityForm, name: e.target.value })
                }
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Category</Label>
                <select
                  value={editCommodityForm.category}
                  onChange={(e) =>
                    setEditCommodityForm({ ...editCommodityForm, category: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="GENERAL">General Goods</option>
                  <option value="INDUSTRIAL">Industrial Goods</option>
                  <option value="FMCG">FMCG & Consumer Goods</option>
                  <option value="TEXTILES">Textiles & Garments</option>
                  <option value="AGRICULTURE">Agricultural Produce</option>
                  <option value="ELECTRONICS">Electronics & Electrical</option>
                  <option value="CHEMICALS">Chemicals (Hazardous)</option>
                  <option value="PHARMACEUTICALS">Pharmaceuticals</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Packaging Type</Label>
                <select
                  value={editCommodityForm.packagingType}
                  onChange={(e) =>
                    setEditCommodityForm({ ...editCommodityForm, packagingType: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="BAGS">Bags / Gunny Sacks</option>
                  <option value="BOXES">Corrugated Boxes / Cartons</option>
                  <option value="DRUMS">Drums / Barrels</option>
                  <option value="BUNDLES">Bundles</option>
                  <option value="ROLLS">Rolls / Coils</option>
                  <option value="PALLETS">Pallets</option>
                  <option value="CRATES">Wooden Crates</option>
                  <option value="LOOSE">Loose / Bulk Cargo</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Unit (UOM)</Label>
                <select
                  value={editCommodityForm.unitOfMeasure}
                  onChange={(e) =>
                    setEditCommodityForm({ ...editCommodityForm, unitOfMeasure: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:outline-none"
                >
                  <option value="KG">Kilogram (KG)</option>
                  <option value="TON">Metric Ton</option>
                  <option value="QUINTAL">Quintal</option>
                  <option value="CBM">CBM (Volumetric)</option>
                  <option value="PIECES">Pieces</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">HSN Code</Label>
                <Input
                  value={editCommodityForm.hsnCode}
                  onChange={(e) =>
                    setEditCommodityForm({ ...editCommodityForm, hsnCode: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Standard Rate (₹)</Label>
                <Input
                  type="number"
                  value={editCommodityForm.standardRatePerUnit}
                  onChange={(e) =>
                    setEditCommodityForm({
                      ...editCommodityForm,
                      standardRatePerUnit: e.target.value,
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editCommodityForm.isActive}
                  onChange={(e) =>
                    setEditCommodityForm({ ...editCommodityForm, isActive: e.target.checked })
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Active Status</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditCommodityOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={editCommoditySubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {editCommoditySubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= CREATE ROUTE MODAL ================= */}
      <Dialog open={createRouteOpen} onOpenChange={setCreateRouteOpen}>
        <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <MapPin className="size-5 text-blue-600" />
              Add Transport Route Lane
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateRoute} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Origin Hub / City</Label>
                <Input
                  required
                  placeholder="e.g. Jaipur"
                  value={routeForm.originCity}
                  onChange={(e) => setRouteForm({ ...routeForm, originCity: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Destination City</Label>
                <Input
                  required
                  placeholder="e.g. Ahmedabad"
                  value={routeForm.destinationCity}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, destinationCity: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Standard Distance (KM)</Label>
                <Input
                  type="number"
                  placeholder="e.g. 660"
                  value={routeForm.distanceKm}
                  onChange={(e) => setRouteForm({ ...routeForm, distanceKm: e.target.value })}
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Standard Transit (Hours)</Label>
                <Input
                  type="number"
                  placeholder="e.g. 18"
                  value={routeForm.transitHours}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, transitHours: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">
                Via Stations / Checkpoints (Comma separated)
              </Label>
              <Input
                placeholder="e.g. Ajmer, Beawar, Udaipur, Himatnagar"
                value={routeForm.viaCheckpointsText}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, viaCheckpointsText: e.target.value })
                }
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Base FTL Rate (₹)</Label>
                <Input
                  type="number"
                  placeholder="Flat truck rate"
                  value={routeForm.standardFtlRate}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, standardFtlRate: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Base PTL Rate (₹/KG)</Label>
                <Input
                  type="number"
                  placeholder="Rate per KG"
                  value={routeForm.standardPtlRatePerKg}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, standardPtlRatePerKg: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateRouteOpen(false)}
                className="rounded-xl border-slate-200 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createRouteSubmitting}
                className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
              >
                {createRouteSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Create Route Lane"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= EDIT ROUTE MODAL ================= */}
      <Dialog open={editRouteOpen} onOpenChange={setEditRouteOpen}>
        <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Pencil className="size-5 text-amber-600" />
              Edit Route Lane: {selectedRoute?.originCity} ➔ {selectedRoute?.destinationCity}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditRouteSubmit} className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Origin City</Label>
                <Input
                  required
                  value={editRouteForm.originCity}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, originCity: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Destination City</Label>
                <Input
                  required
                  value={editRouteForm.destinationCity}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, destinationCity: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Distance (KM)</Label>
                <Input
                  type="number"
                  value={editRouteForm.distanceKm}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, distanceKm: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Transit (Hours)</Label>
                <Input
                  type="number"
                  value={editRouteForm.transitHours}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, transitHours: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">
                Via Stations (Comma separated)
              </Label>
              <Input
                value={editRouteForm.viaCheckpointsText}
                onChange={(e) =>
                  setEditRouteForm({ ...editRouteForm, viaCheckpointsText: e.target.value })
                }
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Base FTL Rate (₹)</Label>
                <Input
                  type="number"
                  value={editRouteForm.standardFtlRate}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, standardFtlRate: e.target.value })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Base PTL Rate (₹/KG)</Label>
                <Input
                  type="number"
                  value={editRouteForm.standardPtlRatePerKg}
                  onChange={(e) =>
                    setEditRouteForm({
                      ...editRouteForm,
                      standardPtlRatePerKg: e.target.value,
                    })
                  }
                  className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editRouteForm.isActive}
                  onChange={(e) =>
                    setEditRouteForm({ ...editRouteForm, isActive: e.target.checked })
                  }
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Active Lane Status</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditRouteOpen(false)}
                  className="rounded-xl border-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={editRouteSubmitting}
                  className="rounded-xl bg-blue-600 text-xs font-bold text-white hover:bg-blue-700"
                >
                  {editRouteSubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Save Route"
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= BULK IMPORT PARTIES MODAL ================= */}
      <BulkImportModal
        open={importPartiesOpen}
        onOpenChange={setImportPartiesOpen}
        title="Bulk Import Transport Parties"
        description="Upload a CSV file containing Consignors, Consignees, or Billing Parties."
        sampleHeaders={samplePartyHeaders}
        sampleRows={samplePartyRows}
        templateFilename="parties_import_template"
        validateRow={validatePartyRow}
        onImport={bulkImportParties}
        onSuccess={() => {
          // Re-fetch parties
          const params = {};
          if (partyTypeFilter !== "ALL") params.partyType = partyTypeFilter;
          if (partySearch) params.search = partySearch;
          if (includeInactiveParties) params.includeInactive = true;
          getParties(params)
            .then((res) => setParties(res.parties || []))
            .catch(() => {});
        }}
      />
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </div>
  );
}

export default function MastersPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center text-xs text-slate-400">Loading Masters Directory...</div>}>
      <MastersPageContent />
    </Suspense>
  );
}

