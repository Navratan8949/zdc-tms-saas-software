const mongoose = require("mongoose");

const routeSchema = new mongoose.Schema(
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
      default: null,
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
    destinationBranchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    distanceKm: {
      type: Number,
      default: 0,
    },
    transitHours: {
      type: Number,
      default: 24,
    },
    viaCheckpoints: [
      {
        type: String,
        trim: true,
      },
    ],
    standardFtlRate: {
      type: Number,
      default: 0,
    },
    standardPtlRatePerKg: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

routeSchema.index({ companyId: 1, originCity: 1, destinationCity: 1 });

module.exports = mongoose.model("Route", routeSchema);

