const LorryReceipt = require("../models/LorryReceipt");
const Booking = require("../models/Booking");
const Branch = require("../models/Branch");
const Party = require("../models/Party");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");

// Helper to generate atomic LR numbering
async function getNextLRNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "LR",
  });

  if (!series) {
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/LR/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "LR",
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

// @desc    Get all Lorry Receipts (LRs)
// @route   GET /api/v1/lrs
// @access  Private
exports.getLorryReceipts = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { branchId, status, paymentMode, search, startDate, endDate } =
      req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL")
      query.branchId = effectiveBranchId;
    if (status && status !== "ALL") query.status = status;
    if (paymentMode && paymentMode !== "ALL") query.paymentMode = paymentMode;

    if (startDate || endDate) {
      query.lrDate = {};
      if (startDate) query.lrDate.$gte = new Date(startDate);
      if (endDate) query.lrDate.$lte = new Date(endDate);
    }

    if (search) {
      query.$or = [
        { lrNumber: { $regex: search, $options: "i" } },
        { bookingNumber: { $regex: search, $options: "i" } },
        { eWayBillNumber: { $regex: search, $options: "i" } },
        { "consignor.name": { $regex: search, $options: "i" } },
        { "consignee.name": { $regex: search, $options: "i" } },
        { originCity: { $regex: search, $options: "i" } },
        { destinationCity: { $regex: search, $options: "i" } },
      ];
    }

    const lrs = await LorryReceipt.find(query)
      .populate("branchId", "name branchCode phone")
      .populate("createdBy", "fullName")
      .sort({ lrDate: -1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: lrs.length,
      lrs,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single LR by ID (Includes full company branding for print layout)
// @route   GET /api/v1/lrs/:id
// @access  Private
exports.getLRById = async (req, res, next) => {
  try {
    const lr = await LorryReceipt.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    })
      .populate(
        "companyId",
        "name legalName logo phone email gstin pan address bankDetails settings",
      )
      .populate("branchId", "name branchCode phone email address gstin")
      .populate("createdBy", "fullName role");

    if (!lr) {
      return res
        .status(404)
        .json({ success: false, message: "Lorry Receipt not found." });
    }

    res.status(200).json({
      success: true,
      lr,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Lorry Receipt (Direct or from Booking)
// @route   POST /api/v1/lrs
// @access  Private
exports.createLR = async (req, res, next) => {
  try {
    const {
      bookingId,
      branchId,
      loadType,
      originCity,
      destinationCity,
      deliveryAddress,
      consignor,
      consignee,
      billingParty,
      eWayBillNumber,
      consignorInvoiceNumber,
      declaredValue,
      cargoDetails,
      freightBreakup,
      paymentMode,
      riskType,
    } = req.body;

    let effectiveBranchId = branchId;
    let effectiveOriginCity = originCity;
    let effectiveDestCity = destinationCity;
    let effectiveConsignor = consignor;
    let effectiveConsignee = consignee;
    let effectiveCargo = cargoDetails;
    let effectiveFreight = freightBreakup;
    let effectivePaymentMode = paymentMode;
    let bookingNumber = "";

    // If converting from an existing booking
    let linkedBooking = null;
    if (bookingId) {
      linkedBooking = await Booking.findOne({
        _id: bookingId,
        companyId: req.companyId,
      });

      if (!linkedBooking) {
        return res
          .status(404)
          .json({ success: false, message: "Referenced Booking not found." });
      }

      if (linkedBooking.status === "LR_GENERATED") {
        return res.status(400).json({
          success: false,
          message: `LR already issued for this booking (LR #${linkedBooking.lrNumber}).`,
        });
      }

      effectiveBranchId = linkedBooking.branchId;
      effectiveOriginCity = linkedBooking.originCity;
      effectiveDestCity = linkedBooking.destinationCity;
      effectiveConsignor = linkedBooking.consignor;
      effectiveConsignee = linkedBooking.consignee;
      bookingNumber = linkedBooking.bookingNumber;
      effectivePaymentMode = paymentMode || linkedBooking.paymentMode;

      if (!effectiveCargo || effectiveCargo.length === 0) {
        effectiveCargo = linkedBooking.items.map((it) => ({
          description: it.commodityName,
          packagingType: it.packagingType,
          quantity: it.quantity,
          actualWeightKg: it.actualWeightKg,
          chargedWeightKg: it.chargedWeightKg,
        }));
      }

      if (!effectiveFreight) {
        effectiveFreight = linkedBooking.charges;
      }
    }

    if (!effectiveBranchId) {
      effectiveBranchId =
        req.branchIds && req.branchIds.length > 0 ? req.branchIds[0] : null;
    }

    if (!effectiveBranchId) {
      return res
        .status(400)
        .json({ success: false, message: "Branch must be specified." });
    }

    const lrBranch = await Branch.findOne({
      _id: effectiveBranchId,
      companyId: req.companyId,
    });
    if (!lrBranch) {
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
          message: "You are not assigned to this LR branch.",
        });
    }

    if (!effectiveConsignor?.name || !effectiveConsignee?.name) {
      return res.status(400).json({
        success: false,
        message:
          "Consignor (Shipper) and Consignee (Receiver) details are required.",
      });
    }

    // Totals
    const cargoArr = Array.isArray(effectiveCargo) ? effectiveCargo : [];
    let totalPackages = 0;
    let totalActualWeightKg = 0;
    let totalChargedWeightKg = 0;
    cargoArr.forEach((c) => {
      totalPackages += Number(c.quantity) || 1;
      totalActualWeightKg += Number(c.actualWeightKg) || 0;
      totalChargedWeightKg += Number(c.chargedWeightKg) || 0;
    });

    // Atomic LR sequence
    const lrNumber = await getNextLRNumber(req.companyId, effectiveBranchId);

    const lr = await LorryReceipt.create({
      companyId: req.companyId,
      branchId: effectiveBranchId,
      lrNumber,
      lrDate: new Date(),
      bookingId: linkedBooking ? linkedBooking._id : null,
      bookingNumber,
      loadType: loadType || (linkedBooking ? linkedBooking.loadType : "PTL"),
      originCity: effectiveOriginCity,
      destinationCity: effectiveDestCity,
      deliveryAddress:
        deliveryAddress || effectiveConsignee.address?.street || "",
      consignor: effectiveConsignor,
      consignee: effectiveConsignee,
      billingParty: billingParty || {},
      eWayBillNumber: eWayBillNumber ? eWayBillNumber.trim() : "",
      consignorInvoiceNumber: consignorInvoiceNumber || "",
      declaredValue: Number(declaredValue) || 0,
      cargoDetails: cargoArr,
      totalPackages,
      totalActualWeightKg,
      totalChargedWeightKg,
      freightBreakup: effectiveFreight || {},
      paymentMode: effectivePaymentMode || "TBB",
      riskType: riskType || "OWNERS_RISK",
      status: "GENERATED",
      createdBy: req.user._id,
    });

    // If converted from booking, link and mark booking status
    if (linkedBooking) {
      linkedBooking.status = "LR_GENERATED";
      linkedBooking.lrId = lr._id;
      linkedBooking.lrNumber = lr.lrNumber;
      await linkedBooking.save();
    }

    await logAudit({
      user: req.user,
      action: "GENERATE_LR",
      module: "LR",
      details: {
        lrId: lr._id,
        lrNumber: lr.lrNumber,
        bookingId,
        paymentMode: lr.paymentMode,
        netTotal: lr.freightBreakup?.netTotal,
      },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Lorry Receipt #${lr.lrNumber} generated successfully!`,
      lr,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update LR details
// @route   PUT /api/v1/lrs/:id
// @access  Private
exports.updateLR = async (req, res, next) => {
  try {
    const {
      eWayBillNumber,
      eWayBillExpiry,
      consignorInvoiceNumber,
      declaredValue,
      deliveryAddress,
      riskType,
    } = req.body;

    const lr = await LorryReceipt.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!lr) {
      return res
        .status(404)
        .json({ success: false, message: "Lorry Receipt not found." });
    }

    if (["DELIVERED", "CANCELLED"].includes(lr.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot edit LR in status: ${lr.status}`,
      });
    }

    if (eWayBillNumber !== undefined) lr.eWayBillNumber = eWayBillNumber.trim();
    if (eWayBillExpiry !== undefined) lr.eWayBillExpiry = eWayBillExpiry;
    if (consignorInvoiceNumber !== undefined)
      lr.consignorInvoiceNumber = consignorInvoiceNumber;
    if (declaredValue !== undefined) lr.declaredValue = Number(declaredValue);
    if (deliveryAddress !== undefined) lr.deliveryAddress = deliveryAddress;
    if (riskType !== undefined) lr.riskType = riskType;

    await lr.save();

    await logAudit({
      user: req.user,
      action: "UPDATE_LR",
      module: "LR",
      details: { lrId: lr._id, lrNumber: lr.lrNumber },
      req,
    });

    res.status(200).json({
      success: true,
      message: `LR #${lr.lrNumber} updated successfully.`,
      lr,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel Lorry Receipt
// @route   PATCH /api/v1/lrs/:id/cancel
// @access  Private
exports.cancelLR = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Cancellation reason is required.",
      });
    }

    const lr = await LorryReceipt.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!lr) {
      return res
        .status(404)
        .json({ success: false, message: "Lorry Receipt not found." });
    }

    if (lr.status !== "GENERATED") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel LR with status '${lr.status}'. Only GENERATED LRs can be cancelled.`,
      });
    }

    if (lr.tripId) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Cannot cancel an LR already loaded into a trip.",
        });
    }

    lr.status = "CANCELLED";
    lr.cancellationReason = reason.trim();
    await lr.save();

    // Reset linked booking back to CONFIRMED so it can be re-issued
    if (lr.bookingId) {
      await Booking.findOneAndUpdate(
        { _id: lr.bookingId, companyId: req.companyId },
        { status: "CONFIRMED", lrId: null, lrNumber: "" },
      );
    }

    await logAudit({
      user: req.user,
      action: "CANCEL_LR",
      module: "LR",
      details: { lrId: lr._id, lrNumber: lr.lrNumber, reason },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Lorry Receipt #${lr.lrNumber} cancelled successfully.`,
      lr,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record Print of LR
// @route   POST /api/v1/lrs/:id/print
// @access  Private
exports.recordPrint = async (req, res, next) => {
  try {
    const lr = await LorryReceipt.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      { $inc: { printCount: 1 } },
      { returnDocument: "after" },
    );

    res.status(200).json({
      success: true,
      printCount: lr?.printCount || 1,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Scanned Barcode / QR Code for Carton Tracking
// @route   POST /api/v1/lrs/verify-barcode
// @access  Private
exports.verifyBarcode = async (req, res, next) => {
  try {
    const { barcode } = req.body;
    if (!barcode || typeof barcode !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Valid barcode string is required" });
    }

    const trimmed = barcode.trim();
    let lrNumber = trimmed;
    let packageNumber = 1;

    // Support JSON QR payload or string barcode e.g. "JPR-LR000426-27-P01" or "JPR/LR000426-27-01"
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed.lr) lrNumber = parsed.lr;
        if (parsed.pkg) packageNumber = Number(parsed.pkg);
      } catch (e) {}
    } else {
      const match = trimmed.match(/^(.*?)[-_/](?:P|PKG)?(\d{1,4})$/i);
      if (match) {
        lrNumber = match[1];
        packageNumber = parseInt(match[2], 10);
      }
    }

    // Find LR in active company (case insensitive)
    const lr = await LorryReceipt.findOne({
      companyId: req.companyId,
      $or: [
        {
          lrNumber: new RegExp(
            "^" + lrNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$",
            "i",
          ),
        },
        {
          lrNumber: new RegExp(
            "^" + trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$",
            "i",
          ),
        },
      ],
    }).populate(
      "tripId",
      "tripNumber vehicleNumber status driver originBranchId destinationCity",
    );

    if (!lr) {
      return res.status(404).json({
        success: false,
        message: `LR #${lrNumber} not found in active company records.`,
      });
    }

    const totalPkgs = lr.totalPackages || 1;
    const isValidPkg = packageNumber >= 1 && packageNumber <= totalPkgs;

    res.status(200).json({
      success: true,
      message: `Carton ${packageNumber} of ${totalPkgs} verified successfully!`,
      verification: {
        rawBarcode: trimmed,
        lrId: lr._id,
        lrNumber: lr.lrNumber,
        lrDate: lr.lrDate,
        packageNumber,
        totalPackages: totalPkgs,
        isValidPackageNumber: isValidPkg,
        originCity: lr.originCity,
        destinationCity: lr.destinationCity,
        consignorName: lr.consignor?.name || "Shipper",
        consigneeName: lr.consignee?.name || "Receiver",
        consigneePhone: lr.consignee?.phone || "",
        consigneeAddress: lr.consignee?.address
          ? [
              lr.consignee.address.street,
              lr.consignee.address.city,
              lr.consignee.address.state,
            ]
              .filter(Boolean)
              .join(", ")
          : lr.deliveryAddress || "",
        weightKg: lr.totalChargedWeightKg || 0,
        paymentMode: lr.paymentMode,
        status: lr.status,
        commodity: lr.cargoDetails?.[0]?.description || "Goods / Parcel",
        packagingType: lr.cargoDetails?.[0]?.packagingType || "BOXES",
        eWayBillNumber: lr.eWayBillNumber || "",
        tripNumber: lr.tripNumber || lr.tripId?.tripNumber || null,
        vehicleNumber: lr.vehicleNumber || lr.tripId?.vehicleNumber || null,
        tripStatus: lr.tripId?.status || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Physical POD Courier & Hard-Copy Register for delivered LRs
// @route   GET /api/v1/lrs/pod-courier-register
// @access  Private
exports.getPodCourierRegister = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { physicalPodStatus, search } = req.query;

    const query = {
      companyId,
      $or: [{ status: "DELIVERED" }, { "pod.deliveredAt": { $ne: null } }],
    };

    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), "i");
      query.$and = [
        {
          $or: [
            { lrNumber: rx },
            { "consignor.name": rx },
            { "consignee.name": rx },
            { "pod.physicalPod.awbNumber": rx },
            { "pod.physicalPod.courierName": rx },
          ],
        },
      ];
    }

    const lrs = await LorryReceipt.find(query)
      .select(
        "lrNumber trackingId lrDate originCity destinationCity paymentMode consignor.name consignee.name tripNumber vehicleNumber pod.deliveredAt pod.receivedBy pod.podPhotoUrl pod.physicalPod invoiceId",
      )
      .sort({ "pod.deliveredAt": -1, updatedAt: -1 })
      .limit(200)
      .lean();

    const stats = {
      totalDelivered: lrs.length,
      pendingFromDriver: 0,
      receivedAtHub: 0,
      courierDispatched: 0,
      acknowledgedByClient: 0,
    };

    const enriched = lrs.map((lr) => {
      const phys = lr.pod?.physicalPod || {};
      const st = phys.status || "PENDING_FROM_DRIVER";
      if (st === "PENDING_FROM_DRIVER") stats.pendingFromDriver++;
      else if (st === "RECEIVED_AT_HUB") stats.receivedAtHub++;
      else if (st === "COURIER_DISPATCHED") stats.courierDispatched++;
      else if (st === "ACKNOWLEDGED_BY_CLIENT") stats.acknowledgedByClient++;
      return {
        ...lr,
        physicalPodStatus: st,
      };
    });

    const filtered =
      physicalPodStatus && physicalPodStatus !== "ALL"
        ? enriched.filter((r) => r.physicalPodStatus === physicalPodStatus)
        : enriched;

    res.json({ success: true, lrs: filtered, stats });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Physical POD Courier / Hard-Copy status for an LR
// @route   PATCH /api/v1/lrs/:id/physical-pod
// @access  Private
exports.updatePhysicalPod = async (req, res, next) => {
  try {
    const lr = await LorryReceipt.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!lr) {
      return res
        .status(404)
        .json({ success: false, message: "LR / Bilty not found." });
    }

    const {
      status,
      courierName,
      awbNumber,
      dispatchedAt,
      acknowledgedAt,
      acknowledgedBy,
      remarks,
    } = req.body;

    if (!lr.pod) lr.pod = {};
    const prev = lr.pod.physicalPod || {};
    const nextStatus = status || prev.status || "PENDING_FROM_DRIVER";
    const now = new Date();

    lr.pod.physicalPod = {
      status: nextStatus,
      hubReceivedAt:
        nextStatus === "RECEIVED_AT_HUB" && !prev.hubReceivedAt
          ? now
          : prev.hubReceivedAt || null,
      courierName:
        courierName !== undefined ? courierName : prev.courierName || "",
      awbNumber:
        awbNumber !== undefined
          ? String(awbNumber).toUpperCase()
          : prev.awbNumber || "",
      dispatchedAt: dispatchedAt
        ? new Date(dispatchedAt)
        : nextStatus === "COURIER_DISPATCHED" && !prev.dispatchedAt
          ? now
          : prev.dispatchedAt || null,
      acknowledgedAt: acknowledgedAt
        ? new Date(acknowledgedAt)
        : nextStatus === "ACKNOWLEDGED_BY_CLIENT" && !prev.acknowledgedAt
          ? now
          : prev.acknowledgedAt || null,
      acknowledgedBy:
        acknowledgedBy !== undefined
          ? acknowledgedBy
          : prev.acknowledgedBy || "",
      remarks: remarks !== undefined ? remarks : prev.remarks || "",
    };

    await lr.save();

    await logAudit({
      user: req.user,
      action: "UPDATE_PHYSICAL_POD",
      module: "LR",
      details: {
        lrNumber: lr.lrNumber,
        physicalPodStatus: nextStatus,
        awbNumber: lr.pod.physicalPod.awbNumber,
      },
      req,
    });

    res.json({ success: true, lr });
  } catch (error) {
    next(error);
  }
};

// @desc    Get PTL / Godown Stock Register (LRs waiting in branch godowns for dispatch)
// @route   GET /api/v1/lrs/godown-stock
// @access  Private
exports.getGodownStock = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { branchId, loadType, search } = req.query;

    const query = {
      companyId,
      status: { $in: ["GENERATED", "ARRIVED"] },
    };
    if (branchId && branchId !== "ALL") query.branchId = branchId;
    if (loadType && loadType !== "ALL") query.loadType = loadType;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), "i");
      query.$or = [
        { lrNumber: rx },
        { originCity: rx },
        { destinationCity: rx },
        { "consignor.name": rx },
        { "consignee.name": rx },
        { godownBay: rx },
      ];
    }

    const lrs = await LorryReceipt.find(query)
      .populate("branchId", "name branchCode city")
      .select(
        "lrNumber trackingId lrDate branchId originCity destinationCity loadType status totalPackages totalChargedWeightKg consignor.name consignee.name paymentMode godownBay godownNotes cargoDetails",
      )
      .sort({ lrDate: 1 })
      .limit(300)
      .lean();

    const now = new Date();
    let totalGodownPackages = 0;
    let totalGodownWeightKg = 0;
    let agingOver48Hours = 0;
    const byBranchMap = {};

    const enriched = lrs.map((lr) => {
      const pkgs = Number(lr.totalPackages || 0);
      const wt = Number(lr.totalChargedWeightKg || 0);
      const ageHours = Math.floor(
        (now - new Date(lr.lrDate || lr.createdAt)) / (1000 * 60 * 60),
      );
      totalGodownPackages += pkgs;
      totalGodownWeightKg += wt;
      if (ageHours >= 48) agingOver48Hours++;

      const bId = lr.branchId?._id?.toString() || "UNASSIGNED";
      const bName = lr.branchId?.name || "Head Office";
      const bCode = lr.branchId?.branchCode || "HO";
      if (!byBranchMap[bId]) {
        byBranchMap[bId] = {
          branchId: bId,
          branchName: bName,
          branchCode: bCode,
          lrCount: 0,
          packages: 0,
          weightKg: 0,
        };
      }
      byBranchMap[bId].lrCount++;
      byBranchMap[bId].packages += pkgs;
      byBranchMap[bId].weightKg += wt;

      return { ...lr, ageHours };
    });

    res.json({
      success: true,
      lrs: enriched,
      stats: {
        totalPendingLrs: enriched.length,
        totalGodownPackages,
        totalGodownWeightKg,
        agingOver48Hours,
      },
      byBranch: Object.values(byBranchMap),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Godown Bay / Rack & Hold Notes on an LR
// @route   PATCH /api/v1/lrs/:id/godown-bay
// @access  Private
exports.updateGodownBay = async (req, res, next) => {
  try {
    const lr = await LorryReceipt.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!lr) {
      return res
        .status(404)
        .json({ success: false, message: "LR / Bilty not found." });
    }
    if (req.body.godownBay !== undefined)
      lr.godownBay = String(req.body.godownBay).trim();
    if (req.body.godownNotes !== undefined)
      lr.godownNotes = String(req.body.godownNotes).trim();
    await lr.save();
    res.json({ success: true, lr });
  } catch (error) {
    next(error);
  }
};
