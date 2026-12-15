const TripSettlement = require("../models/TripSettlement");
const Trip = require("../models/Trip");
const Branch = require("../models/Branch");
const Company = require("../models/Company");
const Broker = require("../models/Broker");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");
const {
  generateTallySettlementsXml,
  generateMargSettlementsXml,
} = require("../utils/tallyExporter");
const {
  getFiscalSuffix,
  getNextDocumentNumber,
  withTransaction,
} = require("../utils/documentNumber");

// Helper: Atomic Settlement Numbering Series
async function getNextSettlementNumber(companyId, branchId, session = null) {
  return getNextDocumentNumber({
    companyId,
    branchId,
    docType: "VOUCHER",
    prefixLabel: "EXP",
    session,
  });
}

// 1. Get List of Settlements
exports.getSettlements = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      search,
      settlementStatus,
      branchId,
      page = 1,
      limit = 50,
      sortBy = "settlementDate",
      sortOrder = "desc",
    } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];

    if (
      req.user.branchId &&
      req.user.role !== "SUPER_ADMIN" &&
      req.user.role !== "COMPANY_ADMIN"
    ) {
      query.branchId = req.user.branchId;
    } else if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (settlementStatus && settlementStatus !== "ALL") {
      query.settlementStatus = settlementStatus;
    }

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { settlementNumber: regex },
        { tripNumber: regex },
        { vehicleNumber: regex },
        { driverName: regex },
      ];
    }

    const total = await TripSettlement.countDocuments(query);
    const settlements = await TripSettlement.find(query)
      .populate("branchId", "name branchName branchCode city")
      .populate("tripId")
      .populate("createdBy", "name email")
      .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    // Summary KPI
    const agg = await TripSettlement.aggregate([
      {
        $match: {
          companyId: new (require("mongoose").Types.ObjectId)(companyId),
          settlementStatus: { $ne: "CANCELLED" },
        },
      },
      {
        $group: {
          _id: null,
          totalExpenses: { $sum: "$totalTripExpense" },
          totalDiesel: { $sum: "$totalDiesel" },
          totalTolls: { $sum: "$tollExpenses" },
          totalAdvances: { $sum: "$driverAdvanceGiven" },
        },
      },
    ]);

    const stats = agg[0] || {
      totalExpenses: 0,
      totalDiesel: 0,
      totalTolls: 0,
      totalAdvances: 0,
    };

    res.json({
      success: true,
      settlements,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      stats,
    });
  } catch (err) {
    console.error("Get settlements error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching settlements",
      error: err.message,
    });
  }
};

// 2. Get Single Settlement
exports.getSettlementById = async (req, res) => {
  try {
    const { id } = req.params;
    const settlement = await TripSettlement.findOne({
      _id: id,
      companyId: req.user.companyId,
    })
      .populate("branchId")
      .populate("tripId")
      .populate("createdBy", "name email");

    if (!settlement) {
      return res
        .status(404)
        .json({ success: false, message: "Settlement not found" });
    }

    res.json({ success: true, settlement });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching settlement",
      error: err.message,
    });
  }
};

// 3. Create Trip Settlement Voucher
exports.createSettlement = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      tripId,
      settlementType = "DRIVER_EXPENSE",
      settlementDate = new Date(),
      dieselExpenses = [],
      tollExpenses = 0,
      driverBatta = 0,
      loadingUnloading = 0,
      otherExpenses = 0,
      brokerDetails = {},
      remarks = "",
    } = req.body;

    const trip = await Trip.findOne({ _id: tripId, companyId });
    if (!trip) {
      return res
        .status(404)
        .json({ success: false, message: "Trip sheet not found" });
    }

    if (trip.status !== "COMPLETED") {
      return res.status(400).json({
        success: false,
        message: "Trip must be COMPLETED before settlement can be created.",
      });
    }

    const existingSettlement = await TripSettlement.findOne({
      companyId,
      tripId: trip._id,
      settlementStatus: { $in: ["DRAFT", "SETTLED"] },
    }).select("_id settlementNumber settlementStatus");
    if (existingSettlement) {
      return res.status(400).json({
        success: false,
        message: `Trip already has settlement ${existingSettlement.settlementNumber}.`,
      });
    }

    const branchId = trip.originBranchId;
    const isBrokerHire =
      settlementType === "BROKER_HIRE" || trip.isMarketVehicle;

    let settlement;
    const settlementNumber = await getNextSettlementNumber(companyId, branchId);

    if (isBrokerHire) {
      // -------------------------------------------------------------
      // CASE A: MARKET TRUCK / BROKER HIRE SETTLEMENT
      // -------------------------------------------------------------
      const bDetails = brokerDetails || {};
      const agreed =
        Number(bDetails.agreedFreight) ||
        trip.marketVehicleDetails?.agreedFreight ||
        0;
      const advCash =
        Number(bDetails.advanceDeducted) !== undefined &&
        !isNaN(Number(bDetails.advanceDeducted))
          ? Number(bDetails.advanceDeducted)
          : trip.marketVehicleDetails?.advancePaid || trip.advanceToDriver || 0;
      const advDiesel =
        Number(bDetails.dieselDeducted) !== undefined &&
        !isNaN(Number(bDetails.dieselDeducted))
          ? Number(bDetails.dieselDeducted)
          : trip.marketVehicleDetails?.fuelAdvance || trip.fuelAdvance || 0;
      const shortage = Number(bDetails.shortageClaimDeducted) || 0;
      const latePenalty = Number(bDetails.lateDeliveryPenaltyDeducted) || 0;
      const otherDed = Number(bDetails.tollOrOtherDeducted) || 0;
      const tdsRate =
        Number(bDetails.tdsRate) !== undefined &&
        !isNaN(Number(bDetails.tdsRate))
          ? Number(bDetails.tdsRate)
          : trip.marketVehicleDetails?.tdsRate || 0;
      const tdsAmount =
        Number(bDetails.tdsDeducted) !== undefined &&
        !isNaN(Number(bDetails.tdsDeducted))
          ? Number(bDetails.tdsDeducted)
          : Math.round((agreed * tdsRate) / 100);

      const netPayableToBroker = Math.max(
        0,
        agreed -
          advCash -
          advDiesel -
          shortage -
          latePenalty -
          otherDed -
          tdsAmount,
      );

      settlement = await TripSettlement.create({
        companyId,
        branchId,
        tripId: trip._id,
        tripNumber: trip.tripNumber,
        settlementNumber,
        settlementDate,
        settlementType: "BROKER_HIRE",
        vehicleNumber: trip.vehicleNumber,
        driverName: trip.driver?.name || "Market Driver",
        brokerDetails: {
          brokerName:
            bDetails.brokerName ||
            trip.marketVehicleDetails?.brokerName ||
            "Market Broker",
          brokerPhone:
            bDetails.brokerPhone ||
            trip.marketVehicleDetails?.brokerPhone ||
            "",
          brokerPan: (
            bDetails.brokerPan ||
            trip.marketVehicleDetails?.brokerPan ||
            ""
          )
            .toUpperCase()
            .trim(),
          agreedFreight: agreed,
          advanceDeducted: advCash,
          dieselDeducted: advDiesel,
          tollOrOtherDeducted: otherDed,
          shortageClaimDeducted: shortage,
          lateDeliveryPenaltyDeducted: latePenalty,
          tdsRate,
          tdsDeducted: tdsAmount,
          netPayableToBroker,
          paymentMode: bDetails.paymentMode || "NEFT_RTGS",
          paymentReference: bDetails.paymentReference || "",
        },
        driverAdvanceGiven: advCash + advDiesel,
        totalTripExpense: agreed,
        netPayableToDriver: 0,
        settlementStatus: "SETTLED",
        remarks,
        createdBy: req.user._id,
        brokerId: trip.marketVehicleDetails?.brokerId || null,
      });

      // Update trip market vehicle status
      await Trip.findByIdAndUpdate(trip._id, {
        $set: {
          isSettled: true,
          settlementId: settlement._id,
          "marketVehicleDetails.settlementStatus": "SETTLED",
          "marketVehicleDetails.settledAmount": netPayableToBroker,
          "marketVehicleDetails.settledAt": new Date(),
          "marketVehicleDetails.settlementId": settlement._id,
        },
      });

      // Update Broker Master running financial ledger
      if (trip.marketVehicleDetails?.brokerId) {
        await Broker.findByIdAndUpdate(trip.marketVehicleDetails.brokerId, {
          $inc: {
            totalPaid: netPayableToBroker,
            totalTdsDeducted: tdsAmount,
            currentBalanceDue: -netPayableToBroker,
          },
        });
      } else if (bDetails.brokerPan) {
        await Broker.findOneAndUpdate(
          { companyId, pan: bDetails.brokerPan.toUpperCase().trim() },
          {
            $inc: {
              totalPaid: netPayableToBroker,
              totalTdsDeducted: tdsAmount,
              currentBalanceDue: -netPayableToBroker,
            },
          },
        );
      }

      await logAudit(
        companyId,
        req.user._id,
        "CREATE_BROKER_SETTLEMENT",
        "TripSettlement",
        settlement._id,
        null,
        {
          settlementNumber,
          tripNumber: trip.tripNumber,
          agreed,
          netPayableToBroker,
        },
        req,
      );
    } else {
      // -------------------------------------------------------------
      // CASE B: OWNED FLEET / DRIVER TRIP EXPENSE SETTLEMENT
      // -------------------------------------------------------------
      const driverAdvanceGiven =
        (trip.advanceToDriver || 0) + (trip.fuelAdvance || 0);

      let totalDiesel = 0;
      const cleanDieselExpenses = [];
      for (const d of dieselExpenses) {
        const amt = Number(d.amount) || 0;
        totalDiesel += amt;
        cleanDieselExpenses.push({
          slipNumber: d.slipNumber || "",
          fuelStation: d.fuelStation || "",
          liters: Number(d.liters) || 0,
          ratePerLiter: Number(d.ratePerLiter) || 0,
          amount: amt,
          paymentMode: d.paymentMode || "CASH",
        });
      }

      const numToll = Number(tollExpenses) || 0;
      const numBatta = Number(driverBatta) || 0;
      const numLabor = Number(loadingUnloading) || 0;
      const numOther = Number(otherExpenses) || 0;

      const totalTripExpense =
        totalDiesel + numToll + numBatta + numLabor + numOther;
      const netPayableToDriver = totalTripExpense - driverAdvanceGiven;

      settlement = await TripSettlement.create({
        companyId,
        branchId,
        tripId: trip._id,
        tripNumber: trip.tripNumber,
        settlementNumber,
        settlementDate,
        settlementType: "DRIVER_EXPENSE",
        vehicleNumber: trip.vehicleNumber,
        driverName: trip.driver?.name || "Driver",
        driverAdvanceGiven,
        dieselExpenses: cleanDieselExpenses,
        totalDiesel,
        tollExpenses: numToll,
        driverBatta: numBatta,
        loadingUnloading: numLabor,
        otherExpenses: numOther,
        totalTripExpense,
        netPayableToDriver,
        settlementStatus: "SETTLED",
        remarks,
        createdBy: req.user._id,
      });

      await Trip.findByIdAndUpdate(trip._id, {
        $set: {
          isSettled: true,
          settlementId: settlement._id,
        },
      });

      await logAudit(
        companyId,
        req.user._id,
        "CREATE_TRIP_SETTLEMENT",
        "TripSettlement",
        settlement._id,
        null,
        {
          settlementNumber,
          tripNumber: trip.tripNumber,
          totalTripExpense,
          netPayableToDriver,
        },
        req,
      );
    }

    res.status(201).json({
      success: true,
      message: `Trip Settlement ${settlementNumber} created successfully`,
      settlement,
    });
  } catch (err) {
    console.error("Create settlement error:", err);
    res.status(500).json({
      success: false,
      message: "Error creating settlement",
      error: err.message,
    });
  }
};

// 4. Cancel Settlement
exports.cancelSettlement = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    if (!cancellationReason) {
      return res
        .status(400)
        .json({ success: false, message: "Cancellation reason is required" });
    }

    const settlement = await TripSettlement.findOne({
      _id: id,
      companyId: req.user.companyId,
    });
    if (!settlement) {
      return res
        .status(404)
        .json({ success: false, message: "Settlement not found" });
    }

    await withTransaction(async (session) => {
      settlement.settlementStatus = "CANCELLED";
      settlement.cancellationReason = cancellationReason;
      await settlement.save({ session });

      if (settlement.settlementType === "BROKER_HIRE" && settlement.brokerId) {
        const netPaid =
          Number(settlement.brokerDetails?.netPayableToBroker) || 0;
        const tds = Number(settlement.brokerDetails?.tdsDeducted) || 0;
        await Broker.findOneAndUpdate(
          { _id: settlement.brokerId, companyId: req.user.companyId },
          {
            $inc: {
              totalPaid: -netPaid,
              totalTdsDeducted: -tds,
              currentBalanceDue: netPaid,
            },
          },
          { session },
        );
      }

      await Trip.findOneAndUpdate(
        { _id: settlement.tripId, companyId: req.user.companyId },
        {
          $set: {
            isSettled: false,
            settlementId: null,
            ...(settlement.settlementType === "BROKER_HIRE"
              ? {
                  "marketVehicleDetails.settlementStatus": "PENDING",
                  "marketVehicleDetails.settledAmount": 0,
                  "marketVehicleDetails.settledAt": null,
                  "marketVehicleDetails.settlementId": null,
                }
              : {}),
          },
        },
        { session },
      );

      await logAudit(
        req.user.companyId,
        req.user._id,
        "CANCEL_TRIP_SETTLEMENT",
        "TripSettlement",
        settlement._id,
        null,
        { settlementNumber: settlement.settlementNumber, cancellationReason },
        req,
      );
    });

    res.json({
      success: true,
      message: `Settlement ${settlement.settlementNumber} cancelled successfully`,
      settlement,
    });
  } catch (err) {
    console.error("Cancel settlement error:", err);
    res.status(500).json({
      success: false,
      message: "Error cancelling settlement",
      error: err.message,
    });
  }
};

// 5. Update / Revise Settlement (Add missed slips, adjust expenses)
exports.updateSettlement = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      dieselExpenses = [],
      tollExpenses,
      driverBatta,
      loadingUnloading,
      otherExpenses,
      driverAdvanceGiven,
      brokerDetails,
      remarks,
    } = req.body;

    const settlement = await TripSettlement.findOne({
      _id: id,
      companyId: req.user.companyId,
    });

    if (!settlement) {
      return res
        .status(404)
        .json({ success: false, message: "Settlement voucher not found" });
    }

    if (settlement.settlementType === "BROKER_HIRE") {
      if (brokerDetails) {
        const agreed =
          Number(brokerDetails.agreedFreight) ||
          settlement.brokerDetails?.agreedFreight ||
          0;
        const advCash =
          Number(brokerDetails.advanceDeducted) !== undefined
            ? Number(brokerDetails.advanceDeducted)
            : settlement.brokerDetails?.advanceDeducted || 0;
        const advDiesel =
          Number(brokerDetails.dieselDeducted) !== undefined
            ? Number(brokerDetails.dieselDeducted)
            : settlement.brokerDetails?.dieselDeducted || 0;
        const shortage = Number(brokerDetails.shortageClaimDeducted) || 0;
        const latePenalty =
          Number(brokerDetails.lateDeliveryPenaltyDeducted) || 0;
        const otherDed = Number(brokerDetails.tollOrOtherDeducted) || 0;
        const tdsRate = Number(brokerDetails.tdsRate) || 0;
        const tdsAmount = Math.round((agreed * tdsRate) / 100);
        const netPayable = Math.max(
          0,
          agreed -
            advCash -
            advDiesel -
            shortage -
            latePenalty -
            otherDed -
            tdsAmount,
        );

        settlement.brokerDetails = {
          ...(settlement.brokerDetails
            ? settlement.brokerDetails.toObject()
            : {}),
          ...brokerDetails,
          agreedFreight: agreed,
          advanceDeducted: advCash,
          dieselDeducted: advDiesel,
          tdsRate,
          tdsDeducted: tdsAmount,
          netPayableToBroker: netPayable,
        };
        settlement.totalTripExpense = agreed;
      }
    } else {
      // Driver Expense Settlement
      if (driverAdvanceGiven !== undefined) {
        settlement.driverAdvanceGiven = Number(driverAdvanceGiven) || 0;
      }

      if (Array.isArray(dieselExpenses)) {
        let totalDiesel = 0;
        const cleanDiesel = [];
        for (const d of dieselExpenses) {
          const amt = Number(d.amount) || 0;
          totalDiesel += amt;
          cleanDiesel.push({
            slipNumber: d.slipNumber || "",
            fuelStation: d.fuelStation || "",
            liters: Number(d.liters) || 0,
            ratePerLiter: Number(d.ratePerLiter) || 0,
            amount: amt,
            paymentMode: d.paymentMode || "PETRO_CARD",
          });
        }
        settlement.dieselExpenses = cleanDiesel;
        settlement.totalDiesel = totalDiesel;
      }

      if (tollExpenses !== undefined)
        settlement.tollExpenses = Number(tollExpenses) || 0;
      if (driverBatta !== undefined)
        settlement.driverBatta = Number(driverBatta) || 0;
      if (loadingUnloading !== undefined)
        settlement.loadingUnloading = Number(loadingUnloading) || 0;
      if (otherExpenses !== undefined)
        settlement.otherExpenses = Number(otherExpenses) || 0;

      const totalExpense =
        (settlement.totalDiesel || 0) +
        (settlement.tollExpenses || 0) +
        (settlement.driverBatta || 0) +
        (settlement.loadingUnloading || 0) +
        (settlement.otherExpenses || 0);

      settlement.totalTripExpense = totalExpense;
      settlement.netPayableToDriver =
        totalExpense - (settlement.driverAdvanceGiven || 0);
    }

    if (remarks) settlement.remarks = remarks;
    settlement.updatedAt = new Date();
    await settlement.save();

    await logAudit(
      req.user.companyId,
      req.user._id,
      "UPDATE_TRIP_SETTLEMENT",
      "TripSettlement",
      settlement._id,
      null,
      {
        settlementNumber: settlement.settlementNumber,
        totalTripExpense: settlement.totalTripExpense,
      },
      req,
    );

    res.json({
      success: true,
      message: `Settlement voucher #${settlement.settlementNumber} updated successfully`,
      settlement,
    });
  } catch (err) {
    console.error("Update settlement error:", err);
    res.status(500).json({
      success: false,
      message: "Error updating settlement",
      error: err.message,
    });
  }
};

// 6. Export Settlements to Tally Prime XML
exports.exportTallySettlements = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, branchId, settlementType } = req.query;

    const query = { companyId, settlementStatus: { $ne: "CANCELLED" } };

    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (
      req.user.branchId &&
      req.user.role !== "SUPER_ADMIN" &&
      req.user.role !== "COMPANY_ADMIN"
    ) {
      query.branchId = req.user.branchId;
    } else if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (settlementType && settlementType !== "ALL") {
      query.settlementType = settlementType;
    }

    if (startDate || endDate) {
      query.settlementDate = {};
      if (startDate) query.settlementDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.settlementDate.$lte = end;
      }
    }

    const [company, settlements] = await Promise.all([
      Company.findById(companyId),
      TripSettlement.find(query).sort({ settlementDate: 1 }),
    ]);

    const xml = generateTallySettlementsXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      settlements,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Tally_Settlement_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Tally Settlements error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Tally XML for settlements",
      error: err.message,
    });
  }
};

// 7. Export Settlements to Marg ERP XML
exports.exportMargSettlements = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, branchId, settlementType } = req.query;

    const query = { companyId, settlementStatus: { $ne: "CANCELLED" } };

    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (
      req.user.branchId &&
      req.user.role !== "SUPER_ADMIN" &&
      req.user.role !== "COMPANY_ADMIN"
    ) {
      query.branchId = req.user.branchId;
    } else if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (settlementType && settlementType !== "ALL") {
      query.settlementType = settlementType;
    }

    if (startDate || endDate) {
      query.settlementDate = {};
      if (startDate) query.settlementDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.settlementDate.$lte = end;
      }
    }

    const [company, settlements] = await Promise.all([
      Company.findById(companyId),
      TripSettlement.find(query).sort({ settlementDate: 1 }),
    ]);

    const xml = generateMargSettlementsXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      settlements,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Marg_Settlement_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Marg Settlements error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Marg XML for settlements",
      error: err.message,
    });
  }
};
