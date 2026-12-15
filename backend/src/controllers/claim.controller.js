const ClaimCertificate = require("../models/ClaimCertificate");
const Trip = require("../models/Trip");
const LorryReceipt = require("../models/LorryReceipt");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");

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
    { returnDocument: "after" }
  );

  const paddedNum = String(updatedSeries.currentNumber).padStart(
    updatedSeries.paddingLength || 4,
    "0"
  );
  return `${updatedSeries.prefix}${paddedNum}${updatedSeries.suffix || ""}`;
}

// @desc    Get all claims and e-POD discrepancy certificates
// @route   GET /api/v1/claims
// @access  Private
exports.getClaims = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { branchId, status, certificateType, search, page = 1, limit = 50 } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }
    if (status && status !== "ALL") {
      query.status = status;
    }
    if (certificateType && certificateType !== "ALL") {
      query.certificateType = certificateType;
    }

    if (search && search.trim()) {
      const q = search.trim();
      const regex = new RegExp(q, "i");
      query.$or = [
        { certificateNumber: regex },
        { tripNumber: regex },
        { lrNumber: regex },
        { vehicleNumber: regex },
        { consignorName: regex },
        { consigneeName: regex },
      ];
    }

    const total = await ClaimCertificate.countDocuments(query);
    const claims = await ClaimCertificate.find(query)
      .populate("branchId", "name branchCode city")
      .populate("tripId", "tripNumber status route vehicleNumber")
      .populate("lrId", "lrNumber consignor consignee chargedWeight packages")
      .populate("createdBy", "name email")
      .populate("settledBy", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // KPI Metrics calculation
    const allBranchQuery = { companyId };
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      allBranchQuery.branchId = effectiveBranchId;
    }
    const allClaims = await ClaimCertificate.find(allBranchQuery).select(
      "status certificateType claimedAmount settledAmount totalHaltingCharges shortPackages damagedPackages"
    );

    const stats = {
      totalCertificates: allClaims.length,
      reportedPending: allClaims.filter((c) => c.status === "REPORTED" || c.status === "UNDER_REVIEW").length,
      settledClaims: allClaims.filter((c) => c.status === "SETTLED").length,
      totalClaimedValue: allClaims.reduce((sum, c) => sum + (c.claimedAmount || 0), 0),
      totalSettledValue: allClaims.reduce((sum, c) => sum + (c.settledAmount || 0), 0),
      totalHaltingBilled: allClaims.reduce((sum, c) => sum + (c.totalHaltingCharges || 0), 0),
      totalShortPackages: allClaims.reduce((sum, c) => sum + (c.shortPackages || 0), 0),
      totalDamagedPackages: allClaims.reduce((sum, c) => sum + (c.damagedPackages || 0), 0),
    };

    res.status(200).json({
      success: true,
      count: claims.length,
      total,
      stats,
      claims,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single claim certificate
// @route   GET /api/v1/claims/:id
// @access  Private
exports.getClaimById = async (req, res, next) => {
  try {
    const claim = await ClaimCertificate.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    })
      .populate("branchId", "name branchCode city address phone")
      .populate("tripId")
      .populate("lrId")
      .populate("createdBy", "name email")
      .populate("settledBy", "name email");

    if (!claim) {
      return res.status(404).json({ success: false, message: "Claim Certificate not found" });
    }

    res.status(200).json({
      success: true,
      claim,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create new Claim / Shortage / Damage / Halting Certificate
// @route   POST /api/v1/claims
// @access  Private
exports.createClaim = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      branchId,
      tripId,
      lrId,
      certificateType = "SHORTAGE",
      bookedPackages = 0,
      receivedPackages = 0,
      shortPackages = 0,
      damagedPackages = 0,
      damageSeverity = "NONE",
      discrepancyDescription = "",
      claimedAmount = 0,
      settledAmount = 0,
      liabilityAssignedTo = "TRANSPORTER",
      reportingDate,
      releaseDate,
      freeHoursAllowed = 24,
      haltingRatePerDay = 1500,
      receiverName = "",
      receiverDesignation = "",
      receiverStampUrl = "",
      receiverSignatureUrl = "",
      cargoPhotos = [],
      remarks = "",
    } = req.body;

    if (!tripId || !lrId) {
      return res.status(400).json({
        success: false,
        message: "Trip ID and LR ID are required to generate a Claim / e-POD certificate.",
      });
    }

    const trip = await Trip.findOne({ _id: tripId, companyId });
    if (!trip) {
      return res.status(404).json({ success: false, message: "Trip not found" });
    }

    const lr = await LorryReceipt.findOne({ _id: lrId, companyId });
    if (!lr) {
      return res.status(404).json({ success: false, message: "Lorry Receipt not found" });
    }

    const effectiveBranchId = branchId || trip.branchId || lr.branchId;
    const certificateNumber = await getNextClaimNumber(companyId, effectiveBranchId);

    // Calculate Halting Demurrage if dates provided
    let totalHaltingHours = 0;
    let haltingDaysBilled = 0;
    let totalHaltingCharges = 0;

    if (reportingDate && releaseDate) {
      const rep = new Date(reportingDate);
      const rel = new Date(releaseDate);
      if (rel > rep) {
        const diffHrs = Math.max(0, (rel.getTime() - rep.getTime()) / (1000 * 3600));
        totalHaltingHours = Math.round(diffHrs * 10) / 10;
        const extraHours = Math.max(0, totalHaltingHours - Number(freeHoursAllowed));
        if (extraHours > 0) {
          haltingDaysBilled = Math.ceil(extraHours / 24);
          totalHaltingCharges = haltingDaysBilled * Number(haltingRatePerDay);
        }
      }
    }

    const claim = await ClaimCertificate.create({
      companyId,
      branchId: effectiveBranchId,
      certificateNumber,
      certificateType,
      tripId,
      lrId,
      bookingId: lr.bookingId || null,
      tripNumber: trip.tripNumber,
      lrNumber: lr.lrNumber,
      consignorName: lr.consignor?.name || "",
      consigneeName: lr.consignee?.name || "",
      consigneePhone: lr.consignee?.phone || "",
      vehicleNumber: trip.vehicleNumber || "",
      driverName: trip.driverName || "",
      driverPhone: trip.driverPhone || "",
      transporterBrokerName: trip.hiredVehicleDetails?.brokerName || "",
      originCity: trip.originBranchId?.city || "Jaipur",
      destinationCity: trip.destinationCity || "",
      bookedPackages: Number(bookedPackages) || lr.packages || 0,
      receivedPackages: Number(receivedPackages) || 0,
      shortPackages: Number(shortPackages) || 0,
      damagedPackages: Number(damagedPackages) || 0,
      damageSeverity,
      discrepancyDescription,
      claimedAmount: Number(claimedAmount) || 0,
      settledAmount: Number(settledAmount) || 0,
      liabilityAssignedTo,
      reportingDate: reportingDate ? new Date(reportingDate) : null,
      releaseDate: releaseDate ? new Date(releaseDate) : null,
      freeHoursAllowed: Number(freeHoursAllowed),
      totalHaltingHours,
      haltingDaysBilled,
      haltingRatePerDay: Number(haltingRatePerDay),
      totalHaltingCharges,
      receiverName,
      receiverDesignation,
      receiverStampUrl,
      receiverSignatureUrl,
      cargoPhotos,
      remarks,
      status: "REPORTED",
      createdBy: req.user._id,
    });

    // Link back to LR and Trip
    lr.pod.claimCertificateId = claim._id;
    if (totalHaltingCharges > 0) {
      lr.pod.haltingCharges = totalHaltingCharges;
      lr.pod.haltingHours = totalHaltingHours;
      lr.pod.haltingDays = haltingDaysBilled;
    }
    await lr.save();

    if (!trip.deliveryAcknowledgment.claimCertificateIds) {
      trip.deliveryAcknowledgment.claimCertificateIds = [];
    }
    trip.deliveryAcknowledgment.claimCertificateIds.push(claim._id);
    if (totalHaltingCharges > 0) {
      trip.deliveryAcknowledgment.haltingAmount = (trip.deliveryAcknowledgment.haltingAmount || 0) + totalHaltingCharges;
      trip.deliveryAcknowledgment.haltingDays = (trip.deliveryAcknowledgment.haltingDays || 0) + haltingDaysBilled;
      trip.deliveryAcknowledgment.haltingHours = (trip.deliveryAcknowledgment.haltingHours || 0) + totalHaltingHours;
    }
    await trip.save();

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "CLAIM_CERTIFICATE_ISSUED",
      module: "CLAIMS_MANAGEMENT",
      details: `Generated Certificate #${certificateNumber} (${certificateType}) for Trip #${trip.tripNumber}, LR #${lr.lrNumber}. Short Pkgs: ${shortPackages}, Damaged: ${damagedPackages}, Halting Charges: ₹${totalHaltingCharges}`,
      ip: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Claim Certificate #${certificateNumber} created successfully!`,
      claim,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Settle claim amount or resolve discrepancy
// @route   PUT /api/v1/claims/:id/settle
// @access  Private
exports.settleClaim = async (req, res, next) => {
  try {
    const { settledAmount, settlementNotes, liabilityAssignedTo, status = "SETTLED" } = req.body;

    const claim = await ClaimCertificate.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!claim) {
      return res.status(404).json({ success: false, message: "Claim Certificate not found" });
    }

    claim.status = status;
    if (settledAmount !== undefined) claim.settledAmount = Number(settledAmount);
    if (settlementNotes) claim.settlementNotes = settlementNotes;
    if (liabilityAssignedTo) claim.liabilityAssignedTo = liabilityAssignedTo;
    claim.settledAt = new Date();
    claim.settledBy = req.user._id;

    await claim.save();

    await logAudit({
      companyId: req.companyId,
      userId: req.user._id,
      action: "CLAIM_SETTLED",
      module: "CLAIMS_MANAGEMENT",
      details: `Settled Certificate #${claim.certificateNumber} for ₹${claim.settledAmount}. Liability: ${claim.liabilityAssignedTo}. Status: ${status}`,
      ip: req.ip,
    });

    res.status(200).json({
      success: true,
      message: `Claim Certificate #${claim.certificateNumber} updated to ${status}!`,
      claim,
    });
  } catch (err) {
    next(err);
  }
};
