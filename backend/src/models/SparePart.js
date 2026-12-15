const mongoose = require("mongoose");

const stockTransactionSchema = new mongoose.Schema(
  {
    transactionType: {
      type: String,
      enum: ["INWARD_PURCHASE", "ISSUE_TO_VEHICLE", "AUDIT_ADJUSTMENT", "RETURN_TO_STOCK"],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
    },
    unitRate: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
    },
    vehicleNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    jobCardNumber: {
      type: String,
      default: "",
      trim: true,
    },
    partyName: {
      type: String,
      default: "", // Supplier vendor on Inward, or Mechanic/Driver on Issue
    },
    invoiceOrSlipNumber: {
      type: String,
      default: "",
    },
    date: {
      type: Date,
      default: Date.now,
    },
    remarks: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { _id: true }
);

const sparePartSchema = new mongoose.Schema(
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
    partNumber: {
      type: String,
      required: [true, "Part Number / SKU is required"],
      trim: true,
      uppercase: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Part description is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "LUBRICANTS_OIL",
        "FILTERS",
        "BRAKES",
        "ELECTRICAL",
        "SUSPENSION_CHASSIS",
        "PNEUMATICS",
        "TRANSMISSION",
        "GENERAL_HARDWARE"
      ],
      default: "LUBRICANTS_OIL",
      index: true,
    },
    brandOrOem: {
      type: String,
      default: "Generic OEM",
      trim: true,
    },
    unit: {
      type: String,
      enum: ["LITRES", "PCS", "SETS", "KGS", "BOXES", "METERS"],
      default: "PCS",
    },
    currentStock: {
      type: Number,
      default: 0,
      min: [0, "Stock quantity cannot be negative"],
    },
    minReorderLevel: {
      type: Number,
      default: 5,
    },
    unitCost: {
      type: Number,
      default: 0,
    },
    storageBin: {
      type: String,
      default: "Rack A-1",
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    stockLedger: [stockTransactionSchema],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

sparePartSchema.index({ companyId: 1, partNumber: 1 }, { unique: true });

// Virtual to detect if stock is at or below reorder level
sparePartSchema.virtual("isLowStock").get(function () {
  return this.currentStock <= this.minReorderLevel;
});

sparePartSchema.set("toJSON", { virtuals: true });
sparePartSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("SparePart", sparePartSchema);

