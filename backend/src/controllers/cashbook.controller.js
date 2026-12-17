const CashbookDay = require("../models/CashbookDay");
const Receipt = require("../models/Receipt");
const OfficeExpense = require("../models/OfficeExpense");
const HighwayExpense = require("../models/HighwayExpense");
const Trip = require("../models/Trip");
const { LabourPayout } = require("../models/LabourWorker");

function resolveBranchId(req) {
  const b = req.query.branchId || req.body?.branchId;
  if (b && b !== "ALL") return b;
  if (
    req.user?.role !== "COMPANY_ADMIN" &&
    req.user?.role !== "SUPER_ADMIN" &&
    Array.isArray(req.user?.assignedBranches) &&
    req.user.assignedBranches.length > 0
  ) {
    return req.user.assignedBranches[0];
  }
  return null;
}

async function computeDayData(companyId, branchId, dateStr) {
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  const branchScope = branchId ? { branchId } : {};

  let dayDoc = await CashbookDay.findOne({ companyId, branchId: branchId || null, date: dateStr }).lean();

  // Auto-carry forward previous closed/saved day's closingBalance if no openingBalance saved yet
  let openingBalance = dayDoc?.openingBalance;
  if (openingBalance === undefined || openingBalance === null) {
    const prevDay = await CashbookDay.findOne({
      companyId,
      branchId: branchId || null,
      date: { $lt: dateStr },
    })
      .sort({ date: -1 })
      .lean();
    openingBalance = Number(prevDay?.closingBalance || 0);
  }

  const [receipts, trips, labourPayouts, officeExpenses, highwayExpenses] = await Promise.all([
    Receipt.find({
      companyId,
      ...branchScope,
      status: "ACTIVE",
      paymentMode: "CASH",
      receiptDate: { $gte: start, $lte: end },
    })
      .populate("customerId", "name")
      .limit(500)
      .lean(),
    Trip.find({
      companyId,
      ...branchScope,
      advanceToDriver: { $gt: 0 },
      createdAt: { $gte: start, $lte: end },
    })
      .select("tripNumber vehicleNumber driverName advanceToDriver createdAt")
      .limit(500)
      .lean(),
    LabourPayout.find({
      companyId,
      ...branchScope,
      paymentMode: "CASH",
      paidAt: { $gte: start, $lte: end },
    })
      .populate("workerId", "name category")
      .limit(500)
      .lean(),
    OfficeExpense.find({
      companyId,
      ...branchScope,
      paymentMode: "CASH",
      expenseDate: { $gte: start, $lte: end },
    })
      .limit(500)
      .lean(),
    HighwayExpense.find({
      companyId,
      ...branchScope,
      paymentMode: "CASH",
      expenseDate: { $gte: start, $lte: end },
    })
      .limit(500)
      .lean(),
  ]);

  const entries = [];
  let cashReceiptsTotal = 0;
  let driverAdvancesTotal = 0;
  let labourPayoutsTotal = 0;
  let pettyCashTotal = 0;
  let manualInTotal = 0;
  let manualOutTotal = 0;

  receipts.forEach((r) => {
    const amt = Number(r.totalSettledAmount || r.amountReceived || 0);
    cashReceiptsTotal += amt;
    entries.push({
      id: `rec-${r._id}`,
      time: r.receiptDate,
      source: "CASH_RECEIPT",
      label: `Cash Receipt ${r.receiptNumber}`,
      partyOrDesc: r.customerId?.name || "Customer Payment",
      cashIn: amt,
      cashOut: 0,
    });
  });

  trips.forEach((t) => {
    const amt = Number(t.advanceToDriver || 0);
    driverAdvancesTotal += amt;
    entries.push({
      id: `trip-${t._id}`,
      time: t.createdAt,
      source: "DRIVER_ADVANCE",
      label: `Driver Advance (${t.tripNumber})`,
      partyOrDesc: `${t.driverName || "Driver"} • ${t.vehicleNumber || ""}`,
      cashIn: 0,
      cashOut: amt,
    });
  });

  labourPayouts.forEach((p) => {
    const amt = Number(p.netPaid || 0);
    labourPayoutsTotal += amt;
    entries.push({
      id: `lab-${p._id}`,
      time: p.paidAt,
      source: "LABOUR_PAYOUT",
      label: `Labour Wage ${p.payoutNumber || ""}`,
      partyOrDesc: `${p.workerId?.name || "Worker"} (${p.periodLabel || ""})`,
      cashIn: 0,
      cashOut: amt,
    });
  });

  officeExpenses.forEach((e) => {
    const amt = Number(e.amount || 0);
    pettyCashTotal += amt;
    entries.push({
      id: `off-${e._id}`,
      time: e.expenseDate,
      source: "PETTY_CASH",
      label: `Office Expense (${e.expenseCategory || "Petty Cash"})`,
      partyOrDesc: e.description || e.paidTo || "Branch Petty Cash",
      cashIn: 0,
      cashOut: amt,
    });
  });

  highwayExpenses.forEach((e) => {
    const amt = Number(e.amount || 0);
    pettyCashTotal += amt;
    entries.push({
      id: `hwy-${e._id}`,
      time: e.expenseDate,
      source: "TRIP_CASH_EXPENSE",
      label: `Trip Cash Expense (${e.expenseType || "Highway"})`,
      partyOrDesc: e.description || e.location || "Trip Cash",
      cashIn: 0,
      cashOut: amt,
    });
  });

  (dayDoc?.manualEntries || []).forEach((m) => {
    const amt = Number(m.amount || 0);
    if (m.type === "CASH_IN") {
      manualInTotal += amt;
      entries.push({
        id: `man-${m._id}`,
        time: m.createdAt,
        source: m.category || "MANUAL_IN",
        label: m.category?.replace(/_/g, " ") || "Manual Cash In",
        partyOrDesc: m.description || "Galla Cash Addition",
        cashIn: amt,
        cashOut: 0,
      });
    } else {
      manualOutTotal += amt;
      entries.push({
        id: `man-${m._id}`,
        time: m.createdAt,
        source: m.category || "MANUAL_OUT",
        label: m.category?.replace(/_/g, " ") || "Manual Cash Out",
        partyOrDesc: m.description || "Bank Deposit / Cash Out",
        cashIn: 0,
        cashOut: amt,
      });
    }
  });

  entries.sort((a, b) => new Date(a.time) - new Date(b.time));

  const totalCashIn = cashReceiptsTotal + manualInTotal;
  const totalCashOut = driverAdvancesTotal + labourPayoutsTotal + pettyCashTotal + manualOutTotal;
  const closingBalance = Math.round(openingBalance + totalCashIn - totalCashOut);

  return {
    date: dateStr,
    branchId: branchId || null,
    status: dayDoc?.status || "OPEN",
    notes: dayDoc?.notes || "",
    closedAt: dayDoc?.closedAt || null,
    summary: {
      openingBalance,
      cashReceiptsTotal,
      manualInTotal,
      totalCashIn,
      driverAdvancesTotal,
      labourPayoutsTotal,
      pettyCashTotal,
      manualOutTotal,
      totalCashOut,
      closingBalance,
    },
    entries,
  };
}

// 1. Get Daily Cashbook Register
exports.getDailyCashbook = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const branchId = resolveBranchId(req);
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);

    const data = await computeDayData(companyId, branchId, dateStr);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// 2. Set Opening Balance
exports.setOpeningBalance = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const branchId = resolveBranchId(req);
    const dateStr = req.body.date || new Date().toISOString().slice(0, 10);
    const openingBalance = Number(req.body.openingBalance) || 0;

    const existing = await CashbookDay.findOne({ companyId, branchId: branchId || null, date: dateStr });
    if (existing?.status === "CLOSED") {
      return res.status(400).json({ success: false, message: "This day's cashbook is already closed." });
    }

    await CashbookDay.findOneAndUpdate(
      { companyId, branchId: branchId || null, date: dateStr },
      { $set: { openingBalance } },
      { upsert: true, returnDocument: "after" }
    );

    const data = await computeDayData(companyId, branchId, dateStr);
    res.status(200).json({ success: true, message: "Opening cash updated", data });
  } catch (err) {
    next(err);
  }
};

// 3. Add Manual Contra / Galla Entry
exports.addManualEntry = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const branchId = resolveBranchId(req);
    const dateStr = req.body.date || new Date().toISOString().slice(0, 10);
    const { type, category, amount, description } = req.body;

    if (!["CASH_IN", "CASH_OUT"].includes(type) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: "Valid type and amount > 0 required" });
    }

    const existing = await CashbookDay.findOne({ companyId, branchId: branchId || null, date: dateStr });
    if (existing?.status === "CLOSED") {
      return res.status(400).json({ success: false, message: "Day cashbook is closed; cannot add entries." });
    }

    await CashbookDay.findOneAndUpdate(
      { companyId, branchId: branchId || null, date: dateStr },
      {
        $push: {
          manualEntries: {
            type,
            category: category || (type === "CASH_IN" ? "BANK_WITHDRAWAL" : "BANK_DEPOSIT"),
            amount: Number(amount),
            description: String(description || "").trim(),
            createdBy: req.user?._id || null,
          },
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const data = await computeDayData(companyId, branchId, dateStr);
    res.status(201).json({ success: true, message: "Cashbook entry added", data });
  } catch (err) {
    next(err);
  }
};

// 4. Close & Verify Day Register
exports.closeDayCashbook = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const branchId = resolveBranchId(req);
    const dateStr = req.body.date || new Date().toISOString().slice(0, 10);
    const notes = String(req.body.notes || "").trim();

    const computed = await computeDayData(companyId, branchId, dateStr);

    await CashbookDay.findOneAndUpdate(
      { companyId, branchId: branchId || null, date: dateStr },
      {
        $set: {
          openingBalance: computed.summary.openingBalance,
          closingBalance: computed.summary.closingBalance,
          status: "CLOSED",
          notes,
          closedAt: new Date(),
          closedBy: req.user?._id || null,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const data = await computeDayData(companyId, branchId, dateStr);
    res.status(200).json({
      success: true,
      message: `Cashbook closed for ${dateStr}. Closing Cash-in-Hand: ₹${data.summary.closingBalance.toLocaleString("en-IN")}`,
      data,
    });
  } catch (err) {
    next(err);
  }
};

