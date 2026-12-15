const mongoose = require("mongoose");

const branchSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company ID is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Branch name is required"],
      trim: true,
    },
    branchCode: {
      type: String,
      required: [true, "Branch code is required (e.g., DEL, MUM)"],
      uppercase: true,
      trim: true,
    },
    isHeadOffice: {
      type: Boolean,
      default: false,
    },
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Branch phone is required"],
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      pincode: { type: String, trim: true, default: "" },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Unique branch code per company
branchSchema.index({ companyId: 1, branchCode: 1 }, { unique: true });

module.exports = mongoose.model("Branch", branchSchema);

