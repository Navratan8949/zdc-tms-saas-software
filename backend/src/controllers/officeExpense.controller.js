const OfficeExpense = require("../models/OfficeExpense");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");

// Atomic sequential numbering generator for Expense Vouchers
async function getNextVoucherNumber(companyId, branchId, branchCode) {
  const currentYear = new Date().getFullYear().toString().slice(-2);
  const nextYear = (parseInt(currentYear) + 1).toString();
  const fySuffix = `-${currentYear}`;

  const prefix = `${branchCode || "HQ"}/EXP`;
  let series = await NumberingSeries.findOne({
    companyId,
    branchId: branchId || null,
    docType: "EXPENSE",
  });

  if (!series) {
    series = await NumberingSeries.create({
      companyId,
      branchId: branchId || null,
      docType: "EXPENSE",
      prefix,
      suffix: fySuffix,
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
  return `${updatedSeries.prefix || ""}${paddedNum}${updatedSeries.suffix || ""}`;
}

// @desc    Get all Office & Petty Expenses
// @route   GET /api/v1/expenses/office
// @access  Private
exports.getOfficeExpenses = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { branchId, category, search, startDate, endDate, status } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (category && category !== "ALL") {
      query.expenseCategory = category;
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (startDate || endDate) {
      query.expenseDate = {};
      if (startDate) query.expenseDate.$gte = new Date(startDate);
      if (endDate) query.expenseDate.$lte = new Date(endDate);
    }

    if (search) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { voucherNumber: searchRegex },
        { paidTo: searchRegex },
        { receiptNumber: searchRegex },
        { notes: searchRegex },
      ];
    }

    const expenses = await OfficeExpense.find(query)
      .populate("branchId", "name code city")
      .populate("recordedBy", "fullName email role")
      .sort({ expenseDate: -1, createdAt: -1 });

    // Compute aggregated KPIs
    const activeExpenses = expenses.filter((e) => e.status !== "CANCELLED");
    const totalExpenses = activeExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    const categoryBreakdown = {};
    activeExpenses.forEach((e) => {
      categoryBreakdown[e.expenseCategory] =
        (categoryBreakdown[e.expenseCategory] || 0) + (e.amount || 0);
    });

    res.status(200).json({
      success: true,
      count: expenses.length,
      stats: {
        totalExpenses,
        activeCount: activeExpenses.length,
        rentTotal: categoryBreakdown["OFFICE_RENT"] || 0,
        electricityTotal: categoryBreakdown["ELECTRICITY_WATER"] || 0,
        salariesTotal: categoryBreakdown["STAFF_SALARY"] || 0,
        teaPantryTotal: categoryBreakdown["TEA_PANTRY"] || 0,
        stationaryTotal: categoryBreakdown["STATIONARY_PRINTING"] || 0,
        maintenanceTotal: categoryBreakdown["OFFICE_MAINTENANCE"] || 0,
        pettyCashTotal: categoryBreakdown["MISC_PETTY_CASH"] || 0,
        categoryBreakdown,
      },
      expenses,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new Office / Petty Expense Voucher
// @route   POST /api/v1/expenses/office
// @access  Private
exports.createOfficeExpense = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const {
      branchId,
      expenseCategory,
      amount,
      paymentMode,
      paidTo,
      receiptNumber,
      billReceiptPhotoUrl,
      notes,
      expenseDate,
    } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid expense amount greater than 0.",
      });
    }

    if (!paidTo || !paidTo.trim()) {
      return res.status(400).json({
        success: false,
        message: "Paid To (Vendor / Payee / Recipient name) is required.",
      });
    }

    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (!effectiveBranchId) {
      return res.status(400).json({
        success: false,
        message: "Branch ID is required for recording an office expense.",
      });
    }

    const branch = await Branch.findOne({ _id: effectiveBranchId, companyId });
    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Target branch not found or does not belong to your company.",
      });
    }

    const voucherNumber = await getNextVoucherNumber(
      companyId,
      branch._id,
      branch.code
    );

    const expense = await OfficeExpense.create({
      companyId,
      branchId: branch._id,
      voucherNumber,
      expenseCategory: expenseCategory || "MISC_PETTY_CASH",
      amount: Number(amount),
      paymentMode: paymentMode || "CASH",
      paidTo: paidTo.trim(),
      receiptNumber: (receiptNumber || "").trim(),
      billReceiptPhotoUrl: billReceiptPhotoUrl || "",
      notes: (notes || "").trim(),
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      recordedBy: req.user?._id || null,
      status: "APPROVED",
    });

    const populated = await OfficeExpense.findById(expense._id)
      .populate("branchId", "name code city")
      .populate("recordedBy", "fullName email role");

    res.status(201).json({
      success: true,
      message: `Expense voucher ${voucherNumber} recorded successfully!`,
      expense: populated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single Office Expense Voucher
// @route   GET /api/v1/expenses/office/:id
// @access  Private
exports.getOfficeExpenseById = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const expense = await OfficeExpense.findOne({
      _id: req.params.id,
      companyId,
    })
      .populate("branchId", "name code city address gstin phone")
      .populate("recordedBy", "fullName email role");

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense voucher not found.",
      });
    }

    res.status(200).json({
      success: true,
      expense,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel Office Expense Voucher
// @route   PUT /api/v1/expenses/office/:id/cancel
// @access  Private
exports.cancelOfficeExpense = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { reason } = req.body;

    const expense = await OfficeExpense.findOne({
      _id: req.params.id,
      companyId,
    });

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense voucher not found.",
      });
    }

    if (expense.status === "CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "Expense voucher is already cancelled.",
      });
    }

    expense.status = "CANCELLED";
    expense.notes = `${expense.notes || ""} [CANCELLED: ${reason || "No reason specified"}]`.trim();
    await expense.save();

    res.status(200).json({
      success: true,
      message: `Expense voucher ${expense.voucherNumber} has been cancelled.`,
      expense,
    });
  } catch (error) {
    next(error);
  }
};

