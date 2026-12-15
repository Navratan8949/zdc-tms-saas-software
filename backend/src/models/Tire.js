const mongoose = require("mongoose");

const inspectionLogSchema = new mongoose.Schema(
  {
    inspectionDate: { type: Date, default: Date.now },
    treadDepthMm: { type: Number, required: true },
    airPressurePsi: { type: Number, default: 110 },
    inspectorName: { type: String, default: "Workshop Foreman" },
    conditionNotes: { type: String, default: "" },
  },
  { _id: true }
);

const retreadingHistorySchema = new mongoose.Schema(
  {
    vendorName: { type: String, required: true },
    sentDate: { type: Date, default: Date.now },
    returnedDate: { type: Date, default: null },
    retreadCost: { type: Number, default: 0 },
    invoiceNumber: { type: String, default: "" },
    startingTreadMm: { type: Number, default: 14 },
    status: {
      type: String,
      enum: ["IN_PROGRESS", "COMPLETED", "REJECTED"],
      default: "IN_PROGRESS",
    },
    notes: { type: String, default: "" },
  },
  { _id: true }
);

const fitmentHistorySchema = new mongoose.Schema(
  {
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle" },
    vehicleNumber: { type: String, required: true },
    position: {
      type: String,
      enum: [
        "FL", "FR",
        "R1-LO", "R1-LI", "R1-RO", "R1-RI",
        "R2-LO", "R2-LI", "R2-RO", "R2-RI",
        "SP1", "SP2"
      ],
      required: true,
    },
    mountDate: { type: Date, default: Date.now },
    mountOdometer: { type: Number, default: 0 },
    dismountDate: { type: Date, default: null },
    dismountOdometer: { type: Number, default: null },
    distanceCoveredKm: { type: Number, default: 0 },
    dismountReason: { type: String, default: "" },
  },
  { _id: true }
);

const tireSchema = new mongoose.Schema(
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
    serialNumber: {
      type: String,
      required: [true, "Tire serial number is required"],
      trim: true,
      uppercase: true,
      index: true,
    },
    brand: {
      type: String,
      required: true,
      enum: ["MRF", "APOLLO", "JK_TYRE", "CEAT", "BRIDGESTONE", "GOODYEAR", "MICHELIN", "OTHER"],
      default: "APOLLO",
    },
    modelName: {
      type: String,
      default: "Commercial Radial HD",
      trim: true,
    },
    size: {
      type: String,
      default: "295/90 R20",
      trim: true,
    },
    constructionType: {
      type: String,
      enum: ["RADIAL", "NYLON", "TUBELESS", "TUBE"],
      default: "RADIAL",
    },
    stage: {
      type: String,
      enum: ["ORIGINAL_TREAD", "RETREAD_1", "RETREAD_2", "RETREAD_3", "SCRAP"],
      default: "ORIGINAL_TREAD",
    },
    status: {
      type: String,
      enum: ["IN_STOCK", "FITTED", "IN_RETREADING", "SCRAPPED"],
      default: "IN_STOCK",
      index: true,
    },
    // Tread Depth (mm)
    initialTreadMm: { type: Number, default: 16.0 },
    currentTreadMm: { type: Number, default: 16.0 },
    minAllowedTreadMm: { type: Number, default: 3.0 },

    // Financials & Cost Per KM (CPK)
    purchaseCost: { type: Number, default: 0 },
    totalRetreadCost: { type: Number, default: 0 },
    purchaseDate: { type: Date, default: Date.now },
    purchaseVendor: { type: String, default: "" },
    purchaseInvoiceNumber: { type: String, default: "" },

    // Active Fitment Tracking
    activeFitment: {
      vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: "Vehicle", default: null },
      vehicleNumber: { type: String, default: "" },
      position: {
        type: String,
        enum: [
          "",
          "FL", "FR",
          "R1-LO", "R1-LI", "R1-RO", "R1-RI",
          "R2-LO", "R2-LI", "R2-RO", "R2-RI",
          "SP1", "SP2"
        ],
        default: "",
      },
      mountDate: { type: Date, default: null },
      mountOdometer: { type: Number, default: 0 },
    },

    lifetimeKm: { type: Number, default: 0 },
    costPerKm: { type: Number, default: 0 }, // Auto-computed: (purchaseCost + retreadCosts) / lifetimeKm

    fitmentHistory: [fitmentHistorySchema],
    inspectionLogs: [inspectionLogSchema],
    retreadingHistory: [retreadingHistorySchema],

    remarks: { type: String, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee uniqueness of serialNumber within the same tenant company
tireSchema.index({ companyId: 1, serialNumber: 1 }, { unique: true });

// Auto-calculate Cost-Per-KM (CPK) before saving
tireSchema.pre("save", function () {
  const totalInvested = (this.purchaseCost || 0) + (this.totalRetreadCost || 0);
  if (this.lifetimeKm && this.lifetimeKm > 0) {
    this.costPerKm = Number((totalInvested / this.lifetimeKm).toFixed(2));
  } else {
    this.costPerKm = 0;
  }
});

module.exports = mongoose.model("Tire", tireSchema);

