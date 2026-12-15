const Trip = require("../models/Trip");
const LorryReceipt = require("../models/LorryReceipt");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");
const Vehicle = require("../models/Vehicle");
const Driver = require("../models/Driver");
const Broker = require("../models/Broker");
const ClaimCertificate = require("../models/ClaimCertificate");
const { logAudit } = require("../utils/auditLogger");

// Helper: Check vehicle and driver compliance documents
async function checkTripCompliance(
  companyId,
  vehicleNumber,
  driverLicenseNumber,
) {
  const expiredIssues = [];
  const now = new Date();

  if (vehicleNumber) {
    const cleanNum = vehicleNumber.trim().toUpperCase();
    const vehicle = await Vehicle.findOne({
      companyId,
      vehicleNumber: cleanNum,
    });
    if (vehicle) {
      if (vehicle.fitnessExpiry && new Date(vehicle.fitnessExpiry) < now) {
        expiredIssues.push(
          `Fitness Certificate (Expired ${new Date(vehicle.fitnessExpiry).toLocaleDateString()})`,
        );
      }
      if (
        vehicle.nationalPermitExpiry &&
        new Date(vehicle.nationalPermitExpiry) < now
      ) {
        expiredIssues.push(
          `National/State Permit (Expired ${new Date(vehicle.nationalPermitExpiry).toLocaleDateString()})`,
        );
      }
      if (vehicle.insuranceExpiry && new Date(vehicle.insuranceExpiry) < now) {
        expiredIssues.push(
          `Insurance Policy (Expired ${new Date(vehicle.insuranceExpiry).toLocaleDateString()})`,
        );
      }
      if (vehicle.pucExpiry && new Date(vehicle.pucExpiry) < now) {
        expiredIssues.push(
          `PUC Certificate (Expired ${new Date(vehicle.pucExpiry).toLocaleDateString()})`,
        );
      }
    }
  }

  if (driverLicenseNumber) {
    const cleanDL = driverLicenseNumber.trim().toUpperCase();
    const driver = await Driver.findOne({ companyId, licenseNumber: cleanDL });
    if (
      driver &&
      driver.licenseExpiry &&
      new Date(driver.licenseExpiry) < now
    ) {
      expiredIssues.push(
        `Driver Commercial License (Expired ${new Date(driver.licenseExpiry).toLocaleDateString()})`,
      );
    }
  }

  return expiredIssues;
}

// Helper to generate atomic Trip numbering
async function getNextTripNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "TRIP",
  });

  if (!series) {
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/TRIP/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "TRIP",
      prefix,
      suffix: "/26-27",
      currentNumber: 0,
      paddingLength: 4,
    });
  }

  const updatedSeries = await NumberingSeries.findByIdAndUpdate(
    series._id,
    { $inc: { currentNumber: 1 } },
    { returnDocument: "after" },
  );

  const paddedNum = String(updatedSeries.currentNumber).padStart(
    updatedSeries.paddingLength || 4,
    "0",
  );
  return `${updatedSeries.prefix || ""}${paddedNum}${updatedSeries.suffix || ""}`;
}

// Helper to generate atomic LHA (Lorry Hire Agreement / Challan) numbering
async function getNextLhaNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "LHA",
  });

  if (!series) {
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/LHA/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "LHA",
      prefix,
      suffix: "/26-27",
      currentNumber: 0,
      paddingLength: 4,
    });
  }

  const updatedSeries = await NumberingSeries.findByIdAndUpdate(
    series._id,
    { $inc: { currentNumber: 1 } },
    { returnDocument: "after" },
  );

  const paddedNum = String(updatedSeries.currentNumber).padStart(
    updatedSeries.paddingLength || 4,
    "0",
  );
  return `${updatedSeries.prefix || ""}${paddedNum}${updatedSeries.suffix || ""}`;
}

// Helper to generate atomic Shortage / Damage Certificate numbering
async function getNextClaimNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "CLAIM",
  });

  if (!series) {
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/SDC/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "CLAIM",
      prefix,
      suffix: "/26-27",
      currentNumber: 0,
      paddingLength: 4,
    });
  }

  const updatedSeries = await NumberingSeries.findByIdAndUpdate(
    series._id,
    { $inc: { currentNumber: 1 } },
    { returnDocument: "after" },
  );

  const paddedNum = String(updatedSeries.currentNumber).padStart(
    updatedSeries.paddingLength || 4,
    "0",
  );
  return `${updatedSeries.prefix || ""}${paddedNum}${updatedSeries.suffix || ""}`;
}

// @desc    Get all trips with search and status filters
// @route   GET /api/v1/trips
// @access  Private
exports.getTrips = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { branchId, status, search, startDate, endDate } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL")
      query.originBranchId = effectiveBranchId;
    if (status && status !== "ALL") query.status = status;

    if (startDate || endDate) {
      query.tripDate = {};
      if (startDate) query.tripDate.$gte = new Date(startDate);
      if (endDate) query.tripDate.$lte = new Date(endDate);
    }

    if (search) {
      query.$or = [
        { tripNumber: { $regex: search, $options: "i" } },
        { vehicleNumber: { $regex: search, $options: "i" } },
        { destinationCity: { $regex: search, $options: "i" } },
        { "driver.name": { $regex: search, $options: "i" } },
        { "driver.phone": { $regex: search, $options: "i" } },
      ];
    }

    const trips = await Trip.find(query)
      .populate("originBranchId", "name branchCode phone")
      .populate("destinationBranchId", "name branchCode phone")
      .populate("createdBy", "name email")
      .populate({
        path: "lrIds",
        select:
          "lrNumber originCity destinationCity totalPackages totalChargedWeightKg freightBreakup.netTotal paymentMode status",
      })
      .sort({ createdAt: -1 })
      .lean();

    // Aggregate stats
    const stats = {
      total: trips.length,
      planned: trips.filter((t) => t.status === "PLANNED").length,
      dispatched: trips.filter(
        (t) => t.status === "DISPATCHED" || t.status === "IN_TRANSIT",
      ).length,
      completed: trips.filter((t) => t.status === "COMPLETED").length,
      cancelled: trips.filter((t) => t.status === "CANCELLED").length,
    };

    res.status(200).json({
      success: true,
      count: trips.length,
      stats,
      trips,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single trip by ID with fully populated LRs
// @route   GET /api/v1/trips/:id
// @access  Private
exports.getTripById = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const trip = await Trip.findOne({ _id: req.params.id, companyId })
      .populate("originBranchId")
      .populate("destinationBranchId")
      .populate("createdBy", "name email")
      .populate({
        path: "lrIds",
        populate: { path: "branchId", select: "name branchCode" },
      });

    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    res.status(200).json({
      success: true,
      trip,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get available LRs ready to be loaded into a trip
// @route   GET /api/v1/trips/available-lrs
// @access  Private
exports.getAvailableLRs = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { branchId, destinationCity } = req.query;

    const query = {
      companyId,
      status: "GENERATED",
      $or: [{ tripId: null }, { tripId: { $exists: false } }],
    };

    if (branchId) query.branchId = branchId;
    if (destinationCity) {
      query.destinationCity = { $regex: destinationCity, $options: "i" };
    }

    const lrs = await LorryReceipt.find(query)
      .select(
        "lrNumber lrDate originCity destinationCity consignor consignee cargoDetails totalPackages totalChargedWeightKg freightBreakup.netTotal paymentMode",
      )
      .sort({ lrDate: -1 });

    res.status(200).json({
      success: true,
      count: lrs.length,
      lrs,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a new Trip Sheet & Loading Manifest
// @route   POST /api/v1/trips
// @access  Private
exports.createTrip = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      originBranchId,
      destinationBranchId,
      destinationCity,
      vehicleNumber,
      vehicleType,
      isMarketVehicle,
      driver,
      lrIds,
      advanceToDriver,
      fuelAdvance,
      odometerStart,
      notes,
    } = req.body;

    if (!originBranchId) {
      return res
        .status(400)
        .json({ success: false, message: "Origin branch is required" });
    }
    if (!destinationCity) {
      return res
        .status(400)
        .json({ success: false, message: "Destination city is required" });
    }
    if (!vehicleNumber) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Vehicle / Truck number is required",
        });
    }
    if (!driver || !driver.name) {
      return res
        .status(400)
        .json({ success: false, message: "Driver name is required" });
    }
    const hasLRModule =
      req.user?.role === "SUPER_ADMIN" ||
      !req.company ||
      !Array.isArray(req.company.enabledModules) ||
      req.company.enabledModules.includes("LR");
    const normalizedLrIds = Array.isArray(lrIds) ? lrIds : [];

    if (hasLRModule && normalizedLrIds.length === 0) {
      return res
        .status(400)
        .json({
          success: false,
          message:
            "At least one Lorry Receipt (LR) must be selected for loading",
        });
    }

    // Phase 4: Document Compliance Radar Verification (Roadmap Item #11)
    const expiredIssues = await checkTripCompliance(
      companyId,
      vehicleNumber,
      driver?.licenseNumber,
    );

    if (expiredIssues.length > 0 && !req.body.complianceOverride) {
      return res.status(400).json({
        success: false,
        complianceBlock: true,
        message: `Trip creation blocked: Vehicle ${vehicleNumber} or driver has expired compliance documents: ${expiredIssues.join("; ")}. Please renew documents or check compliance radar.`,
        expiredIssues,
      });
    }

    // Verify all LRs exist and are eligible (when LRs are provided)
    const lrs =
      normalizedLrIds.length > 0
        ? await LorryReceipt.find({
            _id: { $in: normalizedLrIds },
            companyId,
            branchId: originBranchId,
            status: "GENERATED",
            isBilled: { $ne: true },
            $or: [{ tripId: null }, { tripId: { $exists: false } }],
          })
        : [];

    if (lrs.length !== normalizedLrIds.length) {
      return res.status(400).json({
        success: false,
        message:
          "One or more selected LRs are invalid, cancelled, billed, cross-branch, or already loaded in another trip.",
      });
    }

    const mismatchedDestination = lrs.find(
      (lr) =>
        String(lr.destinationCity).trim().toLowerCase() !==
        String(destinationCity).trim().toLowerCase(),
    );
    if (mismatchedDestination) {
      return res
        .status(400)
        .json({
          success: false,
          message: "All selected LRs must match the trip destination city.",
        });
    }

    const totalWeightKg = lrs.reduce(
      (sum, lr) =>
        sum + (lr.totalChargedWeightKg || lr.totalActualWeightKg || 0),
      0,
    );
    const totalPackages = lrs.reduce(
      (sum, lr) => sum + (lr.totalPackages || 0),
      0,
    );

    // Verify Truck Payload Capacity & Overload Constraint (Blueprint Checklist #7)
    let vehicleCapacityKg = 15000;
    const cleanVeh = vehicleNumber.trim().toUpperCase();
    const vehicleDoc = await Vehicle.findOne({
      companyId,
      vehicleNumber: cleanVeh,
    });
    if (vehicleDoc) {
      vehicleCapacityKg =
        Number(vehicleDoc.payloadCapacityKg) ||
        (vehicleDoc.capacityInTons
          ? Number(vehicleDoc.capacityInTons) * 1000
          : 15000);
    }
    const capacityUtilizationPercent =
      vehicleCapacityKg > 0
        ? Number(((totalWeightKg / vehicleCapacityKg) * 100).toFixed(1))
        : 0;

    const isOverloaded = totalWeightKg > vehicleCapacityKg;
    if (isOverloaded && !req.body.overloadOverride) {
      return res.status(400).json({
        success: false,
        overloadBlock: true,
        message: `Truck payload capacity exceeded: Loaded LRs weigh ${(totalWeightKg / 1000).toFixed(2)} MT (${totalWeightKg} KG), exceeding truck ${cleanVeh} licensed capacity of ${(vehicleCapacityKg / 1000).toFixed(2)} MT (${vehicleCapacityKg} KG) - ${capacityUtilizationPercent}% utilization. Please re-assign to a larger truck or provide supervisor overload override.`,
        totalWeightKg,
        vehicleCapacityKg,
        capacityUtilizationPercent,
      });
    }

    const overloadOverrideReason = isOverloaded
      ? req.body.overloadOverrideReason ||
        "Supervisor authorized overload dispatch under emergency protocol"
      : "";

    // Generate atomic sequence for trip
    const tripNumber = await getNextTripNumber(companyId, originBranchId);

    // Process Market Truck / LHA (Lorry Hire Agreement) Details
    const isMarket = Boolean(isMarketVehicle);
    let marketVehicleData = {};

    if (isMarket) {
      const lhaNumber = await getNextLhaNumber(companyId, originBranchId);
      const mvd = req.body.marketVehicleDetails || {};
      const agreed = Number(mvd.agreedFreight) || 0;
      const advCash = Number(mvd.advancePaid) || Number(advanceToDriver) || 0;
      const advDiesel = Number(mvd.fuelAdvance) || Number(fuelAdvance) || 0;
      const tdsRate = Number(mvd.tdsRate) || 0;
      const tdsAmount = Math.round((agreed * tdsRate) / 100);
      const bal = agreed - advCash - advDiesel - tdsAmount;

      let brokerId = mvd.brokerId || null;
      if (!brokerId && mvd.brokerPan) {
        const foundBroker = await Broker.findOne({
          companyId,
          pan: mvd.brokerPan.trim().toUpperCase(),
        });
        if (foundBroker) brokerId = foundBroker._id;
      }

      marketVehicleData = {
        brokerId,
        lhaNumber,
        brokerName: mvd.brokerName ? mvd.brokerName.trim() : "",
        brokerPhone: mvd.brokerPhone ? mvd.brokerPhone.trim() : "",
        brokerPan: mvd.brokerPan ? mvd.brokerPan.trim().toUpperCase() : "",
        brokerAddress: mvd.brokerAddress ? mvd.brokerAddress.trim() : "",
        agreedFreight: agreed,
        advancePaid: advCash,
        fuelAdvance: advDiesel,
        fuelStationName: mvd.fuelStationName || "",
        fuelSlipNumber: mvd.fuelSlipNumber || "",
        tdsRate,
        tdsAmount,
        balancePayable: Math.max(0, bal),
        settlementStatus: "PENDING",
      };
    }

    const trip = await Trip.create({
      companyId,
      originBranchId,
      destinationBranchId: destinationBranchId || null,
      destinationCity: destinationCity.trim(),
      tripNumber,
      tripDate: new Date(),
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      vehicleType: vehicleType || "32 Ft Container",
      isMarketVehicle: isMarket,
      marketVehicleDetails: marketVehicleData,
      driver: {
        name: driver.name.trim(),
        phone: driver.phone || "",
        licenseNumber: driver.licenseNumber
          ? driver.licenseNumber.trim().toUpperCase()
          : "",
      },
      lrIds,
      totalWeightKg,
      vehicleCapacityKg,
      capacityUtilizationPercent,
      isOverloaded,
      overloadOverrideReason,
      totalPackages,
      advanceToDriver: Number(advanceToDriver) || 0,
      fuelAdvance: Number(fuelAdvance) || 0,
      odometerStart: Number(odometerStart) || 0,
      notes: notes || "",
      status: "PLANNED",
      createdBy: req.user._id,
    });

    if (isMarket && marketVehicleData.brokerId) {
      await Broker.findByIdAndUpdate(marketVehicleData.brokerId, {
        $inc: {
          totalTripsCount: 1,
          totalAgreedFreight: marketVehicleData.agreedFreight,
          totalAdvances:
            marketVehicleData.advancePaid + marketVehicleData.fuelAdvance,
          currentBalanceDue: marketVehicleData.balancePayable,
        },
      });
    }

    // Update loaded LRs to status = LOADED
    await LorryReceipt.updateMany(
      { _id: { $in: lrIds } },
      {
        $set: {
          status: "LOADED",
          tripId: trip._id,
          tripNumber: trip.tripNumber,
        },
      },
    );

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "TRIP_CREATED",
      module: "TRIP_DISPATCH",
      details: `Created Trip Manifest #${tripNumber} for vehicle ${trip.vehicleNumber} with ${lrIds.length} LRs (${totalWeightKg} kg)`,
      ip: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Trip sheet #${tripNumber} generated with ${lrIds.length} LRs loaded.`,
      trip,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Dispatch Trip (Truck moves into transit)
// @route   PUT /api/v1/trips/:id/dispatch
// @access  Private
exports.dispatchTrip = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { advanceToDriver, fuelAdvance, odometerStart } = req.body;

    const trip = await Trip.findOne({ _id: req.params.id, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    if (trip.status !== "PLANNED") {
      return res
        .status(400)
        .json({
          success: false,
          message: `Cannot dispatch trip in ${trip.status} status`,
        });
    }

    // Phase 4: Document Compliance Verification on Highway Dispatch
    const expiredIssues = await checkTripCompliance(
      companyId,
      trip.vehicleNumber,
      trip.driver?.licenseNumber,
    );

    if (expiredIssues.length > 0 && !req.body.complianceOverride) {
      return res.status(400).json({
        success: false,
        complianceBlock: true,
        message: `Trip dispatch blocked: Truck ${trip.vehicleNumber} has expired documents: ${expiredIssues.join("; ")}. Renewal required prior to highway dispatch.`,
        expiredIssues,
      });
    }

    trip.status = "DISPATCHED";
    trip.dispatchedAt = new Date();
    if (advanceToDriver !== undefined)
      trip.advanceToDriver = Number(advanceToDriver) || 0;
    if (fuelAdvance !== undefined) trip.fuelAdvance = Number(fuelAdvance) || 0;
    if (odometerStart !== undefined)
      trip.odometerStart = Number(odometerStart) || 0;
    await trip.save();

    // Mark loaded LRs as IN_TRANSIT
    await LorryReceipt.updateMany(
      { _id: { $in: trip.lrIds } },
      { $set: { status: "IN_TRANSIT" } },
    );

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "TRIP_DISPATCHED",
      module: "TRIP_DISPATCH",
      details: `Dispatched Trip #${trip.tripNumber} (${trip.vehicleNumber}) to ${trip.destinationCity}. Advance: ₹${trip.advanceToDriver}`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Trip #${trip.tripNumber} has been dispatched! Status updated to In-Transit.`,
      trip,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Acknowledge Delivery & Upload Multi-Factor Digital Proof of Delivery (e-POD)
// @route   PUT /api/v1/trips/:id/deliver
// @access  Private
exports.deliverTrip = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      condition = "OK",
      shortageDetails = "",
      shortPackages = 0,
      damagedPackages = 0,
      damageSeverity = "NONE",
      claimedAmount = 0,
      liabilityAssignedTo = "TRANSPORTER",
      podUrl = "",
      receiverStampUrl = "",
      receiverSignatureUrl = "",
      cargoPhotos = [],
      receiverRemarks = "",
      receivedBy = "",
      receiverPhone = "",
      receiverDesignation = "",
      odometerEnd,
      reportingDate,
      releaseDate,
      freeHoursAllowed = 24,
      haltingRatePerDay = 1500,
    } = req.body;

    const trip = await Trip.findOne({ _id: req.params.id, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    if (trip.status === "COMPLETED" || trip.status === "CANCELLED") {
      return res
        .status(400)
        .json({ success: false, message: `Trip is already ${trip.status}` });
    }

    // Halting Demurrage Calculation
    let totalHaltingHours = 0;
    let haltingDaysBilled = 0;
    let totalHaltingCharges = 0;

    if (reportingDate && releaseDate) {
      const rep = new Date(reportingDate);
      const rel = new Date(releaseDate);
      if (rel > rep) {
        const diffHrs = Math.max(
          0,
          (rel.getTime() - rep.getTime()) / (1000 * 3600),
        );
        totalHaltingHours = Math.round(diffHrs * 10) / 10;
        const extraHours = Math.max(
          0,
          totalHaltingHours - Number(freeHoursAllowed),
        );
        if (extraHours > 0) {
          haltingDaysBilled = Math.ceil(extraHours / 24);
          totalHaltingCharges = haltingDaysBilled * Number(haltingRatePerDay);
        }
      }
    }

    trip.status = "COMPLETED";
    trip.completedAt = new Date();
    if (odometerEnd) trip.odometerEnd = Number(odometerEnd);

    const effectivePodUrl =
      podUrl || receiverStampUrl || receiverSignatureUrl || "";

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
      receivedBy: receivedBy || "",
      receiverPhone: receiverPhone || "",
      reportingDate: reportingDate ? new Date(reportingDate) : null,
      releaseDate: releaseDate ? new Date(releaseDate) : null,
      haltingHours: totalHaltingHours,
      haltingDays: haltingDaysBilled,
      haltingAmount: totalHaltingCharges,
      claimCertificateIds:
        trip.deliveryAcknowledgment?.claimCertificateIds || [],
    };

    // Auto-create ClaimCertificate if shortage, damage, or halting occurred
    let createdClaim = null;
    const actualShort = Number(shortPackages) || 0;
    const actualDamaged = Number(damagedPackages) || 0;
    const isDiscrepancy =
      condition !== "OK" || actualShort > 0 || actualDamaged > 0;
    const hasHalting = totalHaltingCharges > 0;

    if (isDiscrepancy || hasHalting) {
      let certType = "SHORTAGE";
      if (actualShort === 0 && actualDamaged === 0 && hasHalting) {
        certType = "DETENTION_HALTING";
      } else if (actualShort > 0 && actualDamaged > 0) {
        certType = "SHORTAGE_AND_DAMAGE";
      } else if (actualDamaged > 0 || condition === "DAMAGED") {
        certType = "DAMAGE";
      } else if (actualShort > 0 || condition === "SHORTAGE") {
        certType = "SHORTAGE";
      }

      const effectiveBranchId = trip.branchId || trip.originBranchId;
      const certNumber = await getNextClaimNumber(companyId, effectiveBranchId);
      const primaryLr = await LorryReceipt.findOne({
        _id: { $in: trip.lrIds },
        companyId,
      });

      createdClaim = await ClaimCertificate.create({
        companyId,
        branchId: effectiveBranchId,
        certificateNumber: certNumber,
        certificateType: certType,
        tripId: trip._id,
        lrId: primaryLr
          ? primaryLr._id
          : trip.lrIds && trip.lrIds.length > 0
            ? trip.lrIds[0]
            : null,
        bookingId: primaryLr ? primaryLr.bookingId : null,
        tripNumber: trip.tripNumber,
        lrNumber: primaryLr ? primaryLr.lrNumber : "",
        consignorName: primaryLr?.consignor?.name || "",
        consigneeName: primaryLr?.consignee?.name || "",
        consigneePhone: receiverPhone || primaryLr?.consignee?.phone || "",
        vehicleNumber: trip.vehicleNumber || "",
        driverName: trip.driverName || "",
        driverPhone: trip.driverPhone || "",
        transporterBrokerName: trip.hiredVehicleDetails?.brokerName || "",
        originCity: trip.originCity || "Jaipur",
        destinationCity: trip.destinationCity || "",
        bookedPackages: primaryLr?.packages || 0,
        receivedPackages: Math.max(
          0,
          (primaryLr?.packages || 0) - Number(shortPackages),
        ),
        shortPackages: Number(shortPackages) || 0,
        damagedPackages: Number(damagedPackages) || 0,
        damageSeverity: damageSeverity || "NONE",
        discrepancyDescription: shortageDetails || receiverRemarks || "",
        claimedAmount: Number(claimedAmount) || 0,
        liabilityAssignedTo: liabilityAssignedTo || "TRANSPORTER",
        reportingDate: reportingDate ? new Date(reportingDate) : null,
        releaseDate: releaseDate ? new Date(releaseDate) : null,
        freeHoursAllowed: Number(freeHoursAllowed),
        totalHaltingHours,
        haltingDaysBilled,
        haltingRatePerDay: Number(haltingRatePerDay),
        totalHaltingCharges,
        receiverName: receivedBy || "",
        receiverDesignation: receiverDesignation || "",
        receiverStampUrl: receiverStampUrl || "",
        receiverSignatureUrl: receiverSignatureUrl || "",
        cargoPhotos: Array.isArray(cargoPhotos) ? cargoPhotos : [],
        remarks: receiverRemarks || "",
        status: "REPORTED",
        createdBy: req.user._id,
      });

      trip.deliveryAcknowledgment.claimCertificateIds.push(createdClaim._id);
    }

    await trip.save();

    // Mark loaded LRs as DELIVERED and sync e-POD
    await LorryReceipt.updateMany(
      { _id: { $in: trip.lrIds } },
      {
        $set: {
          status: "DELIVERED",
          pod: {
            deliveredAt: new Date(),
            receivedBy: receivedBy || "",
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
            claimCertificateId: createdClaim ? createdClaim._id : null,
            reportingDate: reportingDate ? new Date(reportingDate) : null,
            releaseDate: releaseDate ? new Date(releaseDate) : null,
            haltingHours: totalHaltingHours,
            haltingDays: haltingDaysBilled,
            haltingCharges: totalHaltingCharges,
          },
        },
      },
    );

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "TRIP_DELIVERED",
      module: "TRIP_DISPATCH",
      details: `Recorded Delivery for Trip #${trip.tripNumber}. Condition: ${condition || "OK"}. Short: ${shortPackages}, Damaged: ${damagedPackages}, Halting Charges: ₹${totalHaltingCharges}. SDC Certificate: ${createdClaim ? createdClaim.certificateNumber : "None"}`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Trip #${trip.tripNumber} marked as DELIVERED and e-POD attached successfully!${createdClaim ? ` Generated SDC #${createdClaim.certificateNumber}` : ""}`,
      trip,
      claim: createdClaim,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Cancel a Trip and unbind LRs
// @route   PUT /api/v1/trips/:id/cancel
// @access  Private
exports.cancelTrip = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { cancellationReason } = req.body;

    if (!cancellationReason) {
      return res
        .status(400)
        .json({ success: false, message: "Cancellation reason is mandatory" });
    }

    const trip = await Trip.findOne({ _id: req.params.id, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    if (trip.status === "COMPLETED") {
      return res
        .status(400)
        .json({
          success: false,
          message: "Cannot cancel a completed delivery",
        });
    }

    const finalizedLr = await LorryReceipt.findOne({
      _id: { $in: trip.lrIds },
      companyId,
      $or: [{ isBilled: true }, { status: "DELIVERED" }],
    }).select("_id lrNumber status isBilled");
    if (finalizedLr) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel trip: LR ${finalizedLr.lrNumber} is billed or delivered.`,
      });
    }

    trip.status = "CANCELLED";
    trip.cancellationReason = cancellationReason;
    await trip.save();

    // Reset loaded LRs back to GENERATED
    await LorryReceipt.updateMany(
      { _id: { $in: trip.lrIds } },
      {
        $set: {
          status: "GENERATED",
          tripId: null,
          tripNumber: "",
        },
      },
    );

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "TRIP_CANCELLED",
      module: "TRIP_DISPATCH",
      details: `Cancelled Trip #${trip.tripNumber}. Reason: ${cancellationReason}. LRs unlinked.`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Trip #${trip.tripNumber} cancelled and loaded LRs returned to queue.`,
      trip,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update E-Way Bill Part-B (Transshipment / Vehicle Change / Breakdown)
// @route   POST /api/v1/trips/:id/update-part-b
// @access  Private
exports.updateEwayPartB = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { newVehicleNumber, reason, fromPlace, remarks } = req.body;

    if (!newVehicleNumber) {
      return res
        .status(400)
        .json({
          success: false,
          message: "New vehicle number is required for Part-B update",
        });
    }

    const trip = await Trip.findOne({ _id: req.params.id, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    const previousVehicle = trip.vehicleNumber;
    const formattedNewVehicle = newVehicleNumber.toUpperCase().trim();

    if (!trip.ewayBillPartBUpdates) {
      trip.ewayBillPartBUpdates = [];
    }

    const updateRecord = {
      updatedAt: new Date(),
      previousVehicleNumber: previousVehicle,
      newVehicleNumber: formattedNewVehicle,
      reason: reason || "TRANSSHIPMENT",
      fromPlace: fromPlace || trip.destinationCity || "Highway Transit",
      updatedBy: req.user._id,
      remarks:
        remarks ||
        `E-Way Bill Part-B updated from ${previousVehicle} to ${formattedNewVehicle}`,
    };

    trip.ewayBillPartBUpdates.push(updateRecord);
    trip.vehicleNumber = formattedNewVehicle;
    await trip.save();

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "EWAY_BILL_PART_B_UPDATED",
      module: "TRIP_DISPATCH",
      details: `Updated E-Way Bill Part-B for Trip #${trip.tripNumber}: ${previousVehicle} -> ${formattedNewVehicle} (${reason})`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `E-Way Bill Part-B updated to vehicle ${formattedNewVehicle} successfully.`,
      data: {
        trip,
        latestUpdate: updateRecord,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Live Fleet GPS Highway Radar
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function distToSegmentKm(pLat, pLng, vLat, vLng, wLat, wLng) {
  const l2 = (wLat - vLat) ** 2 + (wLng - vLng) ** 2;
  if (l2 === 0) {
    return {
      distKm: haversineKm(pLat, pLng, vLat, vLng),
      nearestPoint: [vLat, vLng],
    };
  }
  let t = ((pLat - vLat) * (wLat - vLat) + (pLng - vLng) * (wLng - vLng)) / l2;
  t = Math.max(0, Math.min(1, t));
  const projLat = vLat + t * (wLat - vLat);
  const projLng = vLng + t * (wLng - vLng);
  return {
    distKm: haversineKm(pLat, pLng, projLat, projLng),
    nearestPoint: [Number(projLat.toFixed(6)), Number(projLng.toFixed(6))],
  };
}

function checkRouteDeviation(pLat, pLng, polyline, thresholdKm = 15) {
  if (!polyline || polyline.length < 2) {
    return {
      isDeviated: false,
      deviationDistanceKm: 0,
      nearestRoutePoint: null,
    };
  }
  let minDist = Infinity;
  let nearestPoint = null;
  for (let i = 0; i < polyline.length - 1; i++) {
    const res = distToSegmentKm(
      pLat,
      pLng,
      polyline[i][0],
      polyline[i][1],
      polyline[i + 1][0],
      polyline[i + 1][1],
    );
    if (res.distKm < minDist) {
      minDist = res.distKm;
      nearestPoint = res.nearestPoint;
    }
  }

  const deviationDistanceKm = Number(minDist.toFixed(1));
  const isDeviated = deviationDistanceKm > thresholdKm;

  return {
    isDeviated,
    deviationDistanceKm,
    nearestRoutePoint: nearestPoint,
  };
}

// @route   GET /api/v1/trips/live-radar
// @access  Private
exports.getLiveHighwayRadar = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { branchId, viewScope } = req.query;
    const effectiveBranchId = branchId || req.headers["x-branch-id"];

    const CITY_COORDS = {
      jaipur: {
        lat: 26.9124,
        lng: 75.7873,
        name: "Jaipur Central Logistics Hub, Rajasthan",
      },
      delhi: {
        lat: 28.6139,
        lng: 77.209,
        name: "Delhi NCR Cargo Terminal, Delhi",
      },
      mumbai: {
        lat: 19.076,
        lng: 72.8777,
        name: "Mumbai Bhiwandi Logistics Park, Maharashtra",
      },
      ahmedabad: {
        lat: 23.0225,
        lng: 72.5714,
        name: "Ahmedabad Highway Cargo Terminal, Gujarat",
      },
      pune: {
        lat: 18.5204,
        lng: 73.8567,
        name: "Pune Chakan Logistics Depot, Maharashtra",
      },
      surat: {
        lat: 21.1702,
        lng: 72.8311,
        name: "Surat Diamond City Hub, Gujarat",
      },
      vadodara: {
        lat: 22.3072,
        lng: 73.1812,
        name: "Vadodara Bypass NH-48, Gujarat",
      },
      udaipur: {
        lat: 24.5854,
        lng: 73.7125,
        name: "Udaipur NH-48 Corridor, Rajasthan",
      },
      ajmer: {
        lat: 26.4499,
        lng: 74.6399,
        name: "Ajmer Highway Corridor, Rajasthan",
      },
      kishangarh: {
        lat: 26.5753,
        lng: 74.8647,
        name: "Kishangarh Toll Plaza, Rajasthan",
      },
      bengaluru: {
        lat: 12.9716,
        lng: 77.5946,
        name: "Bengaluru Nelamangala Logistics Hub, Karnataka",
      },
      kolkata: {
        lat: 22.5726,
        lng: 88.3639,
        name: "Kolkata Dankuni Freight Hub, West Bengal",
      },
      chennai: {
        lat: 13.0827,
        lng: 80.2707,
        name: "Chennai Port Transit Terminal, Tamil Nadu",
      },
      hyderabad: {
        lat: 17.385,
        lng: 78.4867,
        name: "Hyderabad ORR Terminal, Telangana",
      },
      indore: {
        lat: 22.7196,
        lng: 75.8577,
        name: "Indore Transport Nagar Hub, MP",
      },
      bhopal: { lat: 23.2599, lng: 77.4126, name: "Bhopal Cargo Depot, MP" },
      gwalior: { lat: 26.2183, lng: 78.1828, name: "Gwalior Transit Hub, MP" },
      agra: {
        lat: 27.1767,
        lng: 78.0081,
        name: "Agra Expressway Terminal, UP",
      },
      gurugram: {
        lat: 28.4595,
        lng: 77.0266,
        name: "Gurugram Transport Hub, Haryana",
      },
      noida: {
        lat: 28.5355,
        lng: 77.391,
        name: "Noida Express Cargo Center, UP",
      },
      ludhiana: {
        lat: 30.901,
        lng: 75.8573,
        name: "Ludhiana GT Road Freight Depot, Punjab",
      },
      chandigarh: {
        lat: 30.7333,
        lng: 76.7794,
        name: "Chandigarh Transport Area, Punjab",
      },
      jodhpur: {
        lat: 26.2389,
        lng: 73.0243,
        name: "Jodhpur Marwar Depot, Rajasthan",
      },
      bikaner: {
        lat: 28.0229,
        lng: 73.3119,
        name: "Bikaner Freight Park, Rajasthan",
      },
      kota: {
        lat: 25.2138,
        lng: 75.8648,
        name: "Kota Chambal Logistics Hub, Rajasthan",
      },
    };

    function resolveCityCoords(cityName) {
      if (!cityName) return CITY_COORDS.jaipur;
      const lower = cityName.toLowerCase().trim();
      for (const [key, val] of Object.entries(CITY_COORDS)) {
        if (lower.includes(key)) return val;
      }
      return CITY_COORDS.jaipur;
    }

    // Helper to clean vehicle registration string (e.g., "HR38-AB-9921" -> "HR38AB9921")
    const cleanReg = (str) =>
      (str || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();

    // Major Indian Highway Corridors with real highway curves, tolls, and transit checkpoints
    const CORRIDORS = {
      "jaipur-delhi": {
        highway: "NH-48 (Delhi-Jaipur Highway Corridor)",
        totalDistanceKm: 268,
        estimatedDriveHours: 5.5,
        tolls: [
          { name: "Manoharpur Toll Plaza", km: 45, state: "Rajasthan" },
          { name: "Kotputli Toll Plaza", km: 105, state: "Rajasthan" },
          {
            name: "Shahjahanpur / Behror Toll",
            km: 140,
            state: "Haryana Border",
          },
          {
            name: "Kherki Daula Toll Plaza",
            km: 235,
            state: "Gurugram, Haryana",
          },
        ],
        milestones: [
          {
            name: "Jaipur Central Hub (Transport Nagar)",
            lat: 26.9124,
            lng: 75.7873,
            km: 0,
            type: "ORIGIN",
          },
          {
            name: "Chandwaji / Kukas Junction",
            lat: 27.2023,
            lng: 75.9329,
            km: 32,
            type: "WAYPOINT",
          },
          {
            name: "Shahpura Highway Bypass",
            lat: 27.3912,
            lng: 75.9611,
            km: 65,
            type: "WAYPOINT",
          },
          {
            name: "Kotputli Toll & Industrial Bypass",
            lat: 27.7082,
            lng: 76.1963,
            km: 105,
            type: "TOLL",
          },
          {
            name: "Behror Transit Zone & Highway Dhaba Stop",
            lat: 27.8864,
            lng: 76.2818,
            km: 135,
            type: "HALT_ZONE",
          },
          {
            name: "Neemrana Japanese Industrial Area",
            lat: 27.9947,
            lng: 76.3867,
            km: 155,
            type: "WAYPOINT",
          },
          {
            name: "Bawal / Rewari Exit Corridor",
            lat: 28.0841,
            lng: 76.5862,
            km: 180,
            type: "WAYPOINT",
          },
          {
            name: "Dharuhera Industrial Corridor",
            lat: 28.2056,
            lng: 76.7865,
            km: 205,
            type: "WAYPOINT",
          },
          {
            name: "Manesar IMT Toll Corridor",
            lat: 28.3588,
            lng: 76.9378,
            km: 230,
            type: "TOLL",
          },
          {
            name: "Gurugram IFFCO Chowk Depot",
            lat: 28.4595,
            lng: 77.0266,
            km: 250,
            type: "WAYPOINT",
          },
          {
            name: "Delhi NCR Cargo Terminal (Mahipalpur)",
            lat: 28.6139,
            lng: 77.209,
            km: 268,
            type: "DESTINATION",
          },
        ],
      },
      "jaipur-mumbai": {
        highway: "NH-48 (Western Dedicated Corridor)",
        totalDistanceKm: 1148,
        estimatedDriveHours: 22,
        tolls: [
          { name: "Kishangarh Toll Plaza", km: 110, state: "Rajasthan" },
          { name: "Bhilwara Bypass Toll", km: 245, state: "Rajasthan" },
          {
            name: "Shamlaji Border Checkpost",
            km: 450,
            state: "Gujarat Border",
          },
          { name: "Vadodara Expressway Toll", km: 740, state: "Gujarat" },
          { name: "Charoti Toll Plaza", km: 1040, state: "Maharashtra" },
        ],
        milestones: [
          {
            name: "Jaipur Central Hub (Transport Nagar)",
            lat: 26.9124,
            lng: 75.7873,
            km: 0,
            type: "ORIGIN",
          },
          {
            name: "Kishangarh Marble City Toll",
            lat: 26.5753,
            lng: 74.8647,
            km: 110,
            type: "TOLL",
          },
          {
            name: "Bhilwara Textile Corridor",
            lat: 25.3475,
            lng: 74.6369,
            km: 245,
            type: "WAYPOINT",
          },
          {
            name: "Udaipur Shishwi Toll Plaza",
            lat: 24.5854,
            lng: 73.7125,
            km: 395,
            type: "TOLL",
          },
          {
            name: "Ahmedabad Highway Cargo Hub",
            lat: 23.0225,
            lng: 72.5714,
            km: 655,
            type: "HUB",
          },
          {
            name: "Vadodara Bypass NH-48",
            lat: 22.3072,
            lng: 73.1812,
            km: 765,
            type: "WAYPOINT",
          },
          {
            name: "Surat Diamond City Hub",
            lat: 21.1702,
            lng: 72.8311,
            km: 915,
            type: "HUB",
          },
          {
            name: "Vapi Industrial Toll",
            lat: 20.3712,
            lng: 72.9106,
            km: 1005,
            type: "TOLL",
          },
          {
            name: "Mumbai Bhiwandi Logistics Park",
            lat: 19.076,
            lng: 72.8777,
            km: 1148,
            type: "DESTINATION",
          },
        ],
      },
    };

    function resolveCorridor(origin, dest) {
      const o = (origin || "").toLowerCase();
      const d = (dest || "").toLowerCase();
      if (
        (o.includes("jaipur") && d.includes("delhi")) ||
        (o.includes("delhi") && d.includes("jaipur"))
      ) {
        return CORRIDORS["jaipur-delhi"];
      }
      if (
        (o.includes("jaipur") && d.includes("mumbai")) ||
        (o.includes("mumbai") && d.includes("jaipur"))
      ) {
        return CORRIDORS["jaipur-mumbai"];
      }
      return null;
    }

    // Fetch trips respecting active branch filter
    const tripQuery = { companyId };
    if (
      effectiveBranchId &&
      effectiveBranchId !== "ALL" &&
      viewScope !== "ALL_BRANCHES"
    ) {
      tripQuery.originBranchId = effectiveBranchId;
    }

    const allTrips = await Trip.find(tripQuery)
      .populate("originBranchId", "name city branchCode")
      .populate("destinationBranchId", "name city branchCode")
      .populate(
        "lrIds",
        "lrNumber consignorName consigneeName totalPackages chargedWeightKg",
      )
      .sort({ createdAt: -1 })
      .lean();

    let onHighwayCount = 0;
    let movingCount = 0;
    let haltedCount = 0;
    let atHubsCount = 0;
    let attentionCount = 0;

    const radarPins = allTrips.map((trip, index) => {
      const originCity =
        trip.originBranchId?.city || trip.originBranchId?.name || "Jaipur";
      const destinationCity =
        trip.destinationBranchId?.city ||
        trip.destinationBranchId?.name ||
        trip.destinationCity ||
        "Delhi NCR";
      const originCoords = resolveCityCoords(originCity);
      const destCoords = resolveCityCoords(destinationCity);
      const matchedCorridor = resolveCorridor(originCity, destinationCity);

      let highwayName = "National Highway Corridor";
      let totalDistanceKm = 300;
      let distanceCoveredKm = 0;
      let remainingDistanceKm = 300;
      let tollPlazas = [];
      let milestones = [];
      let routeCoordinates = [
        [originCoords.lat, originCoords.lng],
        [destCoords.lat, destCoords.lng],
      ];

      if (matchedCorridor) {
        highwayName = matchedCorridor.highway;
        totalDistanceKm = matchedCorridor.totalDistanceKm;
        tollPlazas = matchedCorridor.tolls;
        routeCoordinates = matchedCorridor.milestones.map((m) => [
          m.lat,
          m.lng,
        ]);
      }

      let status = "AT_HUB"; // "ON_HIGHWAY" | "AT_HUB" | "ATTENTION"
      let motionState = "IDLE"; // "MOVING" | "HALTED" | "IDLE" | "ATTENTION"
      let statusColor = "BLUE";
      let speedKmh = 0;
      let haltDurationMins = 0;
      let haltReason = "";
      let lat = destCoords.lat;
      let lng = destCoords.lng;
      let locationName = `${destinationCity} Logistics Hub`;
      let progressPercent = 0;

      // Active Trips on Highway
      if (
        trip.status === "DISPATCHED" ||
        trip.status === "IN_TRANSIT" ||
        trip.status === "PLANNED"
      ) {
        status = "ON_HIGHWAY";
        onHighwayCount++;

        if (matchedCorridor) {
          const midIndex = Math.min(
            matchedCorridor.milestones.length - 2,
            Math.max(1, Math.floor(matchedCorridor.milestones.length * 0.45)),
          );
          const currentMs = matchedCorridor.milestones[midIndex];

          lat = currentMs.lat;
          lng = currentMs.lng;
          distanceCoveredKm = currentMs.km;
          remainingDistanceKm = totalDistanceKm - distanceCoveredKm;
          progressPercent = Math.round(
            (distanceCoveredKm / totalDistanceKm) * 100,
          );

          milestones = matchedCorridor.milestones.map((m, mIdx) => {
            let mStatus = "UPCOMING";
            if (mIdx < midIndex) mStatus = "PASSED";
            else if (mIdx === midIndex) mStatus = "CURRENT";
            return {
              name: m.name,
              km: m.km,
              type: m.type,
              status: mStatus,
              lat: m.lat,
              lng: m.lng,
            };
          });

          // Check live driver GPS ping override
          const liveLoc = trip.currentLocation;
          if (liveLoc && liveLoc.lat && liveLoc.updatedAt) {
            lat = liveLoc.lat;
            lng = liveLoc.lng;
            speedKmh = Number(liveLoc.speedKmh) || 0;
            if (liveLoc.motionState === "MOVING" && speedKmh > 0) {
              motionState = "MOVING";
              statusColor = "GREEN";
              movingCount++;
              locationName =
                liveLoc.locationName || `${currentMs.name} • ${highwayName}`;
              haltReason = "";
            } else {
              motionState = "HALTED";
              statusColor = "AMBER";
              haltedCount++;
              speedKmh = 0;
              haltDurationMins = 25;
              haltReason =
                liveLoc.haltReason || "Highway Dhaba Break (Near Behror)";
              locationName =
                liveLoc.locationName ||
                `${currentMs.name} (Highway Dhaba Break)`;
            }
          } else {
            motionState = "HALTED";
            statusColor = "AMBER";
            haltedCount++;
            speedKmh = 0;
            haltDurationMins = 25;
            haltReason = "Highway Dhaba Break (Near Behror)";
            locationName = `${currentMs.name} (Highway Dhaba Break)`;
          }
        } else {
          progressPercent = 50;
          lat = originCoords.lat + (destCoords.lat - originCoords.lat) * 0.5;
          lng = originCoords.lng + (destCoords.lng - originCoords.lng) * 0.5;
          motionState = "HALTED";
          statusColor = "AMBER";
          haltedCount++;
          speedKmh = 0;
          haltDurationMins = 25;
          haltReason = "Highway Dhaba Stop";
          locationName = `Highway Rest Stop near ${originCity} (25m halt)`;
        }
      } else {
        // COMPLETED Trips (Delivered at their actual destination)
        atHubsCount++;
        status = "AT_HUB";
        motionState = "IDLE";
        statusColor = "BLUE";
        speedKmh = 0;
        progressPercent = 100;
        distanceCoveredKm = totalDistanceKm;
        remainingDistanceKm = 0;

        // Position neatly at destination city hub (e.g. Mumbai Bhiwandi Logistics Park)
        const isMumbai = (destinationCity || "")
          .toLowerCase()
          .includes("mumbai");
        const baseCoord = isMumbai ? CITY_COORDS.mumbai : destCoords;

        // Clean docking bay offset
        const bayOffsetLat = (index % 3) * 0.012 - 0.012;
        const bayOffsetLng = Math.floor(index / 3) * 0.014 - 0.007;

        lat = Number((baseCoord.lat + bayOffsetLat).toFixed(6));
        lng = Number((baseCoord.lng + bayOffsetLng).toFixed(6));

        locationName = `${baseCoord.name} (Delivered & Unloaded • Bay ${(index % 6) + 1})`;
        haltReason = "Trip Completed & POD Verified";

        if (matchedCorridor) {
          milestones = matchedCorridor.milestones.map((m) => ({
            name: m.name,
            km: m.km,
            type: m.type,
            status: "PASSED",
            lat: m.lat,
            lng: m.lng,
          }));
        }
      }

      // Check Route Breach / Deviation for Active Highway Trucks (> 15 km away from assigned corridor)
      let hasDeviationAlert = false;
      let deviationDistanceKm = 0;
      let nearestRoutePoint = null;
      let deviationAlertMessage = "";

      if (
        status === "ON_HIGHWAY" &&
        routeCoordinates &&
        routeCoordinates.length >= 2
      ) {
        const devCheck = checkRouteDeviation(lat, lng, routeCoordinates, 15);
        if (devCheck.isDeviated) {
          hasDeviationAlert = true;
          deviationDistanceKm = devCheck.deviationDistanceKm;
          nearestRoutePoint = devCheck.nearestRoutePoint;
          status = "ATTENTION";
          statusColor = "RED";
          attentionCount++;
          deviationAlertMessage = `🚨 ROUTE BREACH ALERT: Vehicle is ${deviationDistanceKm} km off authorized ${highwayName}! (Possible Unauthorized Bypass / Toll Avoidance)`;
          locationName = `⚠️ Off-Route (${deviationDistanceKm} km from ${highwayName})`;
        }
      }

      return {
        vehicleId: trip._id,
        vehicleNumber: trip.vehicleNumber,
        vehicleType: trip.vehicleType || "32 Ft Multi-Axle Container",
        bodyType: "Container",
        ownershipType: trip.isMarketVehicle ? "MARKET" : "OWNED",
        payloadCapacityKg: 16000,
        status, // "ON_HIGHWAY" | "AT_HUB" | "ATTENTION"
        motionState, // "MOVING" | "HALTED" | "IDLE" | "ATTENTION"
        statusColor,
        speedKmh,
        haltDurationMins,
        haltReason,
        hasDeviationAlert,
        deviationDistanceKm,
        nearestRoutePoint,
        deviationAlertMessage,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        locationName,
        tripId: trip._id,
        tripNumber: trip.tripNumber,
        originCity,
        destinationCity,
        originCoords: {
          lat: originCoords.lat,
          lng: originCoords.lng,
          name: originCoords.name,
        },
        destCoords: {
          lat: destCoords.lat,
          lng: destCoords.lng,
          name: destCoords.name,
        },
        highwayName,
        totalDistanceKm,
        distanceCoveredKm,
        remainingDistanceKm,
        tollPlazas,
        milestones,
        routeCoordinates,
        driverName: trip.driver?.name || "Driver Unassigned",
        driverPhone: trip.driver?.phone || "",
        lrCount: trip.lrIds?.length || 0,
        totalWeightKg: trip.totalWeightKg || 0,
        progressPercent,
        lastPingTime: trip.updatedAt || new Date(),
      };
    });

    // Authoritative counts directly from final pin states
    const finalOnHighway = radarPins.filter(
      (p) => p.status === "ON_HIGHWAY" || p.status === "ATTENTION",
    ).length;
    const finalMoving = radarPins.filter(
      (p) =>
        (p.status === "ON_HIGHWAY" || p.status === "ATTENTION") &&
        p.motionState === "MOVING",
    ).length;
    const finalHalted = radarPins.filter(
      (p) =>
        (p.status === "ON_HIGHWAY" || p.status === "ATTENTION") &&
        p.motionState === "HALTED",
    ).length;
    const finalAtHubs = radarPins.filter((p) => p.status === "AT_HUB").length;
    const finalAttention = radarPins.filter(
      (p) => p.status === "ATTENTION" || p.hasDeviationAlert,
    ).length;

    res.status(200).json({
      success: true,
      timestamp: new Date(),
      stats: {
        totalVehicles: radarPins.length,
        onHighway: finalOnHighway,
        moving: finalMoving,
        halted: finalHalted,
        atHubs: finalAtHubs,
        attention: finalAttention,
      },
      trucks: radarPins,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Allocate shared trip operating costs to individual LRs (Part-Load Cost Allocation Engine)
// @route   POST /api/v1/trips/:id/allocate-part-load-cost
// @access  Private
exports.allocatePartLoadCost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { method = "BY_WEIGHT", manualTotalExpense } = req.body;
    const companyId = req.user.companyId;

    const trip = await Trip.findOne({ _id: id, companyId })
      .populate("lrIds")
      .populate("settlementId");

    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    if (!trip.lrIds || trip.lrIds.length === 0) {
      return res
        .status(400)
        .json({
          success: false,
          message: "No LRs assigned to this trip for cost allocation",
        });
    }

    // Determine total trip expense to allocate
    let totalExpense = Number(manualTotalExpense) || 0;
    if (!totalExpense) {
      if (trip.settlementId) {
        totalExpense = Number(trip.settlementId.totalTripExpense) || 0;
      } else {
        totalExpense =
          (Number(trip.advanceToDriver) || 0) + (Number(trip.fuelAdvance) || 0);
      }
    }

    const lrs = trip.lrIds;
    const totalWeightKg = lrs.reduce(
      (sum, lr) =>
        sum +
        (Number(lr.totalChargedWeightKg) ||
          Number(lr.totalActualWeightKg) ||
          1),
      0,
    );
    const totalFreightRevenue = lrs.reduce(
      (sum, lr) =>
        sum +
        (Number(lr.chargesSummary?.grandTotal) ||
          Number(lr.freightDetails?.grandTotal) ||
          Number(lr.freightBreakup?.netTotal) ||
          0),
      0,
    );

    let cumulativeAllocated = 0;
    const lrAllocations = [];

    for (let i = 0; i < lrs.length; i++) {
      const lr = lrs[i];
      const lrWeight =
        Number(lr.totalChargedWeightKg) || Number(lr.totalActualWeightKg) || 0;
      const lrFreight =
        Number(lr.chargesSummary?.grandTotal) ||
        Number(lr.freightDetails?.grandTotal) ||
        Number(lr.freightBreakup?.netTotal) ||
        0;

      let ratio = 0;
      if (method === "BY_WEIGHT") {
        ratio = totalWeightKg > 0 ? lrWeight / totalWeightKg : 1 / lrs.length;
      } else if (method === "BY_FREIGHT") {
        ratio =
          totalFreightRevenue > 0
            ? lrFreight / totalFreightRevenue
            : 1 / lrs.length;
      } else {
        // EQUAL
        ratio = 1 / lrs.length;
      }

      let allocated = 0;
      if (i === lrs.length - 1) {
        // Last LR gets the exact remaining balance to guarantee 100% reconciliation without rounding leak
        allocated = Math.max(0, totalExpense - cumulativeAllocated);
      } else {
        allocated = Math.round(totalExpense * ratio);
        cumulativeAllocated += allocated;
      }

      const netMargin = lrFreight - allocated;
      const marginPercent =
        lrFreight > 0 ? Number(((netMargin / lrFreight) * 100).toFixed(1)) : 0;

      lrAllocations.push({
        lrId: lr._id,
        lrNumber: lr.lrNumber,
        weightKg: lrWeight,
        freightRevenue: lrFreight,
        ratioPercent: Number((ratio * 100).toFixed(1)),
        allocatedExpense: allocated,
        netMargin,
        marginPercent,
      });

      // Update the LR document directly
      await LorryReceipt.findByIdAndUpdate(lr._id, {
        $set: {
          allocatedTripCost: allocated,
          tripOperatingMargin: netMargin,
        },
      });
    }

    trip.partLoadCostAllocation = {
      method,
      allocatedAt: new Date(),
      totalAllocatedExpense: totalExpense,
      lrAllocations,
    };

    await trip.save();

    await logAudit(
      companyId,
      req.user._id,
      "ALLOCATE_PART_LOAD_COST",
      "Trip",
      trip._id,
      null,
      {
        tripNumber: trip.tripNumber,
        method,
        totalExpense,
        lrCount: lrs.length,
      },
      req,
    );

    res.status(200).json({
      success: true,
      message: `Part-load costs allocated across ${lrs.length} LRs (${method}) successfully`,
      allocation: trip.partLoadCostAllocation,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Part-Load Cost Allocation for a trip
// @route   GET /api/v1/trips/:id/part-load-cost
// @access  Private
exports.getPartLoadCostAllocation = async (req, res, next) => {
  try {
    const { id } = req.params;
    const companyId = req.user.companyId;

    const trip = await Trip.findOne({ _id: id, companyId })
      .populate(
        "lrIds",
        "lrNumber consignor consignee totalChargedWeightKg chargesSummary freightDetails freightBreakup",
      )
      .populate("settlementId");

    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    res.status(200).json({
      success: true,
      tripNumber: trip.tripNumber,
      vehicleNumber: trip.vehicleNumber,
      totalWeightKg: trip.totalWeightKg,
      vehicleCapacityKg: trip.vehicleCapacityKg || 15000,
      capacityUtilizationPercent: trip.capacityUtilizationPercent || 0,
      isOverloaded: trip.isOverloaded || false,
      allocation: trip.partLoadCostAllocation || {
        method: "NONE",
        lrAllocations: [],
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/trips/:id/transship
 * Truck-to-Truck Transshipment (Breakdown / Accident / Relay)
 * Swaps vehicle (and optionally driver), updates fleet statuses, preserves all LRs,
 * and logs both transshipments & E-Way Bill Part-B history.
 */
exports.transshipTrip = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const {
      newVehicleNumber,
      newVehicleType,
      newDriverName,
      newDriverPhone,
      newDriverLicense,
      reason = "BREAKDOWN",
      location = "",
      remarks = "",
    } = req.body;

    if (!newVehicleNumber || !newVehicleNumber.trim()) {
      return res.status(400).json({
        success: false,
        message: "Replacement vehicle number is required for transshipment",
      });
    }

    const trip = await Trip.findOne({ _id: req.params.id, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip not found" });
    }

    if (!["DISPATCHED", "IN_TRANSIT"].includes(trip.status)) {
      return res.status(400).json({
        success: false,
        message: `Trip cannot be delivered from status '${trip.status}'. Dispatch the trip first.`,
      });
    }

    const oldVehicleNumber = trip.vehicleNumber;
    const formattedNewVehicle = newVehicleNumber.toUpperCase().trim();

    if (oldVehicleNumber === formattedNewVehicle) {
      return res.status(400).json({
        success: false,
        message:
          "Replacement vehicle must be different from the current vehicle",
      });
    }

    const oldDriverName = trip.driver?.name || "";

    // Update fleet vehicle statuses if vehicles exist in company fleet
    const oldFleetStatus =
      reason === "BREAKDOWN" || reason === "ACCIDENT"
        ? "MAINTENANCE"
        : "AVAILABLE";
    await Vehicle.findOneAndUpdate(
      { companyId, vehicleNumber: oldVehicleNumber },
      { $set: { status: oldFleetStatus } },
    );

    const newFleetVehicle = await Vehicle.findOneAndUpdate(
      { companyId, vehicleNumber: formattedNewVehicle },
      { $set: { status: "ON_TRIP" } },
      { returnDocument: "after" },
    );

    // Record transshipment milestone
    if (!trip.transshipments) trip.transshipments = [];
    const transshipmentRecord = {
      transshippedAt: new Date(),
      oldVehicleNumber,
      newVehicleNumber: formattedNewVehicle,
      oldDriverName,
      newDriverName: newDriverName?.trim() || oldDriverName,
      reason,
      location: location.trim(),
      remarks:
        remarks.trim() ||
        `Cargo transshipped from ${oldVehicleNumber} to ${formattedNewVehicle} (${reason})`,
      transshippedBy: req.user?._id,
    };
    trip.transshipments.push(transshipmentRecord);

    // Sync E-Way Bill Part-B audit trail
    if (!trip.ewayBillPartBUpdates) trip.ewayBillPartBUpdates = [];
    trip.ewayBillPartBUpdates.push({
      updatedAt: new Date(),
      previousVehicleNumber: oldVehicleNumber,
      newVehicleNumber: formattedNewVehicle,
      reason: reason === "ACCIDENT" ? "BREAKDOWN" : reason,
      fromPlace: location.trim() || trip.destinationCity || "Highway Transit",
      updatedBy: req.user?._id,
      remarks: transshipmentRecord.remarks,
    });

    // Apply vehicle & optional driver swap (LRs remain intact)
    trip.vehicleNumber = formattedNewVehicle;
    if (newVehicleType?.trim()) {
      trip.vehicleType = newVehicleType.trim();
    } else if (newFleetVehicle?.vehicleType) {
      trip.vehicleType = newFleetVehicle.vehicleType;
    }

    if (newDriverName?.trim()) {
      trip.driver = {
        name: newDriverName.trim(),
        phone: newDriverPhone?.trim() || trip.driver?.phone || "",
        licenseNumber: (newDriverLicense || trip.driver?.licenseNumber || "")
          .toUpperCase()
          .trim(),
      };
    }

    await trip.save();

    await logAudit({
      companyId,
      userId: req.user?._id,
      action: "TRIP_TRANSSHIPPED",
      module: "TRIP_DISPATCH",
      details: `Trip #${trip.tripNumber} transshipped: ${oldVehicleNumber} → ${formattedNewVehicle} (${reason})`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Cargo transshipped from ${oldVehicleNumber} to ${formattedNewVehicle}`,
      trip,
      transshipment: transshipmentRecord,
    });
  } catch (err) {
    next(err);
  }
};
