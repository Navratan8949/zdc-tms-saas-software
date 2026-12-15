const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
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
    bookingNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    bookingDate: {
      type: Date,
      default: Date.now,
    },
    loadType: {
      type: String,
      enum: ["FTL", "PTL"],
      default: "PTL",
      required: true,
    },
    originCity: {
      type: String,
      required: [true, "Origin city is required"],
      trim: true,
    },
    destinationCity: {
      type: String,
      required: [true, "Destination city is required"],
      trim: true,
    },
    consignorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: true,
    },
    consignor: {
      name: { type: String, required: true },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
      address: {
        street: { type: String, default: "" },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        pincode: { type: String, default: "" },
      },
    },
    consigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: true,
    },
    consignee: {
      name: { type: String, required: true },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
      address: {
        street: { type: String, default: "" },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        pincode: { type: String, default: "" },
      },
    },
    billingPartyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      default: null,
    },
    items: [
      {
        commodityId: { type: mongoose.Schema.Types.ObjectId, ref: "Commodity", default: null },
        commodityName: { type: String, required: true },
        packagingType: { type: String, default: "BAGS" },
        quantity: { type: Number, required: true, default: 1 },
        actualWeightKg: { type: Number, required: true, default: 0 },
        volumetricWeightKg: { type: Number, default: 0 },
        chargedWeightKg: { type: Number, required: true, default: 0 },
      },
    ],
    totalPackages: {
      type: Number,
      default: 1,
    },
    totalActualWeightKg: {
      type: Number,
      default: 0,
    },
    totalChargedWeightKg: {
      type: Number,
      default: 0,
    },
    charges: {
      rateType: { type: String, enum: ["PER_KG", "PER_TON", "FLAT_TRUCK"], default: "PER_KG" },
      freightRate: { type: Number, default: 0 },
      basicFreight: { type: Number, default: 0 },
      hamali: { type: Number, default: 0 },
      doorDelivery: { type: Number, default: 0 },
      stationaryLR: { type: Number, default: 0 },
      insuranceRisk: { type: Number, default: 0 },
      otherCharges: { type: Number, default: 0 },
      subTotal: { type: Number, default: 0 },
      gstType: { type: String, enum: ["RCM", "FORWARD_CHARGE", "EXEMPT"], default: "RCM" },
      gstPercent: { type: Number, default: 5 },
      gstAmount: { type: Number, default: 0 },
      netTotal: { type: Number, default: 0 },
    },
    paymentMode: {
      type: String,
      enum: ["PAID", "TO-PAY", "TBB"],
      default: "TBB",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["CONFIRMED", "LR_GENERATED", "CANCELLED"],
      default: "CONFIRMED",
      index: true,
    },
    lrId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LorryReceipt",
      default: null,
    },
    lrNumber: {
      type: String,
      default: "",
    },
    remarks: {
      type: String,
      default: "",
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

bookingSchema.index({ companyId: 1, branchId: 1, bookingDate: -1 });
bookingSchema.index({ companyId: 1, bookingNumber: 1 }, { unique: true });
bookingSchema.index({ companyId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);

