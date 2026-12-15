"use client";
import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Truck,
  Phone,
  Fuel,
  CheckCircle2,
  Upload,
  ArrowRight,
  Shield,
  MapPin,
  Calendar,
  Layers,
  Coins,
  ChevronRight,
  Camera,
  RotateCcw,
  FileCheck,
  Building2,
  Loader2,
  X,
  Radio,
  Coffee,
  Gauge,
  Compass,
  AlertTriangle,
  Share2,
  Receipt,
  Banknote,
  Wrench,
  Scale,
} from "lucide-react";
import { openWhatsApp } from "@/lib/whatsapp-share";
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
  getActiveDriverTrip,
  logDriverFuelSlip,
  submitDriverPod,
  sendDriverGpsPing,
  logHighwayExpense,
  getDriverSettlementSummary,
} from "@/service/driverPortal.service";
import { toast } from "sonner";
import { PortalPanelShell } from "@/components/admin/portal-panel-shell";
import { DashboardHero } from "@/components/admin/dashboard-hero";

function DriverPortalContent() {
  const searchParams = useSearchParams();
  const [driverTab, setDriverTab] = useState("overview");
  const [driverInput, setDriverInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [activeTrip, setActiveTrip] = useState(null);
  const [fuelLogs, setFuelLogs] = useState([]);

  // Live Highway GPS Radar Sharing State
  const [isGpsSharing, setIsGpsSharing] = useState(false);
  const [gpsData, setGpsData] = useState({
    lat: 27.8864,
    lng: 76.2818,
    speedKmh: 52,
    heading: 45,
    motionState: "MOVING",
    haltReason: "",
    isRouteDeviated: false,
    deviationDistanceKm: 0,
    lastPing: null,
  });
  const [gpsSending, setGpsSending] = useState(false);

  // Fuel Slip Modal State
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [fuelSubmitting, setFuelSubmitting] = useState(false);
  const [fuelForm, setFuelForm] = useState({
    litresFilled: "",
    fuelRatePerLitre: "90",
    totalAmount: "",
    odometerReading: "",
    fuelStationName: "",
    slipNumber: "",
    slipPhotoUrl: "",
    paymentMode: "DRIVER_CASH",
  });

  // Digital POD Delivery Modal State
  const [podModalOpen, setPodModalOpen] = useState(false);
  const [podSubmitting, setPodSubmitting] = useState(false);
  const [podSuccessModalOpen, setPodSuccessModalOpen] = useState(false);
  const [podSuccessData, setPodSuccessData] = useState(null);
  const [podForm, setPodForm] = useState({
    receivedBy: "",
    receiverPhone: "",
    condition: "OK",
    shortageDetails: "",
    receiverSignatureUrl: "",
    podPhotoUrl: "",
    receiverRemarks: "",
    odometerEnd: "",
  });

  // Highway Expenses & Settlement State
  const [highwayExpenses, setHighwayExpenses] = useState([]);
  const [settlementSummary, setSettlementSummary] = useState(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseSubmitting, setExpenseSubmitting] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: "WEIGHBRIDGE_KANTA",
    amount: "",
    receiptNumber: "",
    receiptPhotoUrl: "",
    location: "",
    notes: "",
  });

  // Driver Trip Hisab Slip Modal State
  const [hisabModalOpen, setHisabModalOpen] = useState(false);

  // HTML5 Signature Canvas
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);

  useEffect(() => {
    const defaultPhone =
      searchParams.get("phone") || searchParams.get("vehicle") || "";
    if (defaultPhone) {
      setDriverInput(defaultPhone);
      loadDriverTrip(defaultPhone);
    }
  }, [searchParams]);

  const loadDriverTrip = async (queryVal) => {
    const q = (queryVal || driverInput).trim();
    if (!q) {
      toast.error(
        "Please enter your Phone Number or Truck Registration Number.",
      );
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setActiveTrip(null);

    try {
      const isVehicle = /[A-Z]{2}[0-9]{1,2}/i.test(q);
      const params = isVehicle ? { vehicleNumber: q } : { phone: q };
      const res = await getActiveDriverTrip(params);
      setActiveTrip(res.trip);
      setFuelLogs(res.fuelLogs || []);
      setHighwayExpenses(res.highwayExpenses || []);
      setSettlementSummary(res.settlementSummary || null);
      if (res.trip?.currentLocation?.coordinates?.coordinates) {
        const [lng, lat] = res.trip.currentLocation.coordinates.coordinates;
        setGpsData((prev) => ({
          ...prev,
          lat,
          lng,
          speedKmh: res.trip.currentLocation.speedKmh || 0,
          motionState: res.trip.currentLocation.motionState || "MOVING",
          haltReason: res.trip.currentLocation.haltReason || "",
          isRouteDeviated: Boolean(res.trip.currentLocation.isRouteDeviated),
          deviationDistanceKm:
            res.trip.currentLocation.deviationDistanceKm || 0,
        }));
      }
      toast.success("Active trip loaded successfully!");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "No active trip found for this driver/vehicle. Please check with your branch dispatcher.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  // Send Driver GPS Ping (HTML5 Geolocation + Highway Radar Bridge)
  const handleSendGps = async (customState = null, customReason = null) => {
    if (!activeTrip?._id) return;
    setGpsSending(true);

    const resolvedState =
      customState !== null ? customState : gpsData.motionState;
    const resolvedReason =
      customReason !== null ? customReason : gpsData.haltReason;

    try {
      if (typeof window !== "undefined" && navigator?.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = Number(pos.coords.latitude.toFixed(6));
            const lng = Number(pos.coords.longitude.toFixed(6));
            const speed =
              resolvedState === "HALTED"
                ? 0
                : Math.round((pos.coords.speed || 0) * 3.6) || 52;

            await sendDriverGpsPing({
              tripId: activeTrip._id,
              lat,
              lng,
              speedKmh: speed,
              heading: pos.coords.heading || 0,
              motionState: resolvedState,
              haltReason: resolvedReason,
              locationName:
                resolvedState === "HALTED"
                  ? `Halted at Highway Rest Stop (${resolvedReason || "Dhaba Stop"})`
                  : "Running on Highway Corridor",
            });

            setGpsData({
              lat,
              lng,
              speedKmh: speed,
              heading: pos.coords.heading || 0,
              motionState: resolvedState,
              haltReason: resolvedReason,
              lastPing: new Date(),
            });
            toast.success(
              `GPS Broadcast: ${resolvedState === "MOVING" ? `Running at ${speed} km/h` : `Halted: ${resolvedReason || "Rest Stop"}`}`,
            );
          },
          async () => {
            // Mock fallback corridor coordinates if GPS permission is off
            const lat = 27.8864;
            const lng = 76.2818;
            const speed = resolvedState === "HALTED" ? 0 : 54;

            await sendDriverGpsPing({
              tripId: activeTrip._id,
              lat,
              lng,
              speedKmh: speed,
              heading: 45,
              motionState: resolvedState,
              haltReason: resolvedReason,
              locationName:
                resolvedState === "HALTED"
                  ? `NH-48 Rest Stop (${resolvedReason || "Dhaba Break"})`
                  : "NH-48 Transit Corridor (Jaipur ➔ Delhi)",
            });

            setGpsData({
              lat,
              lng,
              speedKmh: speed,
              heading: 45,
              motionState: resolvedState,
              haltReason: resolvedReason,
              lastPing: new Date(),
            });
            toast.success(
              `Highway status broadcasted: ${resolvedReason || resolvedState}`,
            );
          },
          { enableHighAccuracy: true, timeout: 6000 },
        );
      }
    } catch (err) {
      console.error("GPS ping broadcast error:", err);
    } finally {
      setGpsSending(false);
    }
  };

  // Simulate Driver taking an unauthorized detour / Route breach (Alwar bypass)
  const handleSimulateDetour = async () => {
    if (!activeTrip?._id) return;
    setGpsSending(true);
    try {
      // Alwar bypass detour: 27.6500, 76.6000 (~39.3 km away from NH-48)
      const lat = 27.65;
      const lng = 76.6;
      const speed = 44;
      await sendDriverGpsPing({
        tripId: activeTrip._id,
        lat,
        lng,
        speedKmh: speed,
        heading: 120,
        motionState: "MOVING",
        haltReason: "",
        locationName: "⚠️ Alwar Bypass Detour (Off NH-48)",
        isRouteDeviated: true,
        deviationDistanceKm: 39.3,
        deviationAlertMessage:
          "🚨 ROUTE BREACH ALERT: Vehicle is 39.3 km off authorized NH-48 (Delhi-Jaipur Highway Corridor)!",
      });
      setGpsData({
        lat,
        lng,
        speedKmh: speed,
        heading: 120,
        motionState: "MOVING",
        haltReason: "",
        isRouteDeviated: true,
        deviationDistanceKm: 39.3,
        lastPing: new Date(),
      });
      toast.error(
        "🚨 Route Breach Simulated! 39.3 km off NH-48 corridor. Radar map alerted!",
      );
    } catch (err) {
      toast.error("Failed to simulate route detour");
    } finally {
      setGpsSending(false);
    }
  };

  // Rejoin Authorized Highway Corridor (Behror NH-48)
  const handleRejoinHighway = async () => {
    if (!activeTrip?._id) return;
    setGpsSending(true);
    try {
      // Behror NH-48 corridor: 27.8864, 76.2818 (on NH-48 route)
      const lat = 27.8864;
      const lng = 76.2818;
      const speed = 0;
      await sendDriverGpsPing({
        tripId: activeTrip._id,
        lat,
        lng,
        speedKmh: speed,
        heading: 45,
        motionState: "HALTED",
        haltReason: "Highway Dhaba Break",
        locationName: "Behror Transit Zone & Highway Dhaba Stop • NH-48",
        isRouteDeviated: false,
        deviationDistanceKm: 0,
        deviationAlertMessage: "",
      });
      setGpsData({
        lat,
        lng,
        speedKmh: speed,
        heading: 45,
        motionState: "HALTED",
        haltReason: "Highway Dhaba Break",
        isRouteDeviated: false,
        deviationDistanceKm: 0,
        lastPing: new Date(),
      });
      toast.success(
        "🛣️ Rejoined NH-48 Corridor! Highway route breach cleared.",
      );
    } catch (err) {
      toast.error("Failed to rejoin corridor");
    } finally {
      setGpsSending(false);
    }
  };

  useEffect(() => {
    if (!isGpsSharing || !activeTrip?._id) return;
    handleSendGps();
    const interval = setInterval(() => {
      handleSendGps();
    }, 25000);
    return () => clearInterval(interval);
  }, [isGpsSharing, activeTrip?._id]);

  // Canvas Drawing Handlers
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  // Submit Fuel Slip
  const handleFuelSubmit = async (e) => {
    e.preventDefault();
    if (!activeTrip) return;
    setFuelSubmitting(true);
    try {
      await logDriverFuelSlip({
        tripId: activeTrip._id,
        ...fuelForm,
      });
      toast.success("Diesel slip recorded successfully!");
      setFuelModalOpen(false);
      setFuelForm({
        litresFilled: "",
        fuelRatePerLitre: "90",
        totalAmount: "",
        odometerReading: "",
        fuelStationName: "",
        slipNumber: "",
        slipPhotoUrl: "",
        paymentMode: "DRIVER_CASH",
      });
      loadDriverTrip(driverInput);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to log fuel slip");
    } finally {
      setFuelSubmitting(false);
    }
  };

  // Submit Highway Out-of-Pocket Expense
  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (!activeTrip) return;
    if (!expenseForm.amount || Number(expenseForm.amount) <= 0) {
      toast.error("Please enter a valid expense amount");
      return;
    }
    setExpenseSubmitting(true);
    try {
      await logHighwayExpense({
        tripId: activeTrip._id,
        ...expenseForm,
      });
      toast.success("Highway expense recorded successfully!");
      setExpenseModalOpen(false);
      setExpenseForm({
        category: "WEIGHBRIDGE_KANTA",
        amount: "",
        receiptNumber: "",
        receiptPhotoUrl: "",
        location: "",
        notes: "",
      });
      loadDriverTrip(driverInput);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to log highway expense");
    } finally {
      setExpenseSubmitting(false);
    }
  };

  // Share Driver Settlement Hisab on WhatsApp
  const handleShareHisabWhatsApp = () => {
    if (!activeTrip) return;
    const company = activeTrip.companyId?.name || "Jaipur Golden Logistics Ltd";
    const advance = Number(activeTrip.advanceToDriver || 0);
    const fuelTot = fuelLogs.reduce((acc, f) => acc + (Number(f.totalAmount) || 0), 0);
    const hwTot = highwayExpenses.reduce((acc, h) => acc + (Number(h.amount) || 0), 0);
    const totalSpent = fuelTot + hwTot;
    const balance = advance - totalSpent;

    const message = `🚚 *${company.toUpperCase()} - DRIVER TRIP HISAB*
📋 *Trip #*: ${activeTrip.tripNumber}
🚛 *Truck*: ${activeTrip.vehicleNumber}
👨‍✈️ *Pilot Driver*: ${activeTrip.driver?.name || "Driver"}
📍 *Route*: ${activeTrip.originBranchId?.name || "Origin"} ➔ ${activeTrip.destinationCity}

💰 *Trip Advance Given*: ₹${advance.toLocaleString("en-IN")}
⛽ *Total Diesel Paid by Driver*: ₹${fuelTot.toLocaleString("en-IN")} (${fuelLogs.length} Slips)
🛣️ *Highway Out-of-Pocket Expenses*: ₹${hwTot.toLocaleString("en-IN")} (${highwayExpenses.length} Slips)
${highwayExpenses.map((h) => `  • ${h.category?.replace(/_/g, " ")}: ₹${h.amount}${h.location ? ` (${h.location})` : ""}`).join("\n")}

📊 *Total Highway Spending*: ₹${totalSpent.toLocaleString("en-IN")}
${balance >= 0 
  ? `💵 *Remaining Cash In-Hand (Bacha Hua Cash)*: ₹${balance.toLocaleString("en-IN")}`
  : `⚠️ *Due to Driver from Company*: ₹${Math.abs(balance).toLocaleString("en-IN")}`}

Status: ${activeTrip.isSettled ? "✅ Settled" : "⚡ Ready for Branch Settlement"}
Generated via Highway Pilot Driver Portal`;

    openWhatsApp({
      phone: activeTrip.companyId?.phone || "",
      message,
    });
  };

  // Submit POD
  const handlePodSubmit = async (e) => {
    e.preventDefault();
    if (!activeTrip) return;

    let signatureDataUrl = "";
    if (hasSignature && canvasRef.current) {
      signatureDataUrl = canvasRef.current.toDataURL("image/png");
    }

    if (!signatureDataUrl && !podForm.podPhotoUrl) {
      toast.error(
        "Please have consignee sign on screen or upload a photo of the stamped delivery document.",
      );
      return;
    }

    setPodSubmitting(true);
    try {
      await submitDriverPod({
        tripId: activeTrip._id,
        ...podForm,
        receiverSignatureUrl: signatureDataUrl,
      });
      toast.success(
        "Trip marked as DELIVERED & Digital POD submitted successfully!",
      );
      setPodModalOpen(false);
      setPodSuccessData({
        receivedBy: podForm.receivedBy,
        receiverPhone: podForm.receiverPhone,
        condition: podForm.condition,
        tripNumber: activeTrip.tripNumber,
        vehicleNumber: activeTrip.vehicleNumber,
      });
      setPodSuccessModalOpen(true);
      loadDriverTrip(driverInput);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to submit POD");
    } finally {
      setPodSubmitting(false);
    }
  };

  const driverNavItems = [
    { key: "overview", label: "Active Trip & GPS", icon: Truck },
    { key: "biltis", label: "Loaded Cargo Biltis", icon: Layers, count: activeTrip?.lrIds?.length || 0 },
    { key: "expenses", label: "Expenses & Diesel", icon: Receipt, count: (highwayExpenses?.length || 0) + (fuelLogs?.length || 0) },
    { key: "hisab", label: "Cash Hisab & Parchi", icon: Banknote },
  ];

  return (
    <PortalPanelShell
      brandTitle="Driver Highway App"
      brandSubtitle="Pilot Portal & e-POD"
      brandIcon={Truck}
      accentClass="bg-blue-600"
      badgeLabel="Driver Highway Console"
      entityName={activeTrip?.driver?.name || "Driver Pilot"}
      entitySublabel={activeTrip?.vehicleNumber ? `Truck: ${activeTrip.vehicleNumber}` : "Enter Phone or Truck #"}
      navItems={driverNavItems}
      activeKey={driverTab}
      onSelectNav={setDriverTab}
      headerRight={
        <Link
          href="/track"
          className="text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50/70 transition"
        >
          LR Tracker
        </Link>
      }
    >
      <div className="space-y-5">
        {/* Driver Identification Card */}
        {!activeTrip && (
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 text-center mt-6">
            <div className="size-14 rounded-2xl bg-blue-600/10 border border-blue-500/20 text-blue-600 flex items-center justify-center mx-auto">
              <Truck className="size-7" />
            </div>

            <div>
              <h2 className="text-xl font-black text-slate-900">
                Driver Trip Login
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your registered mobile number or truck registration number
                to view assigned trip orders, fuel slips, and delivery POD.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadDriverTrip();
              }}
              className="space-y-3 pt-2"
            >
              <div className="text-left space-y-1">
                <Label className="text-xs font-bold text-slate-700">
                  Driver Phone or Truck #
                </Label>
                <Input
                  required
                  placeholder="e.g. 9928889710 or RJ14-GB-8897"
                  value={driverInput}
                  onChange={(e) => setDriverInput(e.target.value)}
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono text-sm py-5"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold py-5 text-sm rounded-xl shadow-lg shadow-blue-600/30 gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Finding Trip...
                  </>
                ) : (
                  <>
                    Access Highway Dashboard
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="pt-2 text-xs text-slate-500">
              <span>Quick Test: </span>
              <button
                type="button"
                onClick={() => {
                  setDriverInput("RJ14-GB-8897");
                  loadDriverTrip("RJ14-GB-8897");
                }}
                className="text-blue-600 underline font-mono"
              >
                RJ14-GB-8897
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-rose-700 text-xs text-left flex items-start gap-2">
                <AlertTriangle className="size-4 shrink-0 text-rose-600 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}
          </div>
        )}

        {/* Active Trip Loaded View */}
        {activeTrip && (
          <div className="space-y-5">
            <DashboardHero
              badge={`HIGHWAY PILOT CONSOLE • ${activeTrip.status}`}
              title={`${activeTrip.tripNumber} — ${activeTrip.vehicleNumber}`}
              subtitle={`${activeTrip.originBranchId?.name || "Origin Hub"} → ${activeTrip.destinationCity} • Pilot: ${activeTrip.driver?.name || "Driver"}`}
              icon={Truck}
              theme="navy"
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFuelModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 px-3 py-2 text-xs font-bold text-white shadow-sm transition"
                  >
                    <Fuel className="size-3.5" /> Log Diesel
                  </button>
                  <button
                    type="button"
                    onClick={() => setPodModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-bold text-white shadow-sm transition"
                  >
                    <FileCheck className="size-3.5" /> Submit e-POD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTrip(null);
                      setDriverInput("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition"
                  >
                    Switch Trip
                  </button>
                </div>
              }
              metrics={[
                { label: "Cash Advance", value: `₹${Number(activeTrip.advanceToDriver || 0).toLocaleString("en-IN")}` },
                { label: "Loaded Biltis", value: `${activeTrip.lrIds?.length || 0} LRs` },
                { label: "Diesel Slips", value: `${fuelLogs.length} Logged` },
                { label: "Highway Expenses", value: `${highwayExpenses.length} Receipts` },
              ]}
            />
            {driverTab === "overview" && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-7 space-y-5">
            {/* Header Trip Card */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-[11px] font-extrabold uppercase text-emerald-600 tracking-wider">
                    {activeTrip.status}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setActiveTrip(null);
                    setDriverInput("");
                  }}
                  className="text-slate-500 hover:text-slate-900 text-xs font-semibold px-2 py-0.5 rounded bg-slate-100"
                >
                  Switch Trip
                </button>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase block">
                  Trip Manifest #
                </span>
                <h1 className="text-2xl font-black font-mono text-slate-900 tracking-tight">
                  {activeTrip.tripNumber}
                </h1>
                <p className="text-xs text-blue-600 font-semibold mt-0.5">
                  Vehicle: {activeTrip.vehicleNumber} ({activeTrip.vehicleType})
                </p>
              </div>

              {/* 4-Step Highway Milestone Tracker */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-bold">
                {[
                  { label: "1. Dispatched", done: true },
                  { label: "2. En-Route", done: ["IN_TRANSIT", "DELIVERED", "COMPLETED"].includes(activeTrip.status) },
                  { label: "3. Unloading", done: ["DELIVERED", "COMPLETED"].includes(activeTrip.status) },
                  { label: "4. e-POD Done", done: activeTrip.status === "COMPLETED" || activeTrip.status === "DELIVERED" },
                ].map((step) => (
                  <div
                    key={step.label}
                    className={`rounded-lg py-1.5 px-1 border ${
                      step.done
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : "bg-slate-50 border-slate-200 text-slate-400"
                    }`}
                  >
                    {step.label}
                  </div>
                ))}
              </div>

              {/* Route Banner */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 block">
                    ORIGIN
                  </span>
                  <span className="font-bold text-slate-800">
                    {activeTrip.originBranchId?.name || "Jaipur Hub"}
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <ArrowRight className="size-4 text-blue-600" />
                  <span className="text-[9px] text-slate-500">Highway</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block">
                    DESTINATION
                  </span>
                  <span className="font-bold text-slate-800">
                    {activeTrip.destinationCity}
                  </span>
                </div>
              </div>

              {/* Highway Cash & Settlement In-Hand Balance Widget */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-100/60 border border-slate-200/50">
                    <span className="text-[10px] text-slate-500 block mb-0.5">
                      Cash Advance
                    </span>
                    <span className="text-sm font-black text-emerald-600 font-mono">
                      ₹{activeTrip.advanceToDriver || 0}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-100/60 border border-slate-200/50">
                    <span className="text-[10px] text-slate-500 block mb-0.5">
                      Spent on Road
                    </span>
                    <span className="text-sm font-black text-rose-400 font-mono">
                      ₹{fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) + highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0)}
                    </span>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      ((Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))) >=
                      0
                        ? "bg-emerald-50 border-emerald-500/30 text-emerald-700"
                        : "bg-amber-50 border-amber-500/30 text-amber-700"
                    }`}
                  >
                    <span className="text-[10px] text-slate-500 block mb-0.5">
                      Cash in Hand
                    </span>
                    <span className="text-sm font-black font-mono">
                      ₹{(Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <Coins className="size-3 text-emerald-600" />
                    {activeTrip.isSettled ? "✅ Trip Settled at Hub" : "⚡ Highway Hisab Active"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHisabModalOpen(true)}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
                  >
                    <Receipt className="size-3" /> View Trip Hisab Slip ➔
                  </button>
                </div>
              </div>
            </div>

                </div>
                <div className="xl:col-span-5 space-y-5">
            {/* Live Highway GPS Radar Broadcast Card */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex size-8 items-center justify-center rounded-xl ${isGpsSharing ? "bg-emerald-500/20 text-emerald-600" : "bg-slate-100 text-slate-500"}`}
                  >
                    <Radio
                      className={`size-4 ${isGpsSharing ? "animate-pulse" : ""}`}
                    />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      Highway Radar GPS Sharing
                      <span className="rounded bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.2 text-[9px] font-bold text-emerald-600">
                        ₹0 Free
                      </span>
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      Streams live speed &amp; transit position to company
                      radar.
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  onClick={() => {
                    const next = !isGpsSharing;
                    setIsGpsSharing(next);
                    if (next) {
                      toast.success("Highway GPS sharing activated!");
                    } else {
                      toast.info("Highway GPS sharing paused.");
                    }
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition shadow-md ${
                    isGpsSharing
                      ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30"
                      : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30"
                  }`}
                >
                  {isGpsSharing ? "Sharing ON" : "Start Sharing"}
                </Button>
              </div>

              {/* Status and Telemetry Preview */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-200/80">
                  <span className="text-[9px] text-slate-500 uppercase font-mono block">
                    Speed
                  </span>
                  <span className="text-sm font-black font-mono text-emerald-600 flex items-center gap-1">
                    <Gauge className="size-3 text-slate-500" />
                    {gpsData.speedKmh} km/h
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-200/80">
                  <span className="text-[9px] text-slate-500 uppercase font-mono block">
                    Status
                  </span>
                  <span
                    className={`text-xs font-bold truncate block ${gpsData.motionState === "MOVING" ? "text-emerald-600" : "text-amber-600"}`}
                  >
                    {gpsData.motionState === "MOVING"
                      ? "🟢 Moving on Highway"
                      : `⏸️ Halted: ${gpsData.haltReason || "Rest"}`}
                  </span>
                </div>
              </div>

              {/* Driver Highway Quick-Halt Action Buttons */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Quick Highway Checkpoint Status:
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={gpsSending}
                    onClick={() => handleSendGps("MOVING", "Resumed Transit")}
                    className={`rounded-xl border p-2 text-center transition ${
                      gpsData.motionState === "MOVING"
                        ? "bg-emerald-600 text-white border-emerald-500"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-sm block">🚚</span>
                    <span className="text-[10px] font-bold block mt-0.5">
                      Running
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={gpsSending}
                    onClick={() =>
                      handleSendGps("HALTED", "Highway Dhaba Break")
                    }
                    className={`rounded-xl border p-2 text-center transition ${
                      gpsData.haltReason === "Highway Dhaba Break"
                        ? "bg-amber-600 text-white border-amber-500"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-sm block">☕</span>
                    <span className="text-[10px] font-bold block mt-0.5">
                      Dhaba Halt
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={gpsSending}
                    onClick={() => handleSendGps("HALTED", "Toll Plaza Queue")}
                    className={`rounded-xl border p-2 text-center transition ${
                      gpsData.haltReason === "Toll Plaza Queue"
                        ? "bg-purple-600 text-slate-900 border-purple-500"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-sm block">🛂</span>
                    <span className="text-[10px] font-bold block mt-0.5">
                      Toll Queue
                    </span>
                  </button>
                </div>

                {/* Corridor Route Deviation / Breach Simulation Test */}
                <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                      <AlertTriangle className="size-3 text-rose-400" />
                      Highway Corridor Breach Test:
                    </span>
                    {gpsData.isRouteDeviated && (
                      <span className="text-[9px] font-mono font-bold text-rose-400 bg-rose-50/80 border border-rose-500/50 px-1.5 py-0.5 rounded-md animate-pulse">
                        {gpsData.deviationDistanceKm || 39.3} km Off-Route
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={gpsSending}
                      onClick={handleSimulateDetour}
                      className={`rounded-xl border p-2 text-center transition flex items-center justify-center gap-1.5 ${
                        gpsData.isRouteDeviated
                          ? "bg-rose-600 text-white border-rose-500 font-bold shadow-lg shadow-rose-600/30"
                          : "bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      <span className="text-sm">🚨</span>
                      <span className="text-[11px] font-bold">Detour (Alwar Bypass)</span>
                    </button>
                    <button
                      type="button"
                      disabled={gpsSending}
                      onClick={handleRejoinHighway}
                      className={`rounded-xl border p-2 text-center transition flex items-center justify-center gap-1.5 ${
                        !gpsData.isRouteDeviated
                          ? "bg-blue-600 text-white border-blue-500 font-bold shadow-lg shadow-blue-600/30"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <span className="text-sm">🛣️</span>
                      <span className="text-[11px] font-bold">Rejoin NH-48 Highway</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Action Touch Buttons (3 Buttons) */}
            <div className="grid grid-cols-3 gap-2">
              <Button
                onClick={() => setFuelModalOpen(true)}
                className="bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-[11px] py-5 rounded-2xl flex flex-col items-center justify-center gap-1 shadow-lg shadow-amber-600/20"
              >
                <Fuel className="size-4 text-amber-200" />
                <span>Diesel Slip</span>
              </Button>

              <Button
                onClick={() => setExpenseModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[11px] py-5 rounded-2xl flex flex-col items-center justify-center gap-1 shadow-lg shadow-blue-600/20"
              >
                <Receipt className="size-4 text-blue-200" />
                <span>Road Expense</span>
              </Button>

              <Button
                onClick={() => setPodModalOpen(true)}
                disabled={activeTrip.status === "COMPLETED"}
                className={`text-white font-extrabold text-[11px] py-5 rounded-2xl flex flex-col items-center justify-center gap-1 shadow-lg ${
                  activeTrip.status === "COMPLETED"
                    ? "bg-slate-100 opacity-60 text-slate-500"
                    : "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20"
                }`}
              >
                <CheckCircle2 className="size-4 text-emerald-200" />
                <span>
                  {activeTrip.status === "COMPLETED"
                    ? "POD Done"
                    : "Submit POD"}
                </span>
              </Button>
            </div>
                </div>
              </div>
            )}

            {driverTab === "biltis" && (
            <div className="space-y-4">
            {/* Consignments / LRs in Trip */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Layers className="size-4 text-blue-600" />
                  Loaded Cargo Biltis ({activeTrip.lrIds?.length || 0})
                </span>
                <span className="text-xs font-bold text-slate-500">
                  {activeTrip.totalWeightKg} KG
                </span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(activeTrip.lrIds || []).map((lr) => (
                  <div
                    key={lr._id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-blue-600">
                        {lr.lrNumber}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          lr.status === "DELIVERED"
                            ? "bg-emerald-500/20 text-emerald-600"
                            : "bg-blue-500/20 text-blue-600"
                        }`}
                      >
                        {lr.status}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-700 font-medium truncate">
                      Deliver To: {lr.consignee?.name || "Consignee"}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {lr.totalPackages} Pkgs • {lr.totalActualWeightKg} KG •{" "}
                      {lr.paymentMode}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            </div>
            )}

            {driverTab === "expenses" && (
            <div className="space-y-4">
            {/* Recent Fuel Logs Uploaded */}
            {fuelLogs.length > 0 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2 shadow-lg">
                <span className="text-xs font-bold text-slate-700 block mb-2 flex items-center justify-between">
                  <span>⛽ Logged Highway Fuel Slips ({fuelLogs.length})</span>
                  <span className="text-amber-600 font-mono font-bold">
                    Total: ₹{fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0).toLocaleString("en-IN")}
                  </span>
                </span>
                {fuelLogs.map((log) => (
                  <div
                    key={log._id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800 block">
                        {log.fuelStationName || "Highway Pump"}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {log.litresFilled} Ltrs @ ₹{log.fuelRatePerLitre} • {log.paymentMode || "DRIVER_CASH"}
                      </span>
                    </div>
                    <span className="font-extrabold text-amber-600 font-mono">
                      ₹{log.totalAmount}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Logged Highway Out-of-Pocket Expenses */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Receipt className="size-4 text-blue-600" />
                  Highway Out-of-Pocket Expenses ({highwayExpenses.length})
                </span>
                <span className="text-xs font-mono font-bold text-blue-600">
                  ₹{highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0).toLocaleString("en-IN")}
                </span>
              </div>

              {highwayExpenses.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-500 rounded-xl bg-slate-50 border border-slate-200/80">
                  No highway expenses logged yet. Tap "Road Expense" above to record toll, kanta, or puncture slips.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {highwayExpenses.map((exp) => {
                    const getCatBadge = (cat) => {
                      switch (cat) {
                        case "WEIGHBRIDGE_KANTA":
                          return { icon: "⚖️", label: "Dharam Kanta", color: "text-amber-600" };
                        case "TOLL_CASH":
                          return { icon: "🛂", label: "Toll Cash", color: "text-purple-400" };
                        case "HAMALI_LOADING":
                          return { icon: "📦", label: "Hamali", color: "text-blue-600" };
                        case "TYRE_PUNCTURE_REPAIR":
                          return { icon: "🛞", label: "Tyre/Repair", color: "text-rose-400" };
                        case "ADBLUE_UREA":
                          return { icon: "🛢️", label: "AdBlue DEF", color: "text-cyan-400" };
                        case "DRIVER_BHATTA_FOOD":
                          return { icon: "🍛", label: "Khuraki Bhatta", color: "text-emerald-600" };
                        case "RTO_POLICE_FINE":
                          return { icon: "👮", label: "RTO Check", color: "text-red-400" };
                        default:
                          return { icon: "🏷️", label: "Other Road", color: "text-slate-500" };
                      }
                    };
                    const badge = getCatBadge(exp.category);

                    return (
                      <div
                        key={exp._id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-base">{badge.icon}</span>
                          <div>
                            <span className="font-bold text-slate-800 block">
                              {badge.label}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {exp.location || "Highway Route"}{exp.receiptNumber ? ` • Slip #${exp.receiptNumber}` : ""}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-slate-900">
                          ₹{exp.amount}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </div>
            )}

            {driverTab === "hisab" && (
            <div className="max-w-2xl space-y-4">
            {/* Driver Live Trip Settlement & Cash Reconciliation Card */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Banknote className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      Highway Cash Hisab-Kitab
                    </h3>
                    <p className="text-[10px] text-slate-500">
                      Live reconciliation of advances vs road expenses
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHisabModalOpen(true)}
                  className="rounded-lg bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-1 text-[11px] font-bold hover:bg-blue-600 hover:text-white transition flex items-center gap-1"
                >
                  <Receipt className="size-3" /> Full Parchi
                </button>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-200/60 text-slate-700">
                  <span>Cash Advance Given at Origin:</span>
                  <span className="font-mono font-bold text-emerald-600">
                    ₹{(activeTrip.advanceToDriver || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60 text-slate-700">
                  <span>Total Diesel Slips Paid:</span>
                  <span className="font-mono font-bold text-amber-600">
                    - ₹{fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-200/60 text-slate-700">
                  <span>Highway Expenses (Kanta, Toll, Repair):</span>
                  <span className="font-mono font-bold text-blue-600">
                    - ₹{highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-sm font-bold">
                  <span className="text-slate-900">
                    {((Number(activeTrip.advanceToDriver) || 0) -
                      (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                        highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))) >= 0
                      ? "Cash in Hand to Return:"
                      : "Company Reimbursable to Driver:"}
                  </span>
                  <span
                    className={`font-mono font-black ${
                      ((Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))) >= 0
                        ? "text-emerald-600"
                        : "text-amber-600"
                    }`}
                  >
                    ₹{Math.abs(
                      (Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))
                    ).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleShareHisabWhatsApp}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs gap-1.5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/20"
              >
                <Share2 className="size-4" />
                Send Trip Hisab on WhatsApp to Office
              </Button>
            </div>
            </div>
            )}
          </div>
        )}
      </div>

      {/* FUEL SLIP MODAL */}
      <Dialog open={fuelModalOpen} onOpenChange={setFuelModalOpen}>
        <DialogContent className="max-w-sm bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Fuel className="size-5 text-amber-600" />
              Upload Diesel Slip
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleFuelSubmit} className="space-y-3 pt-2 text-xs">
            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Fuel Station / Pump Name *
              </Label>
              <Input
                required
                placeholder="e.g. Indian Oil Highway Pump Jaipur"
                value={fuelForm.fuelStationName}
                onChange={(e) =>
                  setFuelForm({ ...fuelForm, fuelStationName: e.target.value })
                }
                className="bg-slate-50 border-slate-200 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Litres Filled *
                </Label>
                <Input
                  required
                  type="number"
                  step="0.1"
                  placeholder="e.g. 150"
                  value={fuelForm.litresFilled}
                  onChange={(e) => {
                    const ltr = e.target.value;
                    const amt =
                      ltr && fuelForm.fuelRatePerLitre
                        ? Number(ltr) * Number(fuelForm.fuelRatePerLitre)
                        : "";
                    setFuelForm({
                      ...fuelForm,
                      litresFilled: ltr,
                      totalAmount: amt
                        ? Math.round(amt).toString()
                        : fuelForm.totalAmount,
                    });
                  }}
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Total Bill (₹) *
                </Label>
                <Input
                  required
                  type="number"
                  placeholder="e.g. 13500"
                  value={fuelForm.totalAmount}
                  onChange={(e) =>
                    setFuelForm({ ...fuelForm, totalAmount: e.target.value })
                  }
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono font-bold text-amber-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Truck Odometer Reading (KM)
              </Label>
              <Input
                type="number"
                placeholder="e.g. 51200"
                value={fuelForm.odometerReading}
                onChange={(e) =>
                  setFuelForm({ ...fuelForm, odometerReading: e.target.value })
                }
                className="bg-slate-50 border-slate-200 text-slate-900 font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Fuel Slip / Receipt Photo
              </Label>
              <Input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setFuelForm({ ...fuelForm, slipPhotoUrl: reader.result });
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                className="bg-slate-50 border-slate-200 text-white file:bg-blue-600 file:text-white file:border-0 file:rounded-md file:text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFuelModalOpen(false)}
                className="border-slate-200 text-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={fuelSubmitting}
                className="bg-amber-600 hover:bg-amber-500 text-white font-bold"
              >
                {fuelSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-1" />
                    Recording...
                  </>
                ) : (
                  "Record Diesel Slip"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIGITAL POD MODAL WITH TOUCH SIGNATURE */}
      <Dialog open={podModalOpen} onOpenChange={setPodModalOpen}>
        <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto bg-white border-slate-200 text-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <FileCheck className="size-5 text-emerald-600" />
              Delivery Acknowledgment (POD)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handlePodSubmit} className="space-y-3 pt-2 text-xs">
            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Receiver Person Name *
              </Label>
              <Input
                required
                placeholder="e.g. Mukesh Verma (Warehouse Mgr)"
                value={podForm.receivedBy}
                onChange={(e) =>
                  setPodForm({ ...podForm, receivedBy: e.target.value })
                }
                className="bg-slate-50 border-slate-200 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Receiver Phone
                </Label>
                <Input
                  placeholder="e.g. 9829012345"
                  value={podForm.receiverPhone}
                  onChange={(e) =>
                    setPodForm({ ...podForm, receiverPhone: e.target.value })
                  }
                  className="bg-slate-50 border-slate-200 text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Cargo Condition
                </Label>
                <select
                  value={podForm.condition}
                  onChange={(e) =>
                    setPodForm({ ...podForm, condition: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                >
                  <option value="OK">OK (Full & Intact)</option>
                  <option value="SHORTAGE">Shortage Reported</option>
                  <option value="DAMAGED">Damaged Reported</option>
                </select>
              </div>
            </div>

            {/* Receiver Digital Touch Signature Canvas */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-slate-700 font-bold">
                  Consignee Screen Signature *
                </Label>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="text-[10px] text-rose-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <RotateCcw className="size-3" /> Clear
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-1">
                <canvas
                  ref={canvasRef}
                  width={340}
                  height={140}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-32 bg-white rounded-lg cursor-crosshair touch-none"
                />
              </div>
              <p className="text-[10px] text-slate-500">
                Ask receiver to sign with finger above.
              </p>
            </div>

            {/* Photo Upload for Stamped Physical Bilty */}
            <div className="space-y-1 pt-1">
              <Label className="text-slate-700 font-bold">
                Or Take Photo of Stamped Bilty / POD Paper
              </Label>
              <Input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setPodForm({ ...podForm, podPhotoUrl: reader.result });
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                className="bg-slate-50 border-slate-200 text-white file:bg-emerald-600 file:text-white file:border-0 file:rounded-md file:text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPodModalOpen(false)}
                className="border-slate-200 text-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={podSubmitting}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                {podSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-1" />
                    Completing...
                  </>
                ) : (
                  "Confirm Delivery & Submit POD"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Post-Delivery POD WhatsApp Confirmation Modal */}
      <Dialog open={podSuccessModalOpen} onOpenChange={setPodSuccessModalOpen}>
        <DialogContent className="max-w-sm bg-white border-slate-200 text-slate-900 p-6 text-center">
          <div className="mx-auto size-12 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center mb-3">
            <CheckCircle2 className="size-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Delivery Recorded Successfully!</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
            Digital signature and POD photo have been securely uploaded to the transport cloud.
          </p>

          <div className="space-y-2">
            <Button
              type="button"
              onClick={() => {
                const trackingLink = `${window.location.origin}/track?q=${encodeURIComponent(podSuccessData?.vehicleNumber || "")}`;
                const msg = `✅ *DELIVERY CONFIRMATION & DIGITAL POD*
Consignment has been safely delivered by driver:
• *Truck*: ${podSuccessData?.vehicleNumber}
• *Received By*: ${podSuccessData?.receivedBy || "Consignee"}
• *Condition*: ${podSuccessData?.condition || "Good Condition"}
• *Live Verification*: ${trackingLink}

Thank you for choosing our logistics services!`;
                openWhatsApp({ phone: podSuccessData?.receiverPhone, message: msg });
                setPodSuccessModalOpen(false);
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs gap-2 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30"
            >
              <Share2 className="size-4" />
              Send POD to Receiver on WhatsApp
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPodSuccessModalOpen(false)}
              className="w-full border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 rounded-xl"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 1: HIGHWAY OUT-OF-POCKET EXPENSE MODAL ================= */}
      <Dialog open={expenseModalOpen} onOpenChange={setExpenseModalOpen}>
        <DialogContent className="max-w-md bg-white border-slate-200 text-slate-900 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Receipt className="size-5 text-blue-600" />
              Log Highway Road Expense (Out-of-Pocket)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleExpenseSubmit} className="space-y-4 pt-2 text-xs">
            {/* Category Select Touch Grid */}
            <div className="space-y-1.5">
              <Label className="text-slate-700 font-bold block">
                Select Expense Type *
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: "WEIGHBRIDGE_KANTA", label: "Dharam Kanta", icon: "⚖️" },
                  { id: "TOLL_CASH", label: "Toll Cash", icon: "🛂" },
                  { id: "HAMALI_LOADING", label: "Hamali Labour", icon: "📦" },
                  { id: "TYRE_PUNCTURE_REPAIR", label: "Tyre/Repair", icon: "🛞" },
                  { id: "ADBLUE_UREA", label: "AdBlue DEF", icon: "🛢️" },
                  { id: "DRIVER_BHATTA_FOOD", label: "Khuraki Food", icon: "🍛" },
                  { id: "RTO_POLICE_FINE", label: "RTO / Police", icon: "👮" },
                  { id: "OTHER", label: "Other Road", icon: "🏷️" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setExpenseForm({ ...expenseForm, category: item.id })}
                    className={`p-2 rounded-xl border text-center transition flex flex-col items-center justify-center gap-0.5 ${
                      expenseForm.category === item.id
                        ? "bg-blue-600 border-blue-500 text-white font-bold shadow-md shadow-blue-600/30"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="text-base">{item.icon}</span>
                    <span className="text-[10px] leading-tight">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Amount Spent (₹) *
                </Label>
                <Input
                  required
                  type="number"
                  min="1"
                  placeholder="e.g. 250"
                  value={expenseForm.amount}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, amount: e.target.value })
                  }
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono font-bold text-sm"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-slate-700 font-bold">
                  Slip / Receipt #
                </Label>
                <Input
                  placeholder="e.g. KNT-8891"
                  value={expenseForm.receiptNumber}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, receiptNumber: e.target.value })
                  }
                  className="bg-slate-50 border-slate-200 text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Highway Location / Spot Name
              </Label>
              <Input
                placeholder="e.g. NH-48 Kotputli Dharam Kanta"
                value={expenseForm.location}
                onChange={(e) =>
                  setExpenseForm({ ...expenseForm, location: e.target.value })
                }
                className="bg-slate-50 border-slate-200 text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Take Photo of Slip / Receipt
              </Label>
              <Input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setExpenseForm({ ...expenseForm, receiptPhotoUrl: reader.result });
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                className="bg-slate-50 border-slate-200 text-white file:bg-blue-600 file:text-white file:border-0 file:rounded-md file:text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-slate-700 font-bold">
                Notes / Explanation
              </Label>
              <Input
                placeholder="e.g. Left front tyre puncture repair near dhaba"
                value={expenseForm.notes}
                onChange={(e) =>
                  setExpenseForm({ ...expenseForm, notes: e.target.value })
                }
                className="bg-slate-50 border-slate-200 text-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setExpenseModalOpen(false)}
                className="border-slate-200 text-slate-700"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={expenseSubmitting}
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
              >
                {expenseSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-1" />
                    Recording...
                  </>
                ) : (
                  "Record Road Expense"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 2: DRIVER TRIP HISAB SLIP MODAL ================= */}
      <Dialog open={hisabModalOpen} onOpenChange={setHisabModalOpen}>
        <DialogContent className="max-w-md bg-white border-slate-200 text-slate-900 max-h-[92vh] overflow-y-auto p-5">
          {activeTrip && (
            <div className="space-y-4">
              {/* Header Parchi */}
              <div className="text-center border-b border-slate-200 pb-3">
                <span className="text-[10px] font-mono tracking-widest text-slate-500 uppercase">
                  Digital Highway Cash Settlement
                </span>
                <h3 className="text-base font-black text-slate-900 mt-0.5">
                  {activeTrip.companyId?.name || "JAIPUR GOLDEN LOGISTICS LTD"}
                </h3>
                <p className="text-[11px] text-blue-600 font-mono mt-0.5">
                  Trip #{activeTrip.tripNumber} • {activeTrip.vehicleNumber}
                </p>
                <p className="text-[10px] text-slate-500">
                  Pilot: {activeTrip.driver?.name || "Driver"} ({activeTrip.driver?.phone || "N/A"})
                </p>
              </div>

              {/* Settlement Calculation Sheet */}
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-200 text-slate-700">
                  <span>1. Cash Advance Received at Dispatch:</span>
                  <span className="font-mono font-bold text-emerald-600">
                    ₹{(activeTrip.advanceToDriver || 0).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-200 text-slate-700">
                  <span>2. Total Fuel Slips Logged ({fuelLogs.length} pumps):</span>
                  <span className="font-mono font-bold text-amber-600">
                    - ₹{fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-slate-200 text-slate-700">
                  <span>3. Highway Road Expenses ({highwayExpenses.length} slips):</span>
                  <span className="font-mono font-bold text-blue-600">
                    - ₹{highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0).toLocaleString("en-IN")}
                  </span>
                </div>

                {/* Sub-itemization */}
                {highwayExpenses.length > 0 && (
                  <div className="pl-3 py-1 space-y-1 text-[11px] text-slate-500 border-b border-slate-200/60 font-mono">
                    {highwayExpenses.map((h, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>• {h.category?.replace(/_/g, " ")}{h.location ? ` (${h.location})` : ""}:</span>
                        <span>₹{h.amount}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-between py-1 text-slate-800 font-semibold">
                  <span>Total Highway Outflow:</span>
                  <span className="font-mono text-rose-400">
                    ₹{(fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) + highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0)).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="pt-2 border-t-2 border-dashed border-slate-200 flex justify-between items-center text-sm font-bold">
                  <span className="text-slate-900">
                    {((Number(activeTrip.advanceToDriver) || 0) -
                      (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                        highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))) >= 0
                      ? "Cash in Hand to Return:"
                      : "Due to Driver from Hub:"}
                  </span>
                  <span
                    className={`font-mono text-base font-black ${
                      ((Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))) >= 0
                        ? "text-emerald-600"
                        : "text-amber-600"
                    }`}
                  >
                    ₹{Math.abs(
                      (Number(activeTrip.advanceToDriver) || 0) -
                        (fuelLogs.reduce((a, b) => a + (Number(b.totalAmount) || 0), 0) +
                          highwayExpenses.reduce((a, b) => a + (Number(b.amount) || 0), 0))
                    ).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Status Note */}
              <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-900/40 text-[11px] text-blue-700">
                💡 All uploaded slips are synchronized with the Jaipur Head Office cashier ledger for final settlement voucher sign-off.
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <Button
                  type="button"
                  onClick={handleShareHisabWhatsApp}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs gap-1.5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30"
                >
                  <Share2 className="size-4" />
                  Share Hisab on WhatsApp
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setHisabModalOpen(false)}
                  className="w-full border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 rounded-xl"
                >
                  Close Parchi
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PortalPanelShell>
  );
}

export default function DriverPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-900 text-sm">
          <Loader2 className="size-6 animate-spin text-blue-500 mr-2" />
          Loading Driver Highway App...
        </div>
      }
    >
      <DriverPortalContent />
    </Suspense>
  );
}
