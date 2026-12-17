const mongoose = require("mongoose");

const companySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
    },
    legalName: {
      type: String,
      trim: true,
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
    },
    pan: {
      type: String,
      trim: true,
      uppercase: true,
    },
    email: {
      type: String,
      required: [true, "Company email is required"],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Company phone number is required"],
      trim: true,
    },
    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      pincode: { type: String, trim: true, default: "" },
    },
    logo: {
      public_id: { type: String, default: "" },
      url: { type: String, default: "" },
    },
    status: {
      type: String,
      enum: ["TRIAL", "ACTIVE", "SUSPENDED"],
      default: "TRIAL",
      index: true,
    },
    plan: {
      type: String,
      enum: ["TRIAL", "3_MONTHS", "6_MONTHS", "12_MONTHS", "BASIC", "PROFESSIONAL", "ENTERPRISE"],
      default: "TRIAL",
    },
    trialEndsAt: {
      type: Date,
      default: null,
    },
    subscriptionEndsAt: {
      type: Date,
      default: null,
    },
    enabledModules: {
      type: [String],
      default: [
        "BOOKING",
        "LR",
        "QUOTATION",
        "TRIPS",
        "DELIVERY",
        "FLEET",
        "FUEL",
        "MAINTENANCE",
        "TIRES",
        "INVENTORY",
        "PAYROLL",
        "BILLING",
        "EXPENSES",
        "REPORTS",
        "ACCOUNTANT_PORTAL",
        "DRIVER_PORTAL",
        "CLIENT_PORTAL",
        "VENDOR_PORTAL",
      ],
    },
    enabledRoles: {
      type: [String],
      default: [
        "BRANCH_MANAGER",
        "BOOKING_OPERATOR",
        "DISPATCHER",
        "ACCOUNTANT",
        "FLEET_MANAGER",
        "INVENTORY_MANAGER",
        "HR_MANAGER",
        "DRIVER",
      ],
    },
    limits: {
      maxBranches: { type: Number, default: 2 },
      maxUsers: { type: Number, default: 10 },
      maxVehicles: { type: Number, default: 15 },
    },
    bankDetails: {
      bankName: { type: String, trim: true, default: "" },
      accountNumber: { type: String, trim: true, default: "" },
      ifscCode: { type: String, trim: true, uppercase: true, default: "" },
      accountHolder: { type: String, trim: true, default: "" },
      upiId: { type: String, trim: true, default: "" },
    },
    settings: {
      financialYearStart: { type: String, default: "04-01" },
      timezone: { type: String, default: "Asia/Kolkata" },
      currency: { type: String, default: "INR" },
      lrTerms: { type: String, default: "Goods carried at owner's risk." },
      invoiceTerms: { type: String, default: "Payment due within 15 days." },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Company", companySchema);

