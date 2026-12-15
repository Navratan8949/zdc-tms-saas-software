const Driver = require("../models/Driver");
const Trip = require("../models/Trip");
const HighwayExpense = require("../models/HighwayExpense");
const TripSettlement = require("../models/TripSettlement");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all drivers
// @route   GET /api/v1/drivers
// @access  Private
exports.getDrivers = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { driverType, status, search, includeInactive, branchId } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }
    if (!includeInactive || includeInactive === "false") {
      query.isActive = true;
    }
    if (driverType && driverType !== "ALL") {
      query.driverType = driverType;
    }
    if (status && status !== "ALL") {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
        { licenseNumber: { $regex: search, $options: "i" } },
        { assignedVehicleNumber: { $regex: search, $options: "i" } },
      ];
    }

    const drivers = await Driver.find(query)
      .populate("branchId", "name branchCode")
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: drivers.length,
      drivers,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single driver
// @route   GET /api/v1/drivers/:id
// @access  Private
exports.getDriverById = async (req, res, next) => {
  try {
    const driver = await Driver.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    res.status(200).json({ success: true, driver });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a driver
// @route   POST /api/v1/drivers
// @access  Private
exports.createDriver = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      name,
      phone,
      altPhone,
      licenseNumber,
      licenseExpiry,
      aadhaarNumber,
      assignedVehicleNumber,
      driverType,
      address,
    } = req.body;

    if (!name || !phone || !licenseNumber) {
      return res.status(400).json({
        success: false,
        message: "Driver Name, Phone, and Driving License Number are required",
      });
    }

    const cleanLic = licenseNumber.trim().toUpperCase();

    const existing = await Driver.findOne({ companyId, licenseNumber: cleanLic });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Driver with license ${cleanLic} is already registered.`,
      });
    }

    const driver = await Driver.create({
      companyId,
      branchId: req.body.branchId || req.headers["x-branch-id"] || null,
      name: name.trim(),
      phone: phone.trim(),
      altPhone: altPhone || "",
      licenseNumber: cleanLic,
      licenseExpiry: licenseExpiry || null,
      aadhaarNumber: aadhaarNumber || "",
      assignedVehicleNumber: assignedVehicleNumber
        ? assignedVehicleNumber.trim().toUpperCase()
        : "",
      driverType: driverType || "PERMANENT",
      address: address || "",
      status: "AVAILABLE",
      isActive: true,
    });

    await logAudit({
      companyId,
      userId: req.user._id,
      action: "DRIVER_CREATED",
      module: "FLEET_MASTER",
      details: `Registered driver ${driver.name} (License: ${driver.licenseNumber})`,
      ip: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Driver ${driver.name} registered successfully!`,
      driver,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a driver
// @route   PUT /api/v1/drivers/:id
// @access  Private
exports.updateDriver = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const driver = await Driver.findOne({ _id: req.params.id, companyId });

    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const updated = await Driver.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: "after", runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: `Driver ${updated.name} updated successfully!`,
      driver: updated,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle Driver Active Status
// @route   DELETE /api/v1/drivers/:id
// @access  Private
exports.toggleDriverStatus = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const driver = await Driver.findOne({ _id: req.params.id, companyId });

    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    driver.isActive = !driver.isActive;
    await driver.save();

    res.status(200).json({
      success: true,
      message: `Driver status changed to ${driver.isActive ? "Active" : "Deactivated"}`,
      driver,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Driver Running Khata / Ledger (Trip advances + expenses + settlements + manual entries)
// @route   GET /api/v1/drivers/:id/khata
// @access  Private
exports.getDriverKhata = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const driver = await Driver.findOne({ _id: req.params.id, companyId }).lean();
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const driverMatch = [];
    if (driver.phone) driverMatch.push({ "driver.phone": driver.phone });
    if (driver.name) driverMatch.push({ "driver.name": new RegExp(`^${driver.name.trim()}$`, "i") });

    const trips =
      driverMatch.length > 0
        ? await Trip.find({
            companyId,
            status: { $ne: "CANCELLED" },
            $or: driverMatch,
          })
            .select("tripNumber tripDate vehicleNumber destinationCity driverAdvance isSettled")
            .lean()
        : [];

    const tripIds = trips.map((t) => t._id);

    const [highwayExpenses, settlements] = await Promise.all([
      tripIds.length > 0
        ? HighwayExpense.find({
            companyId,
            tripId: { $in: tripIds },
            status: { $ne: "REJECTED" },
          })
            .select("expenseDate category amount description tripId")
            .lean()
        : [],
      tripIds.length > 0
        ? TripSettlement.find({
            companyId,
            tripId: { $in: tripIds },
          })
            .select("settledAt createdAt totalAdvances totalExpenses balanceAmount settlementType")
            .lean()
        : [],
    ]);

    const entries = [];

    // 1. Trip Advances (Debit: cash/advance given to driver)
    for (const t of trips) {
      if (Number(t.driverAdvance || 0) > 0) {
        entries.push({
          id: `trip-adv-${t._id}`,
          date: t.tripDate || t.createdAt,
          source: "TRIP_ADVANCE",
          reference: t.tripNumber,
          particulars: `Trip Advance — ${t.vehicleNumber} → ${t.destinationCity}`,
          debit: Number(t.driverAdvance),
          credit: 0,
        });
      }
    }

    // 2. Highway / Trip Expenses accounted by driver (Credit)
    const tripMap = new Map(trips.map((t) => [t._id.toString(), t.tripNumber]));
    for (const exp of highwayExpenses) {
      if (Number(exp.amount || 0) > 0) {
        entries.push({
          id: `exp-${exp._id}`,
          date: exp.expenseDate || exp.createdAt,
          source: "HIGHWAY_EXPENSE",
          reference: tripMap.get(exp.tripId?.toString()) || "-",
          particulars: `${exp.category || "Expense"}: ${exp.description || "Trip expense"}`,
          debit: 0,
          credit: Number(exp.amount),
        });
      }
    }

    // 3. Trip Settlement balancing entries
    for (const st of settlements) {
      const bal = Number(st.balanceAmount || 0);
      if (bal !== 0) {
        entries.push({
          id: `settle-${st._id}`,
          date: st.settledAt || st.createdAt,
          source: "SETTLEMENT",
          reference: "SETTLED",
          particulars:
            bal > 0
              ? "Driver Balance Paid by Company at Trip Settlement"
              : "Excess Advance Recovered from Driver at Settlement",
          debit: bal > 0 ? bal : 0,
          credit: bal < 0 ? Math.abs(bal) : 0,
        });
      }
    }

    // 4. Manual Khata Entries
    for (const k of driver.khataEntries || []) {
      const isDebit = k.type === "ADVANCE_GIVEN" || k.type === "ADJUSTMENT";
      entries.push({
        id: `manual-${k._id}`,
        date: k.date,
        source: k.type,
        reference: k.paymentMode || "CASH",
        particulars: k.remarks || k.type.replace("_", " "),
        debit: isDebit ? Number(k.amount || 0) : 0,
        credit: !isDebit ? Number(k.amount || 0) : 0,
      });
    }

    entries.sort((a, b) => new Date(a.date) - new Date(b.date));

    let runningBalance = 0;
    let totalDebits = 0;
    let totalCredits = 0;

    const ledger = entries.map((e) => {
      totalDebits += e.debit;
      totalCredits += e.credit;
      runningBalance += e.debit - e.credit;
      return { ...e, runningBalance };
    });

    res.json({
      success: true,
      driver: {
        _id: driver._id,
        name: driver.name,
        phone: driver.phone,
        licenseNumber: driver.licenseNumber,
        assignedVehicleNumber: driver.assignedVehicleNumber,
      },
      summary: {
        totalDebits,
        totalCredits,
        netRunningBalance: runningBalance,
        tripsCount: trips.length,
      },
      ledger: ledger.reverse(), // newest first for UI
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Add manual entry to Driver Khata (Advance Given / Cash Returned / Expense Credit)
// @route   POST /api/v1/drivers/:id/khata
// @access  Private
exports.addDriverKhataEntry = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const driver = await Driver.findOne({ _id: req.params.id, companyId });
    if (!driver) {
      return res.status(404).json({ success: false, message: "Driver not found" });
    }

    const { date, type, amount, paymentMode, remarks } = req.body;
    if (!type || !amount || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid entry type and positive amount are required",
      });
    }

    driver.khataEntries.push({
      date: date ? new Date(date) : new Date(),
      type,
      amount: Number(amount),
      paymentMode: paymentMode || "CASH",
      remarks: remarks || "",
      createdBy: req.user?._id || null,
    });
    await driver.save();

    res.status(201).json({ success: true, message: "Driver Khata entry recorded" });
  } catch (err) {
    next(err);
  }
};

