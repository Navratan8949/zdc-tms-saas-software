const RateContract = require("../models/RateContract");
const Party = require("../models/Party");
const Commodity = require("../models/Commodity");

// @desc    Get all rate contracts with filters and summary stats
// @route   GET /api/v1/rate-contracts
// @access  Private
exports.getRateContracts = async (req, res) => {
  try {
    const { partyId, status, search, limit = 50, page = 1 } = req.query;
    const filter = { companyId: req.companyId };

    if (partyId && partyId !== "ALL") {
      filter.partyId = partyId;
    }

    if (status && status !== "ALL") {
      filter.status = status;
    }

    if (search) {
      const qRegex = new RegExp(search.trim(), "i");
      filter.$or = [
        { contractNumber: qRegex },
        { contractTitle: qRegex },
        { "rates.originCity": qRegex },
        { "rates.destinationCity": qRegex },
      ];
    }

    const total = await RateContract.countDocuments(filter);
    const contracts = await RateContract.find(filter)
      .populate("partyId", "name gstin phone partyType creditDays")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Calculate aggregated statistics
    const allCompanyContracts = await RateContract.find({
      companyId: req.companyId,
    }).select("status validTo rates");

    const now = new Date();
    const thirtyDaysAhead = new Date();
    thirtyDaysAhead.setDate(now.getDate() + 30);

    let totalCorridors = 0;
    let activeContracts = 0;
    let expiringSoon = 0;

    allCompanyContracts.forEach((c) => {
      if (c.status === "ACTIVE") {
        activeContracts++;
        totalCorridors += c.rates?.length || 0;
        if (c.validTo && c.validTo >= now && c.validTo <= thirtyDaysAhead) {
          expiringSoon++;
        }
      }
    });

    res.status(200).json({
      success: true,
      count: contracts.length,
      total,
      stats: {
        totalContracts: allCompanyContracts.length,
        activeContracts,
        totalCorridors,
        expiringSoon,
      },
      data: contracts,
    });
  } catch (error) {
    console.error("Error fetching rate contracts:", error);
    res.status(500).json({
      success: false,
      message: "Server error fetching rate contracts",
      error: error.message,
    });
  }
};

// @desc    Get single rate contract by ID
// @route   GET /api/v1/rate-contracts/:id
// @access  Private
exports.getRateContractById = async (req, res) => {
  try {
    const contract = await RateContract.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    })
      .populate("partyId")
      .populate("createdBy", "name");

    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Rate contract not found",
      });
    }

    res.status(200).json({
      success: true,
      data: contract,
    });
  } catch (error) {
    console.error("Error getting rate contract:", error);
    res.status(500).json({
      success: false,
      message: "Server error getting rate contract",
      error: error.message,
    });
  }
};

// @desc    Create new rate contract
// @route   POST /api/v1/rate-contracts
// @access  Private
exports.createRateContract = async (req, res) => {
  try {
    const {
      partyId,
      contractTitle,
      validFrom,
      validTo,
      status = "ACTIVE",
      defaultPaymentMode = "TBB",
      fuelSurchargePercent = 0,
      stationaryCharge = 50,
      rates = [],
      termsAndConditions,
    } = req.body;

    if (!partyId) {
      return res.status(400).json({
        success: false,
        message: "Party (Client) is required for Rate Contract",
      });
    }

    const party = await Party.findOne({
      _id: partyId,
      companyId: req.companyId,
    });

    if (!party) {
      return res.status(404).json({
        success: false,
        message: "Selected party not found in company records",
      });
    }

    // Auto-generate Contract Number: RC-2026-0001
    const currentYear = new Date().getFullYear();
    const count = await RateContract.countDocuments({
      companyId: req.companyId,
    });
    const contractNumber = `RC-${currentYear}-${String(count + 1).padStart(4, "0")}`;

    const newContract = await RateContract.create({
      companyId: req.companyId,
      branchId: req.user?.branchIds?.[0]?._id || null,
      contractNumber,
      partyId,
      contractTitle:
        contractTitle || `${party.name} - Freight Rate Agreement ${currentYear}`,
      validFrom: validFrom ? new Date(validFrom) : new Date(),
      validTo: validTo
        ? new Date(validTo)
        : new Date(new Date().setFullYear(currentYear + 1)),
      status,
      defaultPaymentMode: defaultPaymentMode || party.defaultPaymentMode || "TBB",
      fuelSurchargePercent: Number(fuelSurchargePercent) || 0,
      stationaryCharge: Number(stationaryCharge) || 50,
      rates: rates.map((r) => ({
        originCity: (r.originCity || "").trim().toUpperCase(),
        destinationCity: (r.destinationCity || "").trim().toUpperCase(),
        commodityId: r.commodityId || null,
        commodityName: r.commodityName || "All Commodities / General",
        rateBasis: r.rateBasis || "PER_KG",
        baseRate: Number(r.baseRate) || 0,
        minChargeWeightKg: Number(r.minChargeWeightKg) || 0,
        minFreightAmount: Number(r.minFreightAmount) || 0,
        hamaliPerPkg: Number(r.hamaliPerPkg) || 0,
        doorDeliveryFixed: Number(r.doorDeliveryFixed) || 0,
        transitDaysSla: Number(r.transitDaysSla) || 2,
        notes: r.notes || "",
      })),
      termsAndConditions,
      createdBy: req.user?._id || null,
    });

    const populatedContract = await RateContract.findById(newContract._id).populate(
      "partyId",
      "name gstin phone"
    );

    res.status(201).json({
      success: true,
      message: `Rate contract ${contractNumber} created successfully`,
      data: populatedContract,
    });
  } catch (error) {
    console.error("Error creating rate contract:", error);
    res.status(500).json({
      success: false,
      message: "Server error creating rate contract",
      error: error.message,
    });
  }
};

// @desc    Update existing rate contract
// @route   PUT /api/v1/rate-contracts/:id
// @access  Private
exports.updateRateContract = async (req, res) => {
  try {
    const contract = await RateContract.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Rate contract not found",
      });
    }

    const {
      contractTitle,
      validFrom,
      validTo,
      status,
      defaultPaymentMode,
      fuelSurchargePercent,
      stationaryCharge,
      rates,
      termsAndConditions,
    } = req.body;

    if (contractTitle !== undefined) contract.contractTitle = contractTitle;
    if (validFrom !== undefined) contract.validFrom = new Date(validFrom);
    if (validTo !== undefined) contract.validTo = new Date(validTo);
    if (status !== undefined) contract.status = status;
    if (defaultPaymentMode !== undefined)
      contract.defaultPaymentMode = defaultPaymentMode;
    if (fuelSurchargePercent !== undefined)
      contract.fuelSurchargePercent = Number(fuelSurchargePercent) || 0;
    if (stationaryCharge !== undefined)
      contract.stationaryCharge = Number(stationaryCharge) || 0;
    if (termsAndConditions !== undefined)
      contract.termsAndConditions = termsAndConditions;

    if (Array.isArray(rates)) {
      contract.rates = rates.map((r) => ({
        originCity: (r.originCity || "").trim().toUpperCase(),
        destinationCity: (r.destinationCity || "").trim().toUpperCase(),
        commodityId: r.commodityId || null,
        commodityName: r.commodityName || "All Commodities / General",
        rateBasis: r.rateBasis || "PER_KG",
        baseRate: Number(r.baseRate) || 0,
        minChargeWeightKg: Number(r.minChargeWeightKg) || 0,
        minFreightAmount: Number(r.minFreightAmount) || 0,
        hamaliPerPkg: Number(r.hamaliPerPkg) || 0,
        doorDeliveryFixed: Number(r.doorDeliveryFixed) || 0,
        transitDaysSla: Number(r.transitDaysSla) || 2,
        notes: r.notes || "",
      }));
    }

    await contract.save();

    const updated = await RateContract.findById(contract._id).populate(
      "partyId",
      "name gstin phone"
    );

    res.status(200).json({
      success: true,
      message: `Rate contract ${contract.contractNumber} updated successfully`,
      data: updated,
    });
  } catch (error) {
    console.error("Error updating rate contract:", error);
    res.status(500).json({
      success: false,
      message: "Server error updating rate contract",
      error: error.message,
    });
  }
};

// @desc    Delete or Terminate rate contract
// @route   DELETE /api/v1/rate-contracts/:id
// @access  Private
exports.deleteRateContract = async (req, res) => {
  try {
    const contract = await RateContract.findOne({
      _id: req.params.id,
      companyId: req.companyId,
    });

    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Rate contract not found",
      });
    }

    // If draft, remove completely; otherwise mark TERMINATED
    if (contract.status === "DRAFT") {
      await RateContract.deleteOne({ _id: contract._id });
      return res.status(200).json({
        success: true,
        message: "Draft rate contract deleted permanently",
      });
    } else {
      contract.status = "TERMINATED";
      await contract.save();
      return res.status(200).json({
        success: true,
        message: `Rate contract ${contract.contractNumber} marked as TERMINATED`,
      });
    }
  } catch (error) {
    console.error("Error deleting rate contract:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting rate contract",
      error: error.message,
    });
  }
};

// @desc    Auto-calculate freight and charges based on active party rate contract
// @route   POST /api/v1/rate-contracts/calculate
// @access  Private
exports.calculateFreightRate = async (req, res) => {
  try {
    const {
      partyId,
      originCity,
      destinationCity,
      commodityId,
      totalWeightKg = 0,
      totalPackages = 1,
      loadType = "PTL",
    } = req.body;

    if (!partyId || !originCity || !destinationCity) {
      return res.status(400).json({
        success: false,
        matched: false,
        message: "Party, Origin City, and Destination City are required for rate lookup",
      });
    }

    const orig = originCity.trim().toUpperCase();
    const dest = destinationCity.trim().toUpperCase();
    const now = new Date();

    // Find active contract for this party valid as of today
    const contracts = await RateContract.find({
      companyId: req.companyId,
      partyId,
      status: "ACTIVE",
      validFrom: { $lte: now },
      validTo: { $gte: now },
    }).sort({ createdAt: -1 });

    if (!contracts || contracts.length === 0) {
      return res.status(200).json({
        success: true,
        matched: false,
        message: `No active rate contract found for this client`,
      });
    }

    // Find matching corridor within contract
    let matchedContract = null;
    let matchedLine = null;

    for (const contract of contracts) {
      const directMatches = contract.rates.filter(
        (r) =>
          r.originCity.toUpperCase() === orig &&
          r.destinationCity.toUpperCase() === dest
      );

      if (directMatches.length > 0) {
        matchedContract = contract;
        // Check if specific commodity matches
        if (commodityId) {
          const commodityMatch = directMatches.find(
            (r) => r.commodityId && r.commodityId.toString() === commodityId.toString()
          );
          matchedLine = commodityMatch || directMatches[0];
        } else {
          matchedLine = directMatches[0];
        }
        break;
      }
    }

    if (!matchedContract || !matchedLine) {
      return res.status(200).json({
        success: true,
        matched: false,
        message: `No contracted corridor rate configured for ${orig} -> ${dest}`,
      });
    }

    // Rate Calculation Engine
    const inputWeight = Number(totalWeightKg) || 0;
    const pkgs = Math.max(1, Number(totalPackages) || 1);
    const minWeight = Number(matchedLine.minChargeWeightKg) || 0;
    const billableWeight = Math.max(inputWeight, minWeight);

    let basicFreight = 0;
    const rate = Number(matchedLine.baseRate) || 0;

    switch (matchedLine.rateBasis) {
      case "PER_KG":
        basicFreight = Math.round(billableWeight * rate);
        break;
      case "PER_QUINTAL":
        basicFreight = Math.round((billableWeight / 100) * rate);
        break;
      case "PER_TON":
        basicFreight = Math.round((billableWeight / 1000) * rate);
        break;
      case "PER_PACKAGE":
        basicFreight = Math.round(pkgs * rate);
        break;
      case "FTL_FIXED":
        basicFreight = Math.round(rate);
        break;
      default:
        basicFreight = Math.round(billableWeight * rate);
    }

    // Apply minimum freight floor
    const minFreight = Number(matchedLine.minFreightAmount) || 0;
    const minFreightApplied = basicFreight < minFreight;
    if (minFreightApplied) {
      basicFreight = minFreight;
    }

    // Standard auxiliary charges from contract
    const hamali = Math.round((Number(matchedLine.hamaliPerPkg) || 0) * pkgs);
    const doorDelivery = Math.round(Number(matchedLine.doorDeliveryFixed) || 0);
    const stationaryLR = Math.round(Number(matchedContract.stationaryCharge) || 50);

    // Fuel Surcharge (FSC)
    const fscPercent = Number(matchedContract.fuelSurchargePercent) || 0;
    const fuelSurcharge = Math.round((basicFreight * fscPercent) / 100);

    const subTotal = basicFreight + hamali + doorDelivery + stationaryLR + fuelSurcharge;
    const gstPercent = 5; // Standard 5% GST for Goods Transport Agency (GTA)
    const gstAmount = Math.round((subTotal * gstPercent) / 100);
    const netTotal = subTotal + gstAmount;

    return res.status(200).json({
      success: true,
      matched: true,
      contractId: matchedContract._id,
      contractNumber: matchedContract.contractNumber,
      contractTitle: matchedContract.contractTitle,
      corridor: `${matchedLine.originCity} → ${matchedLine.destinationCity}`,
      rateLine: {
        originCity: matchedLine.originCity,
        destinationCity: matchedLine.destinationCity,
        commodityName: matchedLine.commodityName,
        rateBasis: matchedLine.rateBasis,
        baseRate: matchedLine.baseRate,
        minChargeWeightKg: matchedLine.minChargeWeightKg,
        minFreightAmount: matchedLine.minFreightAmount,
        transitDaysSla: matchedLine.transitDaysSla,
      },
      calculation: {
        rateType: matchedLine.rateBasis,
        freightRate: matchedLine.baseRate,
        inputWeightKg: inputWeight,
        billableWeightKg: billableWeight,
        minWeightApplied: billableWeight > inputWeight,
        minFreightApplied,
        basicFreight,
        hamali,
        doorDelivery,
        stationaryLR,
        fuelSurcharge,
        fscPercent,
        otherCharges: fuelSurcharge, // For backward compatibility with existing LR schema
        subTotal,
        gstType: "RCM",
        gstPercent,
        gstAmount,
        netTotal,
      },
    });
  } catch (error) {
    console.error("Error calculating freight rate:", error);
    res.status(500).json({
      success: false,
      message: "Server error calculating freight rate",
      error: error.message,
    });
  }
};

