"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  Package,
  Truck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShieldCheck,
  ChevronRight,
  ArrowRight,
  Download,
  Printer,
  Phone,
  Building2,
  Calendar,
  Layers,
  Weight,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackConsignment } from "@/service/tracking.service";
import { toast } from "sonner";

function TrackingContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [queryInput, setQueryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [trackingData, setTrackingData] = useState(null);
  const [multipleResults, setMultipleResults] = useState([]);

  // Auto-search if ?lr=, ?trip=, or ?q= in URL
  useEffect(() => {
    const urlQuery =
      searchParams.get("lr") || searchParams.get("trip") || searchParams.get("q") || "";
    if (urlQuery) {
      setQueryInput(urlQuery);
      handleSearch(urlQuery);
    }
  }, [searchParams]);

  const handleSearch = async (searchTerm) => {
    const q = (searchTerm || queryInput).trim();
    if (!q) {
      toast.error("Please enter an LR Number, Trip Number, or Mobile Number.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setTrackingData(null);
    setMultipleResults([]);

    try {
      const res = await trackConsignment(q);
      if (res.multiple) {
        setMultipleResults(res.results || []);
      } else {
        setTrackingData(res.tracking);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "No active consignment found for this number. Please verify and try again.";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "DELIVERED":
        return "bg-emerald-500/15 text-emerald-700 border-emerald-300";
      case "IN_TRANSIT":
      case "LOADED":
        return "bg-blue-500/15 text-blue-700 border-blue-300";
      case "ARRIVED":
        return "bg-purple-500/15 text-purple-700 border-purple-300";
      case "GENERATED":
        return "bg-amber-500/15 text-amber-700 border-amber-300";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-950 text-slate-100 font-sans pb-20">
      {/* Top Navbar */}
      <header className="border-b border-white/10 bg-slate-950/70 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/track" className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black shadow-md shadow-blue-500/30">
              TMS
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white block">
                TMS Freight Radar
              </span>
              <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider block">
                Public Consignment Tracking
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold text-white/70 hover:text-white px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/5 transition"
            >
              Transporter Login ➔
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Search Section */}
      <section className="pt-12 pb-8 px-4 text-center max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-400 text-xs font-semibold mb-4">
          <ShieldCheck className="size-3.5" />
          <span>Real-time Goods Transport & Bilty Tracking</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
          Track Your Cargo, Bilty &amp; Trip
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
          Enter your <strong>LR / Bilty Number</strong>, <strong>Trip Number</strong>,{" "}
          <strong>Vehicle Number</strong>, or <strong>Mobile Number</strong> to see live milestone
          updates, highway transit, and digital proof of delivery.
        </p>

        {/* Search Input Box */}
        <div className="mt-8 max-w-2xl mx-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="flex flex-col sm:flex-row items-center gap-2 p-2 bg-white rounded-2xl shadow-2xl border border-slate-200"
          >
            <div className="flex items-center gap-3 flex-1 w-full px-3 py-2">
              <Search className="size-5 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="e.g. TMS8492017463 (Tracking ID), JPR/LR/0004, or 9829012345"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                className="w-full bg-transparent text-slate-900 font-semibold text-sm sm:text-base placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-bold px-7 py-3 rounded-xl shadow-lg shadow-blue-600/30 text-sm gap-2 shrink-0 h-12"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Tracking...
                </>
              ) : (
                <>
                  Track Cargo
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </form>

          {/* Quick Demo Pill */}
          <div className="flex items-center justify-center gap-2 mt-3 text-xs text-slate-400">
            <span>Quick Demo:</span>
            <button
              type="button"
              onClick={() => {
                setQueryInput("0001");
                handleSearch("0001");
              }}
              className="text-blue-400 hover:underline font-mono font-semibold"
            >
              LR #0001
            </button>
          </div>
        </div>
      </section>

      {/* Error Notice */}
      {errorMsg && (
        <div className="max-w-2xl mx-auto px-4 mt-4">
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-center gap-3 text-rose-300 text-xs sm:text-sm">
            <AlertCircle className="size-5 shrink-0 text-rose-400" />
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Multiple Matching LRs Grid (if searching by phone) */}
      {multipleResults.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 mt-6">
          <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-5 shadow-xl">
            <h2 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
              <Package className="size-4 text-blue-400" />
              Multiple Active Consignments Found ({multipleResults.length})
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Click on any LR number below to view its full tracking milestones and digital POD:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {multipleResults.map((item) => (
                <div
                  key={item.trackingId || `${item.companyName}_${item.lrNumber}`}
                  onClick={() => {
                    const target = item.trackingId || item.lrNumber;
                    setQueryInput(target);
                    handleSearch(target);
                  }}
                  className="rounded-xl bg-white/5 border border-white/10 p-4 hover:border-blue-400/50 hover:bg-white/10 transition cursor-pointer text-left space-y-2 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-blue-400 group-hover:text-blue-300">
                      {item.trackingId || item.lrNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadge(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <span>{item.originCity}</span>
                    <ArrowRight className="size-3 text-slate-500" />
                    <span>{item.destinationCity}</span>
                  </div>

                  <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-white/5">
                    <span>{item.consigneeName || "Consignee"}</span>
                    <span>{item.totalPackages} Pkgs</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Single Consignment Full Tracking Card */}
      {trackingData && (
        <section className="max-w-4xl mx-auto px-4 mt-6 space-y-6">
          {/* Header Card */}
          <div className="rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl p-6 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-extrabold text-blue-600 tracking-wider">
                    Official Lorry Receipt
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-xs text-slate-500 font-semibold">
                    {new Date(trackingData.lrDate).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-slate-900 mt-0.5">
                  {trackingData.lrNumber}
                </h2>
                {trackingData.trackingId && (
                  <p className="text-xs font-mono font-bold text-blue-700 mt-1">
                    Global Tracking ID (AWB): {trackingData.trackingId}
                  </p>
                )}
                {trackingData.bookingNumber && (
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">
                    Order Ref: {trackingData.bookingNumber}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:self-start">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase border ${getStatusBadge(
                    trackingData.status
                  )}`}
                >
                  ● {trackingData.status?.replace("_", " ")}
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  {trackingData.loadType} • {trackingData.paymentMode}
                </span>
              </div>
            </div>

            {/* Origin to Destination Route Indicator */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-0.5">
                  Origin Hub
                </span>
                <p className="text-base font-bold text-slate-900">
                  {trackingData.originCity}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {trackingData.consignor?.name}
                </p>
              </div>

              <div className="flex flex-col items-center justify-center text-center">
                <div className="w-full flex items-center justify-center gap-2 text-blue-600">
                  <div className="h-0.5 flex-1 bg-blue-200" />
                  <Truck className="size-5 shrink-0" />
                  <div className="h-0.5 flex-1 bg-blue-200" />
                </div>
                <span className="text-[10px] font-bold text-blue-600 uppercase mt-1">
                  Highway Transit
                </span>
              </div>

              <div className="sm:text-right">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 block mb-0.5">
                  Destination City
                </span>
                <p className="text-base font-bold text-slate-900">
                  {trackingData.destinationCity}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {trackingData.consignee?.name}
                </p>
              </div>
            </div>

            {/* Transporter Company Footer inside Header */}
            {trackingData.company?.name && (
              <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
                <span className="font-semibold text-slate-700">
                  Carried By: {trackingData.company.name}
                </span>
                {trackingData.company.phone && (
                  <span className="flex items-center gap-1 font-medium">
                    <Phone className="size-3 text-slate-400" />
                    {trackingData.company.phone}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 5-Step Visual Tracking Milestones */}
          <div className="rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl p-6">
            <h3 className="text-base font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Clock className="size-5 text-blue-600" />
              Consignment Progress Timeline
            </h3>

            <div className="space-y-6 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200 before:top-3 before:bottom-3">
              {trackingData.milestones.map((m) => {
                const isDone = m.status === "COMPLETED";
                const isCurrent = m.status === "IN_PROGRESS";

                return (
                  <div key={m.step} className="relative flex items-start gap-4">
                    <div
                      className={`relative z-10 size-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-sm ${
                        isDone
                          ? "bg-emerald-600 text-white"
                          : isCurrent
                          ? "bg-blue-600 text-white animate-pulse"
                          : "bg-slate-100 text-slate-400 border border-slate-300"
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <span>{m.step}</span>
                      )}
                    </div>

                    <div className="flex-1 bg-slate-50/70 p-3.5 rounded-xl border border-slate-100">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1">
                        <span
                          className={`font-bold text-sm ${
                            isDone
                              ? "text-slate-900"
                              : isCurrent
                              ? "text-blue-700 font-extrabold"
                              : "text-slate-500"
                          }`}
                        >
                          {m.title}
                        </span>
                        {m.timestamp && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {new Date(m.timestamp).toLocaleDateString()} •{" "}
                            {new Date(m.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{m.description}</p>
                      {m.location && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 mt-1.5">
                          <MapPin className="size-3 text-slate-400" />
                          {m.location}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Two-Column Cargo & Vehicle Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Cargo Details */}
            <div className="rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Layers className="size-4 text-blue-600" />
                Commodity & Package Summary
              </h4>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Total Packages
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {trackingData.cargo?.totalPackages || 1} Units
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                    Gross Weight
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {trackingData.cargo?.totalWeightKg || 0} KG
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400 block">
                  Declared Manifest Items:
                </span>
                {(trackingData.cargo?.items || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 text-xs border border-slate-100"
                  >
                    <span className="font-semibold text-slate-800 truncate mr-2">
                      {item.description}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">
                      {item.quantity} {item.packagingType} ({item.weightKg} kg)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Vehicle & POD Details */}
            <div className="rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-xl p-5 space-y-4 flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Truck className="size-4 text-indigo-600" />
                  Transit Vehicle & Pilot Driver
                </h4>

                {trackingData.vehicle ? (
                  <div className="space-y-3 pt-2 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50/50 border border-indigo-100">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-indigo-400 block mb-0.5">
                          Assigned Truck
                        </span>
                        <span className="text-base font-black text-indigo-950 font-mono">
                          {trackingData.vehicle.vehicleNumber}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-indigo-700 bg-white px-2.5 py-1 rounded-md border border-indigo-200">
                        {trackingData.vehicle.vehicleType}
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Commercial Driver:</span>
                      <span className="font-bold text-slate-800">
                        {trackingData.vehicle.driverName || "Assigned Driver"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Awaiting truck loading challan & dispatch.
                  </div>
                )}
              </div>

              {/* Digital POD Preview if Delivered */}
              {trackingData.pod ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5 text-emerald-800">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      Verified Digital POD
                    </span>
                    <span className="font-bold text-[10px] uppercase text-emerald-700">
                      Condition: {trackingData.pod.condition}
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    Received by: <strong>{trackingData.pod.receivedBy}</strong> on{" "}
                    {new Date(trackingData.pod.deliveredAt).toLocaleDateString()}
                  </p>
                  {trackingData.pod.podPhotoUrl && (
                    <a
                      href={trackingData.pod.podPhotoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline pt-1"
                    >
                      <FileText className="size-3.5" />
                      View Signed POD Document ➔
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  Digital Proof of Delivery (POD) will be published here as soon as consignee acknowledges delivery.
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.print()}
              className="bg-white text-slate-800 border-slate-200 text-xs font-bold gap-2"
            >
              <Printer className="size-3.5" />
              Print Tracking Slip
            </Button>

            <Button
              type="button"
              onClick={() => {
                setTrackingData(null);
                setQueryInput("");
              }}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2"
            >
              Track Another LR
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm">
          <Loader2 className="size-6 animate-spin text-blue-500 mr-2" />
          Loading Cargo Radar...
        </div>
      }
    >
      <TrackingContent />
    </Suspense>
  );
}

