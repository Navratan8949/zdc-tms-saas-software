const mongoose = require("mongoose");

const driverPayrollSchema = new mongoose.Schema(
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
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      required: true,
      index: true,
    },
    driverSnapshot: {
      name: { type: String, required: true },
      phone: { type: String, default: "" },
      licenseNumber: { type: String, default: "" },
      licenseClass: { type: String, default: "HGMV" },
      aadhaarNumber: { type: String, default: "" },
      panNumber: { type: String, default: "" },
      assignedVehicleNumber: { type: String, default: "" },
      driverType: { type: String, default: "PERMANENT" },
    },
    payrollMonth: {
      type: String,
      required: true, // e.g. "2026-11"
      index: true,
    },
    payrollNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    payrollDate: {
      type: Date,
      default: Date.now,
      index: true,
    },

    // Attendance & Trip Records
    attendance: {
      totalDaysInMonth: { type: Number, default: 30 },
      presentDays: { type: Number, default: 28 },
      absentDays: { type: Number, default: 2 },
      tripsCompleted: { type: Number, default: 0 },
      totalKmDriven: { type: Number, default: 0 },
      onTimeDeliveryRate: { type: Number, default: 100 },
      safeDrivingScore: { type: Number, default: 4.8 },
    },

    // Gross Earnings Breakdown
    earnings: {
      baseSalary: { type: Number, default: 0 },
      proratedBaseSalary: { type: Number, default: 0 },
      tripIncentive: { type: Number, default: 0 },
      dailyBattaAllowance: { type: Number, default: 0 },
      performanceBonus: { type: Number, default: 0 },
      otherAllowances: { type: Number, default: 0 },
      grossEarnings: { type: Number, required: true, default: 0 },
    },

    // Authorized Deductions Breakdown
    deductions: {
      salaryAdvanceDeduction: { type: Number, default: 0 },
      damageOrShortageDeduction: { type: Number, default: 0 },
      challanOrTrafficFineDeduction: { type: Number, default: 0 },
      tdsDeduction: { type: Number, default: 0 },
      otherDeductions: { type: Number, default: 0 },
      totalDeductions: { type: Number, required: true, default: 0 },
    },

    // Net Take-Home Salary
    netSalary: {
      type: Number,
      required: true,
      default: 0, // grossEarnings - totalDeductions
    },

    // Payment Processing
    paymentStatus: {
      type: String,
      enum: ["DRAFT", "APPROVED", "PAID", "CANCELLED"],
      default: "DRAFT",
      index: true,
    },
    paymentDetails: {
      paymentMode: {
        type: String,
        enum: ["BANK_TRANSFER", "CASH", "UPI", "CHEQUE"],
        default: "BANK_TRANSFER",
      },
      paidDate: { type: Date, default: null },
      bankName: { type: String, default: "" },
      accountNumber: { type: String, default: "" },
      ifscCode: { type: String, default: "" },
      transactionRef: { type: String, default: "" },
    },

    remarks: {
      type: String,
      default: "",
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

driverPayrollSchema.index({ companyId: 1, branchId: 1, payrollMonth: 1 });
driverPayrollSchema.index({ companyId: 1, driverId: 1, payrollMonth: 1 }, { unique: true });
driverPayrollSchema.index({ companyId: 1, payrollNumber: 1 }, { unique: true });

module.exports = mongoose.model("DriverPayroll", driverPayrollSchema);

