const User = require("../models/User");
const StaffAttendance = require("../models/StaffAttendance");
const StaffLeave = require("../models/StaffLeave");
const StaffPayroll = require("../models/StaffPayroll");
const { logAudit } = require("../utils/auditLogger");

const OFFICE_STAFF_ROLES = [
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
  "INVENTORY_MANAGER",
  "HR_MANAGER",
];

// ─────────────────────────────────────────────────────────────────
// 1. STAFF DIRECTORY & SALARY CONFIG
// ─────────────────────────────────────────────────────────────────

exports.getOfficeStaff = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const staff = await User.find({
      companyId,
      role: { $in: OFFICE_STAFF_ROLES },
      isActive: true,
    })
      .select("fullName email phone role designation monthlySalary branchIds isActive")
      .populate("branchIds", "name branchCode")
      .sort({ fullName: 1 })
      .lean();

    res.json({ success: true, staff });
  } catch (err) {
    next(err);
  }
};

exports.updateStaffSalary = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { userId } = req.params;
    const { monthlySalary, designation } = req.body;

    const update = {};
    if (monthlySalary !== undefined) update.monthlySalary = Math.max(0, Number(monthlySalary) || 0);
    if (designation !== undefined) update.designation = String(designation).trim();

    const user = await User.findOneAndUpdate(
      { _id: userId, companyId, role: { $in: OFFICE_STAFF_ROLES } },
      { $set: update },
      { returnDocument: "after" }
    ).select("fullName email role designation monthlySalary");

    if (!user) {
      return res.status(404).json({ success: false, message: "Staff member not found" });
    }

    res.json({ success: true, message: "Staff salary configuration updated", user });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────
// 2. DAILY ATTENDANCE REGISTER
// ─────────────────────────────────────────────────────────────────

exports.getAttendance = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { date, month, year } = req.query;

    const filter = { companyId };
    if (date) {
      filter.date = date;
    } else if (month && year) {
      const m = String(month).padStart(2, "0");
      filter.date = { $regex: `^${year}-${m}-` };
    } else {
      filter.date = new Date().toISOString().split("T")[0];
    }

    const records = await StaffAttendance.find(filter)
      .populate("userId", "fullName email role designation")
      .sort({ date: -1 })
      .lean();

    res.json({ success: true, records });
  } catch (err) {
    next(err);
  }
};

exports.markAttendance = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { date, entries } = req.body;

    const targetDate = date || new Date().toISOString().split("T")[0];
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ success: false, message: "Attendance entries are required" });
    }

    const ops = entries.map((entry) => ({
      updateOne: {
        filter: { companyId, userId: entry.userId, date: targetDate },
        update: {
          $set: {
            branchId: entry.branchId || req.branchId || null,
            status: entry.status || "PRESENT",
            checkInTime: entry.checkInTime || "09:30",
            checkOutTime: entry.checkOutTime || "18:30",
            overtimeHours: Number(entry.overtimeHours || 0),
            remarks: entry.remarks || "",
            markedBy: req.user._id,
          },
        },
        upsert: true,
      },
    }));

    await StaffAttendance.bulkWrite(ops);

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "STAFF_ATTENDANCE_MARKED",
      module: "PAYROLL",
      details: `Marked attendance for ${entries.length} staff members on ${targetDate}`,
      ip: req.ip,
    });

    res.json({
      success: true,
      message: `Attendance saved for ${entries.length} staff members (${targetDate})`,
    });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────
// 3. LEAVE MANAGEMENT
// ─────────────────────────────────────────────────────────────────

exports.getLeaves = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { status } = req.query;
    const filter = { companyId };
    if (status && status !== "ALL") filter.status = status;

    const leaves = await StaffLeave.find(filter)
      .populate("userId", "fullName email role designation")
      .populate("reviewedBy", "fullName")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, leaves });
  } catch (err) {
    next(err);
  }
};

exports.applyLeave = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { userId, leaveType, startDate, endDate, totalDays, reason } = req.body;

    if (!startDate || !endDate || !reason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Start date, end date, and reason are required",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const computedDays =
      totalDays || Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);

    const leave = await StaffLeave.create({
      companyId,
      branchId: req.branchId || null,
      userId: userId || req.user._id,
      leaveType: leaveType || "CASUAL",
      startDate: start,
      endDate: end,
      totalDays: computedDays,
      reason: reason.trim(),
    });

    res.status(201).json({ success: true, message: "Leave request submitted", leave });
  } catch (err) {
    next(err);
  }
};

exports.reviewLeave = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { id } = req.params;
    const { status, reviewRemarks } = req.body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be APPROVED or REJECTED" });
    }

    const leave = await StaffLeave.findOneAndUpdate(
      { _id: id, companyId },
      {
        $set: {
          status,
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
          reviewRemarks: reviewRemarks || "",
        },
      },
      { returnDocument: "after" }
    );

    if (!leave) {
      return res.status(404).json({ success: false, message: "Leave request not found" });
    }

    // If approved, auto-mark LEAVE in StaffAttendance for each date in range
    if (status === "APPROVED") {
      const cur = new Date(leave.startDate);
      const end = new Date(leave.endDate);
      const ops = [];
      while (cur <= end) {
        const dateStr = cur.toISOString().split("T")[0];
        ops.push({
          updateOne: {
            filter: { companyId, userId: leave.userId, date: dateStr },
            update: {
              $set: {
                status: "LEAVE",
                remarks: `Approved ${leave.leaveType} Leave: ${leave.reason}`,
                markedBy: req.user._id,
              },
            },
            upsert: true,
          },
        });
        cur.setDate(cur.getDate() + 1);
      }
      if (ops.length > 0) await StaffAttendance.bulkWrite(ops);
    }

    res.json({ success: true, message: `Leave ${status.toLowerCase()}`, leave });
  } catch (err) {
    next(err);
  }
};

// ─────────────────────────────────────────────────────────────────
// 4. MONTHLY STAFF PAYROLL (AUTO-CALCULATED FROM ATTENDANCE)
// ─────────────────────────────────────────────────────────────────

exports.getStaffPayrolls = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const month = Number(req.query.month) || new Date().getMonth() + 1;
    const year = Number(req.query.year) || new Date().getFullYear();

    const payrolls = await StaffPayroll.find({ companyId, month, year })
      .populate("userId", "fullName email role designation monthlySalary")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, payrolls, month, year });
  } catch (err) {
    next(err);
  }
};

exports.generateMonthlyStaffPayroll = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const month = Number(req.body.month) || new Date().getMonth() + 1;
    const year = Number(req.body.year) || new Date().getFullYear();
    const workingDays = Number(req.body.workingDays) || 26;

    const staff = await User.find({
      companyId,
      role: { $in: OFFICE_STAFF_ROLES },
      isActive: true,
    }).lean();

    const monthPrefix = `${year}-${String(month).padStart(2, "0")}-`;
    const attendanceRecords = await StaffAttendance.find({
      companyId,
      date: { $regex: `^${monthPrefix}` },
    }).lean();

    let generatedCount = 0;

    for (const member of staff) {
      const existing = await StaffPayroll.findOne({
        companyId,
        userId: member._id,
        month,
        year,
      });
      if (existing && existing.status === "PAID") continue; // never overwrite paid slip

      const userAtt = attendanceRecords.filter(
        (a) => a.userId.toString() === member._id.toString()
      );

      const presentDays = userAtt.filter((a) => a.status === "PRESENT" || a.status === "HOLIDAY").length;
      const halfDays = userAtt.filter((a) => a.status === "HALF_DAY").length;
      const absentDays = userAtt.filter((a) => a.status === "ABSENT").length;
      const leaveDays = userAtt.filter((a) => a.status === "LEAVE").length;
      const overtimeHours = userAtt.reduce((sum, a) => sum + (a.overtimeHours || 0), 0);

      const baseSalary = Number(member.monthlySalary || 0);
      const perDayRate = workingDays > 0 ? baseSalary / workingDays : 0;
      const absenceDeduction = Math.round((absentDays + halfDays * 0.5) * perDayRate);
      const overtimePay = Math.round(overtimeHours * (perDayRate / 8));
      const netPayable = Math.max(0, Math.round(baseSalary + overtimePay - absenceDeduction));

      const payrollNumber = `STF-${year}${String(month).padStart(2, "0")}-${member._id
        .toString()
        .slice(-4)
        .toUpperCase()}`;

      await StaffPayroll.findOneAndUpdate(
        { companyId, userId: member._id, month, year },
        {
          $set: {
            branchId: member.branchIds?.[0] || req.branchId || null,
            payrollNumber,
            baseSalary,
            workingDays,
            presentDays,
            halfDays,
            absentDays,
            leaveDays,
            overtimePay,
            deductions: absenceDeduction,
            netPayable,
            status: existing?.status || "DRAFT",
            generatedBy: req.user._id,
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      generatedCount++;
    }

    res.json({
      success: true,
      message: `Generated/refreshed payroll for ${generatedCount} staff members (${month}/${year})`,
      generatedCount,
    });
  } catch (err) {
    next(err);
  }
};

exports.payStaffSalary = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.user?.companyId;
    const { id } = req.params;
    const { paymentMode, paymentReference, allowances, deductions, notes } = req.body;

    const payroll = await StaffPayroll.findOne({ _id: id, companyId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Staff payroll record not found" });
    }

    if (allowances !== undefined) payroll.allowances = Number(allowances) || 0;
    if (deductions !== undefined) payroll.deductions = Number(deductions) || 0;
    payroll.netPayable = Math.max(
      0,
      Math.round(payroll.baseSalary + payroll.allowances + payroll.overtimePay - payroll.deductions)
    );
    payroll.status = "PAID";
    payroll.paymentMode = paymentMode || "BANK_TRANSFER";
    payroll.paymentReference = paymentReference || "";
    payroll.paidAt = new Date();
    if (notes !== undefined) payroll.notes = notes;

    await payroll.save();

    res.json({ success: true, message: "Staff salary marked as PAID", payroll });
  } catch (err) {
    next(err);
  }
};

