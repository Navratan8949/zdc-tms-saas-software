const mongoose = require("mongoose");

const tripSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    originBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
      index: true,
    },
    destinationBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    destinationCity: {
      type: String,
      required: true,
      trim: true,
    },
    tripNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    tripDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      default: "32 Ft Container",
      trim: true,
    },
    isMarketVehicle: {
      type: Boolean,
      default: false,
    },
    marketVehicleDetails: {
      brokerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Broker",
        default: null,
        index: true,
      },
      lhaNumber: { type: String, default: "", trim: true, index: true },
      brokerName: { type: String, default: "", trim: true },
      brokerPhone: { type: String, default: "", trim: true },
      brokerPan: { type: String, default: "", uppercase: true, trim: true },
      brokerAddress: { type: String, default: "", trim: true },
      agreedFreight: { type: Number, default: 0 },
      advancePaid: { type: Number, default: 0 },
      fuelAdvance: { type: Number, default: 0 },
      fuelStationName: { type: String, default: "" },
      fuelSlipNumber: { type: String, default: "" },
      tdsRate: { type: Number, default: 0 },
      tdsAmount: { type: Number, default: 0 },
      balancePayable: { type: Number, default: 0 },
      settlementStatus: {
        type: String,
        enum: ["PENDING", "PARTIAL", "SETTLED"],
        default: "PENDING",
        index: true,
      },
      settledAmount: { type: Number, default: 0 },
      settledAt: { type: Date, default: null },
      settlementId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "TripSettlement",
        default: null,
      },
    },
    driver: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, default: "", trim: true },
      licenseNumber: { type: String, default: "", uppercase: true, trim: true },
    },
    lrIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "LorryReceipt",
      },
    ],
    totalWeightKg: {
      type: Number,
      default: 0,
    },
    vehicleCapacityKg: {
      type: Number,
      default: 15000,
    },
    capacityUtilizationPercent: {
      type: Number,
      default: 0,
    },
    isOverloaded: {
      type: Boolean,
      default: false,
    },
    overloadOverrideReason: {
      type: String,
      default: "",
    },
    partLoadCostAllocation: {
      method: {
        type: String,
        enum: ["BY_WEIGHT", "BY_FREIGHT", "EQUAL", "NONE"],
        default: "NONE",
      },
      allocatedAt: { type: Date, default: null },
      totalAllocatedExpense: { type: Number, default: 0 },
      lrAllocations: [
        {
          lrId: { type: mongoose.Schema.Types.ObjectId, ref: "LorryReceipt" },
          lrNumber: { type: String, default: "" },
          weightKg: { type: Number, default: 0 },
          freightRevenue: { type: Number, default: 0 },
          ratioPercent: { type: Number, default: 0 },
          allocatedExpense: { type: Number, default: 0 },
          netMargin: { type: Number, default: 0 },
          marginPercent: { type: Number, default: 0 },
        },
      ],
    },
    totalPackages: {
      type: Number,
      default: 0,
    },
    advanceToDriver: {
      type: Number,
      default: 0,
    },
    fuelAdvance: {
      type: Number,
      default: 0,
    },
    odometerStart: {
      type: Number,
      default: 0,
    },
    odometerEnd: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["PLANNED", "DISPATCHED", "IN_TRANSIT", "ARRIVED", "COMPLETED", "CANCELLED"],
      default: "PLANNED",
      index: true,
    },
    dispatchedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isSettled: {
      type: Boolean,
      default: false,
      index: true,
    },
    ewayBillPartBUpdates: [
      {
        updatedAt: { type: Date, default: Date.now },
        previousVehicleNumber: { type: String, default: "" },
        newVehicleNumber: { type: String, required: true },
        reason: {
          type: String,
          enum: ["BREAKDOWN", "TRANSSHIPMENT", "FIRST_VEHICLE", "OTHER"],
          default: "TRANSSHIPMENT",
        },
        fromPlace: { type: String, default: "" },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        remarks: { type: String, default: "" },
      },
    ],
    transshipments: [
      {
        transshippedAt: { type: Date, default: Date.now },
        oldVehicleNumber: { type: String, required: true },
        newVehicleNumber: { type: String, required: true },
        oldDriverName: { type: String, default: "" },
        newDriverName: { type: String, default: "" },
        reason: {
          type: String,
          enum: ["BREAKDOWN", "TRANSSHIPMENT", "ACCIDENT", "OTHER"],
          default: "BREAKDOWN",
        },
        location: { type: String, default: "" },
        remarks: { type: String, default: "" },
        transshippedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],
    settlementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TripSettlement",
      default: null,
    },
    deliveryAcknowledgment: {
      deliveredAt: { type: Date, default: null },
      condition: {
        type: String,
        enum: ["OK", "SHORTAGE", "DAMAGED", "SHORTAGE_AND_DAMAGED"],
        default: "OK",
      },
      shortageDetails: { type: String, default: "" },
      shortPackages: { type: Number, default: 0 },
      damagedPackages: { type: Number, default: 0 },
      podUrl: { type: String, default: "" },
      receiverStampUrl: { type: String, default: "" },
      receiverSignatureUrl: { type: String, default: "" },
      cargoPhotos: [{ type: String }],
      receiverRemarks: { type: String, default: "" },
      receivedBy: { type: String, default: "" },
      receiverPhone: { type: String, default: "" },
      reportingDate: { type: Date, default: null },
      releaseDate: { type: Date, default: null },
      haltingHours: { type: Number, default: 0 },
      haltingDays: { type: Number, default: 0 },
      haltingAmount: { type: Number, default: 0 },
      claimCertificateIds: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "ClaimCertificate",
        },
      ],
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    notes: {
      type: String,
      default: "",
    },
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      speedKmh: { type: Number, default: 0 },
      heading: { type: Number, default: 0 },
      motionState: {
        type: String,
        enum: ["MOVING", "HALTED", "IDLE", "ATTENTION"],
        default: "IDLE",
      },
      haltReason: { type: String, default: "" },
      locationName: { type: String, default: "" },
      isRouteDeviated: { type: Boolean, default: false },
      deviationDistanceKm: { type: Number, default: 0 },
      deviationAlertMessage: { type: String, default: "" },
      updatedAt: { type: Date, default: null },
      source: { type: String, default: "DRIVER_PHONE" },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

tripSchema.index({ companyId: 1, originBranchId: 1, tripDate: -1 });
tripSchema.index({ companyId: 1, tripNumber: 1 }, { unique: true });
tripSchema.index({ companyId: 1, status: 1, createdAt: -1 });
tripSchema.index({ companyId: 1, vehicleNumber: 1, status: 1 });

module.exports = mongoose.model("Trip", tripSchema);

