const Vehicle = require("../models/Vehicle");
const Trip = require("../models/Trip");
const VehicleTelemetryLog = require("../models/VehicleTelemetryLog");

// NH-48 Highway Waypoints for realistic simulation
const NH48_WAYPOINTS = [
  { km: 0, lat: 26.9124, lng: 75.7873, name: "Jaipur Central Logistics Hub, Transport Nagar" },
  { km: 32, lat: 27.2023, lng: 75.9329, name: "Chandwaji / Kukas Junction (NH-48)" },
  { km: 65, lat: 27.3912, lng: 75.9611, name: "Shahpura Highway Bypass (NH-48)" },
  { km: 105, lat: 27.7082, lng: 76.1963, name: "Kotputli Industrial Corridor (NH-48)" },
  { km: 135, lat: 27.8864, lng: 76.2818, name: "Behror Midway Transit Zone (NH-48)" },
  { km: 155, lat: 27.9947, lng: 76.3867, name: "Neemrana Japanese Zone (NH-48)" },
  { km: 180, lat: 28.0841, lng: 76.5862, name: "Bawal / Rewari Highway Bypass (NH-48)" },
  { km: 205, lat: 28.2056, lng: 76.7865, name: "Dharuhera Express Freight Corridor (NH-48)" },
  { km: 230, lat: 28.3588, lng: 76.9378, name: "Manesar IMT Logistics Junction (NH-48)" },
  { km: 250, lat: 28.4595, lng: 77.0266, name: "Gurugram IFFCO Chowk Depot (NH-48)" },
  { km: 268, lat: 28.6139, lng: 77.2090, name: "Delhi NCR Cargo Terminal, Okhla" },
];

// Helper to interpolate position along corridor given km
function interpolateCorridorPoint(km) {
  const boundedKm = Math.max(0, Math.min(268, km));
  for (let i = 0; i < NH48_WAYPOINTS.length - 1; i++) {
    const p1 = NH48_WAYPOINTS[i];
    const p2 = NH48_WAYPOINTS[i + 1];
    if (boundedKm >= p1.km && boundedKm <= p2.km) {
      const segmentLen = p2.km - p1.km;
      const t = segmentLen > 0 ? (boundedKm - p1.km) / segmentLen : 0;
      const lat = p1.lat + t * (p2.lat - p1.lat);
      const lng = p1.lng + t * (p2.lng - p1.lng);
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        locationName: `${p1.name} (Towards ${p2.name.split(" ")[0]})`,
      };
    }
  }
  return {
    lat: NH48_WAYPOINTS[0].lat,
    lng: NH48_WAYPOINTS[0].lng,
    locationName: NH48_WAYPOINTS[0].name,
  };
}

// @desc    Get Real-time Fleet Telematics Feed
// @route   GET /api/v1/telematics/live-fleet
// @access  Private
exports.getFleetTelematics = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { branchId, status } = req.query;

    const query = { companyId, isActive: true };
    if (branchId && branchId !== "ALL") query.branchId = branchId;
    if (status && status !== "ALL") query.status = status;

    const vehicles = await Vehicle.find(query).sort({ vehicleNumber: 1 });

    const activeTrips = await Trip.find({
      companyId,
      status: { $in: ["DISPATCHED", "IN_TRANSIT"] },
    });

    const fleetTelemetry = vehicles.map((v, idx) => {
      const activeTrip = activeTrips.find((t) => t.vehicleNumber === v.vehicleNumber);

      // Default coords if not set yet
      let lat = v.telematicsDetails?.lastLatitude;
      let lng = v.telematicsDetails?.lastLongitude;
      let locationName = v.telematicsDetails?.lastLocationName;
      let speed = v.telematicsDetails?.currentSpeedKmph || 0;
      let motionState = v.telematicsDetails?.motionState || "IDLE";

      if (activeTrip && activeTrip.currentLocation?.lat) {
        lat = activeTrip.currentLocation.lat;
        lng = activeTrip.currentLocation.lng;
        speed = activeTrip.currentLocation.speedKmh || 48;
        motionState = activeTrip.currentLocation.motionState || "MOVING";
        locationName = activeTrip.currentLocation.locationName || "On Highway Transit";
      } else if (!lat || !lng) {
        // Fallback to hub or corridor waypoint based on index
        const wp = NH48_WAYPOINTS[(idx * 2) % NH48_WAYPOINTS.length];
        lat = wp.lat;
        lng = wp.lng;
        locationName = wp.name;
        speed = idx % 2 === 0 ? 52 : 0;
        motionState = speed > 5 ? "MOVING" : "HALTED";
      }

      return {
        _id: v._id,
        vehicleNumber: v.vehicleNumber,
        vehicleType: v.vehicleType,
        driverName: v.driverName || activeTrip?.driver?.name || "Sardar Gurmeet Singh",
        driverPhone: v.driverPhone || activeTrip?.driver?.phone || "9928115110",
        vehicleStatus: v.status,
        currentOdometer: v.currentOdometer || 120450 + (idx * 2400),
        activeTrip: activeTrip
          ? {
              _id: activeTrip._id,
              tripNumber: activeTrip.tripNumber,
              destinationCity: activeTrip.destinationCity,
              status: activeTrip.status,
              dispatchedAt: activeTrip.dispatchedAt,
            }
          : null,
        telematics: {
          provider: v.telematicsDetails?.provider || "AIS140_IOT",
          deviceId: v.telematicsDetails?.deviceId || `AIS140-IND-${v.vehicleNumber.replace(/[^A-Z0-9]/g, "")}`,
          imei: v.telematicsDetails?.imei || `86940205819${String(1000 + idx).padStart(4, "0")}`,
          batteryVoltage: v.telematicsDetails?.batteryVoltage || 24.2,
          signalStrength: v.telematicsDetails?.signalStrength || 94,
          satelliteCount: v.telematicsDetails?.satelliteCount || 14,
          ignitionStatus: v.telematicsDetails?.ignitionStatus !== undefined ? v.telematicsDetails.ignitionStatus : true,
          currentSpeedKmph: speed,
          motionState,
          lat,
          lng,
          locationName,
          lastPingAt: v.telematicsDetails?.lastPingAt || new Date(Date.now() - (idx * 3) * 60 * 1000),
        },
        fastag: {
          tagId: v.fastagDetails?.tagId || `34161FA8203272991004${1100 + idx}`,
          bankName: v.fastagDetails?.bankName || "ICICI Bank NETC",
          walletBalance: v.fastagDetails?.walletBalance != null ? v.fastagDetails.walletBalance : 4250,
          status: v.fastagDetails?.status || "ACTIVE",
          lastTollPlazaName: v.fastagDetails?.lastTollPlazaName || "Manoharpur Toll Plaza",
          lastTollDeductedAt: v.fastagDetails?.lastTollDeductedAt || null,
        },
      };
    });

    res.status(200).json({
      success: true,
      data: fleetTelemetry,
      summary: {
        totalFleet: vehicles.length,
        onHighway: fleetTelemetry.filter((f) => f.telematics.motionState === "MOVING").length,
        halted: fleetTelemetry.filter((f) => f.telematics.motionState === "HALTED").length,
        atHubs: fleetTelemetry.filter((f) => f.telematics.motionState === "IDLE").length,
        attention: fleetTelemetry.filter((f) => f.telematics.motionState === "ATTENTION").length,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Ingest IoT / AIS-140 GPS Device Ping (Webhook API)
// @route   POST /api/v1/telematics/ingest
// @access  Public (or Secret API Key)
exports.ingestTelematicsPing = async (req, res, next) => {
  try {
    const {
      imei,
      vehicleNumber,
      lat,
      lng,
      speedKmph = 0,
      heading = 0,
      ignition = true,
      batteryVoltage = 24.2,
      odometerKm,
      locationName = "",
      signalStrength = 95,
      satelliteCount = 14,
    } = req.body;

    if (!vehicleNumber && !imei) {
      return res.status(400).json({
        success: false,
        message: "vehicleNumber or imei is required",
      });
    }

    const query = {};
    if (vehicleNumber) query.vehicleNumber = vehicleNumber.toUpperCase().trim();
    if (imei) query["telematicsDetails.imei"] = imei;

    const vehicle = await Vehicle.findOne(query);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not recognized in fleet registry",
      });
    }

    const numericSpeed = Number(speedKmph || 0);
    const motionState = numericSpeed > 5 ? "MOVING" : ignition ? "HALTED" : "IDLE";
    const now = new Date();

    // Update vehicle telematics
    vehicle.telematicsDetails = {
      ...vehicle.telematicsDetails,
      batteryVoltage: Number(batteryVoltage) || 24.2,
      signalStrength: Number(signalStrength) || 95,
      satelliteCount: Number(satelliteCount) || 14,
      ignitionStatus: Boolean(ignition),
      currentSpeedKmph: numericSpeed,
      lastPingAt: now,
      lastLatitude: Number(lat),
      lastLongitude: Number(lng),
      lastLocationName: locationName || `Highway Coord (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      motionState,
    };

    if (odometerKm) {
      vehicle.currentOdometer = Number(odometerKm);
    }
    await vehicle.save();

    // Check if vehicle has an active trip
    const activeTrip = await Trip.findOne({
      companyId: vehicle.companyId,
      vehicleNumber: vehicle.vehicleNumber,
      status: { $in: ["DISPATCHED", "IN_TRANSIT"] },
    });

    if (activeTrip) {
      activeTrip.currentLocation = {
        lat: Number(lat),
        lng: Number(lng),
        speedKmh: numericSpeed,
        heading: Number(heading || 0),
        motionState,
        locationName: locationName || "Highway Transit Corridor",
        updatedAt: now,
        source: "AIS140_IOT",
      };
      await activeTrip.save();
    }

    // Log to Telemetry Breadcrumbs
    await VehicleTelemetryLog.create({
      companyId: vehicle.companyId,
      vehicleId: vehicle._id,
      vehicleNumber: vehicle.vehicleNumber,
      tripId: activeTrip ? activeTrip._id : null,
      lat: Number(lat),
      lng: Number(lng),
      speedKmph: numericSpeed,
      heading: Number(heading || 0),
      ignition: Boolean(ignition),
      odometerKm: vehicle.currentOdometer,
      batteryVoltage: Number(batteryVoltage) || 24.2,
      signalStrength: Number(signalStrength) || 95,
      satelliteCount: Number(satelliteCount) || 14,
      locationName: locationName || "",
      source: "AIS140_IOT",
      recordedAt: now,
    });

    res.status(200).json({
      success: true,
      message: `Telemetry ping logged for ${vehicle.vehicleNumber}: Speed ${numericSpeed} km/h, State: ${motionState}`,
      vehicleState: vehicle.telematicsDetails,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Simulate Highway Corridor Movement (Advance truck along NH corridor)
// @route   POST /api/v1/telematics/simulate-corridor-step
// @access  Private
exports.simulateCorridorStep = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleNumber, advanceKm = 15 } = req.body;

    if (!vehicleNumber) {
      return res.status(400).json({
        success: false,
        message: "vehicleNumber is required",
      });
    }

    const vehicle = await Vehicle.findOne({
      companyId,
      vehicleNumber: vehicleNumber.toUpperCase().trim(),
    });

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }

    // Calculate next point along corridor
    const currentOdo = vehicle.currentOdometer || 120500;
    const newOdo = currentOdo + Number(advanceKm);
    const corridorKm = (newOdo % 268);
    const point = interpolateCorridorPoint(corridorKm);
    const speed = 56 + Math.floor(Math.random() * 14); // 56 - 70 km/h
    const now = new Date();

    vehicle.currentOdometer = newOdo;
    vehicle.telematicsDetails = {
      ...vehicle.telematicsDetails,
      currentSpeedKmph: speed,
      ignitionStatus: true,
      lastPingAt: now,
      lastLatitude: point.lat,
      lastLongitude: point.lng,
      lastLocationName: point.locationName,
      motionState: "MOVING",
      batteryVoltage: 24.4,
      signalStrength: 98,
      satelliteCount: 15,
    };
    await vehicle.save();

    // Check active trip
    const activeTrip = await Trip.findOne({
      companyId,
      vehicleNumber: vehicle.vehicleNumber,
      status: { $in: ["DISPATCHED", "IN_TRANSIT"] },
    });

    if (activeTrip) {
      activeTrip.currentLocation = {
        lat: point.lat,
        lng: point.lng,
        speedKmh: speed,
        heading: 32,
        motionState: "MOVING",
        locationName: point.locationName,
        updatedAt: now,
        source: "AIS140_IOT",
      };
      await activeTrip.save();
    }

    await VehicleTelemetryLog.create({
      companyId,
      vehicleId: vehicle._id,
      vehicleNumber: vehicle.vehicleNumber,
      tripId: activeTrip ? activeTrip._id : null,
      lat: point.lat,
      lng: point.lng,
      speedKmph: speed,
      heading: 32,
      ignition: true,
      odometerKm: newOdo,
      locationName: point.locationName,
      source: "SIMULATION",
      recordedAt: now,
    });

    res.status(200).json({
      success: true,
      message: `Vehicle ${vehicle.vehicleNumber} advanced +${advanceKm} km to ${point.locationName} (Speed: ${speed} km/h)`,
      point,
      speed,
      newOdometer: newOdo,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Vehicle / Trip Telemetry Breadcrumb History
// @route   GET /api/v1/telematics/history
// @access  Private
exports.getVehicleTelemetryHistory = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleNumber, tripId, limit = 50 } = req.query;

    const query = { companyId };
    if (vehicleNumber) query.vehicleNumber = vehicleNumber.toUpperCase().trim();
    if (tripId) query.tripId = tripId;

    const logs = await VehicleTelemetryLog.find(query)
      .sort({ recordedAt: -1 })
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      data: logs.reverse(),
    });
  } catch (error) {
    next(error);
  }
};

