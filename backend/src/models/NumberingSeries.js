const mongoose = require("mongoose");

const numberingSeriesSchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },
    docType: {
      type: String,
      enum: [
        "BOOKING",
        "LR",
        "TRIP",
        "INVOICE",
        "PAYMENT",
        "VOUCHER",
        "EXPENSE",
        "CLAIM",
        "LHA",
        "RECEIPT",
        "PAYROLL",
        "QUOTATION",
        "CREDIT_NOTE",
        "DEBIT_NOTE",
        "LABOUR_PAYOUT",
      ],
      required: [true, "Document type is required"],
    },
    prefix: {
      type: String,
      required: [true, "Prefix is required (e.g., DEL/LR)"],
      trim: true,
      uppercase: true,
    },
    suffix: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    currentNumber: {
      type: Number,
      default: 0,
    },
    paddingLength: {
      type: Number,
      default: 4, // e.g. 0001
    },
  },
  { timestamps: true }
);

// Compound unique index per document type per branch per company
numberingSeriesSchema.index(
  { companyId: 1, branchId: 1, docType: 1 },
  { unique: true }
);

module.exports = mongoose.model("NumberingSeries", numberingSeriesSchema);

