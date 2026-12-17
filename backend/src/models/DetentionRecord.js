const mongoose = require("mongoose");

const detentionRecordSchema = new mongoose.Schema(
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
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
      index: true,
    },
    lrId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LorryReceipt",
      default: null,
    },
    partyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      default: null,
    },
    vehicleNumber: {
      type: String,
      required: [true, "Vehicle number is required"],
      trim: true,
      uppercase: true,
    },
    pointType: {
      type: String,
      enum: ["LOADING_POINT", "UNLOADING_POINT"],
      default: "UNLOADING_POINT",
    },
    locationCity: {
      type: String,
      trim: true,
      default: "",
    },
    arrivedAt: {
      type: Date,
      required: [true, "Arrival date & time is required"],
    },
    releasedAt: {
      type: Date,
      default: null,
    },
    freeHours: {
      type: Number,
      default: 24,
      min: 0,
    },
    totalWaitHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    chargeableHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    chargeableDays: {
      type: Number,
      default: 0,
      min: 0,
    },
    ratePerDay: {
      type: Number,
      default: 1500,
      min: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    billingTarget: {
      type: String,
      enum: ["PARTY_INVOICE", "MARKET_SETTLEMENT", "BOTH"],
      default: "PARTY_INVOICE",
    },
    status: {
      type: String,
      enum: ["OPEN", "APPROVED", "ADDED_TO_INVOICE", "ADDED_TO_SETTLEMENT", "WAIVED"],
      default: "OPEN",
      index: true,
    },
    linkedInvoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },
    linkedSettlementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TripSettlement",
      default: null,
    },
    notes: {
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

detentionRecordSchema.index({ companyId: 1, status: 1, arrivedAt: -1 });

module.exports = mongoose.model("DetentionRecord", detentionRecordSchema);

