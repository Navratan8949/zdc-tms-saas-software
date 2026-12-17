const LorryReceipt = require("../models/LorryReceipt");
const Trip = require("../models/Trip");

function buildBranchScope(req) {
  const { branchId } = req.query;
  if (branchId && branchId !== "ALL") return { branchId };
  if (
    req.user?.role !== "COMPANY_ADMIN" &&
    req.user?.role !== "SUPER_ADMIN" &&
    Array.isArray(req.user?.assignedBranches) &&
    req.user.assignedBranches.length > 0
  ) {
    return { branchId: { $in: req.user.assignedBranches } };
  }
  return {};
}

// 1. E-Way Bill Validity & Part-B Radar
exports.getEwayBillRadar = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { filter = "ALL", search = "" } = req.query;

    const query = {
      companyId,
      ...buildBranchScope(req),
      status: { $nin: ["CANCELLED", "DELIVERED"] },
      $or: [
        { eWayBillNumber: { $ne: "" } },
        { declaredValue: { $gte: 50000 } },
      ],
    };

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$and = [
        {
          $or: [
            { lrNumber: rx },
            { eWayBillNumber: rx },
            { eWayBillPartBVehicle: rx },
            { originCity: rx },
            { destinationCity: rx },
          ],
        },
      ];
    }

    const lrs = await LorryReceipt.find(query)
      .populate("branchId", "name branchCode")
      .populate("tripId", "tripNumber vehicleNumber status")
      .sort({ eWayBillExpiry: 1, createdAt: -1 })
      .limit(250)
      .lean();

    const now = new Date();
    const summary = {
      total: 0,
      expired: 0,
      critical8h: 0,
      expiring24h: 0,
      partBPending: 0,
      missingEwb: 0,
      valid: 0,
    };

    const enriched = lrs.map((lr) => {
      const hasEwb = Boolean(lr.eWayBillNumber && lr.eWayBillNumber.trim());
      const expiry = lr.eWayBillExpiry ? new Date(lr.eWayBillExpiry) : null;
      const hoursLeft = expiry ? (expiry.getTime() - now.getTime()) / (1000 * 60 * 60) : null;
      const assignedVehicle =
        lr.eWayBillPartBVehicle ||
        lr.tripId?.vehicleNumber ||
        "";
      const partBUpdated = Boolean(lr.eWayBillPartBVehicle && lr.eWayBillPartBVehicle.trim());

      let ewbStatus = "VALID";
      if (!hasEwb && Number(lr.declaredValue || 0) >= 50000) {
        ewbStatus = "EWB_MISSING";
        summary.missingEwb += 1;
      } else if (expiry && hoursLeft < 0) {
        ewbStatus = "EXPIRED";
        summary.expired += 1;
      } else if (expiry && hoursLeft <= 8) {
        ewbStatus = "CRITICAL_8H";
        summary.critical8h += 1;
      } else if (expiry && hoursLeft <= 24) {
        ewbStatus = "EXPIRING_24H";
        summary.expiring24h += 1;
      } else if (hasEwb && !partBUpdated && ["LOADED", "IN_TRANSIT", "DISPATCHED"].includes(lr.status)) {
        ewbStatus = "PART_B_PENDING";
        summary.partBPending += 1;
      } else {
        summary.valid += 1;
      }
      summary.total += 1;

      return {
        ...lr,
        ewbStatus,
        hoursLeft: hoursLeft !== null ? Math.round(hoursLeft * 10) / 10 : null,
        assignedVehicle,
        partBUpdated,
      };
    });

    const filtered =
      filter && filter !== "ALL"
        ? enriched.filter((item) => item.ewbStatus === filter)
        : enriched;

    res.status(200).json({ success: true, summary, data: filtered });
  } catch (err) {
    next(err);
  }
};

// 2. Update Part-B Vehicle & E-Way Bill Details on LR (and sync Trip Part-B history)
exports.updatePartB = async (req, res, next) => {
  try {
    const { lrId } = req.params;
    const { eWayBillNumber, eWayBillExpiry, vehicleNumber, reason } = req.body;

    const lr = await LorryReceipt.findOne({ _id: lrId, companyId: req.companyId });
    if (!lr) {
      return res.status(404).json({ success: false, message: "Lorry Receipt not found" });
    }

    if (eWayBillNumber !== undefined) lr.eWayBillNumber = String(eWayBillNumber).trim();
    if (eWayBillExpiry !== undefined) {
      lr.eWayBillExpiry = eWayBillExpiry ? new Date(eWayBillExpiry) : null;
    }
    if (vehicleNumber !== undefined) {
      lr.eWayBillPartBVehicle = String(vehicleNumber).trim().toUpperCase();
      lr.eWayBillPartBUpdatedAt = new Date();
    }

    await lr.save();

    if (lr.tripId && vehicleNumber) {
      await Trip.updateOne(
        { _id: lr.tripId, companyId: req.companyId },
        {
          $push: {
            ewayBillPartBUpdates: {
              vehicleNumber: lr.eWayBillPartBVehicle,
              reason: reason || `Part-B updated for LR ${lr.lrNumber}`,
              updatedAt: new Date(),
              updatedBy: req.user?._id || null,
            },
          },
        }
      );
    }

    res.status(200).json({
      success: true,
      message: `E-Way Bill & Part-B updated for ${lr.lrNumber}`,
      data: lr,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Extend E-Way Bill Validity
exports.extendEwayBill = async (req, res, next) => {
  try {
    const { lrId } = req.params;
    const { extendHours = 24, newExpiryDate } = req.body;

    const lr = await LorryReceipt.findOne({ _id: lrId, companyId: req.companyId });
    if (!lr) {
      return res.status(404).json({ success: false, message: "Lorry Receipt not found" });
    }

    const baseDate =
      lr.eWayBillExpiry && new Date(lr.eWayBillExpiry) > new Date()
        ? new Date(lr.eWayBillExpiry)
        : new Date();

    lr.eWayBillExpiry = newExpiryDate
      ? new Date(newExpiryDate)
      : new Date(baseDate.getTime() + Number(extendHours || 24) * 60 * 60 * 1000);
    lr.eWayBillExtendedCount = (lr.eWayBillExtendedCount || 0) + 1;

    await lr.save();

    res.status(200).json({
      success: true,
      message: `E-Way Bill validity extended for ${lr.lrNumber}`,
      data: lr,
    });
  } catch (err) {
    next(err);
  }
};

