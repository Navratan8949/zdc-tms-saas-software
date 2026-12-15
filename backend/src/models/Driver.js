const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    altPhone: {
      type: String,
      default: "",
      trim: true,
    },

    // Commercial Licensing & Document Compliance
    licenseNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    licenseExpiry: {
      type: Date,
      default: null,
      index: true,
    },
    licenseClass: {
      type: String,
      enum: ["HMV", "HGMV", "TRANS", "LMV", "OTHER"],
      default: "HGMV",
    },
    issuingRTO: {
      type: String,
      default: "",
      trim: true,
    },
    licenseDocUrl: {
      type: String,
      default: "",
      trim: true,
    },

    // Identity & Medical
    aadhaarNumber: {
      type: String,
      default: "",
      trim: true,
    },
    aadhaarDocUrl: {
      type: String,
      default: "",
      trim: true,
    },
    medicalFitnessDate: {
      type: Date,
      default: null,
    },
    medicalDocUrl: {
      type: String,
      default: "",
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"],
      default: "UNKNOWN",
    },
    emergencyContactName: {
      type: String,
      default: "",
      trim: true,
    },
    emergencyContactPhone: {
      type: String,
      default: "",
      trim: true,
    },

    assignedVehicleNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    driverType: {
      type: String,
      enum: ["PERMANENT", "CONTRACT", "MARKET"],
      default: "PERMANENT",
    },
    address: {
      type: String,
      default: "",
    },
    panNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    salaryConfig: {
      baseSalary: { type: Number, default: 18000 },
      perTripIncentive: { type: Number, default: 1000 },
      dailyBattaRate: { type: Number, default: 500 },
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      ifscCode: { type: String, default: "" },
    },

    // Performance & Safety Records
    tripsCompleted: {
      type: Number,
      default: 0,
    },
    incidentCount: {
      type: Number,
      default: 0,
    },
    rating: {
      type: Number,
      default: 4.5,
      min: 1.0,
      max: 5.0,
    },

    status: {
      type: String,
      enum: ["AVAILABLE", "ON_DUTY", "ON_LEAVE", "INACTIVE"],
      default: "AVAILABLE",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    khataEntries: [
      {
        date: { type: Date, default: Date.now },
        type: {
          type: String,
          enum: ["ADVANCE_GIVEN", "CASH_RETURNED", "EXPENSE_CREDIT", "ADJUSTMENT"],
          required: true,
        },
        amount: { type: Number, required: true, min: 0 },
        paymentMode: { type: String, default: "CASH" },
        remarks: { type: String, default: "", trim: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      },
    ],
  },
  { timestamps: true }
);

driverSchema.index({ companyId: 1, licenseNumber: 1 });

module.exports = mongoose.model("Driver", driverSchema);
