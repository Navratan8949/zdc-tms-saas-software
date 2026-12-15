const MaintenanceRecord = require("../models/MaintenanceRecord");
const Vehicle = require("../models/Vehicle");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all maintenance records with stats
// @route   GET /api/v1/maintenance
// @access  Private
exports.getMaintenanceRecords = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleId, serviceType, workshopType, startDate, endDate, page = 1, limit = 50, branchId } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }
    if (vehicleId) query.vehicleId = vehicleId;
    if (serviceType && serviceType !== "ALL") query.serviceType = serviceType;
    if (workshopType && workshopType !== "ALL") query.workshopType = workshopType;

    if (startDate || endDate) {
      query.serviceDate = {};
      if (startDate) query.serviceDate.$gte = new Date(startDate);
      if (endDate) query.serviceDate.$lte = new Date(endDate);
    }

    const total = await MaintenanceRecord.countDocuments(query);
    const records = await MaintenanceRecord.find(query)
      .populate("vehicleId", "vehicleNumber vehicleType ownershipType currentOdometer")
      .populate("branchId", "name branchCode")
      .sort({ serviceDate: -1, odometerReading: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Calculate aggregated stats (scoped to active branch if provided)
    const statsQuery = { companyId };
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      statsQuery.branchId = effectiveBranchId;
    }
    const allCompanyRecords = await MaintenanceRecord.find(statsQuery);
    let totalExpense = 0;
    let scheduledCount = 0;
    let breakdownCount = 0;
    let totalPartsCost = 0;
    let totalLaborCost = 0;

    for (const r of allCompanyRecords) {
      totalExpense += r.totalBillAmount || 0;
      totalPartsCost += r.partsCost || 0;
      totalLaborCost += r.laborCost || 0;
      if (r.serviceType === "SCHEDULED_SERVICE" || r.serviceType === "ENGINE_OIL_CHANGE") {
        scheduledCount++;
      } else if (r.serviceType === "BREAKDOWN_REPAIR" || r.serviceType === "ACCIDENT_BODY_REPAIR") {
        breakdownCount++;
      }
    }

    res.status(200).json({
      success: true,
      count: records.length,
      total,
      stats: {
        totalExpense: Math.round(totalExpense),
        totalPartsCost: Math.round(totalPartsCost),
        totalLaborCost: Math.round(totalLaborCost),
        scheduledCount,
        breakdownCount,
        totalJobs: allCompanyRecords.length,
      },
      records,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single maintenance record
// @route   GET /api/v1/maintenance/:id
// @access  Private
exports.getMaintenanceById = async (req, res, next) => {
  try {
    const record = await MaintenanceRecord.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    }).populate("vehicleId createdBy", "fullName email");

    if (!record) {
      return res.status(404).json({ success: false, message: "Maintenance record not found" });
    }

    res.status(200).json({ success: true, record });
  } catch (err) {
    next(err);
  }
};

// @desc    Create maintenance record
// @route   POST /api/v1/maintenance
// @access  Private
exports.createMaintenanceRecord = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      vehicleId,
      serviceType,
      serviceDate,
      odometerReading,
      workshopType,
      workshopName,
      mechanicName,
      workDescription,
      partsReplaced = [],
      laborCost = 0,
      partsCost = 0,
      taxAmount = 0,
      billNumber,
      billPhotoUrl,
      nextServiceDueKm,
      nextServiceDueDate,
      notes,
    } = req.body;

    if (!vehicleId || !odometerReading || !workDescription) {
      return res.status(400).json({
        success: false,
        message: "Vehicle, odometer reading, and work description are required.",
      });
    }

    const vehicle = await Vehicle.findOne({ _id: vehicleId, companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    // Calculate parts cost from array if provided
    let calculatedPartsCost = Number(partsCost) || 0;
    if (Array.isArray(partsReplaced) && partsReplaced.length > 0) {
      calculatedPartsCost = partsReplaced.reduce(
        (sum, p) => sum + (Number(p.quantity || 1) * Number(p.unitCost || 0)),
        0
      );
    }

    const totalBillAmount = Number(
      (calculatedPartsCost + Number(laborCost || 0) + Number(taxAmount || 0)).toFixed(2)
    );

    const record = await MaintenanceRecord.create({
      companyId,
      branchId: req.body.branchId || vehicle.branchId || req.headers["x-branch-id"] || null,
      vehicleId,
      vehicleNumber: vehicle.vehicleNumber,
      serviceType: serviceType || "SCHEDULED_SERVICE",
      serviceDate: serviceDate || Date.now(),
      odometerReading: Number(odometerReading),
      workshopType: workshopType || "THIRD_PARTY_GARAGE",
      workshopName: workshopName || "",
      mechanicName: mechanicName || "",
      workDescription,
      partsReplaced: Array.isArray(partsReplaced)
        ? partsReplaced.map((p) => ({
            partName: p.partName,
            partNumber: p.partNumber || "",
            quantity: Number(p.quantity || 1),
            unitCost: Number(p.unitCost || 0),
            totalCost: Number(p.quantity || 1) * Number(p.unitCost || 0),
          }))
        : [],
      laborCost: Number(laborCost || 0),
      partsCost: calculatedPartsCost,
      taxAmount: Number(taxAmount || 0),
      totalBillAmount,
      billNumber: billNumber || "",
      billPhotoUrl: billPhotoUrl || "",
      nextServiceDueKm: Number(nextServiceDueKm || 0),
      nextServiceDueDate: nextServiceDueDate ? new Date(nextServiceDueDate) : null,
      notes: notes || "",
      createdBy: req.user?._id || null,
    });

    // Update vehicle's service odometer and current odometer
    vehicle.lastServiceOdometer = Number(odometerReading);
    if (Number(odometerReading) > (vehicle.currentOdometer || 0)) {
      vehicle.currentOdometer = Number(odometerReading);
    }
    await vehicle.save();

    await logAudit({
      companyId,
      userId: req.user?._id,
      action: "CREATE_MAINTENANCE_RECORD",
      module: "FLEET",
      details: `Service logged for ${vehicle.vehicleNumber} (${serviceType}): ₹${totalBillAmount} at ${odometerReading} KM`,
    });

    res.status(201).json({
      success: true,
      message: "Maintenance record logged successfully",
      record,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete maintenance record
// @route   DELETE /api/v1/maintenance/:id
// @access  Private
exports.deleteMaintenanceRecord = async (req, res, next) => {
  try {
    const record = await MaintenanceRecord.findOneAndDelete({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!record) {
      return res.status(404).json({ success: false, message: "Maintenance record not found" });
    }

    await logAudit({
      companyId: req.companyId,
      userId: req.user?._id,
      action: "DELETE_MAINTENANCE_RECORD",
      module: "FLEET",
      details: `Deleted maintenance record for ${record.vehicleNumber} dated ${record.serviceDate}`,
    });

    res.status(200).json({ success: true, message: "Maintenance record deleted" });
  } catch (err) {
    next(err);
  }
};

