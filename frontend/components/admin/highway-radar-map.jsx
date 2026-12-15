"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import {
  Truck,
  Navigation,
  RefreshCw,
  Radio,
  MapPin,
  Phone,
  Clock,
  Layers,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  Minimize2,
  X,
  Search,
  Gauge,
  Compass,
  ArrowRight,
  CheckCircle2,
  Share2,
  Building2,
  Plus,
  CreditCard,
  BatteryCharging,
  Wifi,
  Zap,
  Play,
} from "lucide-react";
import { useSelector } from "react-redux";
import { selectActiveBranch } from "@/redux/features/branchSlice";
import { getLiveHighwayRadar } from "@/service/trip.service";
import { simulateCorridorStep } from "@/service/telematics.service";
import { simulateTollCrossing } from "@/service/fastag.service";
import { toast } from "sonner";
import "leaflet/dist/leaflet.css";

export function HighwayRadarMap({
  branchId = null,
  activeBranchName = null,
  onSelectTruck,
  onClearVehicle = null,
  onCreateTrip = null,
  preselectedVehicleNumber = null,
  className = "",
  fullHeight = false,
}) {
  const reduxActiveBranch = useSelector(selectActiveBranch);
  const effectiveBranchId = branchId !== null ? branchId : reduxActiveBranch?._id;
  const currentBranchName = activeBranchName || reduxActiveBranch?.name || "Current Hub";

  const containerRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);
  const routePolylineRef = useRef(null);
  const routeDecorationsRef = useRef([]);
  const hasDismissedFocusRef = useRef(false);

  const [trucks, setTrucks] = useState([]);
  const [stats, setStats] = useState({
    totalVehicles: 0,
    onHighway: 0,
    moving: 0,
    halted: 0,
    atHubs: 0,
    attention: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL"); // ALL, MOVING, HALTED, ON_HIGHWAY, AT_HUB, ATTENTION
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTruck, setSelectedTruck] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isClient, setIsClient] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const [cardTab, setCardTab] = useState("telemetry"); // "telemetry" | "route"
  const [simulatingStep, setSimulatingStep] = useState(false);
  const [simulatingToll, setSimulatingToll] = useState(false);

  const handleSimulateStep = async () => {
    if (!selectedTruck?.vehicleNumber) return;
    try {
      setSimulatingStep(true);
      const res = await simulateCorridorStep({
        vehicleNumber: selectedTruck.vehicleNumber,
        advanceKm: 15,
      });
      toast.success(res.message || "Truck advanced +15 km on highway!");
      await fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to advance truck");
    } finally {
      setSimulatingStep(false);
    }
  };

  const handleSimulateToll = async () => {
    if (!selectedTruck?.vehicleNumber) return;
    try {
      setSimulatingToll(true);
      const res = await simulateTollCrossing({
        vehicleNumber: selectedTruck.vehicleNumber,
        tollPlazaName: "Manoharpur Toll Plaza",
        tollAmount: 385,
        highwayCode: "NH-48",
      });
      toast.success(res.message || "FASTag toll crossing recorded!");
      await fetchData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to record toll crossing");
    } finally {
      setSimulatingToll(false);
    }
  };

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (preselectedVehicleNumber) {
      hasDismissedFocusRef.current = false;
    }
  }, [preselectedVehicleNumber]);

  // Explicitly clear any focused vehicle and return to all-fleet overview
  const handleClearFocus = () => {
    setSelectedTruck(null);
    hasDismissedFocusRef.current = true;
    if (onClearVehicle) onClearVehicle();
    if (mapInstanceRef.current && filteredTrucks.length > 0) {
      import("leaflet").then((L) => {
        const bounds = L.latLngBounds(filteredTrucks.map((t) => [t.lat, t.lng]));
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
      });
    }
  };

  // Changing category filter pills always clears vehicle focus to show the filtered fleet
  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setSelectedTruck(null);
    hasDismissedFocusRef.current = true;
    if (onClearVehicle) onClearVehicle();
    if (mapInstanceRef.current && filteredTrucks.length > 0) {
      import("leaflet").then((L) => {
        const bounds = L.latLngBounds(filteredTrucks.map((t) => [t.lat, t.lng]));
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
      });
    }
  };

  // Handle Fullscreen Toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch((err) => {
        console.error("Fullscreen error:", err);
      });
    } else {
      document.exitFullscreen?.().catch((err) => {
        console.error("Exit fullscreen error:", err);
      });
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
      // Invalidate map size after animation
      setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 200);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Fetch Radar Data
  const fetchData = async () => {
    try {
      // Only show full loading if we have zero trucks yet (avoids loading flicker on updates)
      if (trucks.length === 0) setLoading(true);
      const params = {};
      if (effectiveBranchId && effectiveBranchId !== "ALL") {
        params.branchId = effectiveBranchId;
      }
      const res = await getLiveHighwayRadar(params);
      if (res?.success) {
        const pinList = res.trucks || [];
        setTrucks(pinList);
        setStats(
          res.stats || {
            totalVehicles: 0,
            onHighway: 0,
            moving: 0,
            halted: 0,
            atHubs: 0,
            attention: 0,
          }
        );
        setLastUpdated(new Date());

        // If no trucks exist or selected truck not in pinList, clear selection
        if (pinList.length === 0) {
          setSelectedTruck(null);
        } else if (preselectedVehicleNumber && !hasDismissedFocusRef.current) {
          const match = pinList.find(
            (t) =>
              t.vehicleNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase() ===
              preselectedVehicleNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase()
          );
          if (match && !selectedTruck) {
            setSelectedTruck(match);
          }
        } else if (selectedTruck) {
          const stillThere = pinList.find((t) => t.vehicleNumber === selectedTruck.vehicleNumber);
          if (!stillThere) setSelectedTruck(null);
        }
      }
    } catch (err) {
      console.error("Failed to load live highway radar data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Live poll every 30s
    return () => clearInterval(interval);
  }, [effectiveBranchId, preselectedVehicleNumber]);

  // Dynamic live stats derived directly from loaded trucks array
  const liveStats = useMemo(() => {
    const moving = trucks.filter((t) => (t.status === "ON_HIGHWAY" || t.status === "ATTENTION") && t.motionState === "MOVING").length;
    const halted = trucks.filter((t) => (t.status === "ON_HIGHWAY" || t.status === "ATTENTION") && t.motionState === "HALTED").length;
    const atHubs = trucks.filter((t) => t.status === "AT_HUB").length;
    const attention = trucks.filter((t) => t.status === "ATTENTION" || t.hasDeviationAlert).length;
    return {
      total: trucks.length,
      moving,
      halted,
      atHubs,
      attention,
    };
  }, [trucks]);

  // Filter trucks based on pill and search query
  const filteredTrucks = useMemo(() => {
    return trucks.filter((t) => {
      // Status pill check
      if (filter === "MOVING" && t.motionState !== "MOVING") return false;
      if (filter === "HALTED" && t.motionState !== "HALTED") return false;
      if (filter === "ON_HIGHWAY" && t.status !== "ON_HIGHWAY" && t.status !== "ATTENTION") return false;
      if (filter === "AT_HUB" && t.status !== "AT_HUB") return false;
      if (filter === "ATTENTION" && t.status !== "ATTENTION" && !t.hasDeviationAlert) return false;

      // Search query check
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesReg = t.vehicleNumber.toLowerCase().includes(q);
        const matchesDriver = t.driverName?.toLowerCase().includes(q);
        const matchesCity =
          t.originCity?.toLowerCase().includes(q) ||
          t.destinationCity?.toLowerCase().includes(q) ||
          t.locationName?.toLowerCase().includes(q);
        const matchesTrip = t.tripNumber?.toLowerCase().includes(q);
        return matchesReg || matchesDriver || matchesCity || matchesTrip;
      }
      return true;
    });
  }, [trucks, filter, searchQuery]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!isClient || !mapContainerRef.current) return;
    let isMounted = true;

    async function initMap() {
      const L = await import("leaflet");
      if (!isMounted) return;

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          center: [25.5, 76.5],
          zoom: 6,
          zoomControl: false,
        });

        // OpenStreetMap Free Tile Layer
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 18,
        }).addTo(map);

        L.control.zoom({ position: "bottomright" }).addTo(map);
        mapInstanceRef.current = map;
      }

      const map = mapInstanceRef.current;

      // Clear previous markers
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      // Differentiate between highway vehicles and hub vehicles
      const isAllView = filter === "ALL";
      const highwayTrucks = filteredTrucks.filter((t) => t.status === "ON_HIGHWAY" || t.status === "ATTENTION");
      const hubTrucks = filteredTrucks.filter((t) => t.status === "AT_HUB");

      // Trucks to render individually
      let individualTrucksToRender = [];
      if (selectedTruck) {
        // Single Vehicle Focus Mode: Only render the selected vehicle to prevent marker clutter
        const found = filteredTrucks.find((t) => t.vehicleNumber === selectedTruck.vehicleNumber) || selectedTruck;
        individualTrucksToRender = [found];
      } else {
        individualTrucksToRender = isAllView ? highwayTrucks : filteredTrucks;
      }

      // Add Custom Realistic Truck DivIcon Marker for each individual truck
      individualTrucksToRender.forEach((t) => {
        const isMoving = t.motionState === "MOVING" || (t.status === "ON_HIGHWAY" && t.speedKmh > 0);
        const isHalted = t.motionState === "HALTED";
        const isAttention = t.status === "ATTENTION" || t.hasDeviationAlert;

        // Status-driven palette and glow
        let primaryColor = "#3b82f6"; // Steel Blue for Hub
        let secondaryColor = "#1e293b";
        let accentColor = "#93c5fd";
        let glowHtml = "";
        let statusBadgeHtml = `
          <div class="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-900/90 border border-slate-700 text-slate-300 font-mono text-[8px] font-semibold">
            <span>🅿️ At Hub</span>
          </div>
        `;
        let plateBorder = "border-slate-700 hover:border-blue-400";
        let dotColor = "bg-blue-400";

        if (isAttention) {
          primaryColor = "#ef4444"; // Crimson Red for Route Breach / Off-Route
          secondaryColor = "#991b1b";
          accentColor = "#fca5a5";
          glowHtml = `
            <span class="absolute -inset-3 rounded-full animate-ping opacity-60 bg-rose-500 pointer-events-none"></span>
            <span class="absolute -inset-1.5 rounded-full bg-rose-500/30 blur-sm pointer-events-none"></span>
          `;
          plateBorder = "border-rose-500/90 shadow-lg shadow-rose-500/40";
          dotColor = "bg-rose-400 animate-ping";
          statusBadgeHtml = `
            <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-950/95 border border-rose-500/70 text-rose-300 font-mono text-[9px] font-black shadow-lg">
              <span class="size-1.5 rounded-full bg-rose-400 animate-ping"></span>
              <span>🚨 ${t.deviationDistanceKm ? `${t.deviationDistanceKm} km Off-Route` : "Route Breach"}</span>
            </div>
          `;
        } else if (isMoving) {
          primaryColor = "#10b981"; // Emerald
          secondaryColor = "#047857";
          accentColor = "#6ee7b7";
          glowHtml = `
            <span class="absolute -inset-2.5 rounded-full animate-ping opacity-35 bg-emerald-400 pointer-events-none"></span>
            <span class="absolute -inset-1 rounded-full bg-emerald-500/20 blur-sm pointer-events-none"></span>
          `;
          plateBorder = "border-emerald-500/80 shadow-md shadow-emerald-500/30";
          dotColor = "bg-emerald-400 animate-pulse";
          statusBadgeHtml = `
            <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/95 border border-emerald-500/60 text-emerald-300 font-mono text-[9px] font-black shadow-lg">
              <span class="size-1 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>${t.speedKmh || 48} km/h</span>
            </div>
          `;
        } else if (isHalted) {
          primaryColor = "#f59e0b"; // Warm Amber
          secondaryColor = "#b45309";
          accentColor = "#fde68a";
          glowHtml = `<span class="absolute -inset-1 rounded-full bg-amber-500/20 blur-sm pointer-events-none"></span>`;
          plateBorder = "border-amber-500/80 shadow-md shadow-amber-500/30";
          dotColor = "bg-amber-400";
          statusBadgeHtml = `
            <div class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950/95 border border-amber-500/60 text-amber-300 font-mono text-[9px] font-black shadow-lg">
              <span>☕ Halted (0 km/h)</span>
            </div>
          `;
        }

        // Realistic Indian 32ft Multi-Axle Container Truck SVG
        const truckSvg = `
          <svg xmlns="http://www.w3.org/2000/svg" width="76" height="34" viewBox="0 0 76 34" fill="none" style="overflow:visible;">
            <!-- Ground Shadow -->
            <ellipse cx="38" cy="30" rx="35" ry="3.5" fill="#000000" fill-opacity="0.45"/>

            <!-- Exhaust Pipe Stack -->
            <rect x="23" y="1.5" width="2.2" height="11" rx="1" fill="#94a3b8"/>
            <path d="M23 2.5C23 1.2 24.2 0.8 25.5 0.8" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>

            <!-- Heavy 32-ft Container Trailer Body -->
            <rect x="24" y="4" width="48" height="20" rx="2.5" fill="${secondaryColor}" stroke="${primaryColor}" stroke-width="1.5"/>
            
            <!-- Container Roof Top Rail -->
            <path d="M24 6H72" stroke="${accentColor}" stroke-width="1" opacity="0.65"/>

            <!-- Corrugated Vertical Panels -->
            <line x1="32" y1="5" x2="32" y2="23" stroke="${primaryColor}" stroke-width="1.5" opacity="0.8"/>
            <line x1="40" y1="5" x2="40" y2="23" stroke="${primaryColor}" stroke-width="1.5" opacity="0.8"/>
            <line x1="48" y1="5" x2="48" y2="23" stroke="${primaryColor}" stroke-width="1.5" opacity="0.8"/>
            <line x1="56" y1="5" x2="56" y2="23" stroke="${primaryColor}" stroke-width="1.5" opacity="0.8"/>
            <line x1="64" y1="5" x2="64" y2="23" stroke="${primaryColor}" stroke-width="1.5" opacity="0.8"/>

            <!-- Rear Safety Reflector Strip -->
            <rect x="70.5" y="16" width="1.5" height="6" rx="0.5" fill="#ef4444"/>

            <!-- Undercarriage Tool Box & Fuel Tank -->
            <rect x="17" y="20" width="8" height="4.5" rx="1" fill="#0f172a" stroke="#334155" stroke-width="0.5"/>
            <rect x="28" y="21" width="14" height="3.5" rx="1" fill="#1e293b" stroke="#334155" stroke-width="0.5"/>

            <!-- Heavy Cabin Prime Mover (Facing Left) -->
            <path d="M24 9V24H6V17C6 14.8 7.5 13.5 9 12L15 7C16.2 6 17.8 5.5 19.5 5.5H24V9Z" fill="${primaryColor}" stroke="${accentColor}" stroke-width="1.5"/>

            <!-- Aerodynamic Sun Visor -->
            <path d="M14.5 6L8.5 11.5" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>

            <!-- Windshield Glass -->
            <path d="M15 7.5L9.5 12.5C9.2 13 9.5 14 10.2 14H18.5V7.5H15Z" fill="#020617" stroke="#38bdf8" stroke-width="0.8"/>

            <!-- Side Driver Window -->
            <rect x="19.8" y="8" width="3.4" height="6" rx="0.5" fill="#020617" stroke="#38bdf8" stroke-width="0.5"/>

            <!-- Door Handle -->
            <rect x="20.5" y="16" width="2" height="0.8" rx="0.4" fill="#f8fafc"/>

            <!-- Front Chrome Grille & Bumper -->
            <path d="M6 18H3V24H6V18Z" fill="#0f172a" stroke="#475569" stroke-width="0.75"/>
            <line x1="3" y1="20" x2="6" y2="20" stroke="#cbd5e1" stroke-width="0.75"/>
            <line x1="3" y1="22" x2="6" y2="22" stroke="#cbd5e1" stroke-width="0.75"/>

            <!-- Headlight Beam (Illumination on Highway) -->
            ${
              isMoving
                ? `<polygon points="3,19 -18,12 -18,27" fill="#fef08a" fill-opacity="0.45"/>
                   <circle cx="4" cy="20" r="1.8" fill="#fef08a" stroke="#f59e0b" stroke-width="0.5"/>`
                : `<circle cx="4" cy="20" r="1.5" fill="#fde047"/>`
            }

            <!-- Side Mirror -->
            <path d="M8 12L4.5 9.5" stroke="#334155" stroke-width="1.5" stroke-linecap="round"/>
            <rect x="4" y="8.5" width="1.5" height="3.5" rx="0.5" fill="#1e293b"/>

            <!-- 3 Heavy Duty Axle Wheels -->
            <g>
              <circle cx="12" cy="25.5" r="4.5" fill="#020617" stroke="#475569" stroke-width="1"/>
              <circle cx="12" cy="25.5" r="2.2" fill="#94a3b8"/>
              <circle cx="12" cy="25.5" r="1" fill="#f8fafc"/>
            </g>
            <g>
              <circle cx="51" cy="25.5" r="4.5" fill="#020617" stroke="#475569" stroke-width="1"/>
              <circle cx="51" cy="25.5" r="2.2" fill="#94a3b8"/>
              <circle cx="51" cy="25.5" r="1" fill="#f8fafc"/>
            </g>
            <g>
              <circle cx="62" cy="25.5" r="4.5" fill="#020617" stroke="#475569" stroke-width="1"/>
              <circle cx="62" cy="25.5" r="2.2" fill="#94a3b8"/>
              <circle cx="62" cy="25.5" r="1" fill="#f8fafc"/>
            </g>
          </svg>
        `;

        const markerHtml = `
          <div class="relative group cursor-pointer flex flex-col items-center justify-center select-none transition-transform duration-200 hover:scale-115 hover:z-50" style="width: 104px; margin-left: -52px; margin-top: -34px;">
            ${glowHtml}
            <!-- Top Vehicle Number Plate -->
            <div class="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/95 text-white font-mono text-[10px] font-extrabold tracking-wider border ${plateBorder} shadow-xl whitespace-nowrap">
              <span class="size-1.5 rounded-full ${dotColor}"></span>
              <span>${t.vehicleNumber}</span>
            </div>

            <!-- Realistic Truck Vector Graphic -->
            <div class="relative my-0.5 filter drop-shadow-md">
              ${truckSvg}
            </div>

            <!-- Bottom Speed/Status Pill -->
            ${statusBadgeHtml}
          </div>
        `;

        const customIcon = L.divIcon({
          className: "custom-leaflet-marker",
          html: markerHtml,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([t.lat, t.lng], { icon: customIcon }).addTo(map);

        marker.on("click", () => {
          setSelectedTruck(t);
          if (onSelectTruck) onSelectTruck(t);
        });

        markersRef.current.push(marker);
      });

      // In "ALL" view, render aggregated Hub Terminal beacons by city (e.g. Mumbai, Delhi, Jaipur) ONLY when no single truck is selected
      if (!selectedTruck && isAllView && hubTrucks.length > 0) {
        const hubMap = {};
        hubTrucks.forEach((t) => {
          const dest = t.destinationCity || "Mumbai";
          const key = dest.toLowerCase().includes("mumbai")
            ? "mumbai"
            : dest.toLowerCase().includes("delhi")
            ? "delhi"
            : dest.toLowerCase().includes("jaipur")
            ? "jaipur"
            : "other";

          if (!hubMap[key]) {
            let name = `${dest} Logistics Hub`;
            let lat = t.lat;
            let lng = t.lng;
            if (key === "mumbai") {
              name = "Mumbai Bhiwandi Logistics Park";
              lat = 19.0760;
              lng = 72.8777;
            } else if (key === "delhi") {
              name = "Delhi NCR Cargo Terminal";
              lat = 28.6139;
              lng = 77.2090;
            } else if (key === "jaipur") {
              name = "Jaipur Head Office Terminal";
              lat = 26.9124;
              lng = 75.7873;
            }
            hubMap[key] = { name, count: 0, lat, lng, key };
          }
          hubMap[key].count++;
        });

        Object.values(hubMap).forEach((hub) => {
          const hubHtml = `
            <div class="relative group cursor-pointer flex flex-col items-center justify-center select-none transition-transform duration-200 hover:scale-110" style="width: 220px; margin-left: -110px; margin-top: -24px;">
              <div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-slate-950/95 border border-indigo-500/60 shadow-2xl text-white font-sans text-[11px] font-bold tracking-tight w-full">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="flex size-2 rounded-full bg-indigo-400 animate-pulse shrink-0"></span>
                  <span class="truncate">${hub.name}</span>
                </div>
                <span class="rounded-lg bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-mono text-indigo-300 font-extrabold border border-indigo-500/40 shrink-0">
                  ${hub.count} Delivered
                </span>
              </div>
              <div class="mt-1 text-[9px] font-mono text-indigo-300/90 bg-slate-900/95 px-2 py-0.5 rounded-full border border-indigo-900/60 shadow">
                Click to inspect yard ➔
              </div>
            </div>
          `;

          const hubIcon = L.divIcon({
            className: "custom-leaflet-marker",
            html: hubHtml,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });

          const hubMarker = L.marker([hub.lat, hub.lng], { icon: hubIcon }).addTo(map);

          hubMarker.on("click", () => {
            setFilter("AT_HUB");
            map.flyTo([hub.lat, hub.lng], 11, { duration: 1.2 });
          });

          markersRef.current.push(hubMarker);
        });
      }

      // Fit bounds if no specific truck is selected and we have items
      if (!selectedTruck && filteredTrucks.length > 0) {
        const bounds = L.latLngBounds(filteredTrucks.map((t) => [t.lat, t.lng]));
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
      } else if (filteredTrucks.length === 0) {
        const isDelhi = (currentBranchName || "").toLowerCase().includes("delhi");
        const center = isDelhi ? [28.6139, 77.2090] : [26.9124, 75.7873];
        map.setView(center, 7);
      }
    }

    initMap();

    return () => {
      isMounted = false;
    };
  }, [filteredTrucks, isClient, selectedTruck?.vehicleNumber]);

  // Update Route Polyline & FlyTo when selectedTruck changes
  useEffect(() => {
    if (!mapInstanceRef.current || !isClient) return;

    let isMounted = true;

    async function drawRoute() {
      const L = await import("leaflet");
      if (!isMounted) return;

      const map = mapInstanceRef.current;

      // Clear existing route line and decorations
      if (routePolylineRef.current) {
        routePolylineRef.current.remove();
        routePolylineRef.current = null;
      }
      routeDecorationsRef.current.forEach((d) => d.remove());
      routeDecorationsRef.current = [];

      if (!selectedTruck) return;

      // Fly smoothly to the selected truck
      map.flyTo([selectedTruck.lat, selectedTruck.lng], 11, {
        duration: 1.2,
      });

      // If truck has route coordinates, draw the highway route
      if (selectedTruck.routeCoordinates && selectedTruck.routeCoordinates.length >= 2) {
        const polyline = L.polyline(selectedTruck.routeCoordinates, {
          color: "#2563eb",
          weight: 4,
          opacity: 0.85,
          dashArray: "8, 8",
        }).addTo(map);

        routePolylineRef.current = polyline;

        // Origin Marker (Green Pin)
        const originCoord = selectedTruck.routeCoordinates[0];
        const originIcon = L.divIcon({
          className: "custom-origin-marker",
          html: `
            <div class="flex items-center gap-1 bg-emerald-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md border border-white">
              <span class="size-1.5 rounded-full bg-white"></span>
              Origin: ${selectedTruck.originCity}
            </div>
          `,
          iconSize: [110, 24],
          iconAnchor: [55, 12],
        });
        const originMarker = L.marker(originCoord, { icon: originIcon }).addTo(map);
        routeDecorationsRef.current.push(originMarker);

        // Destination Marker (Blue Pin)
        const destCoord = selectedTruck.routeCoordinates[selectedTruck.routeCoordinates.length - 1];
        const destIcon = L.divIcon({
          className: "custom-dest-marker",
          html: `
            <div class="flex items-center gap-1 bg-blue-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md border border-white">
              <span class="size-1.5 rounded-full bg-white"></span>
              Dest: ${selectedTruck.destinationCity}
            </div>
          `,
          iconSize: [110, 24],
          iconAnchor: [55, 12],
        });
        const destMarker = L.marker(destCoord, { icon: destIcon }).addTo(map);
        routeDecorationsRef.current.push(destMarker);

        // Render Toll Markers if any
        if (selectedTruck.milestones) {
          selectedTruck.milestones.forEach((m) => {
            if (m.type === "TOLL") {
              const tollIcon = L.divIcon({
                className: "custom-toll-marker",
                html: `
                  <div class="flex items-center gap-1 bg-amber-950/90 text-amber-300 border border-amber-500/60 text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                    <span>🛂 ${m.name.split(" ")[0]} Toll</span>
                  </div>
                `,
                iconSize: [80, 20],
                iconAnchor: [40, 10],
              });
              const tollMarker = L.marker([m.lat, m.lng], { icon: tollIcon }).addTo(map);
              routeDecorationsRef.current.push(tollMarker);
            }
          });
        }

        // Draw Red Off-Route Deviation Connector Line if truck has breached corridor
        if (selectedTruck.hasDeviationAlert && selectedTruck.nearestRoutePoint) {
          const deviationLine = L.polyline(
            [
              [selectedTruck.lat, selectedTruck.lng],
              selectedTruck.nearestRoutePoint,
            ],
            {
              color: "#ef4444",
              weight: 3.5,
              dashArray: "5, 6",
              opacity: 0.95,
            }
          ).addTo(map);
          routeDecorationsRef.current.push(deviationLine);

          const midBreachLat = (selectedTruck.lat + selectedTruck.nearestRoutePoint[0]) / 2;
          const midBreachLng = (selectedTruck.lng + selectedTruck.nearestRoutePoint[1]) / 2;
          const breachIcon = L.divIcon({
            className: "custom-breach-marker",
            html: `
              <div class="flex items-center gap-1 bg-rose-950 text-rose-300 border border-rose-500/80 text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg whitespace-nowrap">
                <span>⚠️ ${selectedTruck.deviationDistanceKm} km Off-Route</span>
              </div>
            `,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          const breachMarker = L.marker([midBreachLat, midBreachLng], { icon: breachIcon }).addTo(map);
          routeDecorationsRef.current.push(breachMarker);
        }
      }
    }

    drawRoute();

    return () => {
      isMounted = false;
    };
  }, [selectedTruck, isClient]);

  const handleRecenter = async () => {
    if (!mapInstanceRef.current || filteredTrucks.length === 0) return;
    const L = await import("leaflet");
    const bounds = L.latLngBounds(filteredTrucks.map((t) => [t.lat, t.lng]));
    mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
  };

  const handleViewFullRoute = async () => {
    if (!mapInstanceRef.current || !selectedTruck?.routeCoordinates) return;
    const L = await import("leaflet");
    const bounds = L.latLngBounds(selectedTruck.routeCoordinates);
    mapInstanceRef.current.fitBounds(bounds, { padding: [60, 60], maxZoom: 12 });
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden transition-all ${
        isFullscreen
          ? "fixed inset-0 z-[9999] rounded-none border-none h-screen w-screen"
          : fullHeight
          ? "h-[calc(100vh-210px)] min-h-[620px]"
          : "h-[640px]"
      } ${className}`}
    >
      {/* Top Enterprise Control Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-3 backdrop-blur-md z-30">
        {/* Title & Live Status */}
        <div className="flex items-center gap-3">
          <div className="relative flex size-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-inner">
            <Radio className="size-4.5" />
            <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-emerald-500 animate-ping"></span>
            <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-emerald-500"></span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Live Fleet Highway Radar
              </h3>
              <span className="rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-black text-emerald-400 uppercase tracking-wider">
                100% Free OpenStreetMap
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              National Highway NH-48, Western Freight Corridor &amp; Regional Hub Tracking.
            </p>
          </div>
        </div>

        {/* Filter Pills & Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Active Branch Hub Badge */}
          {effectiveBranchId && (
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1 text-xs text-slate-300 font-bold shadow-inner">
              <Building2 className="size-3 text-blue-400" />
              <span className="max-w-[150px] truncate">{currentBranchName}</span>
            </div>
          )}

          {/* Focused Single Vehicle Badge */}
          {selectedTruck && (
            <div className="flex items-center gap-1.5 bg-blue-950/90 border border-blue-500/60 rounded-xl px-2.5 py-1 text-xs text-blue-300 font-bold shadow-lg shadow-blue-950/40 animate-in fade-in duration-200">
              <span className="size-2 rounded-full bg-blue-400 animate-pulse"></span>
              <span>Focus: <span className="font-mono text-white">{selectedTruck.vehicleNumber}</span></span>
              <button
                type="button"
                onClick={handleClearFocus}
                className="ml-1 text-[10px] bg-blue-800/80 hover:bg-blue-700 text-white px-2 py-0.5 rounded-lg transition font-mono"
                title="Show all vehicles on map"
              >
                Show All Fleet ✕
              </button>
            </div>
          )}

          {/* Filter Pills */}
          <button
            onClick={() => handleFilterChange("ALL")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
              filter === "ALL" && !selectedTruck
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            All ({liveStats.total})
          </button>

          <button
            onClick={() => handleFilterChange("MOVING")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
              filter === "MOVING" && !selectedTruck
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                : "bg-slate-800 text-emerald-400 hover:bg-slate-700"
            }`}
          >
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse"></span>
            Moving ({liveStats.moving})
          </button>

          <button
            onClick={() => handleFilterChange("HALTED")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
              filter === "HALTED" && !selectedTruck
                ? "bg-amber-600 text-white shadow-md shadow-amber-600/30"
                : "bg-slate-800 text-amber-400 hover:bg-slate-700"
            }`}
          >
            <span className="size-2 rounded-full bg-amber-400"></span>
            Halted ({liveStats.halted})
          </button>

          <button
            onClick={() => handleFilterChange("AT_HUB")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
              filter === "AT_HUB" && !selectedTruck
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                : "bg-slate-800 text-indigo-300 hover:bg-slate-700"
            }`}
          >
            <span className="size-2 rounded-full bg-indigo-400"></span>
            At Hubs ({liveStats.atHubs})
          </button>

          {liveStats.attention > 0 && (
            <button
              onClick={() => handleFilterChange("ATTENTION")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                filter === "ATTENTION" && !selectedTruck
                  ? "bg-rose-600 text-white shadow-md shadow-rose-600/30 animate-pulse"
                  : "bg-rose-950/80 border border-rose-500/50 text-rose-300 hover:bg-rose-900/60"
              }`}
            >
              <span className="size-2 rounded-full bg-rose-400 animate-ping"></span>
              🚨 Off-Route ({liveStats.attention})
            </button>
          )}

          <div className="h-5 w-[1px] bg-slate-700 mx-1 hidden sm:block"></div>

          {/* Toggle Roster Drawer */}
          <button
            onClick={() => setIsDrawerOpen(!isDrawerOpen)}
            title={isDrawerOpen ? "Collapse Fleet List" : "Expand Fleet List"}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700 transition"
          >
            <Layers className="size-3.5 text-blue-400" />
            <span className="hidden sm:inline">{isDrawerOpen ? "Hide List" : "Show List"}</span>
          </button>

          {/* Refresh Data */}
          <button
            onClick={fetchData}
            title="Refresh GPS positions"
            disabled={loading}
            className="flex size-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
          </button>

          {/* Recenter */}
          <button
            onClick={handleRecenter}
            title="Fit all trucks in view"
            className="flex size-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
          >
            <Compass className="size-3.5" />
          </button>

          {/* Fullscreen Toggle (Fixed HTML5 Fullscreen API) */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen Mode"}
            className="flex size-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Map & Left Roster Drawer Body */}
      <div className="relative flex-1 w-full overflow-hidden flex">
        {/* Left Searchable Fleet Drawer */}
        {isDrawerOpen && (
          <div className="w-80 sm:w-96 border-r border-slate-800 bg-slate-950/95 backdrop-blur-md flex flex-col z-20 shrink-0 transition-all">
            {/* Drawer Search Header */}
            <div className="p-3 border-b border-slate-800 space-y-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search truck #, driver, or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl bg-slate-900 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>Showing {filteredTrucks.length} vehicles</span>
                <span className="text-emerald-400 font-mono">Live Telemetry</span>
              </div>
            </div>

            {/* Truck Roster List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60 p-2 space-y-1">
              {filteredTrucks.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <div className="size-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 flex items-center justify-center mx-auto shadow-inner">
                    <Truck className="size-6 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-slate-200 font-bold text-xs">
                      No Active Trips in {currentBranchName}
                    </p>
                    <p className="text-slate-500 text-[11px] mt-1 leading-relaxed">
                      There are no dispatched or active trips originating from {currentBranchName}.
                    </p>
                  </div>
                  {onCreateTrip && (
                    <button
                      type="button"
                      onClick={onCreateTrip}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition shadow-md shadow-blue-600/20"
                    >
                      <Plus className="size-3.5" />
                      Create Trip Sheet &amp; Manifest
                    </button>
                  )}
                </div>
              ) : (
                filteredTrucks.map((truck) => {
                  const isSelected = selectedTruck?.vehicleNumber === truck.vehicleNumber;
                  const isMoving = truck.motionState === "MOVING" || (truck.status === "ON_HIGHWAY" && truck.speedKmh > 0);
                  const isHalted = truck.motionState === "HALTED";

                  return (
                    <div
                      key={truck.vehicleId || truck.vehicleNumber}
                      data-truck-card={truck.vehicleNumber}
                      onClick={() => {
                        if (isSelected) {
                          handleClearFocus();
                        } else {
                          setSelectedTruck(truck);
                          if (onSelectTruck) onSelectTruck(truck);
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl p-3 transition border ${
                        isSelected
                          ? "bg-blue-950/60 border-blue-500/50 shadow-md"
                          : "bg-slate-900/60 border-transparent hover:bg-slate-850 hover:border-slate-800"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-white">
                              {truck.vehicleNumber}
                            </span>
                            {truck.hasDeviationAlert ? (
                              <span className="flex items-center gap-1 rounded-md bg-rose-500/20 border border-rose-500/50 px-1.5 py-0.5 text-[9px] font-bold text-rose-300 font-mono animate-pulse">
                                <span className="size-1 rounded-full bg-rose-400 animate-ping"></span>
                                🚨 Off-Route ({truck.deviationDistanceKm}km)
                              </span>
                            ) : isMoving ? (
                              <span className="flex items-center gap-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400 font-mono">
                                <span className="size-1 rounded-full bg-emerald-400 animate-pulse"></span>
                                {truck.speedKmh} km/h Running
                              </span>
                            ) : isHalted ? (
                              <span className="flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 text-[9px] font-bold text-amber-400 font-mono">
                                Halted ({truck.haltDurationMins || 25}m)
                              </span>
                            ) : (
                              <span className="rounded-md bg-indigo-950/80 border border-indigo-500/30 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-300">
                                Delivered (At Hub)
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {truck.locationName}
                          </p>
                        </div>
                        <ChevronRight className="size-4 text-slate-600 group-hover:text-blue-400 transition" />
                      </div>

                      {/* Route or Driver details */}
                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <Truck className="size-3 text-slate-500" />
                          <span>{truck.driverName}</span>
                        </div>
                        {truck.tripNumber ? (
                          <span className="font-mono text-[10px] text-blue-400">
                            {truck.tripNumber}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500">No Trip</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Map View Canvas */}
        <div className="relative flex-1 h-full bg-slate-950">
          <div ref={mapContainerRef} className="size-full z-10" />

          {/* Floating Selected Truck Telemetry Card */}
          {selectedTruck && (
            <div className="absolute top-4 right-4 z-20 w-96 max-w-[calc(100vw-2rem)] max-h-[calc(100%-2rem)] overflow-y-auto rounded-3xl bg-slate-950/95 backdrop-blur-xl p-5 shadow-2xl border border-slate-800 text-white transition-all custom-scrollbar">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-slate-800 pb-3 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-extrabold text-white">
                      {selectedTruck.vehicleNumber}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider font-mono ${
                        selectedTruck.motionState === "MOVING"
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : selectedTruck.motionState === "HALTED"
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          : selectedTruck.status === "ATTENTION"
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                          : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}
                    >
                      {selectedTruck.motionState === "MOVING"
                        ? "🟢 Moving on Highway"
                        : selectedTruck.motionState === "HALTED"
                        ? "⏸️ Halted at Rest Stop"
                        : selectedTruck.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{selectedTruck.vehicleType}</p>
                </div>
                <button
                  onClick={handleClearFocus}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Route Breach Warning Banner if off-route */}
              {selectedTruck.hasDeviationAlert && (
                <div className="mb-3 rounded-2xl bg-rose-950/90 border-2 border-rose-500/80 p-3 shadow-xl text-rose-200 space-y-1.5 animate-pulse">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-black text-rose-400 text-xs tracking-wider uppercase">
                      <span className="size-2 rounded-full bg-rose-500 animate-ping"></span>
                      🚨 Route Breach Alert
                    </span>
                    <span className="rounded bg-rose-900/80 px-2 py-0.5 text-[10px] font-mono font-black text-rose-200 border border-rose-500/40">
                      {selectedTruck.deviationDistanceKm} km Off-Route
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-white leading-relaxed">
                    {selectedTruck.deviationAlertMessage}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-rose-300/90 font-mono pt-1 border-t border-rose-800/60">
                    <span>Authorized: {selectedTruck.highwayName}</span>
                    <span className="font-bold text-amber-300">Action: Call Driver</span>
                  </div>
                </div>
              )}

              {/* Card Sub-Navigation Tabs */}
              <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2.5 mb-3">
                <button
                  type="button"
                  onClick={() => setCardTab("telemetry")}
                  className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold transition flex items-center justify-center gap-1.5 ${
                    cardTab === "telemetry"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                      : "bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-850"
                  }`}
                >
                  <Gauge className="size-3" />
                  Live Telemetry
                </button>
                <button
                  type="button"
                  onClick={() => setCardTab("route")}
                  className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold transition flex items-center justify-center gap-1.5 ${
                    cardTab === "route"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                      : "bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-850"
                  }`}
                >
                  <Navigation className="size-3" />
                  Highway Route &amp; Tolls ({selectedTruck.milestones?.length || 0})
                </button>
              </div>

              {/* TAB 1: LIVE TELEMETRY */}
              {cardTab === "telemetry" && (
                <div className="space-y-3 text-xs">
                  {/* Location */}
                  <div className="flex items-start gap-2.5 rounded-2xl bg-slate-900/80 p-3 border border-slate-800">
                    <MapPin className="size-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-white text-xs">{selectedTruck.locationName}</p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        GPS: {selectedTruck.lat}, {selectedTruck.lng}
                      </p>
                    </div>
                  </div>

                  {/* Speedometer & Highway Status */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 flex items-center gap-2.5">
                      <div className={`flex size-8 items-center justify-center rounded-xl ${selectedTruck.speedKmh > 0 ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"}`}>
                        <Gauge className="size-4" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-medium">Speed</p>
                        <p className={`text-sm font-black font-mono ${selectedTruck.speedKmh > 0 ? "text-emerald-400" : "text-amber-400"}`}>
                          {selectedTruck.speedKmh}{" "}
                          <span className="text-[10px] font-normal text-slate-400">km/h</span>
                          {selectedTruck.speedKmh === 0 && (
                            <span className="ml-1 text-[10px] text-amber-400/80 font-semibold">(Halted)</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-xl bg-purple-500/10 text-purple-400">
                        <Truck className="size-4" />
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-medium">Trip Sheet</p>
                        <p className="text-xs font-black font-mono text-white truncate max-w-[100px]">
                          {selectedTruck.tripNumber || "Unassigned"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Halt Reason Banner if truck is halted */}
                  {selectedTruck.motionState === "HALTED" && selectedTruck.haltReason && (
                    <div className="flex items-center gap-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-amber-300">
                      <span className="text-xs">☕</span>
                      <div className="text-[11px] leading-tight">
                        <span className="font-semibold text-amber-200">Halt Reason:</span>{" "}
                        <span>{selectedTruck.haltReason}</span>
                      </div>
                    </div>
                  )}

                  {/* Highway Corridor & Progress */}
                  {selectedTruck.status === "ON_HIGHWAY" && (
                    <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          {selectedTruck.originCity}
                          <ArrowRight className="size-3 text-slate-500" />
                          {selectedTruck.destinationCity}
                        </span>
                        <span className="font-mono text-emerald-400 font-bold">
                          {selectedTruck.progressPercent}%
                        </span>
                      </div>

                      <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-emerald-400 h-2 rounded-full transition-all"
                          style={{ width: `${selectedTruck.progressPercent}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{selectedTruck.highwayName || "NH-48 Golden Quadrilateral"}</span>
                        <span>{selectedTruck.distanceCoveredKm || 135} / {selectedTruck.totalDistanceKm || 268} km</span>
                      </div>
                    </div>
                  )}

                  {/* Driver Contact & Direct Actions */}
                  <div className="flex items-center justify-between rounded-2xl bg-slate-900/80 p-3 border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-xs">
                        {selectedTruck.driverName.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-white text-xs leading-tight">
                          {selectedTruck.driverName}
                        </p>
                        <p className="text-slate-400 text-[10px] font-mono mt-0.5">
                          {selectedTruck.driverPhone || "No Phone"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {selectedTruck.driverPhone && (
                        <a
                          href={`tel:${selectedTruck.driverPhone}`}
                          className="flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 shadow-md shadow-emerald-600/30 transition"
                        >
                          <Phone className="size-3" /> Call
                        </a>
                      )}
                    </div>
                  </div>

                  {/* AIS-140 GPS Device Health & Diagnostics */}
                  <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-300 flex items-center gap-1.5">
                        <Radio className="size-3.5 text-blue-400" />
                        AIS-140 GPS Telematics
                      </span>
                      <span className="flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                        <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        Ignition: ON
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-800 text-[10px] font-mono">
                      <div>
                        <span className="text-slate-500 block">Battery:</span>
                        <span className="text-slate-200 font-bold">24.4 V</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">GSM Signal:</span>
                        <span className="text-slate-200 font-bold">4G LTE (96%)</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Sats Lock:</span>
                        <span className="text-slate-200 font-bold">14 Satellites</span>
                      </div>
                    </div>
                  </div>

                  {/* FASTag Electronic Toll Widget */}
                  <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-amber-300 flex items-center gap-1.5">
                        <CreditCard className="size-3.5 text-amber-400" />
                        NETC FASTag Wallet
                      </span>
                      <span className="font-mono text-emerald-400 font-bold">
                        ₹4,250 Active
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800 font-mono">
                      <span>Tag: 34161FA8...</span>
                      <span className="text-amber-300 truncate max-w-[130px]">Last: Manoharpur Toll</span>
                    </div>
                  </div>

                  {/* Live Simulation Controls */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSimulateStep}
                      disabled={simulatingStep}
                      className="py-2 px-2.5 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/40 text-blue-200 text-[10px] font-bold flex items-center justify-center gap-1 transition disabled:opacity-50"
                    >
                      <Play className={`size-3 ${simulatingStep ? "animate-spin" : ""}`} />
                      {simulatingStep ? "Advancing..." : "Move +15 km"}
                    </button>

                    <button
                      type="button"
                      onClick={handleSimulateToll}
                      disabled={simulatingToll}
                      className="py-2 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[10px] font-bold flex items-center justify-center gap-1 transition disabled:opacity-50"
                    >
                      <Zap className={`size-3 ${simulatingToll ? "animate-spin" : ""}`} />
                      {simulatingToll ? "Syncing..." : "Pass FASTag Toll"}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: HIGHWAY ROUTE, TOLLS & MILESTONES */}
              {cardTab === "route" && (
                <div className="space-y-3 text-xs">
                  {/* Route Summary Box */}
                  <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-xs flex items-center gap-1.5">
                        <Navigation className="size-3.5 text-emerald-400" />
                        {selectedTruck.highwayName || "NH-48 Golden Quadrilateral"}
                      </span>
                      <button
                        type="button"
                        onClick={handleViewFullRoute}
                        className="rounded-lg bg-blue-600/30 border border-blue-500/40 text-blue-300 px-2 py-0.5 text-[10px] font-bold hover:bg-blue-600/50 transition"
                        title="Zoom map to view full origin-to-destination corridor"
                      >
                        Fit Route
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px] font-mono border-t border-slate-800 pt-2 text-slate-300">
                      <div>
                        <span className="text-slate-500 block">Total:</span>
                        <span className="font-bold text-white">{selectedTruck.totalDistanceKm || 268} km</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Covered:</span>
                        <span className="font-bold text-emerald-400">{selectedTruck.distanceCoveredKm || 135} km</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Remaining:</span>
                        <span className="font-bold text-amber-400">{selectedTruck.remainingDistanceKm || 133} km</span>
                      </div>
                    </div>
                  </div>

                  {/* Fastag Toll Plazas */}
                  {selectedTruck.tollPlazas && selectedTruck.tollPlazas.length > 0 && (
                    <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-1.5">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                        <span>Fastag Toll Plazas ({selectedTruck.tollPlazas.length})</span>
                        <span className="text-emerald-400 font-mono">100% NHAI Fastag</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTruck.tollPlazas.map((toll, idx) => (
                          <span
                            key={idx}
                            className="rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 px-2 py-0.5 text-[10px] font-mono"
                          >
                            🛂 {toll.name} ({toll.km} km)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Vertical Milestones Timeline */}
                  <div className="rounded-2xl bg-slate-900/80 p-3 border border-slate-800 space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Corridor Transit Milestones
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-2 pr-1 divide-y divide-slate-800/60">
                      {selectedTruck.milestones && selectedTruck.milestones.length > 0 ? (
                        selectedTruck.milestones.map((m, idx) => {
                          const isPassed = m.status === "PASSED";
                          const isCurrent = m.status === "CURRENT";

                          return (
                            <div key={idx} className="flex items-start gap-2.5 pt-1.5 first:pt-0">
                              <div className="mt-0.5">
                                {isCurrent ? (
                                  <div className="relative flex size-3 items-center justify-center">
                                    <span className="absolute size-3 rounded-full bg-emerald-400 animate-ping"></span>
                                    <span className="size-2 rounded-full bg-emerald-400"></span>
                                  </div>
                                ) : isPassed ? (
                                  <span className="flex size-2 rounded-full bg-emerald-500"></span>
                                ) : (
                                  <span className="flex size-2 rounded-full bg-slate-700"></span>
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`text-[11px] font-bold ${
                                      isCurrent
                                        ? "text-emerald-300"
                                        : isPassed
                                        ? "text-slate-300"
                                        : "text-slate-500"
                                    }`}
                                  >
                                    {m.name}
                                  </span>
                                  <span className="font-mono text-[9px] text-slate-500">
                                    {m.km} km
                                  </span>
                                </div>
                                <span
                                  className={`text-[9px] font-mono ${
                                    isCurrent
                                      ? "text-emerald-400 font-bold"
                                      : isPassed
                                      ? "text-slate-500"
                                      : "text-slate-600"
                                  }`}
                                >
                                  {isCurrent
                                    ? `📍 Current Location (${selectedTruck.speedKmh} km/h)`
                                    : isPassed
                                    ? "✓ Milestone Crossed"
                                    : "Upcoming Checkpoint"}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-slate-500 text-[11px]">Direct Transit Corridor</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer GPS Ping Info */}
      <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950 px-4 py-2 text-[11px] text-slate-400 z-30">
        <span className="flex items-center gap-1.5 font-mono">
          <Clock className="size-3 text-slate-500" />
          Last GPS Telemetry: {lastUpdated ? lastUpdated.toLocaleTimeString("en-IN") : "Syncing..."}
        </span>
        <span className="font-medium hidden sm:inline text-slate-500">
          Showing real-time Golden Quadrilateral &amp; Western Dedicated Corridors.
        </span>
      </div>
    </div>
  );
}
