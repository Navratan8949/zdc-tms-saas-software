const mongoose = require("mongoose");

const labourWorkerSchema = new mongoose.Schema(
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
      required: [true, "Worker name is required"],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      enum: [
        "HAMAL_LOADER",
        "GODOWN_WORKER",
        "CLEANER_KHALASI",
        "MECHANIC_HELPER",
        "SECURITY_PEON",
        "OTHER",
      ],
      default: "HAMAL_LOADER",
    },
    wageType: {
      type: String,
      enum: ["DAILY_WAGE", "MONTHLY_SALARY"],
      default: "DAILY_WAGE",
    },
    dailyWageRate: {
      type: Number,
      default: 500,
      min: 0,
    },
    monthlySalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    overtimeRatePerHour: {
      type: Number,
      default: 80,
      min: 0,
    },
    aadhaarNumber: {
      type: String,
      trim: true,
      default: "",
    },
    aadhaarLast4: {
      type: String,
      trim: true,
      default: "",
    },
    upiId: {
      type: String,
      trim: true,
      default: "",
    },
    joiningDate: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

labourWorkerSchema.index({ companyId: 1, isActive: 1 });

const labourAttendanceSchema = new mongoose.Schema(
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
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LabourWorker",
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["PRESENT", "HALF_DAY", "ABSENT", "LEAVE"],
      default: "PRESENT",
    },
    overtimeHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

labourAttendanceSchema.index(
  { companyId: 1, workerId: 1, date: 1 },
  { unique: true }
);

const labourPayoutSchema = new mongoose.Schema(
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
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LabourWorker",
      required: true,
      index: true,
    },
    payoutNumber: {
      type: String,
      trim: true,
    },
    periodLabel: {
      type: String,
      trim: true,
      required: true,
    },
    daysWorked: {
      type: Number,
      default: 0,
      min: 0,
    },
    halfDays: {
      type: Number,
      default: 0,
      min: 0,
    },
    overtimeHours: {
      type: Number,
      default: 0,
      min: 0,
    },
    grossWage: {
      type: Number,
      required: true,
      min: 0,
    },
    advanceDeducted: {
      type: Number,
      default: 0,
      min: 0,
    },
    netPaid: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMode: {
      type: String,
      enum: ["CASH", "UPI", "BANK_TRANSFER"],
      default: "CASH",
    },
    paymentReference: {
      type: String,
      trim: true,
      default: "",
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

const LabourWorker = mongoose.model("LabourWorker", labourWorkerSchema);
const LabourAttendance = mongoose.model(
  "LabourAttendance",
  labourAttendanceSchema
);
const LabourPayout = mongoose.model("LabourPayout", labourPayoutSchema);

module.exports = {
  LabourWorker,
  LabourAttendance,
  LabourPayout,
};

