const SparePart = require("../models/SparePart");
const Maintenance = require("../models/MaintenanceRecord");
const Vehicle = require("../models/Vehicle");
const { logAudit } = require("../utils/auditLogger");

// 1. Get Spare Parts with Search, Filters & Inventory KPIs
exports.getSpareParts = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const {
      branchId,
      category,
      lowStockOnly,
      search,
      page = 1,
      limit = 50,
      sortBy = "updatedAt",
      sortOrder = "desc",
    } = req.query;

    const query = { companyId, isActive: { $ne: false } };
    const effectiveBranchId = branchId || req.headers["x-branch-id"];
    if (effectiveBranchId && effectiveBranchId !== "ALL") {
      query.branchId = effectiveBranchId;
    }

    if (category && category !== "ALL") query.category = category;

    if (search) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { partNumber: regex },
        { name: regex },
        { brandOrOem: regex },
        { storageBin: regex },
      ];
    }

    let parts = await SparePart.find(query)
      .populate("branchId", "name branchCode")
      .populate("createdBy", "name email")
      .sort({ [sortBy]: sortOrder === "desc" ? -1 : 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    if (lowStockOnly === "true" || lowStockOnly === true) {
      parts = parts.filter((p) => p.currentStock <= p.minReorderLevel);
    }

    const total = await SparePart.countDocuments(query);

    // Summary Stats
    const allParts = await SparePart.find({ companyId, isActive: { $ne: false } });
    let totalInventoryValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    allParts.forEach((p) => {
      totalInventoryValue += (p.currentStock || 0) * (p.unitCost || 0);
      if ((p.currentStock || 0) <= 0) outOfStockCount++;
      else if ((p.currentStock || 0) <= (p.minReorderLevel || 5)) lowStockCount++;
    });

    const stats = {
      totalSkus: allParts.length,
      totalInventoryValue: Math.round(totalInventoryValue),
      lowStockCount,
      outOfStockCount,
    };

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      parts,
      stats,
    });
  } catch (err) {
    console.error("Get spare parts error:", err);
    res.status(500).json({ success: false, message: "Error loading spare parts", error: err.message });
  }
};

// 2. Get Single Part with Stock Ledger
exports.getSparePartById = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const part = await SparePart.findOne({ _id: req.params.id, companyId })
      .populate("branchId", "name branchCode")
      .populate("createdBy", "name email");

    if (!part) {
      return res.status(404).json({ success: false, message: "Spare part not found" });
    }

    res.status(200).json({ success: true, part });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error loading part details", error: err.message });
  }
};

// 3. Create / Register New Spare Part in Catalogue
exports.createSparePart = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const branchId = req.body.branchId || req.headers["x-branch-id"] || req.user.branchId;

    const {
      partNumber,
      name,
      category,
      brandOrOem,
      unit,
      initialStock,
      minReorderLevel,
      unitCost,
      storageBin,
    } = req.body;

    if (!partNumber || !name) {
      return res.status(400).json({ success: false, message: "Part number/SKU and description are required" });
    }

    const cleanPartNo = partNumber.trim().toUpperCase();
    const existing = await SparePart.findOne({ companyId, partNumber: cleanPartNo });
    if (existing) {
      return res.status(400).json({ success: false, message: `Part number ${cleanPartNo} already exists in inventory` });
    }

    const startStock = Number(initialStock) || 0;
    const rate = Number(unitCost) || 0;

    const initialLedger = [];
    if (startStock > 0) {
      initialLedger.push({
        transactionType: "INWARD_PURCHASE",
        quantity: startStock,
        balanceAfter: startStock,
        unitRate: rate,
        totalAmount: startStock * rate,
        partyName: "Opening Stock Setup",
        invoiceOrSlipNumber: "OPENING_BALANCE",
        remarks: "Initial opening stock recorded",
        date: new Date(),
        createdBy: req.user._id,
      });
    }

    const part = await SparePart.create({
      companyId,
      branchId,
      partNumber: cleanPartNo,
      name: name.trim(),
      category: category || "LUBRICANTS_OIL",
      brandOrOem: brandOrOem || "Generic OEM",
      unit: unit || "PCS",
      currentStock: startStock,
      minReorderLevel: Number(minReorderLevel) || 5,
      unitCost: rate,
      storageBin: storageBin || "Rack A-1",
      stockLedger: initialLedger,
      createdBy: req.user._id,
    });

    await logAudit(
      companyId,
      req.user._id,
      "CREATE_SPARE_PART",
      "SparePart",
      part._id,
      null,
      { partNumber: cleanPartNo, name: part.name, initialStock: startStock },
      req
    );

    res.status(201).json({
      success: true,
      message: `Spare Part ${cleanPartNo} added to workshop inventory successfully`,
      part,
    });
  } catch (err) {
    console.error("Create spare part error:", err);
    res.status(500).json({ success: false, message: "Error creating spare part", error: err.message });
  }
};

// 4. Record Stock Inward (Purchase / GRN)
exports.recordStockInward = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { quantity, unitRate, supplierName, invoiceNumber, remarks } = req.body;

    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      return res.status(400).json({ success: false, message: "Valid positive quantity is required" });
    }

    const part = await SparePart.findOne({ _id: id, companyId });
    if (!part) {
      return res.status(404).json({ success: false, message: "Spare part not found" });
    }

    const rate = Number(unitRate) || part.unitCost || 0;
    const newStock = part.currentStock + qty;

    part.currentStock = newStock;
    if (rate > 0) part.unitCost = rate;

    part.stockLedger.push({
      transactionType: "INWARD_PURCHASE",
      quantity: qty,
      balanceAfter: newStock,
      unitRate: rate,
      totalAmount: qty * rate,
      partyName: supplierName || "Vendor Supplier",
      invoiceOrSlipNumber: invoiceNumber || "",
      remarks: remarks || "Goods Received Inward",
      date: new Date(),
      createdBy: req.user._id,
    });

    await part.save();

    await logAudit(
      companyId,
      req.user._id,
      "STOCK_INWARD",
      "SparePart",
      part._id,
      null,
      { partNumber: part.partNumber, qtyAdded: qty, newStock },
      req
    );

    res.status(200).json({
      success: true,
      message: `Received ${qty} ${part.unit} into stock. New balance: ${newStock} ${part.unit}`,
      part,
    });
  } catch (err) {
    console.error("Stock inward error:", err);
    res.status(500).json({ success: false, message: "Error recording inward stock", error: err.message });
  }
};

// 5. Issue Part to Vehicle (Workshop Consumption)
exports.issuePartToVehicle = async (req, res) => {
  try {
    const companyId = req.companyId || req.user.companyId;
    const { id } = req.params;
    const { quantity, vehicleNumber, jobCardNumber, mechanicName, remarks } = req.body;

    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      return res.status(400).json({ success: false, message: "Valid positive quantity is required" });
    }
    if (!vehicleNumber) {
      return res.status(400).json({ success: false, message: "Target vehicle number is required for parts consumption" });
    }

    const cleanVeh = vehicleNumber.trim().toUpperCase();
    const part = await SparePart.findOne({ _id: id, companyId });
    if (!part) {
      return res.status(404).json({ success: false, message: "Spare part not found" });
    }

    if (part.currentStock < qty) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock! Requested: ${qty} ${part.unit}, Available in godown: ${part.currentStock} ${part.unit}. Please inward stock first.`,
      });
    }

    const newStock = part.currentStock - qty;
    part.currentStock = newStock;
    const cost = (part.unitCost || 0) * qty;

    part.stockLedger.push({
      transactionType: "ISSUE_TO_VEHICLE",
      quantity: qty,
      balanceAfter: newStock,
      unitRate: part.unitCost || 0,
      totalAmount: cost,
      vehicleNumber: cleanVeh,
      jobCardNumber: jobCardNumber || "",
      partyName: mechanicName || "Workshop Technician",
      remarks: remarks || `Issued to truck ${cleanVeh}`,
      date: new Date(),
      createdBy: req.user._id,
    });

    await part.save();

    // Link into Vehicle Maintenance records if vehicle exists
    try {
      const vehicle = await Vehicle.findOne({ companyId, vehicleNumber: cleanVeh });
      if (vehicle) {
        await Maintenance.create({
          companyId,
          branchId: part.branchId,
          vehicleId: vehicle._id,
          vehicleNumber: cleanVeh,
          serviceType: "SCHEDULED_SERVICE",
          serviceDate: new Date(),
          odometerReading: vehicle.currentOdometer || 0,
          workshopType: "IN_HOUSE",
          workshopName: "Jaipur Golden Central Workshop Depot",
          mechanicName: mechanicName || "Raju Master Mechanic",
          workDescription: `Workshop Spares Issue: ${qty} ${part.unit} of ${part.name}. Job Card: ${jobCardNumber || "N/A"}. ${remarks || ""}`,
          partsReplaced: [
            {
              partName: part.name,
              partNumber: part.partNumber,
              quantity: qty,
              unitCost: part.unitCost || 0,
              totalCost: cost,
            },
          ],
          laborCost: 0,
          partsCost: cost,
          taxAmount: 0,
          totalBillAmount: cost,
          billNumber: jobCardNumber || `JC-${Date.now().toString().slice(-5)}`,
          nextServiceDueKm: (vehicle.currentOdometer || 0) + 10000,
          notes: `Issued from Workshop Bay Bin: ${part.storageBin || "Rack A-1"}`,
        });
      }
    } catch (mErr) {
      console.warn("Auto-maintenance record warning:", mErr.message);
    }

    await logAudit(
      companyId,
      req.user._id,
      "ISSUE_SPARE_PART",
      "SparePart",
      part._id,
      null,
      { partNumber: part.partNumber, vehicleNumber: cleanVeh, qty, remainingStock: newStock },
      req
    );

    res.status(200).json({
      success: true,
      message: `Issued ${qty} ${part.unit} of ${part.name} to ${cleanVeh}. Remaining stock: ${newStock} ${part.unit}`,
      part,
      remainingStock: newStock,
      isLowStock: newStock <= part.minReorderLevel,
    });
  } catch (err) {
    console.error("Issue part error:", err);
    res.status(500).json({ success: false, message: "Error issuing spare part", error: err.message });
  }
};
