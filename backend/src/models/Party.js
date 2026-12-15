const mongoose = require("mongoose");

const partySchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    partyType: {
      type: String,
      enum: ["CONSIGNOR", "CONSIGNEE", "BOTH", "BILLING_PARTY"],
      default: "BOTH",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Party name is required"],
      trim: true,
    },
    contactPerson: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    pan: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      pincode: { type: String, trim: true, default: "" },
    },
    defaultPaymentMode: {
      type: String,
      enum: ["PAID", "TO-PAY", "TBB"],
      default: "TBB",
    },
    creditLimit: {
      type: Number,
      default: 0, // 0 = unlimited
    },
    creditDays: {
      type: Number,
      default: 30,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

partySchema.index({ companyId: 1, name: 1 });
partySchema.index({ companyId: 1, gstin: 1 });

module.exports = mongoose.model("Party", partySchema);

