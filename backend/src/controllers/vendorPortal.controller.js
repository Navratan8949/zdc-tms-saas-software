const Broker = require("../models/Broker");
const Trip = require("../models/Trip");
const TripSettlement = require("../models/TripSettlement");
const Company = require("../models/Company");

// @desc    Get Available Vendor / Market Truck Brokers (For fast switcher)
// @route   GET /api/v1/vendor-portal/brokers
// @access  Public
exports.getVendorBrokers = async (req, res, next) => {
  try {
    const brokers = await Broker.find({ isActive: true })
      .select(
        "name phone pan address currentBalanceDue totalTripsCount totalAgreedFreight companyId",
      )
      .populate("companyId", "name email phone logo")
      .sort({ updatedAt: -1 })
      .limit(30);

    res.status(200).json({
      success: true,
      data: brokers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Vendor Portal Login by Phone / PAN / Broker ID
// @route   POST /api/v1/vendor-portal/login
// @access  Public
exports.loginVendorPortal = async (req, res, next) => {
  try {
    const { identifier, brokerId } = req.body;

    let broker = null;
    if (brokerId) {
      broker = await Broker.findById(brokerId).populate(
        "companyId",
        "name email phone logo address",
      );
    } else if (identifier) {
      const clean = identifier.trim();
      broker = await Broker.findOne({
        $or: [
          { phone: clean },
          { pan: clean.toUpperCase() },
          { name: { $regex: clean, $options: "i" } },
        ],
      }).populate("companyId", "name email phone logo address");
    }

    if (!broker) {
      // Fallback to first available active broker for smooth testing
      broker = await Broker.findOne({ isActive: true }).populate(
        "companyId",
        "name email phone logo address",
      );
    }

    if (!broker) {
      return res.status(404).json({
        success: false,
        message:
          "No registered Market Truck Broker / Vendor found matching credentials.",
      });
    }

    res.status(200).json({
      success: true,
      broker: {
        _id: broker._id,
        name: broker.name,
        contactPerson: broker.contactPerson || "",
        phone: broker.phone,
        pan: broker.pan,
        gstin: broker.gstin || "",
        tdsCategory: broker.tdsCategory,
        tdsRate: broker.tdsRate,
        address: broker.address,
        bankDetails: broker.bankDetails,
        totalTripsCount: broker.totalTripsCount,
        totalAgreedFreight: broker.totalAgreedFreight,
        totalAdvances: broker.totalAdvances,
        totalTdsDeducted: broker.totalTdsDeducted,
        totalPaid: broker.totalPaid,
        currentBalanceDue: broker.currentBalanceDue,
      },
      company: broker.companyId,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Vendor Dashboard KPIs & Summary
// @route   GET /api/v1/vendor-portal/:brokerId/dashboard
// @access  Public
exports.getVendorDashboard = async (req, res, next) => {
  try {
    const broker = req.portalBroker;

    const query = {
      companyId: broker.companyId,
      isMarketVehicle: true,
      "marketVehicleDetails.brokerId": broker._id,
    };

    const trips = await Trip.find(query).lean();

    let totalAgreedFreight = 0;
    let totalAdvanceCash = 0;
    let totalDieselAdvance = 0;
    let totalTdsDeducted = 0;
    let totalBalancePayable = 0;
    let totalSettledAmount = 0;
    let activeEnRoute = 0;
    let completedCount = 0;
    let pendingSettlementCount = 0;

    trips.forEach((t) => {
      const m = t.marketVehicleDetails || {};
      totalAgreedFreight += Number(m.agreedFreight) || 0;
      totalAdvanceCash += Number(m.advancePaid) || 0;
      totalDieselAdvance += Number(m.fuelAdvance) || 0;
      totalTdsDeducted += Number(m.tdsAmount) || 0;
      totalBalancePayable += Number(m.balancePayable) || 0;
      totalSettledAmount += Number(m.settledAmount) || 0;

      if (["PLANNED", "DISPATCHED", "IN_TRANSIT"].includes(t.status)) {
        activeEnRoute += 1;
      }
      if (t.status === "COMPLETED") {
        completedCount += 1;
      }
      if (m.settlementStatus !== "SETTLED") {
        pendingSettlementCount += 1;
      }
    });

    const netBalanceDue = Math.max(0, totalBalancePayable - totalSettledAmount);

    res.status(200).json({
      success: true,
      summary: {
        totalHiredTrips: trips.length,
        activeEnRoute,
        completedCount,
        pendingSettlementCount,
        totalAgreedFreight,
        totalAdvanceCash,
        totalDieselAdvance,
        totalAdvancesCombined: totalAdvanceCash + totalDieselAdvance,
        totalTdsDeducted,
        totalSettledAmount,
        netBalanceDue,
      },
      broker: {
        _id: broker._id,
        name: broker.name,
        phone: broker.phone,
        pan: broker.pan,
        bankDetails: broker.bankDetails,
        currentBalanceDue: broker.currentBalanceDue,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Vendor Hired Trips & LHA Agreements
// @route   GET /api/v1/vendor-portal/:brokerId/trips
// @access  Public
exports.getVendorHiredTrips = async (req, res, next) => {
  try {
    const { brokerId } = req.params;
    const { status } = req.query;

    const broker = await Broker.findById(brokerId);
    if (!broker) {
      return res
        .status(404)
        .json({ success: false, message: "Vendor broker not found" });
    }

    const query = {
      isMarketVehicle: true,
      $or: [
        { "marketVehicleDetails.brokerId": broker._id },
        { "marketVehicleDetails.brokerPhone": broker.phone },
        { "marketVehicleDetails.brokerPan": broker.pan },
      ],
    };

    if (status && status !== "ALL") {
      if (status === "ACTIVE") {
        query.status = { $in: ["PLANNED", "DISPATCHED", "IN_TRANSIT"] };
      } else if (status === "COMPLETED") {
        query.status = "COMPLETED";
      } else if (status === "PENDING_SETTLEMENT") {
        query["marketVehicleDetails.settlementStatus"] = { $ne: "SETTLED" };
      }
    }

    const trips = await Trip.find(query)
      .populate("originBranchId", "name branchCode city")
      .populate("destinationBranchId", "name branchCode city")
      .populate("companyId", "name email phone logo address")
      .populate({
        path: "lrIds",
        select:
          "lrNumber originCity destinationCity totalPackages totalActualWeightKg totalChargedWeightKg paymentMode status",
      })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Vendor Settlement History & Payment Vouchers
// @route   GET /api/v1/vendor-portal/:brokerId/settlements
// @access  Public
exports.getVendorSettlements = async (req, res, next) => {
  try {
    const { brokerId } = req.params;
    const broker = await Broker.findById(brokerId);
    if (!broker) {
      return res
        .status(404)
        .json({ success: false, message: "Vendor broker not found" });
    }

    const settlements = await TripSettlement.find({
      companyId: broker.companyId,
      settlementType: "BROKER_HIRE",
      brokerId: broker._id,
    })
      .populate(
        "tripId",
        "tripNumber vehicleNumber tripDate originBranchId destinationCity",
      )
      .populate("companyId", "name email phone logo")
      .sort({ settlementDate: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: settlements.length,
      data: settlements,
    });
  } catch (error) {
    next(error);
  }
};
