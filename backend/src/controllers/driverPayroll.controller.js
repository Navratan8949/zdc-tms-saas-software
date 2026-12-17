const DriverPayroll = require("../models/DriverPayroll");
const Driver = require("../models/Driver");
const Trip = require("../models/Trip");
const TripSettlement = require("../models/TripSettlement");
const Branch = require("../models/Branch");
const NumberingSeries = require("../models/NumberingSeries");
const { logAudit } = require("../utils/auditLogger");

// Helper: Atomic Payroll Number Sequence
async function getNextPayrollNumber(companyId, branchId) {
  let series = await NumberingSeries.findOne({
    companyId,
    branchId,
    docType: "PAYROLL",
  });

  if (!series) {
    const branch = await Branch.findById(branchId);
    const prefix = `${branch?.branchCode || "BR"}/PAY/`;
    series = await NumberingSeries.create({
      companyId,
      branchId,
      docType: "PAYROLL",
      prefix,
      suffix: "/26-27",
      currentNumber: 0,
      paddingLength: 4,
    });
  }

  const updatedSeries = await NumberingSeries.findByIdAndUpdate(
    series._id,
    { $inc: { currentNumber: 1 } },
    { returnDocument: "after" }
  );

  const numStr = String(updatedSeries.currentNumber).padStart(
    updatedSeries.paddingLength,
    "0"
  );
  return `${updatedSeries.prefix}${numStr}${updatedSeries.suffix || ""}`;
}

// 1. Get List of Payroll Vouchers
exports.getDriverPayrolls = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      payrollMonth,
      driverId,
      branchId,
      paymentStatus,
      search,
      page = 1,
      limit = 50,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];

    if (req.user.branchId && req.user.role !== "SUPER_ADMIN" && req.user.role !== "COMPANY_ADMIN") {
      query.branchId = req.user.branchId;
    } else if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (payrollMonth && payrollMonth !== "ALL") {
      query.payrollMonth = payrollMonth;
    }

    if (driverId) {
      query.driverId = driverId;
    }

    if (paymentStatus && paymentStatus !== "ALL") {
      query.paymentStatus = paymentStatus;
    }

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { payrollNumber: regex },
        { "driverSnapshot.name": regex },
        { "driverSnapshot.phone": regex },
        { "driverSnapshot.licenseNumber": regex },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [payrolls, totalCount, allPayrollsForStats] = await Promise.all([
      DriverPayroll.find(query)
        .populate("branchId", "name branchCode city")
        .populate("driverId", "name phone licenseNumber rating assignedVehicleNumber")
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      DriverPayroll.countDocuments(query),
      DriverPayroll.find({
        companyId,
        ...(payrollMonth && payrollMonth !== "ALL" ? { payrollMonth } : {}),
      }),
    ]);

    // Compute Summary Stats
    const stats = {
      totalGross: 0,
      totalDeductions: 0,
      totalNetPaid: 0,
      pendingApprovals: 0,
      totalDriversPaid: 0,
    };

    allPayrollsForStats.forEach((p) => {
      if (p.paymentStatus !== "CANCELLED") {
        stats.totalGross += p.earnings?.grossEarnings || 0;
        stats.totalDeductions += p.deductions?.totalDeductions || 0;
        if (p.paymentStatus === "PAID") {
          stats.totalNetPaid += p.netSalary || 0;
          stats.totalDriversPaid += 1;
        } else if (p.paymentStatus === "DRAFT" || p.paymentStatus === "APPROVED") {
          stats.pendingApprovals += 1;
        }
      }
    });

    res.json({
      success: true,
      payrolls,
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
      currentPage: Number(page),
      stats,
    });
  } catch (err) {
    console.error("Get driver payrolls error:", err);
    res.status(500).json({ success: false, message: "Error fetching driver payroll vouchers", error: err.message });
  }
};

// 2. Auto-calculate draft payroll for a driver and month
exports.calculateDraftPayroll = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { driverId, payrollMonth, branchId } = req.query;

    if (!driverId) {
      return res.status(400).json({ success: false, message: "driverId is required" });
    }

    const driver = await Driver.findOne({ _id: driverId, companyId });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const targetMonth = payrollMonth || new Date().toISOString().slice(0, 7); // e.g. "2026-11"
    const [year, month] = targetMonth.split("-").map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);
    const totalDaysInMonth = new Date(year, month, 0).getDate();

    // Query completed trips for this driver during the month
    const trips = await Trip.find({
      companyId,
      status: "COMPLETED",
      createdAt: { $gte: startDate, $lte: endDate },
      $or: [
        { "driver.name": new RegExp(driver.name.trim(), "i") },
        { "driver.licenseNumber": driver.licenseNumber },
        { "driver.phone": driver.phone },
      ],
    });

    // Query trip settlements to aggregate batta and advances
    const settlements = await TripSettlement.find({
      companyId,
      settlementStatus: "SETTLED",
      settlementDate: { $gte: startDate, $lte: endDate },
      $or: [
        { driverName: new RegExp(driver.name.trim(), "i") },
        { tripNumber: { $in: trips.map((t) => t.tripNumber) } },
      ],
    });

    const completedTripsCount = trips.length;
    let totalBattaFromTrips = 0;
    let totalAdvancesFromTrips = 0;

    settlements.forEach((st) => {
      totalBattaFromTrips += Number(st.driverBatta || 0);
      totalAdvancesFromTrips += Number(st.driverAdvanceGiven || 0);
    });

    // Salary Computations
    const baseMonthlySalary = driver.salaryConfig?.baseSalary || 18000;
    const perTripIncentiveRate = driver.salaryConfig?.perTripIncentive || 1000;
    const presentDays = Math.min(totalDaysInMonth, Math.max(26, completedTripsCount * 5 + 10));
    const absentDays = Math.max(0, totalDaysInMonth - presentDays);
    const proratedBaseSalary = Math.round((baseMonthlySalary / totalDaysInMonth) * presentDays);

    const tripIncentive = completedTripsCount * perTripIncentiveRate;
    const dailyBattaAllowance = totalBattaFromTrips > 0 ? totalBattaFromTrips : (completedTripsCount * (driver.salaryConfig?.dailyBattaRate || 500));
    const performanceBonus = driver.rating >= 4.5 ? 1000 : 0;
    const grossEarnings = proratedBaseSalary + tripIncentive + dailyBattaAllowance + performanceBonus;

    // Deductions: standard mid-month cash advance or penalties
    const salaryAdvanceDeduction = 0; // Default 0 or accountant can customize
    const damageOrShortageDeduction = 0;
    const challanOrTrafficFineDeduction = 0;
    const totalDeductions = salaryAdvanceDeduction + damageOrShortageDeduction + challanOrTrafficFineDeduction;
    const netSalary = Math.max(0, grossEarnings - totalDeductions);

    res.json({
      success: true,
      draft: {
        driverId: driver._id,
        driverSnapshot: {
          name: driver.name,
          phone: driver.phone,
          licenseNumber: driver.licenseNumber,
          licenseClass: driver.licenseClass || "HGMV",
          aadhaarNumber: driver.aadhaarNumber || "",
          panNumber: driver.panNumber || "",
          assignedVehicleNumber: driver.assignedVehicleNumber || "",
          driverType: driver.driverType || "PERMANENT",
        },
        payrollMonth: targetMonth,
        attendance: {
          totalDaysInMonth,
          presentDays,
          absentDays,
          tripsCompleted: completedTripsCount,
          totalKmDriven: completedTripsCount * 650,
          onTimeDeliveryRate: 98,
          safeDrivingScore: driver.rating || 4.8,
        },
        earnings: {
          baseSalary: baseMonthlySalary,
          proratedBaseSalary,
          tripIncentive,
          dailyBattaAllowance,
          performanceBonus,
          otherAllowances: 0,
          grossEarnings,
        },
        deductions: {
          salaryAdvanceDeduction,
          damageOrShortageDeduction,
          challanOrTrafficFineDeduction,
          tdsDeduction: 0,
          otherDeductions: 0,
          totalDeductions,
        },
        netSalary,
        paymentDetails: {
          paymentMode: "BANK_TRANSFER",
          bankName: driver.salaryConfig?.bankName || "HDFC Bank",
          accountNumber: driver.salaryConfig?.accountNumber || "",
          ifscCode: driver.salaryConfig?.ifscCode || "",
          transactionRef: "",
        },
        tripsSummary: trips.map((t) => ({
          tripNumber: t.tripNumber,
          vehicleNumber: t.vehicleNumber,
          originHub: t.originHub?.name || "Origin Hub",
          destinationHub: t.destinationHub?.name || "Destination Hub",
          departureDate: t.actualDepartureDate || t.scheduledDepartureDate,
        })),
      },
    });
  } catch (err) {
    console.error("Calculate draft payroll error:", err);
    res.status(500).json({ success: false, message: "Error calculating draft payroll", error: err.message });
  }
};

// 3. Create / Generate Monthly Driver Payroll
exports.createDriverPayroll = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const {
      branchId,
      driverId,
      payrollMonth,
      attendance,
      earnings,
      deductions,
      netSalary,
      paymentStatus = "DRAFT",
      paymentDetails,
      remarks,
    } = req.body;

    if (!driverId) {
      return res.status(400).json({ success: false, message: "Driver is required" });
    }
    if (!payrollMonth) {
      return res.status(400).json({ success: false, message: "Payroll month is required" });
    }

    const driver = await Driver.findOne({ _id: driverId, companyId });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    // Check if payroll already exists for driver + month
    const existing = await DriverPayroll.findOne({
      companyId,
      driverId,
      payrollMonth,
      paymentStatus: { $ne: "CANCELLED" },
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Salary slip for driver ${driver.name} for month ${payrollMonth} already exists (#${existing.payrollNumber})`,
      });
    }

    const effectiveBranchId = branchId || driver.branchId || req.user.branchId;
    const payrollNumber = await getNextPayrollNumber(companyId, effectiveBranchId);

    const gross = Number(earnings?.grossEarnings || 0);
    const totalDed = Number(deductions?.totalDeductions || 0);
    const calculatedNet = Math.max(0, gross - totalDed);

    const newPayroll = await DriverPayroll.create({
      companyId,
      branchId: effectiveBranchId,
      driverId: driver._id,
      driverSnapshot: {
        name: driver.name,
        phone: driver.phone,
        licenseNumber: driver.licenseNumber,
        licenseClass: driver.licenseClass || "HGMV",
        aadhaarNumber: driver.aadhaarNumber || "",
        panNumber: driver.panNumber || "",
        assignedVehicleNumber: driver.assignedVehicleNumber || "",
        driverType: driver.driverType || "PERMANENT",
      },
      payrollMonth,
      payrollNumber,
      payrollDate: new Date(),
      attendance: attendance || {},
      earnings: {
        ...earnings,
        grossEarnings: gross,
      },
      deductions: {
        ...deductions,
        totalDeductions: totalDed,
      },
      netSalary: netSalary !== undefined ? Number(netSalary) : calculatedNet,
      paymentStatus,
      paymentDetails: paymentDetails || {},
      remarks: remarks || "",
      createdBy: req.user._id,
    });

    await logAudit(
      companyId,
      req.user._id,
      "CREATE_DRIVER_PAYROLL",
      "DriverPayroll",
      newPayroll._id,
      null,
      { payrollNumber, driverName: driver.name, netSalary: newPayroll.netSalary, payrollMonth },
      req
    );

    res.status(201).json({
      success: true,
      message: `Monthly salary slip #${payrollNumber} for ${driver.name} created successfully!`,
      payroll: newPayroll,
    });
  } catch (err) {
    console.error("Create driver payroll error:", err);
    res.status(500).json({ success: false, message: "Error generating driver salary slip", error: err.message });
  }
};

// 4. Get Single Payroll Voucher Details
exports.getDriverPayrollById = async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    const payroll = await DriverPayroll.findOne({ _id: id, companyId })
      .populate("branchId", "name branchCode city address gstin phone")
      .populate("driverId", "name phone licenseNumber bloodGroup assignedVehicleNumber")
      .populate("createdBy", "name email");

    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll voucher not found" });
    }

    res.json({ success: true, payroll });
  } catch (err) {
    console.error("Get payroll by id error:", err);
    res.status(500).json({ success: false, message: "Error loading payroll voucher", error: err.message });
  }
};

// 5. Update / Approve Payroll
exports.updateDriverPayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const { earnings, deductions, netSalary, paymentStatus, paymentDetails, remarks } = req.body;
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;

    const payroll = await DriverPayroll.findOne({ _id: id, companyId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll voucher not found" });
    }

    if (payroll.paymentStatus === "CANCELLED") {
      return res.status(400).json({ success: false, message: "Cannot edit cancelled payroll voucher" });
    }

    if (earnings) {
      payroll.earnings = { ...payroll.earnings.toObject(), ...earnings };
    }
    if (deductions) {
      payroll.deductions = { ...payroll.deductions.toObject(), ...deductions };
    }

    const gross = Number(payroll.earnings?.grossEarnings || 0);
    const totalDed = Number(payroll.deductions?.totalDeductions || 0);
    payroll.netSalary = netSalary !== undefined ? Number(netSalary) : Math.max(0, gross - totalDed);

    if (paymentStatus) payroll.paymentStatus = paymentStatus;
    if (paymentDetails) {
      payroll.paymentDetails = { ...payroll.paymentDetails.toObject(), ...paymentDetails };
    }
    if (remarks !== undefined) payroll.remarks = remarks;

    await payroll.save();

    res.json({
      success: true,
      message: `Salary voucher #${payroll.payrollNumber} updated successfully`,
      payroll,
    });
  } catch (err) {
    console.error("Update payroll error:", err);
    res.status(500).json({ success: false, message: "Error updating payroll voucher", error: err.message });
  }
};

// 6. Record Payment Disbursement (Mark as PAID)
exports.payDriverPayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMode = "BANK_TRANSFER", transactionRef, bankName, accountNumber, paidDate } = req.body;
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;

    const payroll = await DriverPayroll.findOne({ _id: id, companyId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll voucher not found" });
    }

    if (payroll.paymentStatus === "CANCELLED") {
      return res.status(400).json({ success: false, message: "Cannot disburse cancelled payroll voucher" });
    }

    payroll.paymentStatus = "PAID";
    payroll.paymentDetails = {
      paymentMode,
      paidDate: paidDate ? new Date(paidDate) : new Date(),
      bankName: bankName || payroll.paymentDetails?.bankName || "",
      accountNumber: accountNumber || payroll.paymentDetails?.accountNumber || "",
      ifscCode: payroll.paymentDetails?.ifscCode || "",
      transactionRef: transactionRef || `PAY-DISB-${Date.now().toString().slice(-6)}`,
    };

    await payroll.save();

    await logAudit(
      req.user.companyId,
      req.user._id,
      "PAY_DRIVER_PAYROLL",
      "DriverPayroll",
      payroll._id,
      null,
      { payrollNumber: payroll.payrollNumber, netSalary: payroll.netSalary, paymentMode, transactionRef: payroll.paymentDetails.transactionRef },
      req
    );

    res.json({
      success: true,
      message: `Salary of ₹${payroll.netSalary.toLocaleString("en-IN")} marked as PAID via ${paymentMode}!`,
      payroll,
    });
  } catch (err) {
    console.error("Pay driver payroll error:", err);
    res.status(500).json({ success: false, message: "Error disbursing driver salary", error: err.message });
  }
};

// 7. Cancel Driver Payroll
exports.cancelDriverPayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;

    if (!cancellationReason) {
      return res.status(400).json({ success: false, message: "Cancellation reason is required" });
    }

    const payroll = await DriverPayroll.findOne({ _id: id, companyId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll voucher not found" });
    }

    payroll.paymentStatus = "CANCELLED";
    payroll.cancellationReason = cancellationReason;
    await payroll.save();

    await logAudit(
      req.user.companyId,
      req.user._id,
      "CANCEL_DRIVER_PAYROLL",
      "DriverPayroll",
      payroll._id,
      null,
      { payrollNumber: payroll.payrollNumber, cancellationReason },
      req
    );

    res.json({
      success: true,
      message: `Salary voucher #${payroll.payrollNumber} cancelled successfully`,
      payroll,
    });
  } catch (err) {
    console.error("Cancel driver payroll error:", err);
    res.status(500).json({ success: false, message: "Error cancelling payroll voucher", error: err.message });
  }
};

