const FuelLog = require("../models/FuelLog");
const Vehicle = require("../models/Vehicle");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all fuel logs with stats
// @route   GET /api/v1/fuel
// @access  Private
exports.getFuelLogs = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleId, driverId, startDate, endDate, page = 1, limit = 50, branchId } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }
    if (vehicleId) query.vehicleId = vehicleId;
    if (driverId) query.driverId = driverId;

    if (startDate || endDate) {
      query.fuelDate = {};
      if (startDate) query.fuelDate.$gte = new Date(startDate);
      if (endDate) query.fuelDate.$lte = new Date(endDate);
    }

    const total = await FuelLog.countDocuments(query);
    const fuelLogs = await FuelLog.find(query)
      .populate("vehicleId", "vehicleNumber vehicleType ownershipType benchmarkMileageKmpl")
      .populate("driverId", "name phone licenseNumber")
      .populate("branchId", "name branchCode")
      .sort({ fuelDate: -1, odometerReading: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Calculate aggregated stats (scoped to active branch if provided)
    const statsQuery = { companyId };
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      statsQuery.branchId = effectiveBranchId;
    }
    const allCompanyLogs = await FuelLog.find(statsQuery);
    let totalLitres = 0;
    let totalAmount = 0;
    let fullTankLogsCount = 0;
    let mileageSum = 0;

    for (const log of allCompanyLogs) {
      totalLitres += log.litresFilled || 0;
      totalAmount += log.totalAmount || 0;
      if (log.isFullTank && log.mileageKmpl > 0) {
        mileageSum += log.mileageKmpl;
        fullTankLogsCount++;
      }
    }

    const avgMileage = fullTankLogsCount > 0 ? (mileageSum / fullTankLogsCount).toFixed(2) : 0;
    const avgRate = totalLitres > 0 ? (totalAmount / totalLitres).toFixed(2) : 0;

    res.status(200).json({
      success: true,
      count: fuelLogs.length,
      total,
      stats: {
        totalLitres: Math.round(totalLitres),
        totalAmount: Math.round(totalAmount),
        avgMileage: Number(avgMileage),
        avgRate: Number(avgRate),
        totalFills: allCompanyLogs.length,
      },
      fuelLogs,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single fuel log
// @route   GET /api/v1/fuel/:id
// @access  Private
exports.getFuelLogById = async (req, res, next) => {
  try {
    const fuelLog = await FuelLog.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    }).populate("vehicleId driverId tripId");

    if (!fuelLog) {
      return res.status(404).json({ success: false, message: "Fuel log not found" });
    }

    res.status(200).json({ success: true, fuelLog });
  } catch (err) {
    next(err);
  }
};

// @desc    Create fuel log
// @route   POST /api/v1/fuel
// @access  Private
exports.createFuelLog = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      vehicleId,
      driverId,
      tripId,
      fuelDate,
      odometerReading,
      litresFilled,
      fuelRatePerLitre,
      fuelStationName,
      fuelType,
      paymentMode,
      isFullTank = true,
      slipNumber,
      slipPhotoUrl,
      notes,
    } = req.body;

    if (!vehicleId || !odometerReading || !litresFilled || !fuelRatePerLitre) {
      return res.status(400).json({
        success: false,
        message: "Vehicle, odometer reading, litres filled, and rate per litre are required.",
      });
    }

    const vehicle = await Vehicle.findOne({ _id: vehicleId, companyId });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const totalAmount = Number((litresFilled * fuelRatePerLitre).toFixed(2));

    // Calculate delta KM and Mileage against last full tank log
    let deltaKm = 0;
    let mileageKmpl = 0;
    let isAbnormalMileage = false;

    if (isFullTank) {
      const prevLog = await FuelLog.findOne({
        companyId,
        vehicleId,
        isFullTank: true,
        odometerReading: { $lt: Number(odometerReading) },
      }).sort({ odometerReading: -1 });

      if (prevLog && prevLog.odometerReading) {
        deltaKm = Number(odometerReading) - prevLog.odometerReading;
        if (deltaKm > 0 && litresFilled > 0) {
          mileageKmpl = Number((deltaKm / litresFilled).toFixed(2));
          // If mileage is 30% below vehicle benchmark, flag as abnormal
          const benchmark = vehicle.benchmarkMileageKmpl || 4.0;
          if (mileageKmpl < benchmark * 0.7) {
            isAbnormalMileage = true;
          }
        }
      }
    }

    const fuelLog = await FuelLog.create({
      companyId,
      branchId: req.body.branchId || vehicle.branchId || req.headers["x-branch-id"] || null,
      vehicleId,
      vehicleNumber: vehicle.vehicleNumber,
      driverId: driverId || vehicle.assignedDriverId || null,
      driverName: req.body.driverName || vehicle.driverName || "",
      tripId: tripId || null,
      fuelDate: fuelDate || Date.now(),
      odometerReading: Number(odometerReading),
      litresFilled: Number(litresFilled),
      fuelRatePerLitre: Number(fuelRatePerLitre),
      totalAmount,
      fuelStationName: fuelStationName || "",
      fuelType: fuelType || "DIESEL",
      paymentMode: paymentMode || "PETRO_CARD",
      isFullTank: Boolean(isFullTank),
      deltaKm,
      mileageKmpl,
      isAbnormalMileage,
      slipNumber: slipNumber || "",
      slipPhotoUrl: slipPhotoUrl || "",
      notes: notes || "",
      createdBy: req.user?._id || null,
    });

    // Update vehicle's current odometer if higher
    if (Number(odometerReading) > (vehicle.currentOdometer || 0)) {
      vehicle.currentOdometer = Number(odometerReading);
      await vehicle.save();
    }

    await logAudit({
      companyId,
      userId: req.user?._id,
      action: "CREATE_FUEL_LOG",
      module: "FLEET",
      details: `Fuel fill recorded for ${vehicle.vehicleNumber}: ${litresFilled}L @ ₹${fuelRatePerLitre}/L (₹${totalAmount})`,
    });

    res.status(201).json({
      success: true,
      message: "Fuel log recorded successfully",
      fuelLog,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete fuel log
// @route   DELETE /api/v1/fuel/:id
// @access  Private
exports.deleteFuelLog = async (req, res, next) => {
  try {
    const fuelLog = await FuelLog.findOneAndDelete({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!fuelLog) {
      return res.status(404).json({ success: false, message: "Fuel log not found" });
    }

    await logAudit({
      companyId: req.companyId,
      userId: req.user?._id,
      action: "DELETE_FUEL_LOG",
      module: "FLEET",
      details: `Deleted fuel log for ${fuelLog.vehicleNumber} dated ${fuelLog.fuelDate}`,
    });

    res.status(200).json({ success: true, message: "Fuel log deleted" });
  } catch (err) {
    next(err);
  }
};

