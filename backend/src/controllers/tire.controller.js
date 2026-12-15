const Tire = require("../models/Tire");
const Vehicle = require("../models/Vehicle");
const { logAudit } = require("../utils/auditLogger");

// 1. Get Tires List with Search, Filter & Summary KPIs
exports.getTires = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const {
      branchId,
      status,
      stage,
      brand,
      vehicleNumber,
      search,
      page = 1,
      limit = 50,
      sortBy = "updatedAt",
      sortOrder = "desc",
    } = req.query;

    const query = { companyId };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (status && status !== "ALL") query.status = status;
    if (stage && stage !== "ALL") query.stage = stage;
    if (brand && brand !== "ALL") query.brand = brand;
    if (vehicleNumber) query["activeFitment.vehicleNumber"] = vehicleNumber.toUpperCase();

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { serialNumber: regex },
        { brand: regex },
        { modelName: regex },
        { "activeFitment.vehicleNumber": regex },
      ];
    }

    const total = await Tire.countDocuments(query);
    const tires = await Tire.find(query)
      .populate("branchId", "name branchCode")
      .populate("createdBy", "name email")
      .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    // Summary KPIs across the company/branch
    const statsQuery = { companyId };
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      statsQuery.branchId = effectiveBranchId;
    }

    const allTiresForStats = await Tire.find(statsQuery, "status currentTreadMm minAllowedTreadMm costPerKm");
    const stats = {
      total: allTiresForStats.length,
      inStock: allTiresForStats.filter((t) => t.status === "IN_STOCK").length,
      fitted: allTiresForStats.filter((t) => t.status === "FITTED").length,
      inRetreading: allTiresForStats.filter((t) => t.status === "IN_RETREADING").length,
      scrapped: allTiresForStats.filter((t) => t.status === "SCRAPPED").length,
      criticalTreadCount: allTiresForStats.filter((t) => (t.currentTreadMm || 0) <= 4.0).length,
    };

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      tires,
      stats,
    });
  } catch (err) {
    console.error("Get tires error:", err);
    res.status(500).json({ success: false, message: "Error loading tires", error: err.message });
  }
};

// 2. Get Single Tire by ID
exports.getTireById = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const tire = await Tire.findOne({ _id: req.params.id, companyId })
      .populate("branchId", "name branchCode")
      .populate("createdBy", "name email");

    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    res.status(200).json({ success: true, tire });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error loading tire details", error: err.message });
  }
};

// 3. Register New Tire into Stock
exports.createTire = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const branchId = req.body.branchId || req.headers["x-branch-id"] || req.user.branchId;

    const {
      serialNumber,
      brand,
      modelName,
      size,
      constructionType,
      initialTreadMm,
      purchaseCost,
      purchaseDate,
      purchaseVendor,
      purchaseInvoiceNumber,
      remarks,
    } = req.body;

    if (!serialNumber) {
      return res.status(400).json({ success: false, message: "Tire serial number is required" });
    }

    const cleanSerial = serialNumber.trim().toUpperCase();
    const existing = await Tire.findOne({ companyId, serialNumber: cleanSerial });
    if (existing) {
      return res.status(400).json({ success: false, message: `Tire with serial number ${cleanSerial} already registered` });
    }

    const tire = await Tire.create({
      companyId,
      branchId,
      serialNumber: cleanSerial,
      brand: brand || "APOLLO",
      modelName: modelName || "Commercial Radial HD",
      size: size || "295/90 R20",
      constructionType: constructionType || "RADIAL",
      stage: "ORIGINAL_TREAD",
      status: "IN_STOCK",
      initialTreadMm: Number(initialTreadMm) || 16.0,
      currentTreadMm: Number(initialTreadMm) || 16.0,
      purchaseCost: Number(purchaseCost) || 0,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      purchaseVendor: purchaseVendor || "",
      purchaseInvoiceNumber: purchaseInvoiceNumber || "",
      remarks: remarks || "",
      createdBy: req.user._id,
    });

    await logAudit(
      companyId,
      req.user._id,
      "REGISTER_TIRE",
      "Tire",
      tire._id,
      null,
      { serialNumber: cleanSerial, brand: tire.brand, purchaseCost: tire.purchaseCost },
      req
    );

    res.status(201).json({
      success: true,
      message: `Tire ${cleanSerial} registered in stock successfully`,
      tire,
    });
  } catch (err) {
    console.error("Create tire error:", err);
    res.status(500).json({ success: false, message: "Error registering tire", error: err.message });
  }
};

// 4. Fit Tire onto Vehicle Position
exports.fitTire = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { vehicleNumber, position, mountOdometer } = req.body;

    if (!vehicleNumber || !position) {
      return res.status(400).json({ success: false, message: "Vehicle number and axle position are required" });
    }

    const cleanVeh = vehicleNumber.trim().toUpperCase();
    const tire = await Tire.findOne({ _id: id, companyId });
    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    if (tire.status === "FITTED" && tire.activeFitment?.vehicleNumber === cleanVeh && tire.activeFitment?.position === position) {
      return res.status(400).json({ success: false, message: "Tire is already mounted at this position" });
    }

    // Check if another tire is already mounted at this position on this vehicle
    const alreadyMounted = await Tire.findOne({
      companyId,
      "activeFitment.vehicleNumber": cleanVeh,
      "activeFitment.position": position,
      _id: { $ne: tire._id },
    });

    if (alreadyMounted) {
      return res.status(400).json({
        success: false,
        message: `Position ${position} on ${cleanVeh} is already occupied by tire ${alreadyMounted.serialNumber}. Please dismount it first.`,
        occupiedTireId: alreadyMounted._id,
        occupiedSerialNumber: alreadyMounted.serialNumber,
      });
    }

    // Find vehicle record if available to link vehicleId
    const vehicle = await Vehicle.findOne({ companyId, vehicleNumber: cleanVeh });

    const odo = Number(mountOdometer) || vehicle?.currentOdometer || 0;

    tire.status = "FITTED";
    tire.activeFitment = {
      vehicleId: vehicle?._id || null,
      vehicleNumber: cleanVeh,
      position,
      mountDate: new Date(),
      mountOdometer: odo,
    };

    await tire.save();

    await logAudit(
      companyId,
      req.user._id,
      "FIT_TIRE",
      "Tire",
      tire._id,
      null,
      { serialNumber: tire.serialNumber, vehicleNumber: cleanVeh, position, mountOdometer: odo },
      req
    );

    res.status(200).json({
      success: true,
      message: `Tire ${tire.serialNumber} fitted onto ${cleanVeh} at position ${position}`,
      tire,
    });
  } catch (err) {
    console.error("Fit tire error:", err);
    res.status(500).json({ success: false, message: "Error fitting tire", error: err.message });
  }
};

// 5. Dismount Tire from Vehicle
exports.dismountTire = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { dismountOdometer, dismountReason, newStatus, currentTreadMm } = req.body;

    const tire = await Tire.findOne({ _id: id, companyId });
    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    if (tire.status !== "FITTED") {
      return res.status(400).json({ success: false, message: "Tire is not currently fitted on any vehicle" });
    }

    const mountOdo = tire.activeFitment?.mountOdometer || 0;
    const dismountOdo = Number(dismountOdometer) >= mountOdo ? Number(dismountOdometer) : mountOdo;
    const runKm = Math.max(0, dismountOdo - mountOdo);

    // Record into fitmentHistory
    tire.fitmentHistory.push({
      vehicleId: tire.activeFitment?.vehicleId,
      vehicleNumber: tire.activeFitment?.vehicleNumber,
      position: tire.activeFitment?.position,
      mountDate: tire.activeFitment?.mountDate,
      mountOdometer: mountOdo,
      dismountDate: new Date(),
      dismountOdometer: dismountOdo,
      distanceCoveredKm: runKm,
      dismountReason: dismountReason || "Rotation / Inspection",
    });

    tire.lifetimeKm = (tire.lifetimeKm || 0) + runKm;
    if (currentTreadMm !== undefined && currentTreadMm !== null) {
      tire.currentTreadMm = Number(currentTreadMm);
    }

    // Set new status
    const targetStatus = ["IN_STOCK", "IN_RETREADING", "SCRAPPED"].includes(newStatus)
      ? newStatus
      : "IN_STOCK";

    tire.status = targetStatus;
    tire.activeFitment = {
      vehicleId: null,
      vehicleNumber: "",
      position: "",
      mountDate: null,
      mountOdometer: 0,
    };

    await tire.save();

    await logAudit(
      companyId,
      req.user._id,
      "DISMOUNT_TIRE",
      "Tire",
      tire._id,
      null,
      { serialNumber: tire.serialNumber, runKm, newStatus: targetStatus },
      req
    );

    res.status(200).json({
      success: true,
      message: `Tire ${tire.serialNumber} dismounted. Added ${runKm.toLocaleString()} KM to lifetime mileage.`,
      tire,
    });
  } catch (err) {
    console.error("Dismount tire error:", err);
    res.status(500).json({ success: false, message: "Error dismounting tire", error: err.message });
  }
};

// 6. Record Tire Inspection (Tread Depth & PSI)
exports.addInspection = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { treadDepthMm, airPressurePsi, inspectorName, conditionNotes } = req.body;

    if (treadDepthMm === undefined || treadDepthMm === null) {
      return res.status(400).json({ success: false, message: "Tread depth (mm) is required" });
    }

    const tire = await Tire.findOne({ _id: id, companyId });
    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    const numMm = Number(treadDepthMm);
    tire.currentTreadMm = numMm;

    tire.inspectionLogs.push({
      inspectionDate: new Date(),
      treadDepthMm: numMm,
      airPressurePsi: Number(airPressurePsi) || 110,
      inspectorName: inspectorName || req.user.name || "Workshop Foreman",
      conditionNotes: conditionNotes || "",
    });

    if (numMm <= (tire.minAllowedTreadMm || 3.0)) {
      tire.stage = "SCRAP";
    }

    await tire.save();

    res.status(200).json({
      success: true,
      message: `Inspection recorded for tire ${tire.serialNumber}. Current tread: ${numMm} mm`,
      tire,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error recording inspection", error: err.message });
  }
};

// 7. Retreading Workflow (Send / Return)
exports.sendToRetread = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { vendorName, estimatedCost, notes } = req.body;

    const tire = await Tire.findOne({ _id: id, companyId });
    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    if (tire.status === "FITTED") {
      return res.status(400).json({ success: false, message: "Please dismount tire from truck before sending to retreading" });
    }

    tire.status = "IN_RETREADING";
    tire.retreadingHistory.push({
      vendorName: vendorName || "Apollo / MRF Certified Retreader",
      sentDate: new Date(),
      retreadCost: Number(estimatedCost) || 0,
      status: "IN_PROGRESS",
      notes: notes || "",
    });

    await tire.save();

    res.status(200).json({
      success: true,
      message: `Tire ${tire.serialNumber} sent to retreader ${vendorName}`,
      tire,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error sending tire to retread", error: err.message });
  }
};

exports.returnFromRetread = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { retreadCost, invoiceNumber, startingTreadMm, notes } = req.body;

    const tire = await Tire.findOne({ _id: id, companyId });
    if (!tire) {
      return res.status(404).json({ success: false, message: "Tire not found" });
    }

    tire.status = "IN_STOCK";
    const cost = Number(retreadCost) || 0;
    tire.totalRetreadCost = (tire.totalRetreadCost || 0) + cost;

    // Advance Stage
    if (tire.stage === "ORIGINAL_TREAD") tire.stage = "RETREAD_1";
    else if (tire.stage === "RETREAD_1") tire.stage = "RETREAD_2";
    else if (tire.stage === "RETREAD_2") tire.stage = "RETREAD_3";

    const newTread = Number(startingTreadMm) || 14.0;
    tire.currentTreadMm = newTread;

    // Close the latest open retread record
    const latestRetread = tire.retreadingHistory[tire.retreadingHistory.length - 1];
    if (latestRetread) {
      latestRetread.returnedDate = new Date();
      latestRetread.retreadCost = cost;
      latestRetread.invoiceNumber = invoiceNumber || "";
      latestRetread.startingTreadMm = newTread;
      latestRetread.status = "COMPLETED";
      if (notes) latestRetread.notes = notes;
    }

    await tire.save();

    res.status(200).json({
      success: true,
      message: `Tire ${tire.serialNumber} received back from retread (${tire.stage}). Tread restored to ${newTread} mm.`,
      tire,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error returning tire from retread", error: err.message });
  }
};

// 8. Get Vehicle Chassis Tire Layout (For Interactive Truck Visualizer)
exports.getVehicleTireLayout = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { vehicleNumber } = req.params;
    const cleanVeh = vehicleNumber.trim().toUpperCase();

    // Fetch all tires mounted on this vehicle
    const mountedTires = await Tire.find({
      companyId,
      status: "FITTED",
      "activeFitment.vehicleNumber": cleanVeh,
    });

    // Map each position to its mounted tire
    const layout = {};
    mountedTires.forEach((t) => {
      if (t.activeFitment?.position) {
        layout[t.activeFitment.position] = t;
      }
    });

    // Also fetch available in-stock tires for quick fitment dropdown
    const availableStockTires = await Tire.find({
      companyId,
      status: "IN_STOCK",
    }).select("serialNumber brand modelName size currentTreadMm stage costPerKm");

    res.status(200).json({
      success: true,
      vehicleNumber: cleanVeh,
      layout,
      mountedCount: mountedTires.length,
      availableStockTires,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error fetching vehicle tire layout", error: err.message });
  }
};

