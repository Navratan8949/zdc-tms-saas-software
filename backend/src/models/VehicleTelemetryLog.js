const mongoose = require("mongoose");

const vehicleTelemetryLogSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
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
      uppercase: true,
      trim: true,
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
      index: true,
    },
    lat: {
      type: Number,
      required: true,
    },
    lng: {
      type: Number,
      required: true,
    },
    speedKmph: {
      type: Number,
      default: 0,
    },
    heading: {
      type: Number,
      default: 0,
    },
    ignition: {
      type: Boolean,
      default: true,
    },
    odometerKm: {
      type: Number,
      default: 0,
    },
    batteryVoltage: {
      type: Number,
      default: 24.0,
    },
    signalStrength: {
      type: Number,
      default: 95,
    },
    satelliteCount: {
      type: Number,
      default: 14,
    },
    locationName: {
      type: String,
      default: "",
      trim: true,
    },
    isRouteDeviated: {
      type: Boolean,
      default: false,
    },
    deviationDistanceKm: {
      type: Number,
      default: 0,
    },
    source: {
      type: String,
      enum: ["AIS140_IOT", "DRIVER_PHONE_GPS", "LOCONAV", "WHEELSEYE", "SIMULATION"],
      default: "AIS140_IOT",
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

vehicleTelemetryLogSchema.index({ companyId: 1, vehicleNumber: 1, recordedAt: -1 });
vehicleTelemetryLogSchema.index({ companyId: 1, tripId: 1, recordedAt: -1 });

module.exports = mongoose.model("VehicleTelemetryLog", vehicleTelemetryLogSchema);

