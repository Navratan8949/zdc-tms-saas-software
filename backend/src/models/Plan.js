const mongoose = require("mongoose");

const planSchema = new mongoose.Schema(
  {
    planId: {
      type: String,
      required: [true, "Plan ID is required (e.g. TRIAL, 3_MONTHS, 6_MONTHS, 12_MONTHS)"],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Plan name is required"],
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    pricePerMonth: {
      type: Number,
      required: [true, "Price per month is required"],
      default: 0,
    },
    billingCycle: {
      type: String,
      enum: ["TRIAL", "QUARTERLY", "HALF_YEARLY", "YEARLY", "MONTHLY"],
      default: "QUARTERLY",
    },
    durationDays: {
      type: Number,
      default: 90,
    },
    limits: {
      maxBranches: { type: Number, default: 2 },
      maxUsers: { type: Number, default: 10 },
      maxVehicles: { type: Number, default: 15 },
    },
    features: [
      {
        type: String,
        trim: true,
      },
    ],
    enabledModules: {
      type: [String],
      default: [],
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Plan", planSchema);

