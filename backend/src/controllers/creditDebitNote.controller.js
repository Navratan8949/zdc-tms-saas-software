const CreditDebitNote = require("../models/CreditDebitNote");
const Invoice = require("../models/Invoice");
const { getNextDocumentNumber } = require("../utils/documentNumber");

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

// 1. List Credit & Debit Notes + Summary
exports.getNotes = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { noteType, status, search } = req.query;
    const query = { companyId, ...buildBranchScope(req) };
    if (noteType && noteType !== "ALL") query.noteType = noteType;
    if (status && status !== "ALL") query.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [
        { noteNumber: rx },
        { invoiceNumber: rx },
        { "customerSnapshot.name": rx },
        { reasonDetails: rx },
      ];
    }

    const notes = await CreditDebitNote.find(query)
      .populate("branchId", "name branchCode")
      .populate("invoiceId", "invoiceNumber netInvoiceAmount balanceDue status")
      .populate("partyId", "name gstin phone")
      .sort({ noteDate: -1, createdAt: -1 })
      .limit(250)
      .lean();

    const summary = {
      creditCount: 0,
      creditTotal: 0,
      debitCount: 0,
      debitTotal: 0,
    };

    for (const n of notes) {
      if (n.status === "CANCELLED") continue;
      if (n.noteType === "CREDIT_NOTE") {
        summary.creditCount += 1;
        summary.creditTotal += Number(n.netNoteAmount || 0);
      } else {
        summary.debitCount += 1;
        summary.debitTotal += Number(n.netNoteAmount || 0);
      }
    }

    res.status(200).json({ success: true, summary, data: notes });
  } catch (err) {
    next(err);
  }
};

// 2. Issue Credit Note or Debit Note against an Invoice
exports.createNote = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      noteType = "CREDIT_NOTE",
      invoiceId,
      noteDate,
      reasonCategory = "RATE_CORRECTION",
      reasonDetails = "",
      taxableAmount,
    } = req.body;

    if (!invoiceId || Number(taxableAmount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid invoiceId and taxableAmount > 0 are required",
      });
    }

    const invoice = await Invoice.findOne({ _id: invoiceId, companyId });
    if (!invoice || invoice.status === "CANCELLED") {
      return res.status(404).json({ success: false, message: "Active Invoice not found" });
    }

    const baseAmt = Math.round(Number(taxableAmount) * 100) / 100;
    const gstType = invoice.gstDetails?.gstType || "RCM";
    const gstRate = Number(invoice.gstDetails?.gstRatePercent || 5);
    const isInterState = Boolean(invoice.gstDetails?.isInterState);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;
    let totalGstAmount = 0;

    if (gstType === "FORWARD_CHARGE" && gstRate > 0) {
      totalGstAmount = Math.round(baseAmt * (gstRate / 100));
      if (isInterState) {
        igstAmount = totalGstAmount;
      } else {
        cgstAmount = Math.round(totalGstAmount / 2);
        sgstAmount = totalGstAmount - cgstAmount;
      }
    }

    const netNoteAmount = Math.round(baseAmt + totalGstAmount);
    const isDebit = noteType === "DEBIT_NOTE";
    const noteNumber = await getNextDocumentNumber({
      companyId,
      branchId: invoice.branchId,
      docType: isDebit ? "DEBIT_NOTE" : "CREDIT_NOTE",
      prefixLabel: isDebit ? "DN" : "CN",
    });

    const note = await CreditDebitNote.create({
      companyId,
      branchId: invoice.branchId,
      noteType,
      noteNumber,
      noteDate: noteDate ? new Date(noteDate) : new Date(),
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      partyId: invoice.customerId,
      customerSnapshot: {
        name: invoice.customerSnapshot?.name || "Customer",
        gstin: invoice.customerSnapshot?.gstin || "",
        stateCode: invoice.customerSnapshot?.stateCode || "",
        state: invoice.customerSnapshot?.address?.state || "",
      },
      reasonCategory,
      reasonDetails: String(reasonDetails || "").trim(),
      taxableAmount: baseAmt,
      gstDetails: {
        gstType,
        sacCode: invoice.gstDetails?.sacCode || "996511",
        gstRatePercent: gstRate,
        isInterState,
        cgstAmount,
        sgstAmount,
        igstAmount,
        totalGstAmount,
      },
      netNoteAmount,
      status: "ISSUED",
      createdBy: req.user?._id || null,
    });

    // Adjust linked Invoice balanceDue
    if (noteType === "CREDIT_NOTE") {
      invoice.balanceDue = Math.max(0, Number(invoice.balanceDue || 0) - netNoteAmount);
      if (invoice.balanceDue === 0 && invoice.status !== "CANCELLED") {
        invoice.status = "PAID";
      }
    } else {
      invoice.balanceDue = Number(invoice.balanceDue || 0) + netNoteAmount;
      if (invoice.status === "PAID") {
        invoice.status = "PARTIALLY_PAID";
      }
    }
    await invoice.save();

    res.status(201).json({
      success: true,
      message: `${noteType === "CREDIT_NOTE" ? "Credit Note" : "Debit Note"} ${noteNumber} issued & linked to ${invoice.invoiceNumber}`,
      data: note,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Cancel Note & Reverse Invoice Balance Adjustment
exports.cancelNote = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const note = await CreditDebitNote.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });
    if (!note) {
      return res.status(404).json({ success: false, message: "Note not found" });
    }
    if (note.status === "CANCELLED") {
      return res.status(400).json({ success: false, message: "Note is already cancelled" });
    }

    const invoice = await Invoice.findOne({ _id: note.invoiceId, companyId: req.companyId });
    if (invoice && invoice.status !== "CANCELLED") {
      if (note.noteType === "CREDIT_NOTE") {
        invoice.balanceDue = Number(invoice.balanceDue || 0) + Number(note.netNoteAmount || 0);
        if (invoice.status === "PAID" && invoice.balanceDue > 0) {
          invoice.status = Number(invoice.paidAmount || 0) > 0 ? "PARTIALLY_PAID" : "UNPAID";
        }
      } else {
        invoice.balanceDue = Math.max(0, Number(invoice.balanceDue || 0) - Number(note.netNoteAmount || 0));
      }
      await invoice.save();
    }

    note.status = "CANCELLED";
    note.cancelReason = String(reason || "Cancelled by user").trim();
    await note.save();

    res.status(200).json({
      success: true,
      message: `${note.noteNumber} cancelled & invoice balance reversed`,
      data: note,
    });
  } catch (err) {
    next(err);
  }
};

