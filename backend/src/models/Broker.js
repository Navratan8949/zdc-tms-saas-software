const mongoose = require("mongoose");

const brokerSchema = new mongoose.Schema(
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
      required: [true, "Broker / Supplier name is required"],
      trim: true,
      index: true,
    },
    contactPerson: {
      type: String,
      trim: true,
      default: "",
    },
    phone: {
      type: String,
      required: [true, "Primary mobile number is required"],
      trim: true,
      index: true,
    },
    altPhone: {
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
    pan: {
      type: String,
      required: [true, "PAN card number is required for Sec 194C compliance"],
      trim: true,
      uppercase: true,
      index: true,
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    tdsCategory: {
      type: String,
      enum: ["INDIVIDUAL_1PCT", "COMPANY_2PCT", "EXEMPT_DECLARATION_0PCT"],
      default: "INDIVIDUAL_1PCT",
    },
    tdsRate: {
      type: Number,
      default: 1, // 1% for individual, 2% for company, 0% for exemption
    },
    has10TruckDeclaration: {
      type: Boolean,
      default: false,
    },
    declarationDocUrl: {
      type: String,
      default: "",
    },
    bankDetails: {
      accountHolderName: { type: String, default: "" },
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      ifscCode: { type: String, uppercase: true, default: "" },
      upiId: { type: String, default: "" },
    },
    address: {
      street: { type: String, default: "" },
      city: { type: String, default: "" },
      state: { type: String, default: "" },
      pincode: { type: String, default: "" },
    },
    preferredRoutes: [
      {
        type: String,
        trim: true,
      },
    ],
    notes: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    // Running Ledger Totals
    totalTripsCount: {
      type: Number,
      default: 0,
    },
    totalAgreedFreight: {
      type: Number,
      default: 0,
    },
    totalAdvances: {
      type: Number,
      default: 0,
    },
    totalTdsDeducted: {
      type: Number,
      default: 0,
    },
    totalPaid: {
      type: Number,
      default: 0,
    },
    currentBalanceDue: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

brokerSchema.index({ companyId: 1, name: 1 });
brokerSchema.index({ companyId: 1, pan: 1 });

module.exports = mongoose.model("Broker", brokerSchema);

