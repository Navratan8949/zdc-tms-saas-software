const Trip = require("../models/Trip");
const LorryReceipt = require("../models/LorryReceipt");
const FuelLog = require("../models/FuelLog");
const HighwayExpense = require("../models/HighwayExpense");
const Vehicle = require("../models/Vehicle");
const Driver = require("../models/Driver");
const Company = require("../models/Company");

// @desc    Get active assigned trip for driver mobile portal
// @route   GET /api/v1/driver-portal/active-trip
// @access  Public / Mobile with phone/vehicle query
exports.getActiveDriverTrip = async (req, res, next) => {
  try {
    const { phone, vehicleNumber, tripNumber } = req.query;

    if (!phone && !vehicleNumber && !tripNumber) {
      return res.status(400).json({
        success: false,
        message: "Please provide Driver Phone Number or Vehicle Number.",
      });
    }

    const query = {
      companyId: req.companyId,
      $or: [
        { "driver.phone": req.portalDriver.phone },
        { "driver.licenseNumber": req.portalDriver.licenseNumber },
      ],
    };

    if (tripNumber) {
      query.tripNumber = { $regex: tripNumber.trim(), $options: "i" };
    } else if (vehicleNumber) {
      query.vehicleNumber = vehicleNumber.trim().toUpperCase();
    }

    // Prioritize active trips
    let trip = await Trip.findOne({
      ...query,
      status: { $in: ["DISPATCHED", "IN_TRANSIT", "PLANNED"] },
    })
      .populate("companyId", "name email phone logo")
      .populate("originBranchId", "name branchCode city")
      .populate("destinationBranchId", "name branchCode city")
      .populate({
        path: "lrIds",
        select:
          "lrNumber bookingNumber originCity destinationCity deliveryAddress consignor consignee cargoDetails totalPackages totalActualWeightKg paymentMode status",
      })
      .sort({ createdAt: -1 });

    // Fallback to latest trip if no ongoing trip
    if (!trip) {
      trip = await Trip.findOne(query)
        .populate("companyId", "name email phone logo")
        .populate("originBranchId", "name branchCode city")
        .populate("destinationBranchId", "name branchCode city")
        .populate({
          path: "lrIds",
          select:
            "lrNumber bookingNumber originCity destinationCity deliveryAddress consignor consignee cargoDetails totalPackages totalActualWeightKg paymentMode status",
        })
        .sort({ createdAt: -1 });
    }

    if (!trip) {
      return res.status(404).json({
        success: false,
        message:
          "No assigned trip found for this driver/truck. Please contact your transport dispatcher.",
      });
    }

    // Fetch existing fuel logs and highway expenses for this trip
    const fuelLogs = await FuelLog.find({ tripId: trip._id }).sort({
      fuelDate: -1,
    });
    const highwayExpenses = await HighwayExpense.find({
      tripId: trip._id,
    }).sort({ createdAt: -1 });

    const totalFuel = fuelLogs.reduce(
      (acc, f) => acc + (Number(f.totalAmount) || 0),
      0,
    );
    const totalHighway = highwayExpenses.reduce(
      (acc, h) => acc + (Number(h.amount) || 0),
      0,
    );
    const advanceTotal =
      (Number(trip.advanceToDriver) || 0) + (Number(trip.fuelAdvance) || 0);
    const cashBalanceInHand = advanceTotal - (totalFuel + totalHighway);

    res.status(200).json({
      success: true,
      trip,
      fuelLogs,
      highwayExpenses,
      settlementSummary: {
        advanceTotal,
        advanceToDriver: Number(trip.advanceToDriver) || 0,
        fuelAdvance: Number(trip.fuelAdvance) || 0,
        totalFuel,
        totalHighway,
        totalSpent: totalFuel + totalHighway,
        cashBalanceInHand,
        isSettled: Boolean(trip.isSettled),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Log Diesel / Fuel Slip from Driver Mobile
// @route   POST /api/v1/driver-portal/fuel-slip
// @access  Public / Mobile Driver
exports.logDriverFuelSlip = async (req, res, next) => {
  try {
    const {
      tripId,
      litresFilled,
      fuelRatePerLitre,
      totalAmount,
      odometerReading,
      fuelStationName,
      slipNumber,
      slipPhotoUrl,
      paymentMode,
    } = req.body;

    if (!tripId || !litresFilled || !totalAmount) {
      return res.status(400).json({
        success: false,
        message: "Trip ID, Litres, and Total Fuel Amount are required.",
      });
    }

    const trip = await findDriverOwnedTrip(req, tripId);
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found." });
    }

    // Find vehicle record to link
    const vehicle = await Vehicle.findOne({
      companyId: trip.companyId,
      registrationNumber: trip.vehicleNumber,
    });

    const newFuelLog = await FuelLog.create({
      companyId: trip.companyId,
      branchId: trip.originBranchId,
      vehicleId: vehicle ? vehicle._id : trip._id,
      vehicleNumber: trip.vehicleNumber,
      driverName: trip.driver?.name || "Driver",
      tripId: trip._id,
      fuelDate: new Date(),
      odometerReading: Number(odometerReading) || trip.odometerStart || 0,
      litresFilled: Number(litresFilled),
      fuelRatePerLitre:
        Number(fuelRatePerLitre) || Number(totalAmount) / Number(litresFilled),
      totalAmount: Number(totalAmount),
      fuelStationName: fuelStationName || "Highway Fuel Station",
      slipNumber: slipNumber || "",
      slipPhotoUrl: slipPhotoUrl || "",
      paymentMode: paymentMode || "DRIVER_CASH",
      notes: `Logged via Driver Mobile Portal for Trip #${trip.tripNumber}`,
    });

    res.status(201).json({
      success: true,
      message: "Diesel slip uploaded and recorded successfully!",
      fuelLog: newFuelLog,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit Digital Proof of Delivery (POD) from Driver Mobile
// @route   POST /api/v1/driver-portal/submit-pod
// @access  Public / Mobile Driver
exports.submitDriverPod = async (req, res, next) => {
  try {
    const {
      tripId,
      receivedBy,
      receiverPhone,
      condition,
      shortageDetails,
      shortPackages,
      damagedPackages,
      receiverSignatureUrl,
      receiverStampUrl,
      cargoPhotos,
      podPhotoUrl,
      receiverRemarks,
      odometerEnd,
      reportingDate,
      releaseDate,
    } = req.body;

    if (!tripId || !receivedBy) {
      return res.status(400).json({
        success: false,
        message: "Trip ID and Receiver Name are required.",
      });
    }

    const trip = await findDriverOwnedTrip(req, tripId);
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found." });
    }

    if (trip.status === "COMPLETED") {
      return res.status(400).json({
        success: false,
        message: "This trip has already been marked as DELIVERED.",
      });
    }

    const effectivePodUrl =
      podPhotoUrl || receiverStampUrl || receiverSignatureUrl || "";

    // 1. Update Trip
    trip.status = "COMPLETED";
    trip.completedAt = new Date();
    if (odometerEnd) trip.odometerEnd = Number(odometerEnd);

    trip.deliveryAcknowledgment = {
      deliveredAt: new Date(),
      condition: condition || "OK",
      shortageDetails: shortageDetails || "",
      shortPackages: Number(shortPackages) || 0,
      damagedPackages: Number(damagedPackages) || 0,
      podUrl: effectivePodUrl,
      receiverStampUrl: receiverStampUrl || "",
      receiverSignatureUrl: receiverSignatureUrl || "",
      cargoPhotos: Array.isArray(cargoPhotos) ? cargoPhotos : [],
      receiverRemarks: receiverRemarks || "",
      receivedBy: receivedBy.trim(),
      receiverPhone: receiverPhone || "",
      reportingDate: reportingDate ? new Date(reportingDate) : null,
      releaseDate: releaseDate ? new Date(releaseDate) : null,
    };

    await trip.save();

    // 2. Mark all LRs in this trip as DELIVERED and attach POD
    await LorryReceipt.updateMany(
      { _id: { $in: trip.lrIds } },
      {
        $set: {
          status: "DELIVERED",
          pod: {
            deliveredAt: new Date(),
            receivedBy: receivedBy.trim(),
            receiverPhone: receiverPhone || "",
            receiverSignatureUrl: receiverSignatureUrl || "",
            receiverStampUrl: receiverStampUrl || "",
            podPhotoUrl: effectivePodUrl,
            cargoPhotos: Array.isArray(cargoPhotos) ? cargoPhotos : [],
            remarks: receiverRemarks || "",
            condition: condition || "OK",
            shortageDetails: shortageDetails || "",
            shortPackages: Number(shortPackages) || 0,
            damagedPackages: Number(damagedPackages) || 0,
            reportingDate: reportingDate ? new Date(reportingDate) : null,
            releaseDate: releaseDate ? new Date(releaseDate) : null,
          },
        },
      },
    );

    res.status(200).json({
      success: true,
      message: `Consignments marked as DELIVERED and Digital POD submitted successfully for Trip #${trip.tripNumber}!`,
      trip,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Live GPS ping from Driver Phone (navigator.geolocation)
// @route   POST /api/v1/driver-portal/gps-ping
// @access  Public
exports.postDriverGpsPing = async (req, res, next) => {
  try {
    const {
      tripId,
      lat,
      lng,
      speedKmh,
      heading,
      motionState,
      haltReason,
      locationName,
    } = req.body;

    if (!tripId || lat == null || lng == null) {
      return res.status(400).json({
        success: false,
        message: "tripId, lat, and lng are required",
      });
    }

    const trip = await findDriverOwnedTrip(req, tripId);
    if (!trip) {
      return res.status(404).json({
        success: false,
        message: "Trip not found",
      });
    }

    const numericSpeed = Number(speedKmh || 0);
    const isRouteDeviated = Boolean(req.body.isRouteDeviated);
    const deviationDistanceKm = Number(req.body.deviationDistanceKm || 0);
    const deviationAlertMessage =
      req.body.deviationAlertMessage ||
      (isRouteDeviated
        ? `🚨 Route Breach Detected (${deviationDistanceKm} km off assigned corridor)`
        : "");
    const resolvedMotion = isRouteDeviated
      ? "ATTENTION"
      : motionState || (numericSpeed > 5 ? "MOVING" : "HALTED");

    trip.currentLocation = {
      lat: Number(lat),
      lng: Number(lng),
      speedKmh: numericSpeed,
      heading: Number(heading || 0),
      motionState: resolvedMotion,
      haltReason: haltReason || "",
      locationName:
        locationName ||
        (numericSpeed > 5
          ? "Running on Highway Corridor"
          : "Halted at Highway Rest Stop"),
      isRouteDeviated,
      deviationDistanceKm,
      deviationAlertMessage,
      updatedAt: new Date(),
      source: "DRIVER_PHONE",
    };

    if (trip.status === "PLANNED") {
      trip.status = "DISPATCHED";
      if (!trip.dispatchedAt) trip.dispatchedAt = new Date();
    }

    await trip.save();

    res.status(200).json({
      success: true,
      message: "GPS ping recorded successfully",
      currentLocation: trip.currentLocation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Log Highway Out-of-Pocket Expense from Driver Mobile
// @route   POST /api/v1/driver-portal/highway-expense
// @access  Public / Mobile Driver
exports.logHighwayExpense = async (req, res, next) => {
  try {
    const {
      tripId,
      category,
      amount,
      receiptNumber,
      receiptPhotoUrl,
      location,
      notes,
    } = req.body;

    if (!tripId || !category || !amount) {
      return res.status(400).json({
        success: false,
        message: "Trip ID, category, and expense amount are required.",
      });
    }

    const trip = await findDriverOwnedTrip(req, tripId);
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found." });
    }

    const newExpense = await HighwayExpense.create({
      companyId: trip.companyId,
      branchId: trip.originBranchId,
      tripId: trip._id,
      tripNumber: trip.tripNumber,
      vehicleNumber: trip.vehicleNumber,
      driverName: trip.driver?.name || "Driver",
      driverPhone: trip.driver?.phone || "",
      category,
      amount: Number(amount),
      receiptNumber: receiptNumber || "",
      receiptPhotoUrl: receiptPhotoUrl || "",
      location: location || "",
      notes: notes || "",
    });

    res.status(201).json({
      success: true,
      message: "Highway expense slip submitted successfully!",
      expense: newExpense,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Driver Highway Trip Cash Settlement Summary
// @route   GET /api/v1/driver-portal/settlement-summary/:tripId
// @access  Public / Mobile Driver
exports.getDriverSettlementSummary = async (req, res, next) => {
  try {
    const { tripId } = req.params;
    const trip = await findDriverOwnedTrip(req, tripId);
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    const fuelLogs = await FuelLog.find({ tripId: trip._id }).sort({
      fuelDate: -1,
    });
    const highwayExpenses = await HighwayExpense.find({
      tripId: trip._id,
    }).sort({ createdAt: -1 });

    const totalFuel = fuelLogs.reduce(
      (acc, f) => acc + (Number(f.totalAmount) || 0),
      0,
    );
    const totalHighway = highwayExpenses.reduce(
      (acc, h) => acc + (Number(h.amount) || 0),
      0,
    );
    const advanceGiven =
      (Number(trip.advanceToDriver) || 0) + (Number(trip.fuelAdvance) || 0);
    const balanceInHand = advanceGiven - (totalFuel + totalHighway);

    const categoryBreakdown = {};
    highwayExpenses.forEach((h) => {
      categoryBreakdown[h.category] =
        (categoryBreakdown[h.category] || 0) + h.amount;
    });

    res.status(200).json({
      success: true,
      tripNumber: trip.tripNumber,
      vehicleNumber: trip.vehicleNumber,
      driver: trip.driver,
      advanceGiven,
      advanceToDriver: Number(trip.advanceToDriver) || 0,
      fuelAdvance: Number(trip.fuelAdvance) || 0,
      totalFuel,
      totalHighway,
      totalSpent: totalFuel + totalHighway,
      balanceInHand,
      isSettled: Boolean(trip.isSettled),
      categoryBreakdown,
      fuelLogs,
      highwayExpenses,
    });
  } catch (error) {
    next(error);
  }
};

async function findDriverOwnedTrip(req, tripId) {
  return Trip.findOne({
    _id: tripId,
    companyId: req.companyId,
    $or: [
      { "driver.phone": req.portalDriver.phone },
      { "driver.licenseNumber": req.portalDriver.licenseNumber },
    ],
  });
}
