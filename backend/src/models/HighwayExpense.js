const mongoose = require("mongoose");

const highwayExpenseSchema = new mongoose.Schema(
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
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true,
      index: true,
    },
    tripNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    driverName: {
      type: String,
      default: "Driver",
      trim: true,
    },
    driverPhone: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      enum: [
        "TOLL_CASH",
        "WEIGHBRIDGE_KANTA",
        "HAMALI_LOADING",
        "TYRE_PUNCTURE_REPAIR",
        "ADBLUE_UREA",
        "RTO_POLICE_FINE",
        "DRIVER_BHATTA_FOOD",
        "OTHER",
      ],
      required: [true, "Highway expense category is required"],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, "Expense amount is required"],
      min: [1, "Amount must be at least ₹1"],
    },
    expenseDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    receiptNumber: {
      type: String,
      default: "",
      trim: true,
    },
    receiptPhotoUrl: {
      type: String,
      default: "",
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["SUBMITTED", "APPROVED", "REJECTED"],
      default: "SUBMITTED",
      index: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

highwayExpenseSchema.index({ tripId: 1, category: 1 });
highwayExpenseSchema.index({ companyId: 1, createdAt: -1 });

module.exports = mongoose.model("HighwayExpense", highwayExpenseSchema);

