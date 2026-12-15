const Broker = require("../models/Broker");
const Trip = require("../models/Trip");
const TripSettlement = require("../models/TripSettlement");
const { logAudit } = require("../utils/auditLogger");

// Helper: Auto-determine TDS Rate from PAN and Category
function getEffectiveTdsRate(pan, tdsCategory, customRate) {
  if (tdsCategory === "EXEMPT_DECLARATION_0PCT") return 0;
  if (tdsCategory === "COMPANY_2PCT") return 2;
  if (tdsCategory === "INDIVIDUAL_1PCT") return 1;

  if (typeof customRate === "number") return customRate;

  // Rule of thumb based on 4th character of PAN
  if (pan && pan.length >= 4) {
    const fourthChar = pan[3].toUpperCase();
    if (fourthChar === "P" || fourthChar === "H") return 1; // Individual / HUF
    return 2; // Company, Firm, AOP, Trust
  }
  return 1;
}

// 1. Get All Brokers with Filter & Pagination
exports.getBrokers = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const { search, isActive, tdsCategory, page = 1, limit = 50 } = req.query;

    const query = { companyId };

    if (isActive !== undefined && isActive !== "ALL") {
      query.isActive = isActive === "true" || isActive === true;
    }

    if (tdsCategory && tdsCategory !== "ALL") {
      query.tdsCategory = tdsCategory;
    }

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { name: regex },
        { phone: regex },
        { contactPerson: regex },
        { pan: regex },
      ];
    }

    const total = await Broker.countDocuments(query);
    const brokers = await Broker.find(query)
      .populate("branchId", "name branchCode city")
      .sort({ name: 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    // Summary KPI aggregation
    const kpiAgg = await Broker.aggregate([
      { $match: { companyId, isActive: true } },
      {
        $group: {
          _id: null,
          totalBrokers: { $sum: 1 },
          totalAgreedFreight: { $sum: "$totalAgreedFreight" },
          totalAdvances: { $sum: "$totalAdvances" },
          totalPaid: { $sum: "$totalPaid" },
          totalBalanceDue: { $sum: "$currentBalanceDue" },
        },
      },
    ]);

    const stats = kpiAgg[0] || {
      totalBrokers: total,
      totalAgreedFreight: 0,
      totalAdvances: 0,
      totalPaid: 0,
      totalBalanceDue: 0,
    };

    res.status(200).json({
      success: true,
      count: brokers.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      stats,
      brokers,
    });
  } catch (err) {
    next(err);
  }
};

// 2. Get Single Broker by ID (with recent market trips)
exports.getBrokerById = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const broker = await Broker.findOne({ _id: req.params.id, companyId }).populate(
      "branchId",
      "name branchCode city"
    );

    if (!broker) {
      return res.status(404).json({ success: false, message: "Broker / Supplier not found" });
    }

    // Fetch recent trips associated with this broker
    const recentTrips = await Trip.find({
      companyId,
      isMarketVehicle: true,
      $or: [
        { "marketVehicleDetails.brokerPan": broker.pan },
        { "marketVehicleDetails.brokerName": broker.name },
      ],
    })
      .sort({ tripDate: -1 })
      .limit(10)
      .select("tripNumber tripDate vehicleNumber destinationCity marketVehicleDetails status isSettled");

    res.status(200).json({
      success: true,
      broker,
      recentTrips,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Create New Broker
exports.createBroker = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const {
      name,
      contactPerson,
      phone,
      altPhone,
      email,
      pan,
      gstin,
      tdsCategory = "INDIVIDUAL_1PCT",
      customTdsRate,
      has10TruckDeclaration = false,
      declarationDocUrl = "",
      bankDetails = {},
      address = {},
      preferredRoutes = [],
      notes = "",
      branchId,
    } = req.body;

    if (!name || !phone || !pan) {
      return res.status(400).json({
        success: false,
        message: "Broker firm name, mobile number, and PAN card are required",
      });
    }

    const cleanPan = pan.trim().toUpperCase();

    // Check duplicate PAN in same company
    const existing = await Broker.findOne({ companyId, pan: cleanPan });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Broker with PAN ${cleanPan} already exists as "${existing.name}"`,
      });
    }

    const effectiveTdsRate = getEffectiveTdsRate(cleanPan, tdsCategory, customTdsRate);

    const broker = await Broker.create({
      companyId,
      branchId: branchId || req.user.branchId || null,
      name: name.trim(),
      contactPerson: (contactPerson || "").trim(),
      phone: phone.trim(),
      altPhone: (altPhone || "").trim(),
      email: (email || "").trim().toLowerCase(),
      pan: cleanPan,
      gstin: (gstin || "").trim().toUpperCase(),
      tdsCategory,
      tdsRate: effectiveTdsRate,
      has10TruckDeclaration,
      declarationDocUrl,
      bankDetails: {
        accountHolderName: bankDetails.accountHolderName || name.trim(),
        bankName: bankDetails.bankName || "",
        accountNumber: bankDetails.accountNumber || "",
        ifscCode: (bankDetails.ifscCode || "").trim().toUpperCase(),
        upiId: (bankDetails.upiId || "").trim(),
      },
      address: {
        street: address.street || "",
        city: address.city || "",
        state: address.state || "",
        pincode: address.pincode || "",
      },
      preferredRoutes: Array.isArray(preferredRoutes) ? preferredRoutes : [],
      notes,
      isActive: true,
    });

    await logAudit(
      companyId,
      req.user._id,
      "CREATE_BROKER",
      "Broker",
      broker._id,
      null,
      { name: broker.name, pan: broker.pan, phone: broker.phone },
      req
    );

    res.status(201).json({
      success: true,
      message: `Broker ${broker.name} created successfully`,
      broker,
    });
  } catch (err) {
    next(err);
  }
};

// 4. Update Broker
exports.updateBroker = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const broker = await Broker.findOne({ _id: req.params.id, companyId });

    if (!broker) {
      return res.status(404).json({ success: false, message: "Broker / Supplier not found" });
    }

    const {
      name,
      contactPerson,
      phone,
      altPhone,
      email,
      pan,
      gstin,
      tdsCategory,
      customTdsRate,
      has10TruckDeclaration,
      declarationDocUrl,
      bankDetails,
      address,
      preferredRoutes,
      notes,
      isActive,
    } = req.body;

    const oldData = { ...broker.toObject() };

    if (name) broker.name = name.trim();
    if (contactPerson !== undefined) broker.contactPerson = contactPerson.trim();
    if (phone) broker.phone = phone.trim();
    if (altPhone !== undefined) broker.altPhone = altPhone.trim();
    if (email !== undefined) broker.email = email.trim().toLowerCase();
    if (pan) broker.pan = pan.trim().toUpperCase();
    if (gstin !== undefined) broker.gstin = gstin.trim().toUpperCase();
    if (tdsCategory) broker.tdsCategory = tdsCategory;
    if (has10TruckDeclaration !== undefined) broker.has10TruckDeclaration = has10TruckDeclaration;
    if (declarationDocUrl !== undefined) broker.declarationDocUrl = declarationDocUrl;

    broker.tdsRate = getEffectiveTdsRate(broker.pan, broker.tdsCategory, customTdsRate);

    if (bankDetails) {
      broker.bankDetails = {
        ...broker.bankDetails,
        ...bankDetails,
        ifscCode: (bankDetails.ifscCode || broker.bankDetails?.ifscCode || "").trim().toUpperCase(),
      };
    }

    if (address) {
      broker.address = {
        ...broker.address,
        ...address,
      };
    }

    if (Array.isArray(preferredRoutes)) broker.preferredRoutes = preferredRoutes;
    if (notes !== undefined) broker.notes = notes;
    if (isActive !== undefined) broker.isActive = isActive;

    await broker.save();

    await logAudit(
      companyId,
      req.user._id,
      "UPDATE_BROKER",
      "Broker",
      broker._id,
      oldData,
      broker.toObject(),
      req
    );

    res.status(200).json({
      success: true,
      message: `Broker ${broker.name} updated successfully`,
      broker,
    });
  } catch (err) {
    next(err);
  }
};

// 5. Delete / Toggle Active Status
exports.deleteBroker = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const broker = await Broker.findOne({ _id: req.params.id, companyId });

    if (!broker) {
      return res.status(404).json({ success: false, message: "Broker / Supplier not found" });
    }

    broker.isActive = !broker.isActive;
    await broker.save();

    await logAudit(
      companyId,
      req.user._id,
      broker.isActive ? "ACTIVATE_BROKER" : "DEACTIVATE_BROKER",
      "Broker",
      broker._id,
      null,
      { name: broker.name, isActive: broker.isActive },
      req
    );

    res.status(200).json({
      success: true,
      message: `Broker ${broker.name} status changed to ${broker.isActive ? "ACTIVE" : "INACTIVE"}`,
      broker,
    });
  } catch (err) {
    next(err);
  }
};

// 6. Get Broker Statement of Account (Running Khata / Ledger)
exports.getBrokerLedger = async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const broker = await Broker.findOne({ _id: req.params.id, companyId });

    if (!broker) {
      return res.status(404).json({ success: false, message: "Broker / Supplier not found" });
    }

    const { startDate, endDate } = req.query;

    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }

    // 1. Find all trips for this broker
    const tripQuery = {
      companyId,
      isMarketVehicle: true,
      $or: [
        { "marketVehicleDetails.brokerPan": broker.pan },
        { "marketVehicleDetails.brokerName": new RegExp(`^${broker.name.trim()}$`, "i") },
      ],
    };
    if (Object.keys(dateFilter).length > 0) {
      tripQuery.tripDate = dateFilter;
    }

    const trips = await Trip.find(tripQuery)
      .populate("originBranchId", "name branchCode city")
      .sort({ tripDate: 1 });

    // 2. Find all settlements for this broker
    const settlementQuery = {
      companyId,
      settlementType: "BROKER_HIRE",
      $or: [
        { "brokerDetails.brokerPan": broker.pan },
        { "brokerDetails.brokerName": new RegExp(`^${broker.name.trim()}$`, "i") },
      ],
    };
    if (Object.keys(dateFilter).length > 0) {
      settlementQuery.settlementDate = dateFilter;
    }

    const settlements = await TripSettlement.find(settlementQuery)
      .populate("branchId", "name branchCode city")
      .sort({ settlementDate: 1 });

    // 3. Construct chronological ledger entries
    const ledgerEntries = [];

    // Trips add Agreed Freight (Credit) and Advances (Debit)
    trips.forEach((t) => {
      const mvd = t.marketVehicleDetails || {};
      const agreed = Number(mvd.agreedFreight) || 0;
      const cashAdv = Number(mvd.advancePaid) || Number(t.advanceToDriver) || 0;
      const fuelAdv = Number(mvd.fuelAdvance) || Number(t.fuelAdvance) || 0;
      const lhaNo = mvd.lhaNumber || `LHA-${t.tripNumber?.replace(/[^0-9]/g, "").slice(-4) || "0001"}`;

      // Credit: Agreed LHA Freight
      if (agreed > 0) {
        ledgerEntries.push({
          date: t.tripDate,
          docType: "LHA_FREIGHT",
          docNumber: lhaNo,
          refNumber: t.tripNumber,
          vehicleNumber: t.vehicleNumber,
          narration: `LHA Freight: ${t.originBranchId?.city || "Origin"} ➔ ${t.destinationCity}`,
          credit: agreed,
          debit: 0,
        });
      }

      // Debit: Dispatch Cash Advance
      if (cashAdv > 0) {
        ledgerEntries.push({
          date: t.tripDate,
          docType: "CASH_ADVANCE",
          docNumber: `ADV/${t.tripNumber}`,
          refNumber: t.tripNumber,
          vehicleNumber: t.vehicleNumber,
          narration: `Cash advance to driver at dispatch`,
          credit: 0,
          debit: cashAdv,
        });
      }

      // Debit: Diesel Pump Slip Advance
      if (fuelAdv > 0) {
        ledgerEntries.push({
          date: t.tripDate,
          docType: "DIESEL_ADVANCE",
          docNumber: mvd.fuelSlipNumber || `DSL/${t.tripNumber}`,
          refNumber: t.tripNumber,
          vehicleNumber: t.vehicleNumber,
          narration: `Fuel slip at ${mvd.fuelStationName || "En-route Pump"}`,
          credit: 0,
          debit: fuelAdv,
        });
      }
    });

    // Settlements add TDS, Claims, and Final Balance Payment (Debit)
    settlements.forEach((s) => {
      const bd = s.brokerDetails || {};
      const tds = Number(bd.tdsDeducted) || 0;
      const claims = Number(bd.shortageClaimDeducted) || 0;
      const latePenalty = Number(bd.lateDeliveryPenaltyDeducted) || 0;
      const netPaid = Number(bd.netPayableToBroker) || 0;

      if (tds > 0) {
        ledgerEntries.push({
          date: s.settlementDate,
          docType: "TDS_194C",
          docNumber: `TDS/${s.settlementNumber}`,
          refNumber: s.tripNumber,
          vehicleNumber: s.vehicleNumber,
          narration: `TDS u/s 194C @ ${bd.tdsRate || 1}% withheld`,
          credit: 0,
          debit: tds,
        });
      }

      if (claims > 0) {
        ledgerEntries.push({
          date: s.settlementDate,
          docType: "DAMAGE_CLAIM",
          docNumber: `CLM/${s.settlementNumber}`,
          refNumber: s.tripNumber,
          vehicleNumber: s.vehicleNumber,
          narration: `Shortage/damage cargo deduction`,
          credit: 0,
          debit: claims,
        });
      }

      if (latePenalty > 0) {
        ledgerEntries.push({
          date: s.settlementDate,
          docType: "PENALTY",
          docNumber: `PEN/${s.settlementNumber}`,
          refNumber: s.tripNumber,
          vehicleNumber: s.vehicleNumber,
          narration: `Late delivery transit penalty deduction`,
          credit: 0,
          debit: latePenalty,
        });
      }

      if (netPaid > 0) {
        ledgerEntries.push({
          date: s.settlementDate,
          docType: "BALANCE_PAYMENT",
          docNumber: s.settlementNumber,
          refNumber: s.tripNumber,
          vehicleNumber: s.vehicleNumber,
          narration: `Final balance paid via ${bd.paymentMode || "NEFT"} (Ref: ${bd.paymentReference || "Direct"})`,
          credit: 0,
          debit: netPaid,
        });
      }
    });

    // Sort all entries by date ascending
    ledgerEntries.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balance: Credit increases what we owe (+), Debit decreases (-)
    let runningBalance = 0;
    let totalCredit = 0;
    let totalDebit = 0;

    const entriesWithBalance = ledgerEntries.map((e) => {
      totalCredit += e.credit;
      totalDebit += e.debit;
      runningBalance += e.credit - e.debit;
      return {
        ...e,
        balance: runningBalance,
      };
    });

    // Update broker document total counters in background
    broker.totalTripsCount = trips.length;
    broker.totalAgreedFreight = totalCredit;
    broker.totalAdvances = trips.reduce(
      (acc, t) =>
        acc +
        (Number(t.marketVehicleDetails?.advancePaid) || Number(t.advanceToDriver) || 0) +
        (Number(t.marketVehicleDetails?.fuelAdvance) || Number(t.fuelAdvance) || 0),
      0
    );
    broker.totalPaid = settlements.reduce(
      (acc, s) => acc + (Number(s.brokerDetails?.netPayableToBroker) || 0),
      0
    );
    broker.currentBalanceDue = runningBalance;
    await broker.save();

    res.status(200).json({
      success: true,
      broker: {
        _id: broker._id,
        name: broker.name,
        contactPerson: broker.contactPerson,
        phone: broker.phone,
        pan: broker.pan,
        gstin: broker.gstin,
        tdsCategory: broker.tdsCategory,
        tdsRate: broker.tdsRate,
        bankDetails: broker.bankDetails,
      },
      summary: {
        totalTrips: trips.length,
        totalCredit,
        totalDebit,
        closingBalanceDue: runningBalance,
      },
      entries: entriesWithBalance,
    });
  } catch (err) {
    next(err);
  }
};

