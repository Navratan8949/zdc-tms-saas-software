const Vehicle = require("../models/Vehicle");
const Company = require("../models/Company");
const Trip = require("../models/Trip");
const FuelLog = require("../models/FuelLog");
const MaintenanceRecord = require("../models/MaintenanceRecord");
const TripSettlement = require("../models/TripSettlement");
const { logAudit } = require("../utils/auditLogger");
const { deleteUploadedFileIfChanged } = require("../utils/fileCleanup");

// Helper: Calculate document health status for a vehicle
function getVehicleDocHealth(v) {
  const now = new Date();
  const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const docs = [
    { name: "Fitness", expiry: v.fitnessExpiry },
    { name: "National Permit", expiry: v.nationalPermitExpiry },
    { name: "Insurance", expiry: v.insuranceExpiry },
    { name: "PUC", expiry: v.pucExpiry },
    { name: "Road Tax", expiry: v.roadTaxExpiry },
  ];

  let hasExpired = false;
  let hasCritical = false;
  let hasExpiringSoon = false;
  const expiredDocs = [];

  for (const d of docs) {
    if (!d.expiry) continue;
    const exp = new Date(d.expiry);
    if (exp < now) {
      hasExpired = true;
      expiredDocs.push(`${d.name} (Expired on ${exp.toLocaleDateString()})`);
    } else if (exp <= sevenDays) {
      hasCritical = true;
    } else if (exp <= thirtyDays) {
      hasExpiringSoon = true;
    }
  }

  if (hasExpired) return { status: "EXPIRED", tone: "rose", expiredDocs };
  if (hasCritical) return { status: "CRITICAL_7_DAYS", tone: "amber", expiredDocs };
  if (hasExpiringSoon) return { status: "EXPIRING_30_DAYS", tone: "yellow", expiredDocs };
  return { status: "COMPLIANT", tone: "emerald", expiredDocs: [] };
}

// @desc    Get all vehicles with live compliance calculation
// @route   GET /api/v1/vehicles
// @access  Private
exports.getVehicles = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { ownershipType, status, search, includeInactive, complianceStatus, branchId } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }
    if (!includeInactive || includeInactive === "false") {
      query.isActive = true;
    }
    if (ownershipType && ownershipType !== "ALL") {
      query.ownershipType = ownershipType;
    }
    if (status && status !== "ALL") {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { vehicleNumber: { $regex: search, $options: "i" } },
        { driverName: { $regex: search, $options: "i" } },
        { driverPhone: { $regex: search, $options: "i" } },
        { rcNumber: { $regex: search, $options: "i" } },
      ];
    }

    const rawVehicles = await Vehicle.find(query)
      .populate("branchId", "name branchCode")
      .sort({ vehicleNumber: 1 })
      .lean();

    // Attach dynamic compliance calculation
    let vehicles = rawVehicles.map((v) => {
      const docHealth = getVehicleDocHealth(v);
      return {
        ...v,
        docHealth,
      };
    });

    if (complianceStatus && complianceStatus !== "ALL") {
      vehicles = vehicles.filter((v) => v.docHealth.status === complianceStatus);
    }

    res.status(200).json({
      success: true,
      count: vehicles.length,
      vehicles,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get compliance overview radar
// @route   GET /api/v1/vehicles/compliance/overview
// @access  Private
exports.getComplianceOverview = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const effectiveBranchId = req.query.branchId || req.headers["x-branch-id"];
    const vQuery = { companyId, isActive: true };
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      vQuery.branchId = effectiveBranchId;
    }
    const vehicles = await Vehicle.find(vQuery);

    let expiredCount = 0;
    let critical7DaysCount = 0;
    let expiring30DaysCount = 0;
    let compliantCount = 0;

    const expiredList = [];
    const expiringSoonList = [];

    for (const v of vehicles) {
      const health = getVehicleDocHealth(v);
      if (health.status === "EXPIRED") {
        expiredCount++;
        expiredList.push({
          _id: v._id,
          vehicleNumber: v.vehicleNumber,
          driverName: v.driverName,
          ownershipType: v.ownershipType,
          issues: health.expiredDocs,
        });
      } else if (health.status === "CRITICAL_7_DAYS") {
        critical7DaysCount++;
        expiringSoonList.push({
          _id: v._id,
          vehicleNumber: v.vehicleNumber,
          driverName: v.driverName,
          ownershipType: v.ownershipType,
          health: "Critical (within 7 days)",
        });
      } else if (health.status === "EXPIRING_30_DAYS") {
        expiring30DaysCount++;
        expiringSoonList.push({
          _id: v._id,
          vehicleNumber: v.vehicleNumber,
          driverName: v.driverName,
          ownershipType: v.ownershipType,
          health: "Expiring within 30 days",
        });
      } else {
        compliantCount++;
      }
    }

    res.status(200).json({
      success: true,
      stats: {
        totalVehicles: vehicles.length,
        expiredCount,
        critical7DaysCount,
        expiring30DaysCount,
        compliantCount,
      },
      expiredList,
      expiringSoonList,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single vehicle with compliance and 360 history
// @route   GET /api/v1/vehicles/:id
// @access  Private
exports.getVehicleById = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const docHealth = getVehicleDocHealth(vehicle);

    res.status(200).json({
      success: true,
      vehicle: {
        ...vehicle.toObject(),
        docHealth,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Vehicle P&L (Profit & Loss) analysis
// @route   GET /api/v1/vehicles/:id/pnl
// @access  Private
exports.getVehiclePnl = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const vehicle = await Vehicle.findOne({ _id: id, companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    // 1. Revenue from completed Trips
    const tripQuery = {
      companyId,
      vehicleNumber: vehicle.vehicleNumber,
      status: { $in: ["DISPATCHED", "COMPLETED"] },
    };
    if (startDate || endDate) tripQuery.tripDate = dateFilter;

    const trips = await Trip.find(tripQuery).populate("lrIds");
    let totalRevenue = 0;
    let totalKmRun = 0;
    let driverAdvance = 0;

    for (const t of trips) {
      driverAdvance += t.advanceToDriver || 0;
      if (t.odometerEnd && t.odometerStart && t.odometerEnd > t.odometerStart) {
        totalKmRun += t.odometerEnd - t.odometerStart;
      }
      if (Array.isArray(t.lrIds)) {
        for (const lr of t.lrIds) {
          totalRevenue += lr?.freightBreakup?.netTotal || lr?.freightBreakup?.basicFreight || 0;
        }
      }
    }

    // 2. Fuel Expenses from FuelLog
    const fuelQuery = { companyId, vehicleId: id };
    if (startDate || endDate) fuelQuery.fuelDate = dateFilter;
    const fuelLogs = await FuelLog.find(fuelQuery);
    let totalFuelExpense = 0;
    let totalFuelLitres = 0;
    for (const fl of fuelLogs) {
      totalFuelExpense += fl.totalAmount || 0;
      totalFuelLitres += fl.litresFilled || 0;
    }

    // 3. Maintenance Expenses from MaintenanceRecord
    const maintQuery = { companyId, vehicleId: id };
    if (startDate || endDate) maintQuery.serviceDate = dateFilter;
    const maintenanceLogs = await MaintenanceRecord.find(maintQuery);
    let totalMaintenanceExpense = 0;
    for (const ml of maintenanceLogs) {
      totalMaintenanceExpense += ml.totalBillAmount || 0;
    }

    // 4. Toll & other expenses from TripSettlement
    const settleQuery = { companyId, vehicleNumber: vehicle.vehicleNumber };
    if (startDate || endDate) settleQuery.settlementDate = dateFilter;
    const settlements = await TripSettlement.find(settleQuery);
    let totalTollExpense = 0;
    for (const s of settlements) {
      totalTollExpense += s.tollAmount || 0;
    }

    const totalDirectExpenses =
      totalFuelExpense + driverAdvance + totalTollExpense + totalMaintenanceExpense;
    const netProfit = totalRevenue - totalDirectExpenses;
    const profitMarginPercent =
      totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(2)) : 0;

    const revenuePerKm = totalKmRun > 0 ? (totalRevenue / totalKmRun).toFixed(2) : 0;
    const costPerKm = totalKmRun > 0 ? (totalDirectExpenses / totalKmRun).toFixed(2) : 0;
    const profitPerKm = totalKmRun > 0 ? (netProfit / totalKmRun).toFixed(2) : 0;

    res.status(200).json({
      success: true,
      vehicle: {
        _id: vehicle._id,
        vehicleNumber: vehicle.vehicleNumber,
        vehicleType: vehicle.vehicleType,
        ownershipType: vehicle.ownershipType,
      },
      pnl: {
        totalRevenue: Math.round(totalRevenue),
        expenses: {
          fuel: Math.round(totalFuelExpense),
          fuelLitres: Math.round(totalFuelLitres),
          driverAdvance: Math.round(driverAdvance),
          tolls: Math.round(totalTollExpense),
          maintenance: Math.round(totalMaintenanceExpense),
          totalExpenses: Math.round(totalDirectExpenses),
        },
        netProfit: Math.round(netProfit),
        profitMarginPercent,
        operationalMetrics: {
          totalKmRun,
          revenuePerKm: Number(revenuePerKm),
          costPerKm: Number(costPerKm),
          profitPerKm: Number(profitPerKm),
          tripsCount: trips.length,
          fuelLogsCount: fuelLogs.length,
          maintenanceCount: maintenanceLogs.length,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a vehicle with full compliance fields
// @route   POST /api/v1/vehicles
// @access  Private
exports.createVehicle = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      vehicleNumber,
      vehicleType,
      bodyType,
      ownershipType,
      payloadCapacityKg,
      grossVehicleWeightKg,
      tareWeightKg,
      rcNumber,
      chassisNumber,
      engineNumber,
      fitnessExpiry,
      fitnessCertNumber,
      fitnessDocUrl,
      nationalPermitExpiry,
      permitNumber,
      permitType,
      permitDocUrl,
      insuranceExpiry,
      insurancePolicyNumber,
      insuranceCompany,
      insuranceType,
      insuranceDocUrl,
      roadTaxExpiry,
      roadTaxTokenNumber,
      roadTaxDocUrl,
      pucExpiry,
      pucCertNumber,
      pucDocUrl,
      speedGovernorExpiry,
      speedGovernorDocUrl,
      gpsDeviceId,
      gpsVendor,
      currentOdometer,
      benchmarkMileageKmpl,
      driverName,
      driverPhone,
      assignedDriverId,
    } = req.body;

    if (!vehicleNumber) {
      return res.status(400).json({ success: false, message: "Vehicle number is required" });
    }

    const cleanNum = vehicleNumber.trim().toUpperCase();

    // Check Plan Quota for Max Vehicles
    if (companyId) {
      const company = await Company.findById(companyId);
      if (company && company.limits?.maxVehicles) {
        const currentCount = await Vehicle.countDocuments({ companyId, isActive: true });
        if (currentCount >= company.limits.maxVehicles) {
          return res.status(403).json({
            success: false,
            message: `Plan limit reached: Maximum ${company.limits.maxVehicles} fleet vehicles allowed on your ${company.plan || "current"} plan. Please upgrade your subscription.`,
          });
        }
      }
    }

    const existing = await Vehicle.findOne({ companyId, vehicleNumber: cleanNum });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Vehicle ${cleanNum} is already registered in this fleet.`,
      });
    }

    const vehicle = await Vehicle.create({
      companyId,
      branchId: req.body.branchId || req.headers["x-branch-id"] || null,
      vehicleNumber: cleanNum,
      vehicleType: vehicleType || "32 Ft Multi-Axle Container",
      bodyType: bodyType || "CONTAINER_32FT_MXL",
      ownershipType: ownershipType || "OWNED",
      payloadCapacityKg: Number(payloadCapacityKg) || 15000,
      grossVehicleWeightKg: Number(grossVehicleWeightKg) || 25000,
      tareWeightKg: Number(tareWeightKg) || 10000,
      rcNumber: rcNumber ? rcNumber.trim().toUpperCase() : "",
      chassisNumber: chassisNumber ? chassisNumber.trim().toUpperCase() : "",
      engineNumber: engineNumber ? engineNumber.trim().toUpperCase() : "",

      fitnessExpiry: fitnessExpiry || null,
      fitnessCertNumber: fitnessCertNumber || "",
      fitnessDocUrl: fitnessDocUrl || "",

      nationalPermitExpiry: nationalPermitExpiry || null,
      permitNumber: permitNumber || "",
      permitType: permitType || "ALL_INDIA_NP",
      permitDocUrl: permitDocUrl || "",

      insuranceExpiry: insuranceExpiry || null,
      insurancePolicyNumber: insurancePolicyNumber || "",
      insuranceCompany: insuranceCompany || "",
      insuranceType: insuranceType || "COMPREHENSIVE",
      insuranceDocUrl: insuranceDocUrl || "",

      roadTaxExpiry: roadTaxExpiry || null,
      roadTaxTokenNumber: roadTaxTokenNumber || "",
      roadTaxDocUrl: roadTaxDocUrl || "",

      pucExpiry: pucExpiry || null,
      pucCertNumber: pucCertNumber || "",
      pucDocUrl: pucDocUrl || "",

      speedGovernorExpiry: speedGovernorExpiry || null,
      speedGovernorDocUrl: speedGovernorDocUrl || "",

      gpsDeviceId: gpsDeviceId || "",
      gpsVendor: gpsVendor || "",
      currentOdometer: Number(currentOdometer) || 0,
      benchmarkMileageKmpl: Number(benchmarkMileageKmpl) || 4.0,

      driverName: driverName || "",
      driverPhone: driverPhone || "",
      assignedDriverId: assignedDriverId || null,
      status: "AVAILABLE",
      isActive: true,
    });

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "VEHICLE_CREATED",
      module: "FLEET_MASTER",
      details: `Registered truck ${vehicle.vehicleNumber} (${vehicle.vehicleType}) with compliance records`,
      ip: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Vehicle ${vehicle.vehicleNumber} registered successfully!`,
      vehicle,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a vehicle with full compliance fields
// @route   PUT /api/v1/vehicles/:id
// @access  Private
exports.updateVehicle = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId });

    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const updated = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: "after", runValidators: true }
    );

    const docUrlFields = [
      "fitnessDocUrl",
      "nationalPermitDocUrl",
      "insuranceDocUrl",
      "roadTaxDocUrl",
      "pucDocUrl",
    ];
    for (const field of docUrlFields) {
      if (req.body[field] !== undefined && vehicle[field]) {
        deleteUploadedFileIfChanged(vehicle[field], req.body[field]);
      }
    }

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "VEHICLE_UPDATED",
      module: "FLEET_MASTER",
      details: `Updated details and compliance for ${updated.vehicleNumber}`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Vehicle ${updated.vehicleNumber} updated successfully!`,
      vehicle: updated,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle Vehicle Active Status
// @route   DELETE /api/v1/vehicles/:id
// @access  Private
exports.toggleVehicleStatus = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId });

    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    vehicle.isActive = !vehicle.isActive;
    await vehicle.save();

    res.status(200).json({
      success: true,
      message: `Vehicle status changed to ${vehicle.isActive ? "Active" : "Deactivated"}`,
      vehicle,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Bulk import fleet vehicles
// @route   POST /api/v1/vehicles/bulk
// @access  Private
exports.bulkImportVehicles = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicles } = req.body;

    if (!Array.isArray(vehicles) || vehicles.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No vehicle records provided for bulk import.",
      });
    }

    let importedCount = 0;
    let updatedCount = 0;
    const errors = [];
    const validVehicles = [];

    const allowedBodies = [
      "CONTAINER_32FT_MXL",
      "CONTAINER_32FT_SXL",
      "CONTAINER_24FT",
      "OPEN_BODY",
      "TRAILER_40FT",
      "FLATBED",
      "TANKER",
      "LCV_PICKUP",
    ];

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.vehicleNumber || !v.vehicleNumber.trim()) {
        errors.push({ row: i + 1, error: "Vehicle number is required." });
        continue;
      }

      const cleanVehicleNumber = v.vehicleNumber.trim().toUpperCase().replace(/\s+/g, "");

      const vehicleData = {
        companyId,
        vehicleNumber: cleanVehicleNumber,
        vehicleType: (v.vehicleType || "32 Ft Multi-Axle Container").trim(),
        bodyType: allowedBodies.includes((v.bodyType || "").toUpperCase())
          ? v.bodyType.toUpperCase()
          : "CONTAINER_32FT_MXL",
        ownershipType: ["OWNED", "ATTACHED", "MARKET"].includes(
          (v.ownershipType || "").toUpperCase()
        )
          ? v.ownershipType.toUpperCase()
          : "OWNED",
        payloadCapacityKg: Number(v.payloadCapacityKg || v.capacityTons * 1000) || 15000,
        grossVehicleWeightKg: Number(v.grossVehicleWeightKg) || 25000,
        tareWeightKg: Number(v.tareWeightKg) || 10000,
        rcNumber: (v.rcNumber || "").trim().toUpperCase(),
        chassisNumber: (v.chassisNumber || "").trim().toUpperCase(),
        engineNumber: (v.engineNumber || "").trim().toUpperCase(),
        driverName: (v.driverName || "").trim(),
        driverPhone: (v.driverPhone || "").trim(),
        isActive: true,
      };

      // Check existing vehicle by vehicleNumber
      const existing = await Vehicle.findOne({
        companyId,
        vehicleNumber: cleanVehicleNumber,
      });

      if (existing) {
        Object.assign(existing, vehicleData);
        await existing.save();
        updatedCount++;
        validVehicles.push(existing);
      } else {
        const created = await Vehicle.create(vehicleData);
        importedCount++;
        validVehicles.push(created);
      }
    }

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "BULK_IMPORT_VEHICLES",
      module: "FLEET_MASTER",
      details: `Bulk imported vehicles: ${importedCount} created, ${updatedCount} updated, ${errors.length} skipped`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Bulk import completed: ${importedCount} created, ${updatedCount} updated, ${errors.length} skipped.`,
      summary: {
        total: vehicles.length,
        imported: importedCount,
        updated: updatedCount,
        skipped: errors.length,
        errors,
      },
      vehicles: validVehicles,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Export all vehicles for company
// @route   GET /api/v1/vehicles/export
// @access  Private
exports.exportVehicles = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const vehicles = await Vehicle.find({ companyId, isActive: true }).sort({ vehicleNumber: 1 });

    const exportData = vehicles.map((v) => ({
      vehicleNumber: v.vehicleNumber,
      ownershipType: v.ownershipType,
      bodyType: v.bodyType,
      vehicleType: v.vehicleType,
      payloadCapacityKg: v.payloadCapacityKg,
      rcNumber: v.rcNumber || "",
      chassisNumber: v.chassisNumber || "",
      engineNumber: v.engineNumber || "",
      driverName: v.driverName || "",
      driverPhone: v.driverPhone || "",
      fitnessExpiry: v.fitnessExpiry ? new Date(v.fitnessExpiry).toISOString().split("T")[0] : "",
      insuranceExpiry: v.insuranceExpiry ? new Date(v.insuranceExpiry).toISOString().split("T")[0] : "",
      pucExpiry: v.pucExpiry ? new Date(v.pucExpiry).toISOString().split("T")[0] : "",
      nationalPermitExpiry: v.nationalPermitExpiry ? new Date(v.nationalPermitExpiry).toISOString().split("T")[0] : "",
    }));

    res.status(200).json({
      success: true,
      count: exportData.length,
      data: exportData,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Traffic E-Challans for a vehicle
// @route   GET /api/v1/vehicles/:id/challans
// @access  Private
exports.getVehicleChallans = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId: req.companyId })
      .select("vehicleNumber vehicleType trafficChallans")
      .lean();
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    const challans = [...(vehicle.trafficChallans || [])].sort(
      (a, b) => new Date(b.challanDate) - new Date(a.challanDate)
    );
    const pendingAmount = challans
      .filter((c) => c.status === "PENDING")
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);
    res.json({
      success: true,
      vehicleNumber: vehicle.vehicleNumber,
      challans,
      pendingCount: challans.filter((c) => c.status === "PENDING").length,
      pendingAmount,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Log a new Traffic E-Challan for a vehicle
// @route   POST /api/v1/vehicles/:id/challans
// @access  Private
exports.addVehicleChallan = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    const { challanNumber, challanDate, location, offence, amount, status, remarks } = req.body;
    if (!challanNumber || !amount) {
      return res.status(400).json({
        success: false,
        message: "Challan Number and Amount are required",
      });
    }
    vehicle.trafficChallans.push({
      challanNumber: String(challanNumber).trim().toUpperCase(),
      challanDate: challanDate ? new Date(challanDate) : new Date(),
      location: location || "",
      offence: offence || "Traffic / Overload Violation",
      amount: Number(amount),
      status: status || "PENDING",
      paidDate: status === "PAID" ? new Date() : null,
      remarks: remarks || "",
    });
    await vehicle.save();
    res.status(201).json({ success: true, challans: vehicle.trafficChallans });
  } catch (err) {
    next(err);
  }
};

// @desc    Update Traffic E-Challan status (PAID / CONTESTED / PENDING)
// @route   PATCH /api/v1/vehicles/:id/challans/:challanId
// @access  Private
exports.updateVehicleChallanStatus = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    const ch = vehicle.trafficChallans.id(req.params.challanId);
    if (!ch) {
      return res.status(404).json({ success: false, message: "Challan not found" });
    }
    if (req.body.status) ch.status = req.body.status;
    if (req.body.status === "PAID") {
      ch.paidDate = req.body.paidDate ? new Date(req.body.paidDate) : new Date();
    }
    if (req.body.paymentRef !== undefined) ch.paymentRef = req.body.paymentRef;
    if (req.body.remarks !== undefined) ch.remarks = req.body.remarks;
    await vehicle.save();
    res.json({ success: true, challans: vehicle.trafficChallans });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete Traffic E-Challan record
// @route   DELETE /api/v1/vehicles/:id/challans/:challanId
// @access  Private
exports.deleteVehicleChallan = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    vehicle.trafficChallans.pull({ _id: req.params.challanId });
    await vehicle.save();
    res.json({ success: true, challans: vehicle.trafficChallans });
  } catch (err) {
    next(err);
  }
};

