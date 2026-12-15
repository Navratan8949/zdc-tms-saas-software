const mongoose = require("mongoose");

const staffAttendanceSchema = new mongoose.Schema(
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
    // YYYY-MM-DD format for clean per-day uniqueness
    date: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["PRESENT", "HALF_DAY", "ABSENT", "LEAVE", "HOLIDAY"],
      default: "PRESENT",
    },
    checkInTime: { type: String, default: "09:30" },
    checkOutTime: { type: String, default: "18:30" },
    overtimeHours: { type: Number, default: 0, min: 0 },
    remarks: { type: String, default: "", trim: true },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

staffAttendanceSchema.index({ companyId: 1, userId: 1, date: 1 }, { unique: true });
staffAttendanceSchema.index({ companyId: 1, date: 1 });

module.exports = mongoose.model("StaffAttendance", staffAttendanceSchema);

