const Party = require("../models/Party");
const Invoice = require("../models/Invoice");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all parties for tenant company
// @route   GET /api/v1/parties
// @access  Private
exports.getParties = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { partyType, search, includeInactive } = req.query;

    const query = { companyId };
    if (!includeInactive) {
      query.isActive = true;
    }
    if (partyType && partyType !== "ALL") {
      if (partyType === "CONSIGNOR") {
        query.partyType = { $in: ["CONSIGNOR", "BOTH"] };
      } else if (partyType === "CONSIGNEE") {
        query.partyType = { $in: ["CONSIGNEE", "BOTH"] };
      } else {
        query.partyType = partyType;
      }
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
        { gstin: { $regex: search, $options: "i" } },
        { "address.city": { $regex: search, $options: "i" } },
      ];
    }

    const parties = await Party.find(query).sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: parties.length,
      parties,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single party by ID
// @route   GET /api/v1/parties/:id
// @access  Private
exports.getPartyById = async (req, res, next) => {
  try {
    const party = await Party.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!party) {
      return res.status(404).json({ success: false, message: "Party not found." });
    }

    res.status(200).json({
      success: true,
      party,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new transport party
// @route   POST /api/v1/parties
// @access  Private
exports.createParty = async (req, res, next) => {
  try {
    const {
      name,
      partyType,
      contactPerson,
      phone,
      email,
      gstin,
      pan,
      address,
      defaultPaymentMode,
      creditLimit,
      creditDays,
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Party name is required." });
    }

    const party = await Party.create({
      companyId: req.companyId,
      name: name.trim(),
      partyType: partyType || "BOTH",
      contactPerson: contactPerson || "",
      phone: phone || "",
      email: email ? email.toLowerCase().trim() : "",
      gstin: gstin ? gstin.toUpperCase().trim() : "",
      pan: pan ? pan.toUpperCase().trim() : "",
      address: address || {},
      defaultPaymentMode: defaultPaymentMode || "TBB",
      creditLimit: Number(creditLimit) || 0,
      creditDays: Number(creditDays) || 30,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_PARTY",
      module: "MASTER",
      details: { partyId: party._id, name: party.name, partyType: party.partyType },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Party '${party.name}' created successfully.`,
      party,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update party details
// @route   PUT /api/v1/parties/:id
// @access  Private
exports.updateParty = async (req, res, next) => {
  try {
    const {
      name,
      partyType,
      contactPerson,
      phone,
      email,
      gstin,
      pan,
      address,
      defaultPaymentMode,
      creditLimit,
      creditDays,
      isActive,
    } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (partyType !== undefined) updates.partyType = partyType;
    if (contactPerson !== undefined) updates.contactPerson = contactPerson;
    if (phone !== undefined) updates.phone = phone;
    if (email !== undefined) updates.email = email.toLowerCase().trim();
    if (gstin !== undefined) updates.gstin = gstin.toUpperCase().trim();
    if (pan !== undefined) updates.pan = pan.toUpperCase().trim();
    if (address !== undefined) updates.address = address;
    if (defaultPaymentMode !== undefined) updates.defaultPaymentMode = defaultPaymentMode;
    if (creditLimit !== undefined) updates.creditLimit = Number(creditLimit);
    if (creditDays !== undefined) updates.creditDays = Number(creditDays);
    if (isActive !== undefined) updates.isActive = isActive;

    const party = await Party.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      updates,
      { returnDocument: "after", runValidators: true }
    );

    if (!party) {
      return res.status(404).json({ success: false, message: "Party not found." });
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_PARTY",
      module: "MASTER",
      details: { partyId: party._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Party '${party.name}' updated successfully.`,
      party,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle party active status
// @route   DELETE /api/v1/parties/:id
// @access  Private
exports.deleteParty = async (req, res, next) => {
  try {
    const party = await Party.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!party) {
      return res.status(404).json({ success: false, message: "Party not found." });
    }

    party.isActive = !party.isActive;
    await party.save();

    await logAudit({
      user: req.user,
      action: party.isActive ? "ACTIVATE_PARTY" : "DEACTIVATE_PARTY",
      module: "MASTER",
      details: { partyId: party._id, isActive: party.isActive },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Party '${party.name}' is now ${party.isActive ? "active" : "deactivated"}.`,
      party,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Bulk import transport parties (consignors / consignees)
// @route   POST /api/v1/parties/bulk
// @access  Private
exports.bulkImportParties = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { parties } = req.body;

    if (!Array.isArray(parties) || parties.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No party records provided for bulk import.",
      });
    }

    let importedCount = 0;
    let updatedCount = 0;
    const errors = [];
    const validParties = [];

    for (let i = 0; i < parties.length; i++) {
      const p = parties[i];
      if (!p.name || !p.name.trim()) {
        errors.push({ row: i + 1, error: "Party name is required." });
        continue;
      }

      const partyData = {
        companyId,
        name: p.name.trim(),
        partyType: ["CONSIGNOR", "CONSIGNEE", "BOTH", "BILLING_PARTY"].includes(
          (p.partyType || "").toUpperCase()
        )
          ? p.partyType.toUpperCase()
          : "BOTH",
        contactPerson: (p.contactPerson || "").trim(),
        phone: (p.phone || "").trim(),
        email: p.email ? p.email.toLowerCase().trim() : "",
        gstin: p.gstin ? p.gstin.toUpperCase().trim() : "",
        pan: p.pan ? p.pan.toUpperCase().trim() : "",
        address: {
          street: (p.address || p.street || "").trim(),
          city: (p.city || "").trim(),
          state: (p.state || "").trim(),
          pincode: (p.pincode || "").trim(),
        },
        defaultPaymentMode: ["PAID", "TO-PAY", "TBB"].includes(
          (p.defaultPaymentMode || "").toUpperCase()
        )
          ? p.defaultPaymentMode.toUpperCase()
          : "TBB",
        creditLimit: Number(p.creditLimit) || 0,
        creditDays: Number(p.creditDays) || 30,
        isActive: true,
      };

      // Upsert: check if party with same name or same GSTIN exists
      const existing = await Party.findOne({
        companyId,
        $or: [
          { name: new RegExp(`^${partyData.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
          ...(partyData.gstin ? [{ gstin: partyData.gstin }] : []),
        ],
      });

      if (existing) {
        Object.assign(existing, partyData);
        await existing.save();
        updatedCount++;
        validParties.push(existing);
      } else {
        const created = await Party.create(partyData);
        importedCount++;
        validParties.push(created);
      }
    }

    await logAudit({
      user: req.user,
      action: "BULK_IMPORT_PARTIES",
      module: "MASTER",
      details: {
        totalReceived: parties.length,
        importedCount,
        updatedCount,
        errorCount: errors.length,
      },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Bulk import completed: ${importedCount} created, ${updatedCount} updated, ${errors.length} skipped.`,
      summary: {
        total: parties.length,
        imported: importedCount,
        updated: updatedCount,
        skipped: errors.length,
        errors,
      },
      parties: validParties,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export all parties for company
// @route   GET /api/v1/parties/export
// @access  Private
exports.exportParties = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const parties = await Party.find({ companyId, isActive: true }).sort({ name: 1 });

    const exportData = parties.map((p) => ({
      name: p.name,
      partyType: p.partyType,
      contactPerson: p.contactPerson || "",
      phone: p.phone || "",
      email: p.email || "",
      gstin: p.gstin || "",
      pan: p.pan || "",
      address: p.address?.street || "",
      city: p.address?.city || "",
      state: p.address?.state || "",
      pincode: p.address?.pincode || "",
      defaultPaymentMode: p.defaultPaymentMode,
      creditLimit: p.creditLimit,
      creditDays: p.creditDays,
    }));

    res.status(200).json({
      success: true,
      count: exportData.length,
      data: exportData,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Compute live unpaid invoice exposure, credit utilization, and aging for a Party.
 */
async function computePartyCreditExposure(companyId, party) {
  const unpaidInvoices = await Invoice.find({
    companyId,
    customerId: party._id,
    status: { $in: ["UNPAID", "PARTIALLY_PAID"] },
    balanceDue: { $gt: 0 },
  })
    .select("invoiceNumber invoiceDate balanceDue")
    .sort({ invoiceDate: 1 })
    .lean();

  const now = new Date();
  let outstandingBalance = 0;
  let maxOverdueDays = 0;
  let overdueInvoicesCount = 0;
  const creditDays = Number(party.creditDays || 0);

  for (const inv of unpaidInvoices) {
    outstandingBalance += Number(inv.balanceDue || 0);
    const ageDays = Math.floor((now - new Date(inv.invoiceDate)) / (1000 * 60 * 60 * 24));
    if (ageDays > maxOverdueDays) maxOverdueDays = ageDays;
    if (creditDays > 0 && ageDays > creditDays) {
      overdueInvoicesCount++;
    }
  }

  const creditLimit = Number(party.creditLimit || 0);
  const availableCredit =
    creditLimit > 0 ? Math.max(0, creditLimit - outstandingBalance) : null;
  const utilizationPercent =
    creditLimit > 0 ? Math.min(999, Math.round((outstandingBalance / creditLimit) * 100)) : 0;

  return {
    partyId: party._id,
    partyName: party.name,
    defaultPaymentMode: party.defaultPaymentMode || "TBB",
    creditLimit,
    creditDays,
    outstandingBalance,
    availableCredit,
    utilizationPercent,
    unpaidInvoicesCount: unpaidInvoices.length,
    overdueInvoicesCount,
    maxOverdueDays,
    isOverLimit: creditLimit > 0 && outstandingBalance >= creditLimit,
    isNearLimit:
      creditLimit > 0 &&
      outstandingBalance >= creditLimit * 0.8 &&
      outstandingBalance < creditLimit,
    isCreditDaysExceeded: creditDays > 0 && maxOverdueDays > creditDays,
  };
}

exports.computePartyCreditExposure = computePartyCreditExposure;

// @desc    Get live credit limit utilization & overdue status for a Party
// @route   GET /api/v1/parties/:id/credit-status
// @access  Private
exports.getPartyCreditStatus = async (req, res, next) => {
  try {
    const party = await Party.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    }).lean();
    if (!party) {
      return res.status(404).json({ success: false, message: "Party not found" });
    }
    const creditStatus = await computePartyCreditExposure(req.companyId, party);
    res.json({ success: true, creditStatus });
  } catch (error) {
    next(error);
  }
};


