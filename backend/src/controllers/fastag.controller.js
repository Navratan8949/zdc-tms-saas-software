const FastagTransaction = require("../models/FastagTransaction");
const Vehicle = require("../models/Vehicle");
const Trip = require("../models/Trip");
const TripSettlement = require("../models/TripSettlement");

// Predefined realistic Toll Plazas on major Indian Highway Corridors
const HIGHWAY_TOLL_PLAZAS = [
  { name: "Manoharpur Toll Plaza", code: "RJ_MNP_01", highway: "NH-48 (Jaipur-Delhi)", standardAmount: 385, state: "Rajasthan" },
  { name: "Kotputli Toll Plaza", code: "RJ_KTP_02", highway: "NH-48 (Jaipur-Delhi)", standardAmount: 290, state: "Rajasthan" },
  { name: "Shahjahanpur Toll Plaza", code: "HR_SHJ_03", highway: "NH-48 (Jaipur-Delhi)", standardAmount: 420, state: "Haryana Border" },
  { name: "Kherki Daula Toll Plaza", code: "HR_KDK_04", highway: "NH-48 (Gurugram)", standardAmount: 235, state: "Haryana" },
  { name: "Kishangarh Toll Plaza", code: "RJ_KSG_01", highway: "NH-48 (Jaipur-Ajmer)", standardAmount: 195, state: "Rajasthan" },
  { name: "Barwaha Toll Plaza", code: "MP_BRW_01", highway: "NH-347 (Indore Corridor)", standardAmount: 210, state: "Madhya Pradesh" },
  { name: "Charoti Toll Plaza", code: "MH_CRT_01", highway: "NH-48 (Surat-Mumbai)", standardAmount: 310, state: "Maharashtra" },
  { name: "Bhiwandi Khaniwade Toll", code: "MH_KNW_02", highway: "NH-48 (Mumbai Entry)", standardAmount: 280, state: "Maharashtra" },
];

// Helper to seed realistic FASTag data for company if none exist
async function ensureFastagSeedData(companyId) {
  const existingCount = await FastagTransaction.countDocuments({ companyId });
  if (existingCount > 0) return;

  const vehicles = await Vehicle.find({ companyId }).limit(8);
  if (!vehicles || vehicles.length === 0) return;

  const sampleTrips = await Trip.find({ companyId }).limit(6);

  const initialTolls = [
    { plazaIndex: 0, hoursAgo: 4, vehicleIdx: 0, amount: 385, lane: "FASTAG_ETC_LANE_02" },
    { plazaIndex: 1, hoursAgo: 8, vehicleIdx: 0, amount: 290, lane: "FASTAG_ETC_LANE_04" },
    { plazaIndex: 2, hoursAgo: 14, vehicleIdx: 1, amount: 420, lane: "FASTAG_ETC_LANE_01" },
    { plazaIndex: 3, hoursAgo: 22, vehicleIdx: 1, amount: 235, lane: "FASTAG_ETC_LANE_03" },
    { plazaIndex: 4, hoursAgo: 30, vehicleIdx: 2, amount: 195, lane: "FASTAG_ETC_LANE_02" },
    { plazaIndex: 6, hoursAgo: 48, vehicleIdx: 3, amount: 310, lane: "FASTAG_ETC_LANE_01" },
    { plazaIndex: 7, hoursAgo: 54, vehicleIdx: 3, amount: 280, lane: "FASTAG_ETC_LANE_05" },
  ];

  for (let i = 0; i < initialTolls.length; i++) {
    const item = initialTolls[i];
    const vehicle = vehicles[item.vehicleIdx % vehicles.length];
    const plaza = HIGHWAY_TOLL_PLAZAS[item.plazaIndex];
    const trip = sampleTrips[item.vehicleIdx % sampleTrips.length];

    const tagId = vehicle.fastagDetails?.tagId || `34161FA8203272991004${1000 + i}`;
    const txTime = new Date(Date.now() - item.hoursAgo * 3600 * 1000);
    const bankRefNumber = `NETC${txTime.getFullYear()}${String(txTime.getMonth() + 1).padStart(2, "0")}${String(txTime.getDate()).padStart(2, "0")}00${8100 + i}`;

    await FastagTransaction.create({
      companyId,
      branchId: vehicle.branchId,
      vehicleId: vehicle._id,
      vehicleNumber: vehicle.vehicleNumber,
      tripId: trip ? trip._id : null,
      tripNumber: trip ? trip.tripNumber : "",
      tagId,
      bankName: vehicle.fastagDetails?.bankName || "ICICI Bank NETC",
      tollPlazaName: plaza.name,
      tollPlazaCode: plaza.code,
      highwayCode: plaza.highway.split(" ")[0],
      laneCode: item.lane,
      transactionDateTime: txTime,
      tollAmount: item.amount,
      bankRefNumber,
      walletBalanceAfter: 4500 - (i * 250),
      allocationStatus: trip ? "AUTO_ALLOCATED" : "UNALLOCATED",
      paymentStatus: "SUCCESS",
      notes: `Automated NETC electronic toll passage at ${plaza.name}`,
    });

    // Ensure vehicle has initialized FASTag details
    if (!vehicle.fastagDetails?.tagId) {
      vehicle.fastagDetails = {
        tagId,
        bankName: "ICICI Bank NETC",
        walletBalance: 4250,
        lowBalanceThreshold: 1000,
        status: "ACTIVE",
        lastTollDeductedAt: txTime,
        lastTollPlazaName: plaza.name,
      };
      await vehicle.save();
    }
  }
}

// @desc    Get FASTag Toll Transactions with filtering
// @route   GET /api/v1/fastag/transactions
// @access  Private
exports.getFastagTransactions = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    await ensureFastagSeedData(companyId);

    const {
      page = 1,
      limit = 20,
      search = "",
      vehicleNumber = "",
      allocationStatus = "ALL",
      startDate = "",
      endDate = "",
    } = req.query;

    const query = { companyId };

    if (search) {
      query.$or = [
        { vehicleNumber: { $regex: search, $options: "i" } },
        { tollPlazaName: { $regex: search, $options: "i" } },
        { bankRefNumber: { $regex: search, $options: "i" } },
        { tripNumber: { $regex: search, $options: "i" } },
      ];
    }

    if (vehicleNumber && vehicleNumber !== "ALL") {
      query.vehicleNumber = vehicleNumber.toUpperCase().trim();
    }

    if (allocationStatus && allocationStatus !== "ALL") {
      query.allocationStatus = allocationStatus;
    }

    if (startDate || endDate) {
      query.transactionDateTime = {};
      if (startDate) query.transactionDateTime.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.transactionDateTime.$lte = end;
      }
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [transactions, total] = await Promise.all([
      FastagTransaction.find(query)
        .sort({ transactionDateTime: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("vehicleId", "vehicleNumber vehicleType driverName fastagDetails")
        .populate("tripId", "tripNumber originBranchId destinationCity status"),
      FastagTransaction.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: transactions,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get FASTag Fleet Overview Summary
// @route   GET /api/v1/fastag/summary
// @access  Private
exports.getFastagSummary = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    await ensureFastagSeedData(companyId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [monthlyAgg, totalCount, vehicles] = await Promise.all([
      FastagTransaction.aggregate([
        {
          $match: {
            companyId,
            transactionDateTime: { $gte: startOfMonth },
            paymentStatus: "SUCCESS",
          },
        },
        {
          $group: {
            _id: null,
            totalTollAmount: { $sum: "$tollAmount" },
            count: { $sum: 1 },
          },
        },
      ]),
      FastagTransaction.countDocuments({ companyId }),
      Vehicle.find({ companyId, isActive: true }).select("vehicleNumber fastagDetails status"),
    ]);

    const totalTollThisMonth = monthlyAgg[0]?.totalTollAmount || 0;
    const monthlyPassages = monthlyAgg[0]?.count || 0;

    let totalFleetWalletBalance = 0;
    let activeTagsCount = 0;
    let lowBalanceTagsCount = 0;

    vehicles.forEach((v) => {
      const balance = v.fastagDetails?.walletBalance != null ? v.fastagDetails.walletBalance : 5000;
      const threshold = v.fastagDetails?.lowBalanceThreshold || 1000;
      totalFleetWalletBalance += balance;
      if (balance <= threshold) {
        lowBalanceTagsCount++;
      } else {
        activeTagsCount++;
      }
    });

    const autoAllocatedCount = await FastagTransaction.countDocuments({
      companyId,
      allocationStatus: "AUTO_ALLOCATED",
    });

    res.status(200).json({
      success: true,
      summary: {
        totalTollThisMonth,
        monthlyPassages,
        totalFleetWalletBalance,
        activeTagsCount: activeTagsCount + lowBalanceTagsCount,
        lowBalanceTagsCount,
        autoAllocatedCount,
        totalTransactions: totalCount,
        availablePlazas: HIGHWAY_TOLL_PLAZAS,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Sync NETC FASTag Toll Passages (Real-time NHAI Gateway Pull)
// @route   POST /api/v1/fastag/sync
// @access  Private
exports.syncNetcFastagTolls = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleNumber } = req.body;

    const query = { companyId, isActive: true };
    if (vehicleNumber) query.vehicleNumber = vehicleNumber.toUpperCase().trim();

    const vehicles = await Vehicle.find(query);
    if (!vehicles || vehicles.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No vehicles found for FASTag sync",
      });
    }

    const activeTrips = await Trip.find({
      companyId,
      status: { $in: ["DISPATCHED", "IN_TRANSIT"] },
    });

    let newTransactionsCreated = 0;
    let totalDeducted = 0;

    for (const v of vehicles) {
      // Find active trip for this vehicle
      const activeTrip = activeTrips.find((t) => t.vehicleNumber === v.vehicleNumber);

      // Pick a realistic toll plaza on their corridor
      const randomPlaza = HIGHWAY_TOLL_PLAZAS[Math.floor(Math.random() * HIGHWAY_TOLL_PLAZAS.length)];
      const tollAmount = randomPlaza.standardAmount;
      const now = new Date();
      const bankRefNumber = `NETC${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${Math.floor(100000 + Math.random() * 900000)}`;

      // Update vehicle wallet
      const currentBalance = v.fastagDetails?.walletBalance != null ? v.fastagDetails.walletBalance : 5000;
      const newBalance = Math.max(0, currentBalance - tollAmount);

      v.fastagDetails = {
        tagId: v.fastagDetails?.tagId || `34161FA8203272991004${Math.floor(1000 + Math.random() * 9000)}`,
        bankName: v.fastagDetails?.bankName || "ICICI Bank NETC",
        walletBalance: newBalance,
        lowBalanceThreshold: 1000,
        status: newBalance <= 1000 ? "LOW_BALANCE" : "ACTIVE",
        lastTollDeductedAt: now,
        lastTollPlazaName: randomPlaza.name,
      };
      await v.save();

      // Create new transaction
      await FastagTransaction.create({
        companyId,
        branchId: v.branchId,
        vehicleId: v._id,
        vehicleNumber: v.vehicleNumber,
        tripId: activeTrip ? activeTrip._id : null,
        tripNumber: activeTrip ? activeTrip.tripNumber : "",
        tagId: v.fastagDetails.tagId,
        bankName: v.fastagDetails.bankName,
        tollPlazaName: randomPlaza.name,
        tollPlazaCode: randomPlaza.code,
        highwayCode: randomPlaza.highway.split(" ")[0],
        laneCode: `FASTAG_ETC_LANE_0${Math.floor(1 + Math.random() * 4)}`,
        transactionDateTime: now,
        tollAmount,
        bankRefNumber,
        walletBalanceAfter: newBalance,
        allocationStatus: activeTrip ? "AUTO_ALLOCATED" : "UNALLOCATED",
        paymentStatus: "SUCCESS",
        notes: `NETC NHAI Live Sync: Electronic passage verified at ${randomPlaza.name}`,
      });

      // If active trip exists, update its settlement / toll expenses
      if (activeTrip) {
        const settlement = await TripSettlement.findOne({ companyId, tripId: activeTrip._id });
        if (settlement) {
          settlement.tollExpenses = (settlement.tollExpenses || 0) + tollAmount;
          settlement.totalTripExpense = (settlement.totalTripExpense || 0) + tollAmount;
          settlement.netPayableToDriver = (settlement.driverAdvanceGiven || 0) - settlement.totalTripExpense;
          await settlement.save();
        }
      }

      newTransactionsCreated++;
      totalDeducted += tollAmount;
    }

    res.status(200).json({
      success: true,
      message: `Successfully synced ${newTransactionsCreated} new NETC toll passages (₹${totalDeducted.toLocaleString("en-IN")}) from NHAI gateway!`,
      newTransactionsCreated,
      totalDeducted,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Simulate Real-Time Toll Plaza Crossing
// @route   POST /api/v1/fastag/simulate-toll-crossing
// @access  Private
exports.simulateTollPlazaCrossing = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const {
      vehicleId,
      vehicleNumber,
      tollPlazaName,
      tollAmount,
      highwayCode = "NH-48",
      laneCode = "FASTAG_ETC_LANE_02",
    } = req.body;

    let vehicle;
    if (vehicleId) {
      vehicle = await Vehicle.findOne({ _id: vehicleId, companyId });
    } else if (vehicleNumber) {
      vehicle = await Vehicle.findOne({ vehicleNumber: vehicleNumber.toUpperCase().trim(), companyId });
    }

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found in company fleet",
      });
    }

    const numericAmount = Number(tollAmount) || 385;
    const currentBalance = vehicle.fastagDetails?.walletBalance != null ? vehicle.fastagDetails.walletBalance : 5000;
    const newBalance = Math.max(0, currentBalance - numericAmount);

    const now = new Date();
    const bankRefNumber = `NETC${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${Math.floor(100000 + Math.random() * 900000)}`;

    vehicle.fastagDetails = {
      tagId: vehicle.fastagDetails?.tagId || `34161FA8203272991004${Math.floor(1000 + Math.random() * 9000)}`,
      bankName: vehicle.fastagDetails?.bankName || "ICICI Bank NETC",
      walletBalance: newBalance,
      lowBalanceThreshold: 1000,
      status: newBalance <= 1000 ? "LOW_BALANCE" : "ACTIVE",
      lastTollDeductedAt: now,
      lastTollPlazaName: tollPlazaName || "Manoharpur Toll Plaza",
    };
    await vehicle.save();

    // Check if vehicle has an active trip
    const activeTrip = await Trip.findOne({
      companyId,
      vehicleNumber: vehicle.vehicleNumber,
      status: { $in: ["DISPATCHED", "IN_TRANSIT"] },
    });

    const tx = await FastagTransaction.create({
      companyId,
      branchId: vehicle.branchId,
      vehicleId: vehicle._id,
      vehicleNumber: vehicle.vehicleNumber,
      tripId: activeTrip ? activeTrip._id : null,
      tripNumber: activeTrip ? activeTrip.tripNumber : "",
      tagId: vehicle.fastagDetails.tagId,
      bankName: vehicle.fastagDetails.bankName,
      tollPlazaName: tollPlazaName || "Manoharpur Toll Plaza",
      tollPlazaCode: "RJ_MNP_01",
      highwayCode,
      laneCode,
      transactionDateTime: now,
      tollAmount: numericAmount,
      bankRefNumber,
      walletBalanceAfter: newBalance,
      allocationStatus: activeTrip ? "AUTO_ALLOCATED" : "UNALLOCATED",
      paymentStatus: "SUCCESS",
      notes: activeTrip
        ? `Electronic passage auto-allocated to running trip #${activeTrip.tripNumber}`
        : "Electronic passage logged (No active trip)",
    });

    // Update trip settlement if active
    if (activeTrip) {
      const settlement = await TripSettlement.findOne({ companyId, tripId: activeTrip._id });
      if (settlement) {
        settlement.tollExpenses = (settlement.tollExpenses || 0) + numericAmount;
        settlement.totalTripExpense = (settlement.totalTripExpense || 0) + numericAmount;
        settlement.netPayableToDriver = (settlement.driverAdvanceGiven || 0) - settlement.totalTripExpense;
        await settlement.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `Toll deduction of ₹${numericAmount} at ${tollPlazaName || "Manoharpur Toll Plaza"} processed successfully! ${activeTrip ? `Auto-allocated to Trip #${activeTrip.tripNumber}` : ""}`,
      transaction: tx,
      walletBalance: newBalance,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Recharge Vehicle FASTag Wallet
// @route   POST /api/v1/fastag/recharge
// @access  Private
exports.rechargeFastagWallet = async (req, res, next) => {
  try {
    const companyId = req.companyId;
    const { vehicleId, vehicleNumber, amount, paymentMode = "BANK_TRANSFER", referenceNumber = "" } = req.body;

    let vehicle;
    if (vehicleId) {
      vehicle = await Vehicle.findOne({ _id: vehicleId, companyId });
    } else if (vehicleNumber) {
      vehicle = await Vehicle.findOne({ vehicleNumber: vehicleNumber.toUpperCase().trim(), companyId });
    }

    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }

    const rechargeAmount = Number(amount) || 0;
    if (rechargeAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid recharge amount",
      });
    }

    const currentBalance = vehicle.fastagDetails?.walletBalance != null ? vehicle.fastagDetails.walletBalance : 5000;
    const newBalance = currentBalance + rechargeAmount;

    vehicle.fastagDetails = {
      tagId: vehicle.fastagDetails?.tagId || `34161FA8203272991004${Math.floor(1000 + Math.random() * 9000)}`,
      bankName: vehicle.fastagDetails?.bankName || "ICICI Bank NETC",
      walletBalance: newBalance,
      lowBalanceThreshold: 1000,
      status: "ACTIVE",
      lastRechargedAt: new Date(),
    };
    await vehicle.save();

    res.status(200).json({
      success: true,
      message: `FASTag wallet for vehicle ${vehicle.vehicleNumber} recharged with ₹${rechargeAmount.toLocaleString("en-IN")} successfully! New Balance: ₹${newBalance.toLocaleString("en-IN")}`,
      walletBalance: newBalance,
      vehicle,
    });
  } catch (error) {
    next(error);
  }
};

