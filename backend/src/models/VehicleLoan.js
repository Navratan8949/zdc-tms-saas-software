const mongoose = require("mongoose");

const installmentSchema = new mongoose.Schema(
  {
    installmentNumber: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    emiAmount: { type: Number, required: true, min: 0 },
    principalComponent: { type: Number, default: 0 },
    interestComponent: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["PENDING", "PAID", "OVERDUE"],
      default: "PENDING",
    },
    paidDate: { type: Date, default: null },
    paidAmount: { type: Number, default: 0 },
    paymentMode: {
      type: String,
      enum: ["AUTO_DEBIT", "BANK_TRANSFER", "UPI", "CASH", "CHEQUE", ""],
      default: "",
    },
    transactionRef: { type: String, default: "", trim: true },
    remarks: { type: String, default: "", trim: true },
    lastAlertSentDate: { type: String, default: "" }, // YYYY-MM-DD dedup for email alerts
  },
  { _id: true }
);

const vehicleLoanSchema = new mongoose.Schema(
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
    bankName: {
      type: String,
      required: [true, "Bank / Financier name is required"],
      trim: true,
    },
    loanNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    loanAmount: {
      type: Number,
      required: true,
      min: [1, "Loan amount must be greater than 0"],
    },
    downPayment: {
      type: Number,
      default: 0,
      min: 0,
    },
    principalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    interestRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    interestType: {
      type: String,
      enum: ["REDUCING", "FLAT"],
      default: "REDUCING",
    },
    totalInstallments: {
      type: Number,
      required: true,
      min: 1,
      max: 180,
    },
    emiAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalInterest: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPayable: {
      type: Number,
      default: 0,
      min: 0,
    },
    loanStartDate: {
      type: Date,
      required: true,
    },
    loanEndDate: {
      type: Date,
      required: true,
    },
    emiDeductionDay: {
      type: Number,
      required: true,
      min: 1,
      max: 31,
      default: 5,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "CLOSED", "FORECLOSED", "DEFAULTED"],
      default: "ACTIVE",
      index: true,
    },
    foreclosureNotes: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    installments: [installmentSchema],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

vehicleLoanSchema.index({ companyId: 1, status: 1, vehicleNumber: 1 });
vehicleLoanSchema.index(
  { companyId: 1, loanNumber: 1 },
  { unique: true, partialFilterExpression: { loanNumber: { $type: "string", $ne: "" } } }
);

module.exports = mongoose.model("VehicleLoan", vehicleLoanSchema);

