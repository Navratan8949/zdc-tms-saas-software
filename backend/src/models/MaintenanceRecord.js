const mongoose = require("mongoose");

const partItemSchema = new mongoose.Schema(
  {
    partName: {
      type: String,
      required: true,
      trim: true,
    },
    partNumber: {
      type: String,
      default: "",
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 0.1,
    },
    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalCost: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const maintenanceRecordSchema = new mongoose.Schema(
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
    serviceType: {
      type: String,
      enum: [
        "SCHEDULED_SERVICE",
        "BREAKDOWN_REPAIR",
        "TIRE_REPLACEMENT",
        "ENGINE_OIL_CHANGE",
        "BRAKE_OVERHAUL",
        "ELECTRICAL_BATTERY",
        "ACCIDENT_BODY_REPAIR",
        "ROUTINE_INSPECTION",
        "GREASING_SUSPENSION",
      ],
      default: "SCHEDULED_SERVICE",
      required: true,
    },
    serviceDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    odometerReading: {
      type: Number,
      required: true,
      min: 0,
    },
    workshopType: {
      type: String,
      enum: ["IN_HOUSE", "AUTHORIZED_DEALER", "THIRD_PARTY_GARAGE"],
      default: "THIRD_PARTY_GARAGE",
    },
    workshopName: {
      type: String,
      default: "",
      trim: true,
    },
    mechanicName: {
      type: String,
      default: "",
      trim: true,
    },
    workDescription: {
      type: String,
      required: true,
      trim: true,
    },
    partsReplaced: [partItemSchema],
    laborCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    partsCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalBillAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    billNumber: {
      type: String,
      default: "",
      trim: true,
    },
    billPhotoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    nextServiceDueKm: {
      type: Number,
      default: 0,
    },
    nextServiceDueDate: {
      type: Date,
      default: null,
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

maintenanceRecordSchema.index({ companyId: 1, vehicleId: 1, serviceDate: -1 });
maintenanceRecordSchema.index({ companyId: 1, serviceDate: -1 });

module.exports = mongoose.model("MaintenanceRecord", maintenanceRecordSchema);

