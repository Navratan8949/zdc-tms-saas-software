const Commodity = require("../models/Commodity");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all commodities
// @route   GET /api/v1/commodities
// @access  Private
exports.getCommodities = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { category, search, includeInactive } = req.query;

    const query = { companyId };
    if (!includeInactive) {
      query.isActive = true;
    }
    if (category) {
      query.category = category;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { hsnCode: { $regex: search, $options: "i" } },
      ];
    }

    const commodities = await Commodity.find(query).sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: commodities.length,
      commodities,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new commodity
// @route   POST /api/v1/commodities
// @access  Private
exports.createCommodity = async (req, res, next) => {
  try {
    const {
      name,
      category,
      packagingType,
      unitOfMeasure,
      hsnCode,
      isHazardous,
      standardRatePerUnit,
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Commodity name is required." });
    }

    const commodity = await Commodity.create({
      companyId: req.companyId,
      name: name.trim(),
      category: category || "GENERAL",
      packagingType: packagingType || "BAGS",
      unitOfMeasure: unitOfMeasure || "KG",
      hsnCode: hsnCode ? hsnCode.trim() : "",
      isHazardous: !!isHazardous,
      standardRatePerUnit: Number(standardRatePerUnit) || 0,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_COMMODITY",
      module: "MASTER",
      details: { commodityId: commodity._id, name: commodity.name },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Commodity '${commodity.name}' created successfully.`,
      commodity,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update commodity
// @route   PUT /api/v1/commodities/:id
// @access  Private
exports.updateCommodity = async (req, res, next) => {
  try {
    const {
      name,
      category,
      packagingType,
      unitOfMeasure,
      hsnCode,
      isHazardous,
      standardRatePerUnit,
      isActive,
    } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (category !== undefined) updates.category = category;
    if (packagingType !== undefined) updates.packagingType = packagingType;
    if (unitOfMeasure !== undefined) updates.unitOfMeasure = unitOfMeasure;
    if (hsnCode !== undefined) updates.hsnCode = hsnCode.trim();
    if (isHazardous !== undefined) updates.isHazardous = isHazardous;
    if (standardRatePerUnit !== undefined) updates.standardRatePerUnit = Number(standardRatePerUnit);
    if (isActive !== undefined) updates.isActive = isActive;

    const commodity = await Commodity.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      updates,
      { returnDocument: "after", runValidators: true }
    );

    if (!commodity) {
      return res.status(404).json({ success: false, message: "Commodity not found." });
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_COMMODITY",
      module: "MASTER",
      details: { commodityId: commodity._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Commodity '${commodity.name}' updated successfully.`,
      commodity,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle commodity status
// @route   DELETE /api/v1/commodities/:id
// @access  Private
exports.deleteCommodity = async (req, res, next) => {
  try {
    const commodity = await Commodity.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!commodity) {
      return res.status(404).json({ success: false, message: "Commodity not found." });
    }

    commodity.isActive = !commodity.isActive;
    await commodity.save();

    await logAudit({
      user: req.user,
      action: commodity.isActive ? "ACTIVATE_COMMODITY" : "DEACTIVATE_COMMODITY",
      module: "MASTER",
      details: { commodityId: commodity._id, isActive: commodity.isActive },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Commodity '${commodity.name}' is now ${commodity.isActive ? "active" : "deactivated"}.`,
      commodity,
    });
  } catch (error) {
    next(error);
  }
};

