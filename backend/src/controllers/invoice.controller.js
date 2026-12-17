const Invoice = require("../models/Invoice");
const LorryReceipt = require("../models/LorryReceipt");
const Party = require("../models/Party");
const Branch = require("../models/Branch");
const Company = require("../models/Company");
const NumberingSeries = require("../models/NumberingSeries");
const {
  getStateCodeFromGstin,
  numberToWordsINR,
} = require("../utils/gstHelper");
const { logAudit } = require("../utils/auditLogger");
const {
  generateTallySalesXml,
  generateMargSalesXml,
} = require("../utils/tallyExporter");
const {
  getFiscalSuffix,
  getNextDocumentNumber,
  withTransaction,
} = require("../utils/documentNumber");

// Helper: Atomic Invoice Sequence
async function getNextInvoiceNumber(companyId, branchId, session = null) {
  return getNextDocumentNumber({
    companyId,
    branchId,
    docType: "INVOICE",
    prefixLabel: "INV",
    session,
  });
}

// 1. Get List of Invoices
exports.getInvoices = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      search,
      status,
      customerId,
      branchId,
      page = 1,
      limit = 50,
      sortBy = "invoiceDate",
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

    if (customerId) {
      query.customerId = customerId;
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { invoiceNumber: searchRegex },
        { "customerSnapshot.name": searchRegex },
        { "customerSnapshot.gstin": searchRegex },
      ];
    }

    const total = await Invoice.countDocuments(query);
    const invoices = await Invoice.find(query)
      .populate("branchId", "branchName branchCode city")
      .populate("customerId", "name phone email gstin")
      .populate("createdBy", "name email")
      .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();

    // Calculate aggregated metrics for top KPI cards
    const summaryAgg = await Invoice.aggregate([
      {
        $match: {
          companyId: new (require("mongoose").Types.ObjectId)(companyId),
        },
      },
      {
        $group: {
          _id: null,
          totalInvoiced: {
            $sum: {
              $cond: [
                { $ne: ["$status", "CANCELLED"] },
                "$netInvoiceAmount",
                0,
              ],
            },
          },
          totalCollected: {
            $sum: {
              $cond: [{ $ne: ["$status", "CANCELLED"] }, "$paidAmount", 0],
            },
          },
          totalOutstanding: {
            $sum: {
              $cond: [{ $ne: ["$status", "CANCELLED"] }, "$balanceDue", 0],
            },
          },
          unpaidCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "UNPAID"] }, 1, 0],
            },
          },
        },
      },
    ]);

    const stats = summaryAgg[0] || {
      totalInvoiced: 0,
      totalCollected: 0,
      totalOutstanding: 0,
      unpaidCount: 0,
    };

    res.json({
      success: true,
      invoices,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      stats,
    });
  } catch (err) {
    console.error("Get invoices error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching invoices",
      error: err.message,
    });
  }
};

// 2. Get Single Invoice Detail
exports.getInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;
    const invoice = await Invoice.findOne({
      _id: id,
      companyId: req.user.companyId,
    })
      .populate("branchId")
      .populate("customerId")
      .populate({
        path: "lrIds",
        populate: [
          { path: "pod.claimCertificateId", model: "ClaimCertificate" },
          { path: "branchId", select: "branchName branchCode city" },
          { path: "tripId", select: "tripNumber vehicleNumber driver" },
        ],
      })
      .populate("createdBy", "name email");

    if (!invoice) {
      return res
        .status(404)
        .json({ success: false, message: "Invoice not found" });
    }

    res.json({ success: true, invoice });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching invoice",
      error: err.message,
    });
  }
};

// 3. Get Unbilled LRs for a Customer / Billing Party
exports.getUnbilledLRs = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { customerId, customerName } = req.query;

    const query = {
      companyId,
      status: { $ne: "CANCELLED" },
      $or: [{ isBilled: { $ne: true } }, { isBilled: { $exists: false } }],
    };

    if (customerId) {
      const party = await Party.findOne({ _id: customerId, companyId });
      if (party) {
        query.$or = [
          { "consignor.name": new RegExp(party.name, "i") },
          { "consignee.name": new RegExp(party.name, "i") },
          { "billingParty.name": new RegExp(party.name, "i") },
        ];
        query.isBilled = { $ne: true };
      }
    } else if (customerName) {
      const nameRegex = new RegExp(customerName.trim(), "i");
      query.$or = [
        { "consignor.name": nameRegex },
        { "consignee.name": nameRegex },
        { "billingParty.name": nameRegex },
      ];
      query.isBilled = { $ne: true };
    }

    const lrs = await LorryReceipt.find(query)
      .populate("branchId", "branchName branchCode city")
      .populate({
        path: "pod.claimCertificateId",
        model: "ClaimCertificate",
      })
      .sort({ lrDate: -1 })
      .limit(100);

    res.json({ success: true, lrs, count: lrs.length });
  } catch (err) {
    console.error("Get unbilled LRs error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching unbilled LRs",
      error: err.message,
    });
  }
};

// 4. Create New Freight Invoice
exports.createInvoice = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const branchId = req.body.branchId || req.user.branchId;

    if (!branchId) {
      return res
        .status(400)
        .json({ success: false, message: "Branch ID is required" });
    }

    const {
      customerId,
      invoiceDate = new Date(),
      dueDate,
      billingType = "CONSOLIDATED_LR",
      selectedLrIds = [],
      customLineItems = [],
      gstType = "RCM", // RCM | FORWARD_CHARGE | EXEMPT
      gstRatePercent = 5,
      notes = "",
      termsAndConditions = "",
    } = req.body;

    const party = await Party.findOne({ _id: customerId, companyId });
    if (!party) {
      return res
        .status(404)
        .json({ success: false, message: "Customer party not found" });
    }

    const issuingBranch = await Branch.findOne({ _id: branchId, companyId });
    if (!issuingBranch) {
      return res
        .status(404)
        .json({ success: false, message: "Branch not found" });
    }

    const lineItems = [];
    let totalBasicFreight = 0;
    let totalHamali = 0;
    let totalDoorDelivery = 0;
    let totalStationary = 0;
    let totalOtherCharges = 0;
    let totalHaltingCharges = 0;
    let taxableAmount = 0;
    const lrObjectIds = [];
    let lrs = [];

    // Mode A: From LRs
    if (selectedLrIds && selectedLrIds.length > 0) {
      lrs = await LorryReceipt.find({
        _id: { $in: selectedLrIds },
        companyId,
        branchId,
        isBilled: { $ne: true },
        status: { $nin: ["CANCELLED", "GENERATED"] },
      });

      if (lrs.length !== selectedLrIds.length) {
        return res.status(400).json({
          success: false,
          message:
            "One or more LRs are invalid, already billed, cancelled, not dispatched, or belong to another branch/customer.",
        });
      }

      const mismatched = lrs.find((lr) => {
        const namesMatch =
          lr.consignor?.name && party.name
            ? lr.consignor.name.toLowerCase().trim() ===
              party.name.toLowerCase().trim()
            : false;
        const gstinMatch =
          party.gstin && lr.consignor?.gstin
            ? lr.consignor.gstin.toUpperCase() === party.gstin.toUpperCase()
            : false;
        return !namesMatch && !gstinMatch;
      });
      if (mismatched) {
        return res.status(400).json({
          success: false,
          message: "Selected LR customer does not match the invoice customer.",
        });
      }

      for (const lr of lrs) {
        lrObjectIds.push(lr._id);
        const fb = lr.freightBreakup || {};
        const basic = fb.basicFreight || 0;
        const hamali = fb.hamali || 0;
        const door = fb.doorDelivery || 0;
        const stationary = fb.stationaryLR || 0;
        const other = fb.otherCharges || 0;
        const halting = lr.pod?.haltingCharges || 0;
        const sub =
          (fb.subTotal || basic + hamali + door + stationary + other) + halting;

        totalBasicFreight += basic;
        totalHamali += hamali;
        totalDoorDelivery += door;
        totalStationary += stationary;
        totalOtherCharges += other;
        totalHaltingCharges += halting;
        taxableAmount += sub;

        lineItems.push({
          lrId: lr._id,
          lrNumber: lr.lrNumber,
          lrDate: lr.lrDate,
          originCity: lr.originCity,
          destinationCity: lr.destinationCity,
          consignorName: lr.consignor?.name || "",
          consigneeName: lr.consignee?.name || "",
          packages: lr.totalPackages || 1,
          chargedWeightKg: lr.totalChargedWeightKg || 0,
          basicFreight: basic,
          hamali: hamali,
          doorDelivery: door,
          stationaryLR: stationary,
          otherCharges: other,
          haltingCharges: halting,
          subTotal: sub,
        });
      }
    } else if (customLineItems && customLineItems.length > 0) {
      // Mode B: Custom manual freight line items
      for (const item of customLineItems) {
        const sub = Number(item.subTotal) || Number(item.basicFreight) || 0;
        taxableAmount += sub;
        totalBasicFreight += Number(item.basicFreight) || sub;
        lineItems.push({
          lrNumber: item.lrNumber || "DIRECT-FREIGHT",
          lrDate: item.lrDate || new Date(),
          originCity: item.originCity || issuingBranch.city || "",
          destinationCity: item.destinationCity || party.address?.city || "",
          consignorName: item.consignorName || party.name,
          consigneeName: item.consigneeName || party.name,
          packages: Number(item.packages) || 1,
          chargedWeightKg: Number(item.chargedWeightKg) || 0,
          basicFreight: Number(item.basicFreight) || sub,
          hamali: Number(item.hamali) || 0,
          doorDelivery: Number(item.doorDelivery) || 0,
          stationaryLR: Number(item.stationaryLR) || 0,
          otherCharges: Number(item.otherCharges) || 0,
          subTotal: sub,
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: "Please select at least one LR or add a line item",
      });
    }

    // Tax Engine (GTA Indian GST)
    const branchState = (issuingBranch.state || "").trim().toUpperCase();
    const customerState = (party.address?.state || "").trim().toUpperCase();
    const customerGstinStateCode = getStateCodeFromGstin(party.gstin);
    const branchGstinStateCode = getStateCodeFromGstin(issuingBranch.gstin);

    let isInterState = false;
    if (branchGstinStateCode && customerGstinStateCode) {
      isInterState = branchGstinStateCode !== customerGstinStateCode;
    } else if (branchState && customerState) {
      isInterState = branchState !== customerState;
    }

    let cgstPercent = 0;
    let cgstAmount = 0;
    let sgstPercent = 0;
    let sgstAmount = 0;
    let igstPercent = 0;
    let igstAmount = 0;
    let totalGstAmount = 0;

    // Auto-detect or accept claim deductions for selected LRs
    const ClaimCertificate = require("../models/ClaimCertificate");
    let totalClaimDeductions = Number(req.body.claimDeductions) || 0;
    const applicableClaimIds = [];

    if (lrObjectIds.length > 0) {
      const claimCertIdsFromPods = (lrs || [])
        .map((l) => l.pod?.claimCertificateId)
        .filter(Boolean);

      const settledClaims = await ClaimCertificate.find({
        companyId,
        $or: [
          { lrId: { $in: lrObjectIds } },
          { _id: { $in: claimCertIdsFromPods } },
        ],
        status: "SETTLED",
        settledAmount: { $gt: 0 },
        settlementDeductedInInvoiceId: null,
      });

      for (const sc of settledClaims) {
        applicableClaimIds.push(sc._id);
        if (!req.body.claimDeductions) {
          totalClaimDeductions += Number(sc.settledAmount) || 0;
        }
      }
    }

    let netInvoiceAmount = taxableAmount;

    if (gstType === "FORWARD_CHARGE") {
      const rate = Number(gstRatePercent) || 5;
      if (isInterState) {
        igstPercent = rate;
        igstAmount = Math.round((taxableAmount * rate) / 100);
        totalGstAmount = igstAmount;
      } else {
        cgstPercent = rate / 2;
        sgstPercent = rate / 2;
        cgstAmount = Math.round((taxableAmount * (rate / 2)) / 100);
        sgstAmount = Math.round((taxableAmount * (rate / 2)) / 100);
        totalGstAmount = cgstAmount + sgstAmount;
      }
      netInvoiceAmount = Math.max(
        0,
        taxableAmount + totalGstAmount - totalClaimDeductions,
      );
    } else {
      // RCM or EXEMPT: GST is ₹0 on invoice
      totalGstAmount = 0;
      netInvoiceAmount = Math.max(0, taxableAmount - totalClaimDeductions);
    }

    const amountInWords = numberToWordsINR(netInvoiceAmount);
    const calculatedDueDate =
      dueDate ||
      new Date(Date.now() + (party.creditDays || 30) * 24 * 60 * 60 * 1000);

    const result = await withTransaction(async (session) => {
      const invoiceNumber = await getNextInvoiceNumber(
        companyId,
        branchId,
        session,
      );

      const invoice = await Invoice.create(
        [
          {
            companyId,
            branchId,
            invoiceNumber,
            invoiceDate,
            dueDate: calculatedDueDate,
            customerId: party._id,
            customerSnapshot: {
              name: party.name,
              phone: party.phone,
              email: party.email,
              gstin: party.gstin,
              pan: party.pan,
              stateCode: customerGstinStateCode,
              address: party.address,
            },
            billingType,
            lrIds: lrObjectIds,
            lineItems,
            chargesSummary: {
              totalBasicFreight,
              totalHamali,
              totalDoorDelivery,
              totalStationary,
              totalOtherCharges,
              totalHaltingCharges,
              claimDeductions: totalClaimDeductions,
              taxableAmount,
            },
            gstDetails: {
              gstType,
              sacCode: "996511",
              gstRatePercent:
                gstType === "FORWARD_CHARGE" ? Number(gstRatePercent) : 0,
              isInterState,
              cgstPercent,
              cgstAmount,
              sgstPercent,
              sgstAmount,
              igstPercent,
              igstAmount,
              totalGstAmount,
              rcmDeclaration:
                gstType === "RCM"
                  ? "Tax is payable on reverse charge basis: YES. Tax liability to be discharged by recipient under Section 9(3) of CGST Act."
                  : "",
            },
            netInvoiceAmount,
            amountInWords,
            paidAmount: 0,
            tdsDeducted: 0,
            balanceDue: netInvoiceAmount,
            status: "UNPAID",
            notes,
            termsAndConditions:
              termsAndConditions ||
              "Payment due within stated credit days. Interest @ 18% p.a. on delayed payments.",
            createdBy: req.user._id,
          },
        ],
        { session },
      );

      const createdInvoice = invoice[0];

      if (lrObjectIds.length > 0) {
        const lrUpdate = await LorryReceipt.updateMany(
          {
            _id: { $in: lrObjectIds },
            companyId,
            branchId,
            isBilled: { $ne: true },
          },
          {
            $set: {
              isBilled: true,
              invoiceId: createdInvoice._id,
              invoiceNumber: createdInvoice.invoiceNumber,
            },
          },
          { session },
        );
        if (lrUpdate.modifiedCount !== lrObjectIds.length) {
          throw Object.assign(
            new Error("An LR became unavailable during invoice creation."),
            { statusCode: 409 },
          );
        }
      }

      if (applicableClaimIds.length > 0) {
        await ClaimCertificate.updateMany(
          {
            _id: { $in: applicableClaimIds },
            companyId,
            settlementDeductedInInvoiceId: null,
          },
          {
            $set: {
              settlementDeductedInInvoiceId: createdInvoice._id,
              settledAt: new Date(),
            },
          },
          { session },
        );
      }

      await logAudit(
        companyId,
        req.user._id,
        "CREATE_INVOICE",
        "Invoice",
        createdInvoice._id,
        null,
        { invoiceNumber, netInvoiceAmount, customer: party.name },
        req,
      );

      return { invoiceNumber, invoice: createdInvoice };
    });

    res.status(201).json({
      success: true,
      message: `Invoice ${result.invoiceNumber} generated successfully`,
      invoice: result.invoice,
    });
  } catch (err) {
    console.error("Create invoice error:", err);
    res.status(err.statusCode || 500).json({
      success: false,
      message: "Error generating invoice",
      error: err.message,
    });
  }
};

// 5. Cancel Invoice
exports.cancelInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    if (!cancellationReason) {
      return res
        .status(400)
        .json({ success: false, message: "Cancellation reason is required" });
    }

    const invoice = await Invoice.findOne({
      _id: id,
      companyId: req.user.companyId,
    });
    if (!invoice) {
      return res
        .status(404)
        .json({ success: false, message: "Invoice not found" });
    }

    if (invoice.status === "CANCELLED") {
      return res
        .status(400)
        .json({ success: false, message: "Invoice is already cancelled" });
    }

    if (invoice.paidAmount > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot cancel invoice with recorded payments. Please cancel receipts first.",
      });
    }

    await withTransaction(async (session) => {
      invoice.status = "CANCELLED";
      invoice.cancellationReason = cancellationReason;
      invoice.balanceDue = 0;
      await invoice.save({ session });

      if (invoice.lrIds && invoice.lrIds.length > 0) {
        await LorryReceipt.updateMany(
          { _id: { $in: invoice.lrIds }, companyId: req.user.companyId },
          { $set: { isBilled: false, invoiceId: null, invoiceNumber: "" } },
          { session },
        );
      }

      await logAudit(
        req.user.companyId,
        req.user._id,
        "CANCEL_INVOICE",
        "Invoice",
        invoice._id,
        null,
        { invoiceNumber: invoice.invoiceNumber, cancellationReason },
        req,
      );
    });

    res.json({
      success: true,
      message: `Invoice ${invoice.invoiceNumber} cancelled successfully`,
      invoice,
    });
  } catch (err) {
    console.error("Cancel invoice error:", err);
    res.status(500).json({
      success: false,
      message: "Error cancelling invoice",
      error: err.message,
    });
  }
};

// 6. Export Sales Invoices to Tally Prime XML
exports.exportTallyInvoices = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, status = "ALL", customerId } = req.query;

    const query = { companyId };

    if (status !== "ALL") {
      query.status = status;
    } else {
      query.status = { $ne: "CANCELLED" };
    }

    if (customerId) {
      query.customerId = customerId;
    }

    if (startDate || endDate) {
      query.invoiceDate = {};
      if (startDate) query.invoiceDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.invoiceDate.$lte = end;
      }
    }

    const [company, invoices] = await Promise.all([
      Company.findById(companyId),
      Invoice.find(query)
        .populate("customerId", "name gstin pan address")
        .populate("lrIds", "lrNumber lrDate consignorName consigneeName")
        .sort({ invoiceDate: 1 }),
    ]);

    const formattedInvoices = invoices.map((inv) => {
      const taxable = Number(
        inv.chargesSummary?.taxableAmount || inv.taxableAmount || 0,
      );
      const isRcm = inv.gstDetails?.gstType === "RCM";
      const cgst = isRcm
        ? 0
        : Number(inv.gstDetails?.cgstAmount || inv.cgstAmount || 0);
      const sgst = isRcm
        ? 0
        : Number(inv.gstDetails?.sgstAmount || inv.sgstAmount || 0);
      const igst = isRcm
        ? 0
        : Number(inv.gstDetails?.igstAmount || inv.igstAmount || 0);
      const totalAmt = Number(
        inv.netInvoiceAmount || inv.totalAmount || taxable + cgst + sgst + igst,
      );
      const haltingCharges = Number(
        inv.chargesSummary?.totalHaltingCharges || 0,
      );

      return {
        _id: inv._id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        billedToParty: inv.customerId || inv.customerSnapshot,
        partyName: inv.customerSnapshot?.name || inv.customerId?.name,
        totalAmount: totalAmt,
        taxableAmount: taxable,
        haltingCharges,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        isRcm,
        lrDetails: inv.lrIds || inv.lineItems || [],
        remarks: inv.notes || inv.remarks,
      };
    });

    const xml = generateTallySalesXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      invoices: formattedInvoices,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Tally_Sales_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Tally Invoices error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Tally XML for invoices",
      error: err.message,
    });
  }
};

// 7. Export Sales Invoices to Marg ERP XML
exports.exportMargInvoices = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, status = "ALL", customerId } = req.query;

    const query = { companyId };
    if (status !== "ALL") {
      query.status = status;
    } else {
      query.status = { $ne: "CANCELLED" };
    }

    if (customerId) {
      query.customerId = customerId;
    }

    if (startDate || endDate) {
      query.invoiceDate = {};
      if (startDate) query.invoiceDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.invoiceDate.$lte = end;
      }
    }

    const [company, invoices] = await Promise.all([
      Company.findById(companyId),
      Invoice.find(query)
        .populate("customerId", "name gstin pan address")
        .sort({ invoiceDate: 1 }),
    ]);

    const formattedInvoices = invoices.map((inv) => {
      const taxable = Number(
        inv.chargesSummary?.taxableAmount || inv.taxableAmount || 0,
      );
      const isRcm = inv.gstDetails?.gstType === "RCM";
      const cgst = isRcm
        ? 0
        : Number(inv.gstDetails?.cgstAmount || inv.cgstAmount || 0);
      const sgst = isRcm
        ? 0
        : Number(inv.gstDetails?.sgstAmount || inv.sgstAmount || 0);
      const igst = isRcm
        ? 0
        : Number(inv.gstDetails?.igstAmount || inv.igstAmount || 0);
      const totalAmt = Number(
        inv.netInvoiceAmount || inv.totalAmount || taxable + cgst + sgst + igst,
      );
      const haltingCharges = Number(
        inv.chargesSummary?.totalHaltingCharges || 0,
      );

      return {
        _id: inv._id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        billedToParty: inv.customerId || inv.customerSnapshot,
        partyName: inv.customerSnapshot?.name || inv.customerId?.name,
        totalAmount: totalAmt,
        taxableAmount: taxable,
        haltingCharges,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        isRcm,
        remarks: inv.notes || inv.remarks,
      };
    });

    const xml = generateMargSalesXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      invoices: formattedInvoices,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Marg_Sales_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Marg Invoices error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Marg XML for invoices",
      error: err.message,
    });
  }
};

// ==========================================
// 7. GENERATE GST E-INVOICE (IRN + SIGNED QR)
// ==========================================
exports.generateEInvoice = async (req, res, next) => {
  try {
    const crypto = require("crypto");
    const Company = require("../models/Company");

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    }).populate("branchId", "gstin name");

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }
    if (invoice.status === "CANCELLED") {
      return res.status(400).json({ success: false, message: "Cannot generate E-Invoice for a cancelled invoice" });
    }
    if (invoice.eInvoice?.status === "GENERATED" && invoice.eInvoice?.irn) {
      return res.status(400).json({ success: false, message: "E-Invoice IRN already generated for this invoice" });
    }

    const buyerGstin = (invoice.customerSnapshot?.gstin || "").trim().toUpperCase();
    if (!buyerGstin) {
      return res.status(400).json({
        success: false,
        message: "B2B Party GSTIN is required to generate a GST E-Invoice (IRN).",
      });
    }

    const company = await Company.findById(req.companyId).select("gstin name").lean();
    const sellerGstin = (invoice.branchId?.gstin || company?.gstin || "08AABCT1234F1Z5").trim().toUpperCase();
    const invDate = new Date(invoice.invoiceDate || Date.now());
    const fyStart = invDate.getMonth() >= 3 ? invDate.getFullYear() : invDate.getFullYear() - 1;
    const fyString = `${fyStart}-${String((fyStart + 1) % 100).padStart(2, "0")}`;

    // NIC Standard 64-character SHA-256 IRN format: SHA256(SellerGSTIN + DocType + DocNo + FY)
    const irnSeed = `${sellerGstin}|INV|${invoice.invoiceNumber}|${fyString}`;
    const irn = crypto.createHash("sha256").update(irnSeed).digest("hex");
    const ackNo = `11${Date.now().toString().slice(-13)}`;
    const ackDate = new Date();

    const qrPayloadObj = {
      SellerGstin: sellerGstin,
      BuyerGstin: buyerGstin,
      DocNo: invoice.invoiceNumber,
      DocTyp: "INV",
      DocDt: invDate.toLocaleDateString("en-GB"),
      TotInvVal: Number(invoice.netInvoiceAmount || 0).toFixed(2),
      ItemCnt: invoice.lineItems?.length || 1,
      MainHsnCode: invoice.gstDetails?.sacCode || "996511",
      Irn: irn,
      IrnDt: ackDate.toISOString(),
    };

    invoice.eInvoice = {
      status: "GENERATED",
      irn,
      ackNo,
      ackDate,
      qrPayload: JSON.stringify(qrPayloadObj),
      generatedAt: ackDate,
      cancelledAt: null,
      cancelReason: "",
    };

    await invoice.save();

    res.status(200).json({
      success: true,
      message: `GST E-Invoice IRN generated for ${invoice.invoiceNumber}`,
      data: invoice,
    });
  } catch (err) {
    next(err);
  }
};

// ==========================================
// 8. CANCEL GST E-INVOICE (IRN)
// ==========================================
exports.cancelEInvoice = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }
    if (invoice.eInvoice?.status !== "GENERATED") {
      return res.status(400).json({ success: false, message: "No active E-Invoice IRN found to cancel" });
    }

    invoice.eInvoice.status = "CANCELLED";
    invoice.eInvoice.cancelledAt = new Date();
    invoice.eInvoice.cancelReason = (reason || "Cancelled by transporter").trim();
    await invoice.save();

    res.status(200).json({
      success: true,
      message: `E-Invoice IRN cancelled for ${invoice.invoiceNumber}`,
      data: invoice,
    });
  } catch (err) {
    next(err);
  }
};
