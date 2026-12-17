const Receipt = require("../models/Receipt");
const Invoice = require("../models/Invoice");
const Party = require("../models/Party");
const Branch = require("../models/Branch");
const Company = require("../models/Company");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");
const {
  generateTallyReceiptsXml,
  generateMargReceiptsXml,
} = require("../utils/tallyExporter");
const {
  getFiscalSuffix,
  getNextDocumentNumber,
  withTransaction,
} = require("../utils/documentNumber");

// Helper: Atomic Receipt Sequence
async function getNextReceiptNumber(companyId, branchId, session = null) {
  return getNextDocumentNumber({
    companyId,
    branchId,
    docType: "RECEIPT",
    prefixLabel: "REC",
    session,
  });
}

// 1. Get Receipts List
exports.getReceipts = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      search,
      customerId,
      paymentMode,
      branchId,
      page = 1,
      limit = 50,
      sortBy = "receiptDate",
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

    if (customerId) query.customerId = customerId;
    if (paymentMode) query.paymentMode = paymentMode;

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { receiptNumber: regex },
        { "customerSnapshot.name": regex },
        { transactionReference: regex },
      ];
    }

    const total = await Receipt.countDocuments(query);
    const receipts = await Receipt.find(query)
      .populate("branchId", "branchName branchCode city")
      .populate("customerId", "name phone gstin")
      .populate("createdBy", "name email")
      .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    // Summary KPI aggregation
    const agg = await Receipt.aggregate([
      {
        $match: {
          companyId: new (require("mongoose").Types.ObjectId)(companyId),
          status: "ACTIVE",
        },
      },
      {
        $group: {
          _id: null,
          totalCollected: { $sum: "$amountReceived" },
          totalTds: { $sum: "$tdsAmount" },
          totalSettled: { $sum: "$totalSettledAmount" },
        },
      },
    ]);

    const stats = agg[0] || { totalCollected: 0, totalTds: 0, totalSettled: 0 };

    res.json({
      success: true,
      receipts,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      stats,
    });
  } catch (err) {
    console.error("Get receipts error:", err);
    res.status(500).json({
      success: false,
      message: "Error fetching receipts",
      error: err.message,
    });
  }
};

// 2. Get Single Receipt
exports.getReceiptById = async (req, res) => {
  try {
    const { id } = req.params;
    const receipt = await Receipt.findOne({
      _id: id,
      companyId: req.user.companyId,
    })
      .populate("branchId")
      .populate("customerId")
      .populate("allocatedInvoices.invoiceId")
      .populate("createdBy", "name email");

    if (!receipt) {
      return res
        .status(404)
        .json({ success: false, message: "Receipt not found" });
    }

    res.json({ success: true, receipt });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error fetching receipt",
      error: err.message,
    });
  }
};

// 3. Create Money Receipt & Allocate against Invoices
exports.createReceipt = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const branchId = req.body.branchId || req.user.branchId;

    if (!branchId) {
      return res
        .status(400)
        .json({ success: false, message: "Branch is required" });
    }

    const {
      customerId,
      receiptDate = new Date(),
      paymentMode = "NEFT",
      transactionReference = "",
      bankName = "",
      chequeDate,
      clearingDate,
      amountReceived = 0,
      tdsAmount = 0,
      tdsSection = "194C",
      allocatedInvoices = [], // [{ invoiceId, allocatedAmount, tdsAllocated }]
      remarks = "",
    } = req.body;

    const numReceived = Number(amountReceived) || 0;
    const numTds = Number(tdsAmount) || 0;

    if (numReceived <= 0 && numTds <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount received or TDS must be greater than 0",
      });
    }

    const party = await Party.findOne({ _id: customerId, companyId });
    if (!party) {
      return res
        .status(404)
        .json({ success: false, message: "Customer party not found" });
    }

    const totalSettledAmount = numReceived + numTds;

    const result = await withTransaction(async (session) => {
      let totalAllocated = 0;
      const cleanAllocations = [];

      for (const alloc of allocatedInvoices) {
        const inv = await Invoice.findOne({
          _id: alloc.invoiceId,
          companyId,
          customerId: party._id,
          branchId,
          status: { $ne: "CANCELLED" },
        }).session(session);

        if (!inv) {
          throw Object.assign(
            new Error(
              "Allocation references an invalid, cancelled, foreign-branch, or foreign-customer invoice.",
            ),
            { statusCode: 400 },
          );
        }

        const allocAmt = Number(alloc.allocatedAmount) || 0;
        const tdsAlloc = Number(alloc.tdsAllocated) || 0;
        const lineTotal = allocAmt + tdsAlloc;

        if (lineTotal > 0) {
          const invoiceBalance = Number(inv.balanceDue) || 0;
          if (lineTotal > invoiceBalance) {
            throw Object.assign(
              new Error(
                `Allocation of ₹${lineTotal} exceeds remaining invoice balance of ₹${invoiceBalance}.`,
              ),
              { statusCode: 400 },
            );
          }
          if (totalAllocated + lineTotal > totalSettledAmount) {
            throw Object.assign(
              new Error(
                "Total allocations cannot exceed amount received plus TDS.",
              ),
              { statusCode: 400 },
            );
          }

          totalAllocated += lineTotal;
          inv.paidAmount = (inv.paidAmount || 0) + allocAmt;
          inv.tdsDeducted = (inv.tdsDeducted || 0) + tdsAlloc;
          inv.balanceDue = Math.max(
            0,
            inv.netInvoiceAmount - inv.paidAmount - inv.tdsDeducted,
          );
          inv.status = inv.balanceDue <= 0 ? "PAID" : "PARTIALLY_PAID";
          await inv.save({ session });

          cleanAllocations.push({
            invoiceId: inv._id,
            invoiceNumber: inv.invoiceNumber,
            allocatedAmount: allocAmt,
            tdsAllocated: tdsAlloc,
          });
        }
      }

      const unallocatedBalance = Math.max(
        0,
        totalSettledAmount - totalAllocated,
      );
      const receiptNumber = await getNextReceiptNumber(
        companyId,
        branchId,
        session,
      );
      const receiptDocs = await Receipt.create(
        [
          {
            companyId,
            branchId,
            receiptNumber,
            receiptDate,
            customerId: party._id,
            customerSnapshot: {
              name: party.name,
              phone: party.phone,
              gstin: party.gstin,
            },
            paymentMode,
            transactionReference,
            bankName,
            chequeDate: chequeDate || null,
            clearingDate: clearingDate || null,
            amountReceived: numReceived,
            tdsAmount: numTds,
            tdsSection,
            totalSettledAmount,
            allocatedInvoices: cleanAllocations,
            unallocatedBalance,
            status: "ACTIVE",
            remarks,
            createdBy: req.user._id,
          },
        ],
        { session },
      );

      const receipt = receiptDocs[0];
      await logAudit(
        companyId,
        req.user._id,
        "CREATE_RECEIPT",
        "Receipt",
        receipt._id,
        null,
        {
          receiptNumber,
          amountReceived: numReceived,
          customer: party.name,
        },
        req,
      );

      return { receiptNumber, receipt };
    });

    res.status(201).json({
      success: true,
      message: `Receipt ${result.receiptNumber} recorded successfully`,
      receipt: result.receipt,
    });
  } catch (err) {
    console.error("Create receipt error:", err);
    res.status(err.statusCode || 500).json({
      success: false,
      message: "Error recording receipt",
      error: err.message,
    });
  }
};

// 4. Cancel Receipt (Reverses Invoices)
exports.cancelReceipt = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    if (!cancellationReason) {
      return res
        .status(400)
        .json({ success: false, message: "Cancellation reason is required" });
    }

    const receipt = await Receipt.findOne({
      _id: id,
      companyId: req.user.companyId,
    });
    if (!receipt) {
      return res
        .status(404)
        .json({ success: false, message: "Receipt not found" });
    }

    if (receipt.status === "CANCELLED") {
      return res
        .status(400)
        .json({ success: false, message: "Receipt is already cancelled" });
    }

    await withTransaction(async (session) => {
      for (const alloc of receipt.allocatedInvoices) {
        const inv = await Invoice.findOne({
          _id: alloc.invoiceId,
          companyId: req.user.companyId,
        }).session(session);
        if (inv) {
          inv.paidAmount = Math.max(
            0,
            (inv.paidAmount || 0) - (alloc.allocatedAmount || 0),
          );
          inv.tdsDeducted = Math.max(
            0,
            (inv.tdsDeducted || 0) - (alloc.tdsAllocated || 0),
          );
          inv.balanceDue = Math.max(
            0,
            inv.netInvoiceAmount - inv.paidAmount - inv.tdsDeducted,
          );
          inv.status =
            inv.balanceDue >= inv.netInvoiceAmount
              ? "UNPAID"
              : inv.balanceDue > 0
                ? "PARTIALLY_PAID"
                : "PAID";
          await inv.save({ session });
        }
      }

      receipt.status = "CANCELLED";
      receipt.cancellationReason = cancellationReason;
      await receipt.save({ session });

      await logAudit(
        req.user.companyId,
        req.user._id,
        "CANCEL_RECEIPT",
        "Receipt",
        receipt._id,
        null,
        { receiptNumber: receipt.receiptNumber, cancellationReason },
        req,
      );
    });

    res.json({
      success: true,
      message: `Receipt ${receipt.receiptNumber} cancelled successfully`,
      receipt,
    });
  } catch (err) {
    console.error("Cancel receipt error:", err);
    res.status(500).json({
      success: false,
      message: "Error cancelling receipt",
      error: err.message,
    });
  }
};

// 5. Customer Debtor Ledger & Outstanding Aging Analysis
exports.getCustomerLedger = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { customerId, startDate, endDate } = req.query;

    if (!customerId) {
      return res
        .status(400)
        .json({ success: false, message: "Customer ID is required" });
    }

    const party = await Party.findOne({ _id: customerId, companyId });
    if (!party) {
      return res
        .status(404)
        .json({ success: false, message: "Party not found" });
    }

    const invQuery = {
      companyId,
      customerId: party._id,
      status: { $ne: "CANCELLED" },
    };
    const recQuery = { companyId, customerId: party._id, status: "ACTIVE" };

    if (startDate && endDate) {
      invQuery.invoiceDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
      recQuery.receiptDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const CreditDebitNote = require("../models/CreditDebitNote");
    const noteQuery = { companyId, partyId: party._id, status: "ISSUED" };
    if (startDate && endDate) {
      noteQuery.noteDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      };
    }

    const [invoices, receipts, creditDebitNotes] = await Promise.all([
      Invoice.find(invQuery).sort({ invoiceDate: 1 }),
      Receipt.find(recQuery).sort({ receiptDate: 1 }),
      CreditDebitNote.find(noteQuery).sort({ noteDate: 1 }),
    ]);

    // Merge into chronological transaction ledger
    const ledger = [];

    invoices.forEach((inv) => {
      ledger.push({
        date: inv.invoiceDate,
        docType: "INVOICE",
        docNumber: inv.invoiceNumber,
        docId: inv._id,
        description: `Freight Bill (${inv.lineItems?.length || 1} LRs)`,
        debit: inv.netInvoiceAmount,
        credit: 0,
        balanceDue: inv.balanceDue,
        status: inv.status,
      });
    });

    receipts.forEach((rec) => {
      ledger.push({
        date: rec.receiptDate,
        docType: "RECEIPT",
        docNumber: rec.receiptNumber,
        docId: rec._id,
        description: `Payment Received (${rec.paymentMode}${rec.transactionReference ? ` - ${rec.transactionReference}` : ""})`,
        debit: 0,
        credit: rec.totalSettledAmount,
        tdsDeducted: rec.tdsAmount,
        status: rec.status,
      });
    });

    creditDebitNotes.forEach((n) => {
      const isCredit = n.noteType === "CREDIT_NOTE";
      ledger.push({
        date: n.noteDate,
        docType: n.noteType,
        docNumber: n.noteNumber,
        docId: n._id,
        description: `${isCredit ? "Credit Note" : "Debit Note"} vs ${n.invoiceNumber} (${n.reasonCategory?.replace(/_/g, " ")})`,
        debit: isCredit ? 0 : n.netNoteAmount,
        credit: isCredit ? n.netNoteAmount : 0,
        status: n.status,
      });
    });

    ledger.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Compute running balance
    let runningBalance = 0;
    const ledgerWithBalance = ledger.map((item) => {
      runningBalance += item.debit - item.credit;
      return {
        ...item,
        runningBalance,
      };
    });

    // Aging breakdown for open invoices
    const now = new Date();
    const aging = {
      current0to30: 0,
      days31to60: 0,
      days61to90: 0,
      daysAbove90: 0,
      totalOutstanding: 0,
    };

    invoices.forEach((inv) => {
      if (inv.balanceDue > 0) {
        const diffDays = Math.floor(
          (now - new Date(inv.invoiceDate)) / (1000 * 60 * 60 * 24),
        );
        aging.totalOutstanding += inv.balanceDue;

        if (diffDays <= 30) {
          aging.current0to30 += inv.balanceDue;
        } else if (diffDays <= 60) {
          aging.days31to60 += inv.balanceDue;
        } else if (diffDays <= 90) {
          aging.days61to90 += inv.balanceDue;
        } else {
          aging.daysAbove90 += inv.balanceDue;
        }
      }
    });

    res.json({
      success: true,
      party,
      ledger: ledgerWithBalance,
      currentBalance: runningBalance,
      aging,
    });
  } catch (err) {
    console.error("Get customer ledger error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating ledger",
      error: err.message,
    });
  }
};

// 6. Export Payment Receipts to Tally Prime XML
exports.exportTallyReceipts = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, customerId } = req.query;

    const query = { companyId, status: { $ne: "CANCELLED" } };

    if (customerId) {
      query.customerId = customerId;
    }

    if (startDate || endDate) {
      query.receiptDate = {};
      if (startDate) query.receiptDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.receiptDate.$lte = end;
      }
    }

    const [company, receipts] = await Promise.all([
      Company.findById(companyId),
      Receipt.find(query)
        .populate("customerId", "name gstin pan")
        .sort({ receiptDate: 1 }),
    ]);

    const formattedReceipts = receipts.map((rec) => ({
      _id: rec._id,
      receiptNumber: rec.receiptNumber,
      receiptDate: rec.receiptDate,
      partyName: rec.customerSnapshot?.name || rec.customerId?.name,
      amountReceived: rec.amountReceived,
      tdsDeducted: rec.tdsAmount || rec.tdsDeducted || 0,
      paymentMode: rec.paymentMode,
      bankName: rec.bankName,
      transactionRef: rec.transactionRef,
      chequeNumber: rec.chequeNumber,
      remarks: rec.remarks,
    }));

    const xml = generateTallyReceiptsXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      receipts: formattedReceipts,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Tally_Receipt_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Tally Receipts error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Tally XML for receipts",
      error: err.message,
    });
  }
};

// 7. Export Payment Receipts to Marg ERP XML
exports.exportMargReceipts = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, customerId } = req.query;

    const query = { companyId, status: { $ne: "CANCELLED" } };

    if (customerId) {
      query.customerId = customerId;
    }

    if (startDate || endDate) {
      query.receiptDate = {};
      if (startDate) query.receiptDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.receiptDate.$lte = end;
      }
    }

    const [company, receipts] = await Promise.all([
      Company.findById(companyId),
      Receipt.find(query)
        .populate("customerId", "name gstin pan")
        .sort({ receiptDate: 1 }),
    ]);

    const formattedReceipts = receipts.map((rec) => ({
      _id: rec._id,
      receiptNumber: rec.receiptNumber,
      receiptDate: rec.receiptDate,
      partyName: rec.customerSnapshot?.name || rec.customerId?.name,
      amountReceived: rec.amountReceived,
      tdsDeducted: rec.tdsAmount || rec.tdsDeducted || 0,
      paymentMode: rec.paymentMode,
      bankName: rec.bankName,
      transactionRef: rec.transactionRef,
      chequeNumber: rec.chequeNumber,
      remarks: rec.remarks,
    }));

    const xml = generateMargReceiptsXml({
      companyName: company?.name || "Jaipur Golden Logistics Ltd",
      receipts: formattedReceipts,
    });

    const dateStr = new Date().toISOString().split("T")[0].replace(/-/g, "");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Marg_Receipt_Vouchers_${dateStr}.xml"`,
    );
    res.status(200).send(xml);
  } catch (err) {
    console.error("Export Marg Receipts error:", err);
    res.status(500).json({
      success: false,
      message: "Error generating Marg XML for receipts",
      error: err.message,
    });
  }
};
