const {
  LabourWorker,
  LabourAttendance,
  LabourPayout,
} = require("../models/LabourWorker");
const { getNextDocumentNumber } = require("../utils/documentNumber");

function buildBranchScope(req) {
  const { branchId } = req.query;
  if (branchId && branchId !== "ALL") return { branchId };
  if (
    req.user?.role !== "COMPANY_ADMIN" &&
    req.user?.role !== "SUPER_ADMIN" &&
    Array.isArray(req.user?.assignedBranches) &&
    req.user.assignedBranches.length > 0
  ) {
    return { branchId: { $in: req.user.assignedBranches } };
  }
  return {};
}

// 1. List Workers
exports.getWorkers = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { search, category, includeInactive } = req.query;
    const query = { companyId, ...buildBranchScope(req) };
    if (includeInactive !== "true") query.isActive = true;
    if (category && category !== "ALL") query.category = category;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ name: rx }, { phone: rx }, { aadhaarNumber: rx }, { aadhaarLast4: rx }];
    }

    const workers = await LabourWorker.find(query)
      .populate("branchId", "name branchCode")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({ success: true, count: workers.length, data: workers });
  } catch (err) {
    next(err);
  }
};

// 2. Create Worker
exports.createWorker = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      name,
      phone,
      category,
      wageType,
      dailyWageRate,
      monthlySalary,
      overtimeRatePerHour,
      branchId,
      aadhaarNumber,
      aadhaarLast4,
      upiId,
      notes,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Worker name is required" });
    }

    const cleanAadhaar = String(aadhaarNumber || aadhaarLast4 || "")
      .replace(/\D/g, "")
      .slice(0, 12);

    const worker = await LabourWorker.create({
      companyId,
      branchId: branchId || req.user?.assignedBranches?.[0] || null,
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : "",
      category: category || "HAMAL_LOADER",
      wageType: wageType || "DAILY_WAGE",
      dailyWageRate: Number(dailyWageRate) || 0,
      monthlySalary: Number(monthlySalary) || 0,
      overtimeRatePerHour: Number(overtimeRatePerHour) || 0,
      aadhaarNumber: cleanAadhaar,
      aadhaarLast4: cleanAadhaar ? cleanAadhaar.slice(-4) : "",
      upiId: upiId ? String(upiId).trim() : "",
      notes: notes ? String(notes).trim() : "",
    });

    res.status(201).json({
      success: true,
      message: "Labour / worker added successfully (no software login created)",
      data: worker,
    });
  } catch (err) {
    next(err);
  }
};

// 3. Update Worker
exports.updateWorker = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = { ...req.body };
    if (updates.aadhaarNumber !== undefined || updates.aadhaarLast4 !== undefined) {
      const cleanAadhaar = String(updates.aadhaarNumber ?? updates.aadhaarLast4 ?? "")
        .replace(/\D/g, "")
        .slice(0, 12);
      updates.aadhaarNumber = cleanAadhaar;
      updates.aadhaarLast4 = cleanAadhaar ? cleanAadhaar.slice(-4) : "";
    }
    const worker = await LabourWorker.findOneAndUpdate(
      { _id: id, companyId: req.companyId },
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );
    if (!worker) {
      return res.status(404).json({ success: false, message: "Worker not found" });
    }
    res.status(200).json({ success: true, message: "Worker updated", data: worker });
  } catch (err) {
    next(err);
  }
};

// 4. Toggle Active Status
exports.toggleWorkerStatus = async (req, res, next) => {
  try {
    const worker = await LabourWorker.findOne({ _id: req.params.id, companyId: req.companyId });
    if (!worker) {
      return res.status(404).json({ success: false, message: "Worker not found" });
    }
    worker.isActive = !worker.isActive;
    await worker.save();
    res.status(200).json({
      success: true,
      message: `Worker ${worker.isActive ? "activated" : "deactivated"}`,
      data: worker,
    });
  } catch (err) {
    next(err);
  }
};

// 5. Get Daily or Monthly Attendance
exports.getAttendance = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { date, month, year } = req.query;
    const query = { companyId };

    if (date) {
      query.date = date;
    } else if (month && year) {
      const m = String(Number(month)).padStart(2, "0");
      query.date = new RegExp(`^${Number(year)}-${m}-`);
    } else {
      query.date = new Date().toISOString().slice(0, 10);
    }

    const records = await LabourAttendance.find(query)
      .populate("workerId", "name phone category wageType dailyWageRate monthlySalary overtimeRatePerHour")
      .lean();

    res.status(200).json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
};

// 6. Bulk Mark Attendance
exports.markAttendance = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { date, records } = req.body;
    if (!date || !Array.isArray(records)) {
      return res.status(400).json({
        success: false,
        message: "Date and attendance records array are required",
      });
    }

    const ops = records.map((rec) => ({
      updateOne: {
        filter: { companyId, workerId: rec.workerId, date },
        update: {
          $set: {
            companyId,
            branchId: rec.branchId || null,
            workerId: rec.workerId,
            date,
            status: rec.status || "PRESENT",
            overtimeHours: Number(rec.overtimeHours) || 0,
            notes: rec.notes || "",
            markedBy: req.user._id,
          },
        },
        upsert: true,
      },
    }));

    if (ops.length > 0) {
      await LabourAttendance.bulkWrite(ops);
    }

    res.status(200).json({
      success: true,
      message: `Saved haziri for ${records.length} workers on ${date}`,
    });
  } catch (err) {
    next(err);
  }
};

// 7. List Wage Payouts
exports.getPayouts = async (req, res, next) => {
  try {
    const payouts = await LabourPayout.find({ companyId: req.companyId, ...buildBranchScope(req) })
      .populate("workerId", "name phone category wageType")
      .populate("branchId", "name branchCode")
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(200)
      .lean();

    res.status(200).json({ success: true, data: payouts });
  } catch (err) {
    next(err);
  }
};

// 8. Record Wage Payout
exports.createPayout = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      workerId,
      periodLabel,
      daysWorked = 0,
      halfDays = 0,
      overtimeHours = 0,
      grossWage,
      advanceDeducted = 0,
      paymentMode = "CASH",
      paymentReference = "",
      notes = "",
    } = req.body;

    const worker = await LabourWorker.findOne({ _id: workerId, companyId });
    if (!worker) {
      return res.status(404).json({ success: false, message: "Worker not found" });
    }

    const gross = Number(grossWage) || 0;
    const adv = Math.max(0, Number(advanceDeducted) || 0);
    const netPaid = Math.max(0, gross - adv);
    const payoutNumber = await getNextDocumentNumber({
      companyId,
      branchId: worker.branchId || null,
      docType: "LABOUR_PAYOUT",
      prefixLabel: "LAB",
    });

    const payout = await LabourPayout.create({
      companyId,
      branchId: worker.branchId || null,
      workerId: worker._id,
      payoutNumber,
      periodLabel: periodLabel || new Date().toLocaleDateString("en-IN"),
      daysWorked: Number(daysWorked) || 0,
      halfDays: Number(halfDays) || 0,
      overtimeHours: Number(overtimeHours) || 0,
      grossWage: gross,
      advanceDeducted: adv,
      netPaid,
      paymentMode,
      paymentReference,
      notes,
      paidBy: req.user._id,
    });

    const populated = await LabourPayout.findById(payout._id)
      .populate("workerId", "name phone category wageType")
      .populate("branchId", "name branchCode")
      .lean();

    res.status(201).json({
      success: true,
      message: `Wage payout ${payoutNumber} (₹${netPaid.toLocaleString("en-IN")}) recorded`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

