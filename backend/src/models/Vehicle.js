const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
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
    vehicleNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    vehicleType: {
      type: String,
      default: "32 Ft Multi-Axle Container",
      trim: true,
    },
    bodyType: {
      type: String,
      enum: [
        "CONTAINER_32FT_MXL",
        "CONTAINER_32FT_SXL",
        "CONTAINER_24FT",
        "OPEN_BODY",
        "TRAILER_40FT",
        "FLATBED",
        "TANKER",
        "LCV_PICKUP",
      ],
      default: "CONTAINER_32FT_MXL",
    },
    ownershipType: {
      type: String,
      enum: ["OWNED", "ATTACHED", "MARKET"],
      default: "OWNED",
    },
    payloadCapacityKg: {
      type: Number,
      default: 15000,
    },
    grossVehicleWeightKg: {
      type: Number,
      default: 25000,
    },
    tareWeightKg: {
      type: Number,
      default: 10000,
    },
    rcNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    chassisNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    engineNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },

    // Compliance Expiry & Document URLs
    fitnessExpiry: {
      type: Date,
      default: null,
      index: true,
    },
    fitnessCertNumber: {
      type: String,
      default: "",
      trim: true,
    },
    fitnessDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    nationalPermitExpiry: {
      type: Date,
      default: null,
      index: true,
    },
    permitNumber: {
      type: String,
      default: "",
      trim: true,
    },
    permitType: {
      type: String,
      enum: ["ALL_INDIA_NP", "STATE_PERMIT", "HOME_STATE", "TEMPORARY"],
      default: "ALL_INDIA_NP",
    },
    permitDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    insuranceExpiry: {
      type: Date,
      default: null,
      index: true,
    },
    insurancePolicyNumber: {
      type: String,
      default: "",
      trim: true,
    },
    insuranceCompany: {
      type: String,
      default: "",
      trim: true,
    },
    insuranceType: {
      type: String,
      enum: ["COMPREHENSIVE", "THIRD_PARTY"],
      default: "COMPREHENSIVE",
    },
    insuranceDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    roadTaxExpiry: {
      type: Date,
      default: null,
    },
    roadTaxTokenNumber: {
      type: String,
      default: "",
      trim: true,
    },
    roadTaxDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    pucExpiry: {
      type: Date,
      default: null,
    },
    pucCertNumber: {
      type: String,
      default: "",
      trim: true,
    },
    pucDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    speedGovernorExpiry: {
      type: Date,
      default: null,
    },
    speedGovernorDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    // Telematics & Odometer
    gpsDeviceId: {
      type: String,
      default: "",
      trim: true,
    },
    gpsVendor: {
      type: String,
      default: "",
      trim: true,
    },
    currentOdometer: {
      type: Number,
      default: 0,
    },
    lastServiceOdometer: {
      type: Number,
      default: 0,
    },
    benchmarkMileageKmpl: {
      type: Number,
      default: 4.0,
    },

    // Advanced Telematics & IoT Hardware
    telematicsDetails: {
      provider: {
        type: String,
        enum: ["AIS140_IOT", "LOCONAV", "WHEELSEYE", "INTANGLES", "BLACKBUCK", "DRIVER_PHONE_GPS"],
        default: "AIS140_IOT",
      },
      deviceId: { type: String, default: "" },
      imei: { type: String, default: "" },
      batteryVoltage: { type: Number, default: 24.2 },
      signalStrength: { type: Number, default: 94 },
      satelliteCount: { type: Number, default: 14 },
      ignitionStatus: { type: Boolean, default: true },
      currentSpeedKmph: { type: Number, default: 0 },
      lastPingAt: { type: Date, default: null },
      lastLatitude: { type: Number, default: null },
      lastLongitude: { type: Number, default: null },
      lastLocationName: { type: String, default: "" },
      motionState: {
        type: String,
        enum: ["MOVING", "HALTED", "IDLE", "ATTENTION"],
        default: "IDLE",
      },
    },

    // FASTag Electronic Toll Collection
    fastagDetails: {
      tagId: { type: String, default: "" },
      bankName: { type: String, default: "ICICI Bank NETC" },
      walletBalance: { type: Number, default: 5000 },
      lowBalanceThreshold: { type: Number, default: 1000 },
      status: {
        type: String,
        enum: ["ACTIVE", "LOW_BALANCE", "BLACKLISTED", "EXEMPTED"],
        default: "ACTIVE",
      },
      lastRechargedAt: { type: Date, default: null },
      lastTollDeductedAt: { type: Date, default: null },
      lastTollPlazaName: { type: String, default: "" },
    },

    assignedDriverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
    },
    driverName: {
      type: String,
      default: "",
      trim: true,
    },
    driverPhone: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["AVAILABLE", "ON_TRIP", "MAINTENANCE", "INACTIVE"],
      default: "AVAILABLE",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    trafficChallans: [
      {
        challanNumber: { type: String, required: true, trim: true, uppercase: true },
        challanDate: { type: Date, default: Date.now },
        location: { type: String, default: "", trim: true },
        offence: { type: String, default: "", trim: true },
        amount: { type: Number, required: true, min: 0 },
        status: {
          type: String,
          enum: ["PENDING", "PAID", "CONTESTED"],
          default: "PENDING",
        },
        paidDate: { type: Date, default: null },
        paymentRef: { type: String, default: "", trim: true },
        remarks: { type: String, default: "", trim: true },
      },
    ],
  },
  { timestamps: true }
);

vehicleSchema.index({ companyId: 1, vehicleNumber: 1 }, { unique: true });

module.exports = mongoose.model("Vehicle", vehicleSchema);
