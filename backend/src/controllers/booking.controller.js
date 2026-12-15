const Booking = require("../models/Booking");
const Party = require("../models/Party");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");
const { computePartyCreditExposure } = require("./party.controller");

// Helper function to generate atomic document series
async function getNextDocNumber(companyId, branchId, docType) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType,
  });

  if (!series) {
    // Auto-create series if missing for this branch
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/${docType}/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType,
      prefix,
      suffix: "/26-27",
      currentNumber: 0,
      paddingLength: 4,
    });
  }

  // Atomic increment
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

// @desc    Get all bookings for company / branch
// @route   GET /api/v1/bookings
// @access  Private
exports.getBookings = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { branchId, status, search, loadType, startDate, endDate } =
      req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL")
      query.branchId = effectiveBranchId;
    if (status && status !== "ALL") query.status = status;
    if (loadType && loadType !== "ALL") query.loadType = loadType;

    if (startDate || endDate) {
      query.bookingDate = {};
      if (startDate) query.bookingDate.$gte = new Date(startDate);
      if (endDate) query.bookingDate.$lte = new Date(endDate);
    }

    if (search) {
      query.$or = [
        { bookingNumber: { $regex: search, $options: "i" } },
        { "consignor.name": { $regex: search, $options: "i" } },
        { "consignee.name": { $regex: search, $options: "i" } },
        { originCity: { $regex: search, $options: "i" } },
        { destinationCity: { $regex: search, $options: "i" } },
        { lrNumber: { $regex: search, $options: "i" } },
      ];
    }

    const bookings = await Booking.find(query)
      .populate("branchId", "name branchCode")
      .populate("createdBy", "fullName")
      .sort({ bookingDate: -1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single booking by ID
// @route   GET /api/v1/bookings/:id
// @access  Private
exports.getBookingById = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    })
      .populate("branchId", "name branchCode phone address")
      .populate("consignorId")
      .populate("consigneeId")
      .populate("createdBy", "fullName");

    if (!booking) {
      return res
        .status(404)
        .json({ success: false, message: "Booking not found." });
    }

    res.status(200).json({
      success: true,
      booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new consignment booking with atomic sequence
// @route   POST /api/v1/bookings
// @access  Private
exports.createBooking = async (req, res, next) => {
  try {
    const {
      branchId,
      loadType,
      originCity,
      destinationCity,
      consignorId,
      consigneeId,
      billingPartyId,
      items,
      charges,
      paymentMode,
      remarks,
    } = req.body;

    const effectiveBranchId =
      branchId ||
      (req.branchIds && req.branchIds.length > 0 ? req.branchIds[0] : null);

    if (!effectiveBranchId) {
      return res.status(400).json({
        success: false,
        message: "Booking branch must be selected.",
      });
    }

    const bookingBranch = await Branch.findOne({
      _id: effectiveBranchId,
      companyId: req.companyId,
    });
    if (!bookingBranch) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid branch for this company." });
    }
    if (
      !["SUPER_ADMIN", "COMPANY_ADMIN"].includes(req.user.role) &&
      !req.branchIds.includes(effectiveBranchId.toString())
    ) {
      return res
        .status(403)
        .json({
          success: false,
          message: "You are not assigned to this booking branch.",
        });
    }

    if (!consignorId || !consigneeId) {
      return res.status(400).json({
        success: false,
        message: "Consignor (Shipper) and Consignee (Receiver) are required.",
      });
    }

    // Retrieve consignor & consignee for immutable snapshots
    const [consignorParty, consigneeParty] = await Promise.all([
      Party.findOne({ _id: consignorId, companyId: req.companyId }),
      Party.findOne({ _id: consigneeId, companyId: req.companyId }),
    ]);

    if (!consignorParty || !consigneeParty) {
      return res.status(400).json({
        success: false,
        message: "Invalid consignor or consignee ID.",
      });
    }

    // Calculate item weights and totals
    const parsedItems = Array.isArray(items) && items.length > 0 ? items : [];
    let totalPackages = 0;
    let totalActualWeightKg = 0;
    let totalChargedWeightKg = 0;

    parsedItems.forEach((item) => {
      const qty = Number(item.quantity) || 1;
      const actual = Number(item.actualWeightKg) || 0;
      const vol = Number(item.volumetricWeightKg) || 0;
      const charged = Number(item.chargedWeightKg) || Math.max(actual, vol);

      totalPackages += qty;
      totalActualWeightKg += actual;
      totalChargedWeightKg += charged;
    });

    // Calculate freight charges & GST
    const c = charges || {};
    const rate = Number(c.freightRate) || 0;
    const rateType = c.rateType || "PER_KG";

    let basicFreight = Number(c.basicFreight) || 0;
    if (basicFreight === 0 && rate > 0) {
      if (rateType === "PER_KG") basicFreight = totalChargedWeightKg * rate;
      else if (rateType === "PER_TON")
        basicFreight = (totalChargedWeightKg / 1000) * rate;
      else basicFreight = rate; // FLAT_TRUCK
    }

    const hamali = Number(c.hamali) || 0;
    const doorDelivery = Number(c.doorDelivery) || 0;
    const stationaryLR = Number(c.stationaryLR) || 0;
    const insuranceRisk = Number(c.insuranceRisk) || 0;
    const otherCharges = Number(c.otherCharges) || 0;

    const subTotal =
      basicFreight +
      hamali +
      doorDelivery +
      stationaryLR +
      insuranceRisk +
      otherCharges;

    const gstType = c.gstType || "RCM";
    const gstPercent = Number(c.gstPercent) || 5;
    let gstAmount = 0;
    if (gstType === "FORWARD_CHARGE") {
      gstAmount = Math.round((subTotal * gstPercent) / 100);
    }

    const netTotal = subTotal + gstAmount;
    const effectivePaymentMode =
      paymentMode || consignorParty.defaultPaymentMode || "TBB";

    // Credit limit enforcement for TBB credit bookings (only authorized finance/admin roles can override)
    const canOverride = [
      "SUPER_ADMIN",
      "COMPANY_ADMIN",
      "ACCOUNTANT",
      "BRANCH_MANAGER",
    ].includes(req.user?.role);
    const allowOverride = Boolean(req.body.creditOverride) && canOverride;
    if (effectivePaymentMode === "TBB" && !allowOverride) {
      const credit = await computePartyCreditExposure(
        req.companyId,
        consignorParty,
      );
      if (
        credit.creditLimit > 0 &&
        credit.outstandingBalance + netTotal > credit.creditLimit
      ) {
        return res.status(400).json({
          success: false,
          code: "CREDIT_LIMIT_EXCEEDED",
          message: `Credit limit exceeded for ${consignorParty.name}! Unpaid: ₹${credit.outstandingBalance.toLocaleString("en-IN")} + Booking: ₹${netTotal.toLocaleString("en-IN")} exceeds limit of ₹${credit.creditLimit.toLocaleString("en-IN")}. Enable Admin Override or switch to PAID / TO_PAY.`,
          creditStatus: credit,
        });
      }
    }

    // Generate atomic booking number from branch series
    const bookingNumber = await getNextDocNumber(
      req.companyId,
      effectiveBranchId,
      "BOOKING",
    );

    const booking = await Booking.create({
      companyId: req.companyId,
      branchId: effectiveBranchId,
      bookingNumber,
      bookingDate: new Date(),
      loadType: loadType || "PTL",
      originCity: originCity || consignorParty.address?.city || "Origin",
      destinationCity:
        destinationCity || consigneeParty.address?.city || "Destination",
      consignorId,
      consignor: {
        name: consignorParty.name,
        phone: consignorParty.phone,
        gstin: consignorParty.gstin,
        address: consignorParty.address,
      },
      consigneeId,
      consignee: {
        name: consigneeParty.name,
        phone: consigneeParty.phone,
        gstin: consigneeParty.gstin,
        address: consigneeParty.address,
      },
      billingPartyId: billingPartyId || null,
      items: parsedItems,
      totalPackages,
      totalActualWeightKg,
      totalChargedWeightKg,
      charges: {
        rateType,
        freightRate: rate,
        basicFreight,
        hamali,
        doorDelivery,
        stationaryLR,
        insuranceRisk,
        otherCharges,
        subTotal,
        gstType,
        gstPercent,
        gstAmount,
        netTotal,
      },
      paymentMode: paymentMode || consignorParty.defaultPaymentMode || "TBB",
      status: "CONFIRMED",
      remarks: remarks || "",
      createdBy: req.user._id,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_BOOKING",
      module: "BOOKING",
      details: {
        bookingId: booking._id,
        bookingNumber: booking.bookingNumber,
        netTotal,
      },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Booking #${booking.bookingNumber} created successfully!`,
      booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update booking details before LR generation
// @route   PUT /api/v1/bookings/:id
// @access  Private
exports.updateBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ success: false, message: "Booking not found." });
    }

    if (booking.status === "LR_GENERATED") {
      return res.status(400).json({
        success: false,
        message:
          "Cannot edit booking after LR / Bilty has already been issued.",
      });
    }

    if (booking.status === "CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "Cannot edit a cancelled booking.",
      });
    }

    const {
      loadType,
      originCity,
      destinationCity,
      items,
      charges,
      paymentMode,
      remarks,
    } = req.body;

    if (loadType !== undefined) booking.loadType = loadType;
    if (originCity !== undefined) booking.originCity = originCity;
    if (destinationCity !== undefined)
      booking.destinationCity = destinationCity;
    if (paymentMode !== undefined) booking.paymentMode = paymentMode;
    if (remarks !== undefined) booking.remarks = remarks;

    if (items && Array.isArray(items)) {
      booking.items = items;
      let totalPackages = 0;
      let totalActualWeightKg = 0;
      let totalChargedWeightKg = 0;
      items.forEach((item) => {
        totalPackages += Number(item.quantity) || 1;
        totalActualWeightKg += Number(item.actualWeightKg) || 0;
        totalChargedWeightKg += Number(item.chargedWeightKg) || 0;
      });
      booking.totalPackages = totalPackages;
      booking.totalActualWeightKg = totalActualWeightKg;
      booking.totalChargedWeightKg = totalChargedWeightKg;
    }

    if (charges) {
      booking.charges = { ...booking.charges, ...charges };
    }

    await booking.save();

    await logAudit({
      user: req.user,
      action: "UPDATE_BOOKING",
      module: "BOOKING",
      details: { bookingId: booking._id, bookingNumber: booking.bookingNumber },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Booking #${booking.bookingNumber} updated successfully.`,
      booking,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel booking
// @route   PATCH /api/v1/bookings/:id/cancel
// @access  Private
exports.cancelBooking = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Cancellation reason is required.",
      });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!booking) {
      return res
        .status(404)
        .json({ success: false, message: "Booking not found." });
    }

    if (booking.status === "LR_GENERATED") {
      return res.status(400).json({
        success: false,
        message: "Cannot cancel booking with active LR. Cancel the LR first.",
      });
    }

    booking.status = "CANCELLED";
    booking.cancellationReason = reason.trim();
    await booking.save();

    await logAudit({
      user: req.user,
      action: "CANCEL_BOOKING",
      module: "BOOKING",
      details: { bookingId: booking._id, reason },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Booking #${booking.bookingNumber} cancelled.`,
      booking,
    });
  } catch (error) {
    next(error);
  }
};
