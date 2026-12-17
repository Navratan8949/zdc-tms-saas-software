const mongoose = require("mongoose");

const creditDebitNoteSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },
    noteType: {
      type: String,
      enum: ["CREDIT_NOTE", "DEBIT_NOTE"],
      required: true,
      index: true,
    },
    noteNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    noteDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: true,
      index: true,
    },
    customerSnapshot: {
      name: { type: String, required: true },
      gstin: { type: String, default: "" },
      stateCode: { type: String, default: "" },
      state: { type: String, default: "" },
    },
    reasonCategory: {
      type: String,
      enum: [
        "WEIGHT_DIFFERENCE",
        "RATE_CORRECTION",
        "SHORT_DELIVERY_CLAIM",
        "DAMAGE_CLAIM",
        "DETENTION_ADJUSTMENT",
        "OTHER",
      ],
      default: "RATE_CORRECTION",
    },
    reasonDetails: {
      type: String,
      trim: true,
      default: "",
    },
    taxableAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    gstDetails: {
      gstType: {
        type: String,
        enum: ["RCM", "FORWARD_CHARGE", "EXEMPT"],
        default: "RCM",
      },
      sacCode: { type: String, default: "996511" },
      gstRatePercent: { type: Number, default: 5 },
      isInterState: { type: Boolean, default: false },
      cgstAmount: { type: Number, default: 0 },
      sgstAmount: { type: Number, default: 0 },
      igstAmount: { type: Number, default: 0 },
      totalGstAmount: { type: Number, default: 0 },
    },
    netNoteAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["ISSUED", "CANCELLED"],
      default: "ISSUED",
      index: true,
    },
    cancelReason: {
      type: String,
      trim: true,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

creditDebitNoteSchema.index({ companyId: 1, noteNumber: 1 }, { unique: true });

module.exports = mongoose.model("CreditDebitNote", creditDebitNoteSchema);

