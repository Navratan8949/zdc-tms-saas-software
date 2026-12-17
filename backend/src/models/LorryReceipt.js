const crypto = require("crypto");
const mongoose = require("mongoose");

const lorryReceiptSchema = new mongoose.Schema(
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
    lrNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    trackingId: {
      type: String,
      uppercase: true,
      trim: true,
    },
    lrDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },
    bookingNumber: {
      type: String,
      default: "",
    },
    loadType: {
      type: String,
      enum: ["FTL", "PTL"],
      default: "PTL",
    },
    originCity: {
      type: String,
      required: true,
      trim: true,
    },
    destinationCity: {
      type: String,
      required: true,
      trim: true,
    },
    deliveryAddress: {
      type: String,
      default: "",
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
    billingParty: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
    },
    eWayBillNumber: {
      type: String,
      trim: true,
      default: "",
    },
    eWayBillExpiry: {
      type: Date,
      default: null,
    },
    eWayBillPartBVehicle: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    eWayBillPartBUpdatedAt: {
      type: Date,
      default: null,
    },
    eWayBillExtendedCount: {
      type: Number,
      default: 0,
    },
    consignorInvoiceNumber: {
      type: String,
      trim: true,
      default: "",
    },
    declaredValue: {
      type: Number,
      default: 0,
    },
    cargoDetails: [
      {
        description: { type: String, required: true },
        packagingType: { type: String, default: "BAGS" },
        quantity: { type: Number, required: true, default: 1 },
        actualWeightKg: { type: Number, required: true, default: 0 },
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
    freightBreakup: {
      rateType: { type: String, default: "PER_KG" },
      freightRate: { type: Number, default: 0 },
      basicFreight: { type: Number, default: 0 },
      hamali: { type: Number, default: 0 },
      doorDelivery: { type: Number, default: 0 },
      stationaryLR: { type: Number, default: 0 },
      insuranceRisk: { type: Number, default: 0 },
      otherCharges: { type: Number, default: 0 },
      subTotal: { type: Number, default: 0 },
      gstType: { type: String, default: "RCM" },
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
    riskType: {
      type: String,
      enum: ["OWNERS_RISK", "CARRIERS_RISK"],
      default: "OWNERS_RISK",
    },
    status: {
      type: String,
      enum: ["GENERATED", "LOADED", "IN_TRANSIT", "ARRIVED", "DELIVERED", "CANCELLED"],
      default: "GENERATED",
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
    },
    tripNumber: {
      type: String,
      default: "",
    },
    allocatedTripCost: {
      type: Number,
      default: 0,
    },
    tripOperatingMargin: {
      type: Number,
      default: 0,
    },
    isBilled: {
      type: Boolean,
      default: false,
      index: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },
    invoiceNumber: {
      type: String,
      default: "",
    },
    printCount: {
      type: Number,
      default: 0,
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    pod: {
      deliveredAt: { type: Date, default: null },
      receivedBy: { type: String, default: "" },
      receiverPhone: { type: String, default: "" },
      receiverSignatureUrl: { type: String, default: "" },
      receiverStampUrl: { type: String, default: "" },
      podPhotoUrl: { type: String, default: "" },
      cargoPhotos: [{ type: String }],
      remarks: { type: String, default: "" },
      condition: {
        type: String,
        enum: ["OK", "SHORTAGE", "DAMAGED", "SHORTAGE_AND_DAMAGED"],
        default: "OK",
      },
      shortageDetails: { type: String, default: "" },
      shortPackages: { type: Number, default: 0 },
      damagedPackages: { type: Number, default: 0 },
      claimCertificateId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ClaimCertificate",
        default: null,
      },
      reportingDate: { type: Date, default: null },
      releaseDate: { type: Date, default: null },
      haltingHours: { type: Number, default: 0 },
      haltingDays: { type: Number, default: 0 },
      haltingCharges: { type: Number, default: 0 },
      physicalPod: {
        status: {
          type: String,
          enum: [
            "PENDING_FROM_DRIVER",
            "RECEIVED_AT_HUB",
            "COURIER_DISPATCHED",
            "ACKNOWLEDGED_BY_CLIENT",
          ],
          default: "PENDING_FROM_DRIVER",
        },
        hubReceivedAt: { type: Date, default: null },
        courierName: { type: String, default: "", trim: true },
        awbNumber: { type: String, default: "", trim: true, uppercase: true },
        dispatchedAt: { type: Date, default: null },
        acknowledgedAt: { type: Date, default: null },
        acknowledgedBy: { type: String, default: "", trim: true },
        remarks: { type: String, default: "", trim: true },
      },
    },
    godownBay: {
      type: String,
      default: "",
      trim: true,
    },
    godownNotes: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

lorryReceiptSchema.index({ companyId: 1, branchId: 1, lrDate: -1 });
lorryReceiptSchema.index({ companyId: 1, lrNumber: 1 }, { unique: true });
lorryReceiptSchema.index({ trackingId: 1 }, { unique: true, sparse: true });
lorryReceiptSchema.index({ companyId: 1, status: 1, createdAt: -1 });

lorryReceiptSchema.pre("save", async function () {
  if (!this.trackingId) {
    const Model = this.constructor;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = `TMS${crypto.randomInt(1000000000, 9999999999)}`;
      const exists = await Model.exists({ trackingId: candidate });
      if (!exists) {
        this.trackingId = candidate;
        break;
      }
    }
    if (!this.trackingId) {
      this.trackingId = `TMS${Date.now().toString().slice(-10)}`;
    }
  }
});

module.exports = mongoose.model("LorryReceipt", lorryReceiptSchema);

