const mongoose = require("mongoose");

const cashbookEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["CASH_IN", "CASH_OUT"],
      required: true,
    },
    category: {
      type: String,
      enum: ["BANK_WITHDRAWAL", "BANK_DEPOSIT", "OWNER_CAPITAL", "OTHER_IN", "OTHER_OUT"],
      default: "OTHER_IN",
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const cashbookDaySchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    openingBalance: {
      type: Number,
      default: 0,
    },
    manualEntries: [cashbookEntrySchema],
    closingBalance: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["OPEN", "CLOSED"],
      default: "OPEN",
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    closedAt: {
      type: Date,
      default: null,
    },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

cashbookDaySchema.index({ companyId: 1, branchId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("CashbookDay", cashbookDaySchema);

