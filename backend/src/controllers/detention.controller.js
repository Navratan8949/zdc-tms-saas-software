const DetentionRecord = require("../models/DetentionRecord");
const Invoice = require("../models/Invoice");
const TripSettlement = require("../models/TripSettlement");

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

function computeDetentionMetrics({ arrivedAt, releasedAt, freeHours = 24, ratePerDay = 1500 }) {
  const start = new Date(arrivedAt);
  const end = releasedAt ? new Date(releasedAt) : new Date();
  const totalWaitHours = Math.max(0, Math.round(((end.getTime() - start.getTime()) / (1000 * 60 * 60)) * 10) / 10);
  const free = Math.max(0, Number(freeHours) || 0);
  const chargeableHours = Math.max(0, Math.round((totalWaitHours - free) * 10) / 10);
  const chargeableDays = chargeableHours > 0 ? Math.ceil(chargeableHours / 24) : 0;
  const rate = Math.max(0, Number(ratePerDay) || 0);
  const totalAmount = Math.round(chargeableDays * rate);
  return { totalWaitHours, chargeableHours, chargeableDays, totalAmount };
}

// 1. List Detention Records + Summary
exports.getDetentionRecords = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { status, search } = req.query;
    const query = { companyId, ...buildBranchScope(req) };
    if (status && status !== "ALL") query.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ vehicleNumber: rx }, { locationCity: rx }, { notes: rx }];
    }

    const records = await DetentionRecord.find(query)
      .populate("branchId", "name branchCode")
      .populate("tripId", "tripNumber vehicleNumber originCity destinationCity")
      .populate("lrId", "lrNumber originCity destinationCity")
      .populate("partyId", "name phone")
      .populate("linkedInvoiceId", "invoiceNumber netInvoiceAmount")
      .populate("linkedSettlementId", "settlementNumber")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const summary = {
      openCount: 0,
      approvedAmount: 0,
      billedAmount: 0,
      totalAmount: 0,
    };

    const enriched = records.map((r) => {
      // If still OPEN and not released, compute live wait hours up to now
      const live =
        r.status === "OPEN" && !r.releasedAt
          ? computeDetentionMetrics({
              arrivedAt: r.arrivedAt,
              releasedAt: null,
              freeHours: r.freeHours,
              ratePerDay: r.ratePerDay,
            })
          : {
              totalWaitHours: r.totalWaitHours,
              chargeableHours: r.chargeableHours,
              chargeableDays: r.chargeableDays,
              totalAmount: r.totalAmount,
            };

      if (r.status === "OPEN") summary.openCount += 1;
      if (r.status === "APPROVED") summary.approvedAmount += live.totalAmount;
      if (r.status === "ADDED_TO_INVOICE" || r.status === "ADDED_TO_SETTLEMENT") {
        summary.billedAmount += live.totalAmount;
      }
      if (r.status !== "WAIVED") summary.totalAmount += live.totalAmount;

      return { ...r, ...live };
    });

    res.status(200).json({ success: true, summary, data: enriched });
  } catch (err) {
    next(err);
  }
};

// 2. Create Detention Record
exports.createDetentionRecord = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      branchId,
      tripId,
      lrId,
      partyId,
      vehicleNumber,
      pointType,
      locationCity,
      arrivedAt,
      releasedAt,
      freeHours = 24,
      ratePerDay = 1500,
      billingTarget = "PARTY_INVOICE",
      notes = "",
    } = req.body;

    if (!vehicleNumber || !arrivedAt) {
      return res.status(400).json({
        success: false,
        message: "Vehicle number and arrival date/time are required",
      });
    }

    const metrics = computeDetentionMetrics({ arrivedAt, releasedAt, freeHours, ratePerDay });
    const status = releasedAt ? "APPROVED" : "OPEN";

    const doc = await DetentionRecord.create({
      companyId,
      branchId: branchId || req.user?.assignedBranches?.[0] || null,
      tripId: tripId || null,
      lrId: lrId || null,
      partyId: partyId || null,
      vehicleNumber: String(vehicleNumber).trim().toUpperCase(),
      pointType: pointType || "UNLOADING_POINT",
      locationCity: String(locationCity || "").trim(),
      arrivedAt: new Date(arrivedAt),
      releasedAt: releasedAt ? new Date(releasedAt) : null,
      freeHours: Number(freeHours) || 0,
      ratePerDay: Number(ratePerDay) || 0,
      ...metrics,
      billingTarget,
      status,
      notes: String(notes || "").trim(),
      createdBy: req.user?._id || null,
    });

    res.status(201).json({
      success: true,
      message: "Detention / halting record logged",
      data: doc,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Update / Release / Approve / Waive Detention Record
exports.updateDetentionRecord = async (req, res, next) => {
  try {
    const doc = await DetentionRecord.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Detention record not found" });
    }

    const {
      releasedAt,
      freeHours,
      ratePerDay,
      status,
      pointType,
      locationCity,
      billingTarget,
      notes,
    } = req.body;

    if (releasedAt !== undefined) doc.releasedAt = releasedAt ? new Date(releasedAt) : null;
    if (freeHours !== undefined) doc.freeHours = Number(freeHours) || 0;
    if (ratePerDay !== undefined) doc.ratePerDay = Number(ratePerDay) || 0;
    if (pointType !== undefined) doc.pointType = pointType;
    if (locationCity !== undefined) doc.locationCity = String(locationCity).trim();
    if (billingTarget !== undefined) doc.billingTarget = billingTarget;
    if (notes !== undefined) doc.notes = String(notes).trim();

    const metrics = computeDetentionMetrics({
      arrivedAt: doc.arrivedAt,
      releasedAt: doc.releasedAt,
      freeHours: doc.freeHours,
      ratePerDay: doc.ratePerDay,
    });
    doc.totalWaitHours = metrics.totalWaitHours;
    doc.chargeableHours = metrics.chargeableHours;
    doc.chargeableDays = metrics.chargeableDays;
    doc.totalAmount = metrics.totalAmount;

    if (status) {
      doc.status = status;
    } else if (doc.releasedAt && doc.status === "OPEN") {
      doc.status = "APPROVED";
    }

    await doc.save();

    res.status(200).json({
      success: true,
      message: "Detention record updated",
      data: doc,
    });
  } catch (err) {
    next(err);
  }
};

// 4. Add Detention Charge directly to a Party Freight Invoice
exports.addDetentionToInvoice = async (req, res, next) => {
  try {
    const { invoiceId } = req.body;
    const doc = await DetentionRecord.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Detention record not found" });
    }
    if (doc.status === "ADDED_TO_INVOICE") {
      return res.status(400).json({ success: false, message: "Detention already added to an invoice" });
    }
    if (doc.totalAmount <= 0) {
      return res.status(400).json({ success: false, message: "Detention amount is ₹0 (within free hours)" });
    }

    const invoice = await Invoice.findOne({
      _id: invoiceId,
      companyId: req.companyId,
    });
    if (!invoice || invoice.status === "CANCELLED") {
      return res.status(404).json({ success: false, message: "Active Invoice not found" });
    }

    const addAmt = Number(doc.totalAmount);
    invoice.chargesSummary.totalHaltingCharges =
      Number(invoice.chargesSummary?.totalHaltingCharges || 0) + addAmt;
    invoice.chargesSummary.taxableAmount =
      Number(invoice.chargesSummary?.taxableAmount || 0) + addAmt;

    // Recalculate GST if Forward Charge
    let totalGst = Number(invoice.gstDetails?.totalGstAmount || 0);
    if (invoice.gstDetails?.gstType === "FORWARD_CHARGE") {
      const rate = Number(invoice.gstDetails.gstRatePercent || 5) / 100;
      totalGst = Math.round(invoice.chargesSummary.taxableAmount * rate);
      if (invoice.gstDetails.isInterState) {
        invoice.gstDetails.igstAmount = totalGst;
      } else {
        invoice.gstDetails.cgstAmount = Math.round(totalGst / 2);
        invoice.gstDetails.sgstAmount = totalGst - invoice.gstDetails.cgstAmount;
      }
      invoice.gstDetails.totalGstAmount = totalGst;
    }

    const claims = Number(invoice.chargesSummary?.claimDeductions || 0);
    invoice.netInvoiceAmount = Math.max(0, invoice.chargesSummary.taxableAmount + totalGst - claims);
    invoice.balanceDue = Math.max(
      0,
      invoice.netInvoiceAmount - Number(invoice.paidAmount || 0) - Number(invoice.tdsDeducted || 0)
    );
    invoice.notes = [
      invoice.notes,
      `Detention/Halting (${doc.vehicleNumber}, ${doc.chargeableDays}d): ₹${addAmt}`,
    ]
      .filter(Boolean)
      .join(" | ");

    await invoice.save();

    doc.status = "ADDED_TO_INVOICE";
    doc.linkedInvoiceId = invoice._id;
    await doc.save();

    res.status(200).json({
      success: true,
      message: `Added ₹${addAmt} detention to Invoice ${invoice.invoiceNumber}`,
      data: { detention: doc, invoice },
    });
  } catch (err) {
    next(err);
  }
};

// 5. Add Detention Charge directly to a Market Truck / Trip Settlement
exports.addDetentionToSettlement = async (req, res, next) => {
  try {
    const { settlementId } = req.body;
    const doc = await DetentionRecord.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: "Detention record not found" });
    }
    if (doc.status === "ADDED_TO_SETTLEMENT") {
      return res.status(400).json({ success: false, message: "Detention already added to a settlement" });
    }
    if (doc.totalAmount <= 0) {
      return res.status(400).json({ success: false, message: "Detention amount is ₹0 (within free hours)" });
    }

    const settlement = await TripSettlement.findOne({
      _id: settlementId,
      companyId: req.companyId,
    });
    if (!settlement || settlement.settlementStatus === "CANCELLED") {
      return res.status(404).json({ success: false, message: "Active Trip Settlement not found" });
    }

    const addAmt = Number(doc.totalAmount);
    settlement.otherExpenses = Number(settlement.otherExpenses || 0) + addAmt;
    settlement.totalTripExpense = Number(settlement.totalTripExpense || 0) + addAmt;

    if (settlement.settlementType === "BROKER_HIRE" && settlement.brokerDetails) {
      settlement.brokerDetails.netPayableToBroker =
        Number(settlement.brokerDetails.netPayableToBroker || 0) + addAmt;
    } else {
      settlement.netPayableToDriver =
        Number(settlement.driverAdvanceGiven || 0) - Number(settlement.totalTripExpense || 0);
    }

    settlement.remarks = [
      settlement.remarks,
      `Detention/Halting (${doc.vehicleNumber}, ${doc.chargeableDays}d): ₹${addAmt}`,
    ]
      .filter(Boolean)
      .join(" | ");

    await settlement.save();

    doc.status = "ADDED_TO_SETTLEMENT";
    doc.linkedSettlementId = settlement._id;
    await doc.save();

    res.status(200).json({
      success: true,
      message: `Added ₹${addAmt} detention to Settlement ${settlement.settlementNumber}`,
      data: { detention: doc, settlement },
    });
  } catch (err) {
    next(err);
  }
};

