const Route = require("../models/Route");
const { logAudit } = require("../utils/auditLogger");

// @desc    Get all transport routes
// @route   GET /api/v1/routes
// @access  Private
exports.getRoutes = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { originCity, destinationCity, search, includeInactive } = req.query;

    const query = { companyId };
    if (!includeInactive) {
      query.isActive = true;
    }
    if (originCity) {
      query.originCity = { $regex: originCity, $options: "i" };
    }
    if (destinationCity) {
      query.destinationCity = { $regex: destinationCity, $options: "i" };
    }
    if (search) {
      query.$or = [
        { originCity: { $regex: search, $options: "i" } },
        { destinationCity: { $regex: search, $options: "i" } },
      ];
    }

    const routes = await Route.find(query)
      .populate("originBranchId", "name branchCode")
      .populate("destinationBranchId", "name branchCode")
      .sort({ originCity: 1, destinationCity: 1 });

    res.status(200).json({
      success: true,
      count: routes.length,
      routes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new transport route
// @route   POST /api/v1/routes
// @access  Private
exports.createRoute = async (req, res, next) => {
  try {
    const {
      originBranchId,
      originCity,
      destinationBranchId,
      destinationCity,
      distanceKm,
      transitHours,
      viaCheckpoints,
      standardFtlRate,
      standardPtlRatePerKg,
    } = req.body;

    if (!originCity || !destinationCity) {
      return res.status(400).json({
        success: false,
        message: "Origin city and Destination city are required.",
      });
    }

    const route = await Route.create({
      companyId: req.companyId,
      originBranchId: originBranchId || null,
      originCity: originCity.trim(),
      destinationBranchId: destinationBranchId || null,
      destinationCity: destinationCity.trim(),
      distanceKm: Number(distanceKm) || 0,
      transitHours: Number(transitHours) || 24,
      viaCheckpoints: Array.isArray(viaCheckpoints) ? viaCheckpoints : [],
      standardFtlRate: Number(standardFtlRate) || 0,
      standardPtlRatePerKg: Number(standardPtlRatePerKg) || 0,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_ROUTE",
      module: "MASTER",
      details: { routeId: route._id, origin: route.originCity, destination: route.destinationCity },
      req,
    });

    res.status(201).json({
      success: true,
      message: `Route '${route.originCity} ➔ ${route.destinationCity}' created successfully.`,
      route,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update route
// @route   PUT /api/v1/routes/:id
// @access  Private
exports.updateRoute = async (req, res, next) => {
  try {
    const {
      originBranchId,
      originCity,
      destinationBranchId,
      destinationCity,
      distanceKm,
      transitHours,
      viaCheckpoints,
      standardFtlRate,
      standardPtlRatePerKg,
      isActive,
    } = req.body;

    const updates = {};
    if (originBranchId !== undefined) updates.originBranchId = originBranchId || null;
    if (originCity !== undefined) updates.originCity = originCity.trim();
    if (destinationBranchId !== undefined) updates.destinationBranchId = destinationBranchId || null;
    if (destinationCity !== undefined) updates.destinationCity = destinationCity.trim();
    if (distanceKm !== undefined) updates.distanceKm = Number(distanceKm);
    if (transitHours !== undefined) updates.transitHours = Number(transitHours);
    if (viaCheckpoints !== undefined) updates.viaCheckpoints = viaCheckpoints;
    if (standardFtlRate !== undefined) updates.standardFtlRate = Number(standardFtlRate);
    if (standardPtlRatePerKg !== undefined) updates.standardPtlRatePerKg = Number(standardPtlRatePerKg);
    if (isActive !== undefined) updates.isActive = isActive;

    const route = await Route.findOneAndUpdate(
      { _id: req.params.id, companyId: req.companyId },
      updates,
      { returnDocument: "after", runValidators: true }
    );

    if (!route) {
      return res.status(404).json({ success: false, message: "Route not found." });
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_ROUTE",
      module: "MASTER",
      details: { routeId: route._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Route '${route.originCity} ➔ ${route.destinationCity}' updated successfully.`,
      route,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle route status
// @route   DELETE /api/v1/routes/:id
// @access  Private
exports.deleteRoute = async (req, res, next) => {
  try {
    const route = await Route.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!route) {
      return res.status(404).json({ success: false, message: "Route not found." });
    }

    route.isActive = !route.isActive;
    await route.save();

    await logAudit({
      user: req.user,
      action: route.isActive ? "ACTIVATE_ROUTE" : "DEACTIVATE_ROUTE",
      module: "MASTER",
      details: { routeId: route._id, isActive: route.isActive },
      req,
    });

    res.status(200).json({
      success: true,
      message: `Route '${route.originCity} ➔ ${route.destinationCity}' is now ${route.isActive ? "active" : "deactivated"}.`,
      route,
    });
  } catch (error) {
    next(error);
  }
};

