const mongoose = require("mongoose");

const fastagTransactionSchema = new mongoose.Schema(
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
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
      index: true,
    },
    tripNumber: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    tagId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    bankName: {
      type: String,
      default: "ICICI Bank NETC",
      trim: true,
    },
    tollPlazaName: {
      type: String,
      required: true,
      trim: true,
    },
    tollPlazaCode: {
      type: String,
      default: "",
      trim: true,
    },
    highwayCode: {
      type: String,
      default: "NH-48",
      trim: true,
    },
    laneCode: {
      type: String,
      default: "LANE_02_FASTAG",
      trim: true,
    },
    transactionDateTime: {
      type: Date,
      default: Date.now,
      index: true,
    },
    tollAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    bankRefNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    walletBalanceAfter: {
      type: Number,
      default: 0,
    },
    allocationStatus: {
      type: String,
      enum: ["AUTO_ALLOCATED", "MANUALLY_ALLOCATED", "UNALLOCATED"],
      default: "AUTO_ALLOCATED",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["SUCCESS", "PENDING", "FAILED", "DISPUTED"],
      default: "SUCCESS",
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

fastagTransactionSchema.index({ companyId: 1, transactionDateTime: -1 });
fastagTransactionSchema.index({ companyId: 1, vehicleNumber: 1 });
fastagTransactionSchema.index({ companyId: 1, tripId: 1 });

module.exports = mongoose.model("FastagTransaction", fastagTransactionSchema);

