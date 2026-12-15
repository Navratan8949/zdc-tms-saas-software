const mongoose = require("mongoose");

const officeExpenseSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company ID is required"],
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: [true, "Branch ID is required"],
      index: true,
    },
    voucherNumber: {
      type: String,
      required: [true, "Voucher number is required"],
      trim: true,
      index: true,
    },
    expenseCategory: {
      type: String,
      enum: [
        "OFFICE_RENT",
        "ELECTRICITY_WATER",
        "STAFF_SALARY",
        "TEA_PANTRY",
        "STATIONARY_PRINTING",
        "INTERNET_PHONE",
        "OFFICE_MAINTENANCE",
        "LEGAL_AUDIT",
        "MISC_PETTY_CASH",
      ],
      default: "MISC_PETTY_CASH",
      index: true,
    },
    expenseDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, "Expense amount is required"],
      min: [0, "Amount cannot be negative"],
    },
    paymentMode: {
      type: String,
      enum: ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"],
      default: "CASH",
    },
    paidTo: {
      type: String,
      required: [true, "Paid to (payee name/vendor) is required"],
      trim: true,
    },
    receiptNumber: {
      type: String,
      default: "",
      trim: true,
    },
    billReceiptPhotoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["APPROVED", "PENDING", "CANCELLED"],
      default: "APPROVED",
      index: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

// Compound indexes for branch, category and date queries
officeExpenseSchema.index({ companyId: 1, branchId: 1, expenseDate: -1 });
officeExpenseSchema.index({ companyId: 1, expenseCategory: 1, expenseDate: -1 });

module.exports = mongoose.model("OfficeExpense", officeExpenseSchema);

