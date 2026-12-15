const mongoose = require("mongoose");

const staffPayrollSchema = new mongoose.Schema(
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
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    payrollNumber: { type: String, required: true, trim: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    baseSalary: { type: Number, default: 0, min: 0 },
    workingDays: { type: Number, default: 26 },
    presentDays: { type: Number, default: 0 },
    halfDays: { type: Number, default: 0 },
    absentDays: { type: Number, default: 0 },
    leaveDays: { type: Number, default: 0 },
    allowances: { type: Number, default: 0 },
    overtimePay: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 },
    netPayable: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["DRAFT", "APPROVED", "PAID"],
      default: "DRAFT",
      index: true,
    },
    paymentMode: {
      type: String,
      enum: ["BANK_TRANSFER", "UPI", "CASH", "CHEQUE", ""],
      default: "",
    },
    paymentReference: { type: String, default: "", trim: true },
    paidAt: { type: Date, default: null },
    notes: { type: String, default: "", trim: true },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

staffPayrollSchema.index({ companyId: 1, userId: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model("StaffPayroll", staffPayrollSchema);

