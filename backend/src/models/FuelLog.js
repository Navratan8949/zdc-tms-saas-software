const mongoose = require("mongoose");

const fuelLogSchema = new mongoose.Schema(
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
      trim: true,
      uppercase: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
    },
    driverName: {
      type: String,
      default: "",
      trim: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
    },
    fuelDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    odometerReading: {
      type: Number,
      required: true,
      min: 0,
    },
    litresFilled: {
      type: Number,
      required: true,
      min: 0.1,
    },
    fuelRatePerLitre: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    fuelStationName: {
      type: String,
      default: "",
      trim: true,
    },
    fuelType: {
      type: String,
      enum: ["DIESEL", "CNG", "PETROL", "DEF_UREA", "ELECTRIC"],
      default: "DIESEL",
    },
    paymentMode: {
      type: String,
      enum: ["PETRO_CARD", "CASH", "CREDIT_PUMP", "FASTAG_WALLET", "UPI", "BANK_TRANSFER"],
      default: "PETRO_CARD",
    },
    isFullTank: {
      type: Boolean,
      default: true,
    },
    deltaKm: {
      type: Number,
      default: 0,
    },
    mileageKmpl: {
      type: Number,
      default: 0,
    },
    isAbnormalMileage: {
      type: Boolean,
      default: false,
    },
    slipNumber: {
      type: String,
      default: "",
      trim: true,
    },
    slipPhotoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

fuelLogSchema.index({ companyId: 1, vehicleId: 1, fuelDate: -1 });
fuelLogSchema.index({ companyId: 1, fuelDate: -1 });

module.exports = mongoose.model("FuelLog", fuelLogSchema);

