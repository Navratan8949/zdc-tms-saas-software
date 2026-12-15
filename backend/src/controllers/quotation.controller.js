const Quotation = require("../models/Quotation");
const RateContract = require("../models/RateContract");
const NumberingSeries = require("../models/NumberingSeries");
const Branch = require("../models/Branch");
const Company = require("../models/Company");
const Party = require("../models/Party");

// Helper to generate atomic sequential Quotation numbers
async function getNextQuotationNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "QUOTATION",
  });

  if (!series) {
    let branchCode = "HQ";
    if (branchId) {
      const branch = await Branch.findById(branchId);
      if (branch?.branchCode) branchCode = branch.branchCode;
    }
    const prefix = `${branchCode}/QUO/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "QUOTATION",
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

// @desc    Get all quotations with filters & KPI metrics
// @route   GET /api/v1/quotations
// @access  Private
exports.getQuotations = async (req, res, next) => {
  try {
    const { status, isTender, search, branchId, startDate, endDate } = req.query;
    const companyId = req.user.companyId;

    const query = { companyId };

    if (branchId) {
      query.branchId = branchId;
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (isTender === "true") {
      query.isTender = true;
    } else if (isTender === "false") {
      query.isTender = false;
    }

    if (search) {
      const clean = search.trim();
      query.$or = [
        { quotationNumber: { $regex: clean, $options: "i" } },
        { "customerDetails.customerName": { $regex: clean, $options: "i" } },
        { "customerDetails.phone": { $regex: clean, $options: "i" } },
        { "customerDetails.gstin": { $regex: clean, $options: "i" } },
        { "tenderDetails.tenderRefNumber": { $regex: clean, $options: "i" } },
      ];
    }

    if (startDate || endDate) {
      query.quotationDate = {};
      if (startDate) query.quotationDate.$gte = new Date(startDate);
      if (endDate) query.quotationDate.$lte = new Date(endDate);
    }

    const quotations = await Quotation.find(query)
      .populate("branchId", "name branchCode city")
      .populate("customerDetails.partyId", "name phone gstin email")
      .populate("convertedToContractId", "contractNumber contractName status")
      .populate("createdBy", "fullName name email")
      .sort({ quotationDate: -1, createdAt: -1 })
      .lean();

    // Summary KPIs across company quotations
    const allCompanyQuotations = await Quotation.find({ companyId }).select("status isTender validUntil rateItems").lean();
    let totalBidsCount = allCompanyQuotations.length;
    let activeProposals = 0;
    let acceptedCount = 0;
    let rejectedCount = 0;
    let tenderBidsCount = 0;

    const now = new Date();
    allCompanyQuotations.forEach((q) => {
      if (q.isTender) tenderBidsCount += 1;
      if (["DRAFT", "SENT_TO_CLIENT"].includes(q.status)) {
        if (new Date(q.validUntil) >= now) activeProposals += 1;
      }
      if (["APPROVED_ACCEPTED", "CONVERTED"].includes(q.status)) {
        acceptedCount += 1;
      }
      if (q.status === "REJECTED") {
        rejectedCount += 1;
      }
    });

    const finalizedCount = acceptedCount + rejectedCount;
    const winRatePercent = finalizedCount > 0 ? Math.round((acceptedCount / finalizedCount) * 100) : 0;

    res.status(200).json({
      success: true,
      count: quotations.length,
      kpis: {
        totalBidsCount,
        activeProposals,
        acceptedCount,
        tenderBidsCount,
        winRatePercent,
      },
      data: quotations,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single quotation by ID
// @route   GET /api/v1/quotations/:id
// @access  Private
exports.getQuotationById = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    })
      .populate("branchId", "name branchCode city address phone")
      .populate("companyId", "name legalName email phone address logo bankDetails gstin pan")
      .populate("customerDetails.partyId", "name phone email gstin address")
      .populate("convertedToContractId", "contractNumber contractName status")
      .populate("createdBy", "fullName name email")
      .populate("approvedBy", "fullName name email");

    if (!quotation) {
      return res.status(404).json({ success: false, message: "Freight quotation not found." });
    }

    res.status(200).json({
      success: true,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new freight quotation / tender proposal
// @route   POST /api/v1/quotations
// @access  Private
exports.createQuotation = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const branchId = req.body.branchId || req.user.branchId || null;

    const {
      customerDetails,
      rateItems,
      commercialTerms,
      isTender,
      tenderDetails,
      validUntil,
      quotationDate,
    } = req.body;

    if (!customerDetails || !customerDetails.customerName) {
      return res.status(400).json({
        success: false,
        message: "Customer name is mandatory to issue a freight quotation.",
      });
    }

    if (!Array.isArray(rateItems) || rateItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please include at least 1 route corridor / lane rate item in the quotation.",
      });
    }

    // Auto-generate atomic sequential Quotation #
    const quotationNumber = await getNextQuotationNumber(companyId, branchId);

    // Compute validity date
    let validDate = validUntil ? new Date(validUntil) : null;
    if (!validDate || isNaN(validDate.getTime())) {
      const days = Number(commercialTerms?.validityDays) || 30;
      validDate = new Date();
      validDate.setDate(validDate.getDate() + days);
    }

    const quotation = await Quotation.create({
      companyId,
      branchId,
      quotationNumber,
      quotationDate: quotationDate ? new Date(quotationDate) : new Date(),
      validUntil: validDate,
      isTender: Boolean(isTender),
      tenderDetails: tenderDetails || {},
      customerDetails,
      rateItems,
      commercialTerms: commercialTerms || {},
      status: req.body.status || "DRAFT",
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: `Quotation #${quotation.quotationNumber} generated successfully!`,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update quotation details
// @route   PUT /api/v1/quotations/:id
// @access  Private
exports.updateQuotation = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!quotation) {
      return res.status(404).json({ success: false, message: "Quotation not found." });
    }

    if (quotation.status === "CONVERTED") {
      return res.status(400).json({
        success: false,
        message: "Cannot modify a quotation that has already been converted into an active Rate Contract.",
      });
    }

    const updatable = [
      "customerDetails",
      "rateItems",
      "commercialTerms",
      "isTender",
      "tenderDetails",
      "validUntil",
      "quotationDate",
      "status",
    ];

    updatable.forEach((field) => {
      if (req.body[field] !== undefined) {
        quotation[field] = req.body[field];
      }
    });

    quotation.revisionNumber = (quotation.revisionNumber || 0) + 1;
    await quotation.save();

    res.status(200).json({
      success: true,
      message: `Quotation #${quotation.quotationNumber} updated successfully (Rev ${quotation.revisionNumber}).`,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change quotation status (Send to client, Approve, Reject)
// @route   PATCH /api/v1/quotations/:id/status
// @access  Private
exports.updateQuotationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const allowed = ["DRAFT", "SENT_TO_CLIENT", "APPROVED_ACCEPTED", "REJECTED", "EXPIRED"];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status '${status}'. Must be one of: ${allowed.join(", ")}`,
      });
    }

    const quotation = await Quotation.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!quotation) {
      return res.status(404).json({ success: false, message: "Quotation not found." });
    }

    quotation.status = status;
    if (status === "APPROVED_ACCEPTED") {
      quotation.approvedAt = new Date();
      quotation.approvedBy = req.user._id;
    }

    await quotation.save();

    res.status(200).json({
      success: true,
      message: `Quotation status updated to '${status}'.`,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    One-Click Convert Accepted Quotation to Active Rate Contract
// @route   POST /api/v1/quotations/:id/convert-to-contract
// @access  Private
exports.convertToRateContract = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const quotation = await Quotation.findOne({
      _id: req.params.id,
      companyId,
    });

    if (!quotation) {
      return res.status(404).json({ success: false, message: "Quotation not found." });
    }

    if (quotation.convertedToContractId) {
      return res.status(400).json({
        success: false,
        message: "This quotation has already been converted into an active Rate Contract.",
      });
    }

    // Resolve or find customer Party
    let customerId = quotation.customerDetails?.partyId;
    if (!customerId) {
      let existingParty = await Party.findOne({
        companyId,
        $or: [
          { name: { $regex: quotation.customerDetails.customerName.trim(), $options: "i" } },
          ...(quotation.customerDetails.phone ? [{ phone: quotation.customerDetails.phone.trim() }] : []),
          ...(quotation.customerDetails.gstin ? [{ gstin: quotation.customerDetails.gstin.trim().toUpperCase() }] : []),
        ],
      });

      if (!existingParty) {
        existingParty = await Party.create({
          companyId,
          partyType: "BILLING_PARTY",
          name: quotation.customerDetails.customerName.trim(),
          contactPerson: quotation.customerDetails.contactPerson || "",
          phone: quotation.customerDetails.phone || "9999999999",
          email: quotation.customerDetails.email || "",
          gstin: quotation.customerDetails.gstin || "",
          address: quotation.customerDetails.address || "",
        });
      }
      customerId = existingParty._id;
    }

    // Map quotation rate items to RateContract rate lines
    const rates = quotation.rateItems.map((item) => {
      let rateBasis = "PER_KG";
      if (item.billingBasis === "PER_TON") rateBasis = "PER_TON";
      else if (item.billingBasis === "PER_TRIP_FTL") rateBasis = "FTL_FIXED";
      else if (item.billingBasis === "PER_PACKAGE") rateBasis = "PER_PACKAGE";
      else if (item.billingBasis === "PER_QUINTAL") rateBasis = "PER_QUINTAL";

      return {
        originCity: item.originCity,
        destinationCity: item.destinationCity,
        commodityName: item.commodityName || "General Goods",
        rateBasis,
        baseRate: item.baseRate,
        transitDaysSla: item.transitDaysSla || 2,
        hamaliPerPkg: item.hamaliCharges || 0,
        doorDeliveryFixed: item.doorDeliveryCharges || 0,
      };
    });

    // Generate Contract Number
    const count = await RateContract.countDocuments({ companyId });
    const contractNumber = `RC-${String(count + 1).padStart(4, "0")}`;

    const newContract = await RateContract.create({
      companyId,
      branchId: quotation.branchId,
      contractNumber,
      contractTitle: `Contract - ${quotation.customerDetails.customerName} (from ${quotation.quotationNumber})`,
      partyId: customerId,
      validFrom: quotation.quotationDate || new Date(),
      validTo: quotation.validUntil || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      status: "ACTIVE",
      rates,
      termsAndConditions: `Generated via Quotation #${quotation.quotationNumber}. ${quotation.commercialTerms?.specialTerms || ""}`,
      createdBy: req.user._id,
    });

    // Update Quotation state
    quotation.status = "CONVERTED";
    quotation.convertedToContractId = newContract._id;
    quotation.approvedAt = new Date();
    quotation.approvedBy = req.user._id;
    await quotation.save();

    res.status(201).json({
      success: true,
      message: `Quotation converted successfully! Active Rate Contract #${newContract.contractNumber} created.`,
      contract: newContract,
      quotation,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete quotation (Draft or Rejected only)
// @route   DELETE /api/v1/quotations/:id
// @access  Private
exports.deleteQuotation = async (req, res, next) => {
  try {
    const quotation = await Quotation.findOne({
      _id: req.params.id,
      companyId: req.user.companyId,
    });

    if (!quotation) {
      return res.status(404).json({ success: false, message: "Quotation not found." });
    }

    if (["APPROVED_ACCEPTED", "CONVERTED"].includes(quotation.status)) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete an approved or active converted quotation.",
      });
    }

    await Quotation.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: `Quotation #${quotation.quotationNumber} deleted.`,
    });
  } catch (error) {
    next(error);
  }
};

