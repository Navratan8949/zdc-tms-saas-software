const mongoose = require("mongoose");

const claimCertificateSchema = new mongoose.Schema(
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
    certificateNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    certificateType: {
      type: String,
      enum: ["SHORTAGE", "DAMAGE", "SHORTAGE_AND_DAMAGE", "DETENTION_HALTING"],
      required: true,
      default: "SHORTAGE",
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true,
      index: true,
    },
    lrId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LorryReceipt",
      required: false,
      index: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    // Parties & Vehicle Snapshot
    tripNumber: { type: String, default: "" },
    lrNumber: { type: String, default: "" },
    consignorName: { type: String, default: "" },
    consigneeName: { type: String, default: "" },
    consigneePhone: { type: String, default: "" },
    vehicleNumber: { type: String, default: "" },
    driverName: { type: String, default: "" },
    driverPhone: { type: String, default: "" },
    transporterBrokerName: { type: String, default: "" },
    originCity: { type: String, default: "" },
    destinationCity: { type: String, default: "" },

    // Discrepancy Data (Shortage & Damage)
    bookedPackages: { type: Number, default: 0 },
    receivedPackages: { type: Number, default: 0 },
    shortPackages: { type: Number, default: 0 },
    damagedPackages: { type: Number, default: 0 },
    damageSeverity: {
      type: String,
      enum: ["NONE", "MINOR_LEAKAGE", "CARTON_CRUSHED", "WATER_DAMAGE", "TOTAL_LOSS"],
      default: "NONE",
    },
    discrepancyDescription: { type: String, default: "" },
    claimedAmount: { type: Number, default: 0 }, // Value claimed by customer / consignee
    settledAmount: { type: Number, default: 0 }, // Mutually settled compensation amount
    liabilityAssignedTo: {
      type: String,
      enum: ["TRANSPORTER", "DRIVER", "MARKET_BROKER", "CONSIGNOR_PACKAGING", "INSURANCE_CLAIM"],
      default: "TRANSPORTER",
    },

    // Detention & Halting Demurrage Data
    reportingDate: { type: Date, default: null }, // Arrival at godown
    releaseDate: { type: Date, default: null }, // Unloading completion
    freeHoursAllowed: { type: Number, default: 24 },
    totalHaltingHours: { type: Number, default: 0 },
    haltingDaysBilled: { type: Number, default: 0 },
    haltingRatePerDay: { type: Number, default: 1500 },
    totalHaltingCharges: { type: Number, default: 0 },

    // Multi-factor e-POD Verification & Media
    receiverName: { type: String, default: "" },
    receiverDesignation: { type: String, default: "" },
    receiverStampUrl: { type: String, default: "" },
    receiverSignatureUrl: { type: String, default: "" },
    cargoPhotos: [{ type: String }],
    remarks: { type: String, default: "" },

    // Settlement Status & Accounting Linkages
    status: {
      type: String,
      enum: ["REPORTED", "UNDER_REVIEW", "SETTLED", "REJECTED"],
      default: "REPORTED",
      index: true,
    },
    settlementNotes: { type: String, default: "" },
    settledAt: { type: Date, default: null },
    settledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    settlementDeductedInTripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TripSettlement",
      default: null,
    },
    settlementDeductedInInvoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

claimCertificateSchema.index({ companyId: 1, branchId: 1, createdAt: -1 });
claimCertificateSchema.index({ companyId: 1, certificateNumber: 1 }, { unique: true });

module.exports = mongoose.model("ClaimCertificate", claimCertificateSchema);
