const Invoice = require("../models/Invoice");
const Receipt = require("../models/Receipt");
const Trip = require("../models/Trip");
const TripSettlement = require("../models/TripSettlement");
const FuelLog = require("../models/FuelLog");
const MaintenanceRecord = require("../models/MaintenanceRecord");
const Vehicle = require("../models/Vehicle");
const Party = require("../models/Party");
const LorryReceipt = require("../models/LorryReceipt");
const OfficeExpense = require("../models/OfficeExpense");
const HighwayExpense = require("../models/HighwayExpense");
const StaffPayroll = require("../models/StaffPayroll");
const DriverPayroll = require("../models/DriverPayroll");
const VehicleLoan = require("../models/VehicleLoan");

// ========================================================
// 1. GSTR-1 Freight Sales Register (HSN 9965 / GTA Transport)
// ========================================================
exports.getGstr1Report = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, branchId } = req.query;

    const query = {
      companyId,
      status: { $ne: "CANCELLED" },
    };

    if (branchId) {
      query.branchId = branchId;
    }

    if (startDate || endDate) {
      query.invoiceDate = {};
      if (startDate) query.invoiceDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.invoiceDate.$lte = end;
      }
    }

    const invoices = await Invoice.find(query)
      .populate("branchId", "branchName branchCode state stateCode")
      .sort({ invoiceDate: -1 })
      .lean();

    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalGst = 0;
    let totalInvoiceValue = 0;
    let b2bCount = 0;
    let b2cCount = 0;
    let rcmCount = 0;
    let forwardChargeCount = 0;

    const rows = invoices.map((inv) => {
      const gstin = inv.customerSnapshot?.gstin || "";
      const isB2B = Boolean(gstin && gstin.trim().length >= 15);
      const isRcm = inv.gstDetails?.gstType === "RCM";

      const taxable = inv.chargesSummary?.taxableAmount || 0;
      const cgst = inv.gstDetails?.cgstAmount || 0;
      const sgst = inv.gstDetails?.sgstAmount || 0;
      const igst = inv.gstDetails?.igstAmount || 0;
      const gst = inv.gstDetails?.totalGstAmount || 0;
      const net = inv.netInvoiceAmount || taxable + gst;

      totalTaxable += taxable;
      totalCgst += cgst;
      totalSgst += sgst;
      totalIgst += igst;
      totalGst += gst;
      totalInvoiceValue += net;

      if (isB2B) b2bCount++;
      else b2cCount++;

      if (isRcm) rcmCount++;
      else forwardChargeCount++;

      return {
        _id: inv._id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        customerName: inv.customerSnapshot?.name || "Customer",
        customerGstin: gstin,
        customerPan: inv.customerSnapshot?.pan || "",
        placeOfSupply: inv.customerSnapshot?.stateCode || inv.branchId?.stateCode || "08",
        stateName: inv.customerSnapshot?.address?.state || inv.branchId?.state || "Rajasthan",
        billingType: inv.billingType,
        isB2B,
        hsnSac: inv.gstDetails?.sacCode || "996511",
        taxableAmount: taxable,
        gstRatePercent: inv.gstDetails?.gstRatePercent || 5,
        isInterState: inv.gstDetails?.isInterState || false,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        totalGstAmount: gst,
        netInvoiceAmount: net,
        gstType: inv.gstDetails?.gstType || "RCM",
        reverseCharge: isRcm ? "Y" : "N",
        rcmLiabilityPaidBy: isRcm ? "Recipient" : "Supplier",
        status: inv.status,
      };
    });

    const CreditDebitNote = require("../models/CreditDebitNote");
    const noteQuery = { companyId, status: "ISSUED" };
    if (branchId) noteQuery.branchId = branchId;
    if (startDate || endDate) {
      noteQuery.noteDate = {};
      if (startDate) noteQuery.noteDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        noteQuery.noteDate.$lte = end;
      }
    }
    const notes = await CreditDebitNote.find(noteQuery).sort({ noteDate: -1 }).lean();

    let cdnrCount = 0;
    const cdnrRows = notes.map((n) => {
      const sign = n.noteType === "CREDIT_NOTE" ? -1 : 1;
      const taxable = Number(n.taxableAmount || 0);
      const cgst = Number(n.gstDetails?.cgstAmount || 0);
      const sgst = Number(n.gstDetails?.sgstAmount || 0);
      const igst = Number(n.gstDetails?.igstAmount || 0);
      const gst = Number(n.gstDetails?.totalGstAmount || 0);
      const net = Number(n.netNoteAmount || 0);

      totalTaxable += sign * taxable;
      totalCgst += sign * cgst;
      totalSgst += sign * sgst;
      totalIgst += sign * igst;
      totalGst += sign * gst;
      totalInvoiceValue += sign * net;
      cdnrCount += 1;

      return {
        _id: n._id,
        noteNumber: n.noteNumber,
        noteType: n.noteType,
        noteDate: n.noteDate,
        invoiceNumber: n.invoiceNumber,
        customerName: n.customerSnapshot?.name || "Customer",
        customerGstin: n.customerSnapshot?.gstin || "",
        reasonCategory: n.reasonCategory,
        taxableAmount: sign * taxable,
        cgstAmount: sign * cgst,
        sgstAmount: sign * sgst,
        igstAmount: sign * igst,
        totalGstAmount: sign * gst,
        netNoteAmount: sign * net,
      };
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalInvoices: invoices.length,
          cdnrCount,
          totalTaxable,
          totalCgst,
          totalSgst,
          totalIgst,
          totalGst,
          totalInvoiceValue,
          b2bCount,
          b2cCount,
          rcmCount,
          forwardChargeCount,
        },
        rows,
        cdnrRows,
      },
    });
  } catch (error) {
    console.error("GSTR1 Report Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================================================
// 2. Section 194C TDS Register (Customers & Market Hired Trucks)
// ========================================================
exports.getTds194cReport = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate } = req.query;

    const dateFilter = {};
    if (startDate || endDate) {
      if (startDate) dateFilter.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
    }

    // A) Customer TDS Deductions (Inward TDS Credit / Asset)
    const invoiceQuery = {
      companyId,
      status: { $ne: "CANCELLED" },
      tdsDeducted: { $gt: 0 },
    };
    if (Object.keys(dateFilter).length > 0) {
      invoiceQuery.invoiceDate = dateFilter;
    }

    const customerInvoices = await Invoice.find(invoiceQuery)
      .select("invoiceNumber invoiceDate customerSnapshot chargesSummary netInvoiceAmount paidAmount tdsDeducted status")
      .sort({ invoiceDate: -1 })
      .lean();

    // Also receipts with TDS
    const receiptQuery = {
      companyId,
      "allocations.tdsAllocated": { $gt: 0 },
    };
    if (Object.keys(dateFilter).length > 0) {
      receiptQuery.receiptDate = dateFilter;
    }

    const receipts = await Receipt.find(receiptQuery)
      .select("receiptNumber receiptDate customerSnapshot allocations paymentMode transactionReference")
      .sort({ receiptDate: -1 })
      .lean();

    let totalCustomerTds = 0;
    const customerTdsRows = customerInvoices.map((inv) => {
      totalCustomerTds += inv.tdsDeducted || 0;
      return {
        type: "INVOICE_TDS",
        docNumber: inv.invoiceNumber,
        docDate: inv.invoiceDate,
        partyName: inv.customerSnapshot?.name || "Customer",
        partyPan: inv.customerSnapshot?.pan || "PAN NOT PROVIDED",
        partyGstin: inv.customerSnapshot?.gstin || "",
        grossAmount: inv.netInvoiceAmount || inv.chargesSummary?.taxableAmount || 0,
        tdsSection: "194C",
        tdsRatePercent: inv.netInvoiceAmount > 0 ? Number(((inv.tdsDeducted / inv.netInvoiceAmount) * 100).toFixed(2)) : 2,
        tdsAmount: inv.tdsDeducted || 0,
        netReceived: inv.paidAmount || (inv.netInvoiceAmount - inv.tdsDeducted),
        nature: "Customer Freight Payment (Credit Asset)",
      };
    });

    // B) Subcontractor / Broker TDS (Outward TDS Withheld / Liability)
    const settlementQuery = {
      companyId,
      settlementStatus: "SETTLED",
      $or: [
        { settlementType: "BROKER_HIRE" },
        { "brokerDetails.tdsDeducted": { $gt: 0 } },
      ],
    };
    if (Object.keys(dateFilter).length > 0) {
      settlementQuery.settlementDate = dateFilter;
    }

    const settlements = await TripSettlement.find(settlementQuery)
      .populate("tripId", "tripNumber vehicleNumber destinationCity isMarketVehicle")
      .sort({ settlementDate: -1 })
      .lean();

    let totalBrokerTds = 0;
    const brokerTdsRows = settlements.map((set) => {
      const broker = set.brokerDetails || {};
      const tds = broker.tdsDeducted || 0;
      totalBrokerTds += tds;

      return {
        type: "BROKER_TDS",
        docNumber: set.settlementNumber,
        docDate: set.settlementDate,
        tripNumber: set.tripNumber,
        vehicleNumber: set.vehicleNumber,
        partyName: broker.brokerName || set.driverName || "Market Vehicle Broker",
        partyPan: broker.brokerPan || "PAN REQUIRED",
        grossAmount: broker.agreedFreight || 0,
        tdsSection: "194C",
        tdsRatePercent: broker.tdsRate || 1, // 1% Individual / HUF, 2% Company
        tdsAmount: tds,
        netPaid: broker.netPayableToBroker || 0,
        nature: "Market Truck Hire Deduction (Tax Liability)",
      };
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalCustomerTdsReceivable: totalCustomerTds,
          customerTdsCount: customerTdsRows.length,
          totalBrokerTdsPayable: totalBrokerTds,
          brokerTdsCount: brokerTdsRows.length,
          netTdsDifference: totalCustomerTds - totalBrokerTds,
        },
        customerTds: customerTdsRows,
        brokerTds: brokerTdsRows,
      },
    });
  } catch (error) {
    console.error("194C TDS Report Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================================================
// 3. Customer Outstanding & Aging Analysis (0-30, 31-60, 61-90, 90+)
// ========================================================
exports.getCustomerAgingReport = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { branchId } = req.query;

    const query = {
      companyId,
      status: { $in: ["UNPAID", "PARTIALLY_PAID"] },
      balanceDue: { $gt: 0 },
    };

    if (branchId) {
      query.branchId = branchId;
    }

    const invoices = await Invoice.find(query)
      .populate("customerId", "name phone email gstin creditPeriodDays creditLimit")
      .sort({ invoiceDate: 1 })
      .lean();

    const now = new Date();
    const customerMap = {};

    let totalReceivables = 0;
    let totalBucket0To30 = 0;
    let totalBucket31To60 = 0;
    let totalBucket61To90 = 0;
    let totalBucket90Plus = 0;

    invoices.forEach((inv) => {
      const cid = String(inv.customerId?._id || inv.customerId || "UNASSIGNED");
      const cName = inv.customerSnapshot?.name || inv.customerId?.name || "Unknown Party";
      const gstin = inv.customerSnapshot?.gstin || inv.customerId?.gstin || "";
      const phone = inv.customerSnapshot?.phone || inv.customerId?.phone || "";
      const creditLimit = inv.customerId?.creditLimit || 0;
      const creditPeriodDays = inv.customerId?.creditPeriodDays || 30;

      const invDate = new Date(inv.invoiceDate || inv.createdAt);
      const diffMs = now - invDate;
      const ageDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      const balance = inv.balanceDue || 0;

      totalReceivables += balance;

      if (!customerMap[cid]) {
        customerMap[cid] = {
          customerId: cid,
          partyName: cName,
          gstin,
          phone,
          creditLimit,
          creditPeriodDays,
          totalOutstanding: 0,
          bucket0To30: 0,
          bucket31To60: 0,
          bucket61To90: 0,
          bucket90Plus: 0,
          invoicesCount: 0,
          oldestInvoiceDate: invDate,
          invoices: [],
        };
      }

      const party = customerMap[cid];
      party.totalOutstanding += balance;
      party.invoicesCount += 1;
      party.invoices.push({
        invoiceId: inv._id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        netInvoiceAmount: inv.netInvoiceAmount,
        paidAmount: inv.paidAmount,
        balanceDue: balance,
        ageDays,
      });

      if (ageDays <= 30) {
        party.bucket0To30 += balance;
        totalBucket0To30 += balance;
      } else if (ageDays <= 60) {
        party.bucket31To60 += balance;
        totalBucket31To60 += balance;
      } else if (ageDays <= 90) {
        party.bucket61To90 += balance;
        totalBucket61To90 += balance;
      } else {
        party.bucket90Plus += balance;
        totalBucket90Plus += balance;
      }
    });

    const rows = Object.values(customerMap).sort(
      (a, b) => b.totalOutstanding - a.totalOutstanding
    );

    res.json({
      success: true,
      data: {
        summary: {
          totalReceivables,
          totalCustomersCount: rows.length,
          totalBucket0To30,
          totalBucket31To60,
          totalBucket61To90,
          totalBucket90Plus,
          overdue90Ratio: totalReceivables > 0 ? Number(((totalBucket90Plus / totalReceivables) * 100).toFixed(1)) : 0,
        },
        rows,
      },
    });
  } catch (error) {
    console.error("Aging Report Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================================================
// 4. Vehicle & Fleet Profit & Loss (Revenue vs Diesel & Maintenance)
// ========================================================
exports.getVehiclePnlReport = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, vehicleNumber } = req.query;

    const dateFilter = {};
    if (startDate || endDate) {
      if (startDate) dateFilter.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
    }

    // Fetch vehicles of this company
    const vehicleQuery = { companyId, isActive: true };
    if (vehicleNumber) {
      vehicleQuery.vehicleNumber = vehicleNumber.toUpperCase().trim();
    }
    const vehicles = await Vehicle.find(vehicleQuery).lean();

    // Fetch Trips completed or in range
    const tripQuery = {
      companyId,
      status: { $in: ["DISPATCHED", "IN_TRANSIT", "ARRIVED", "COMPLETED"] },
    };
    if (Object.keys(dateFilter).length > 0) {
      tripQuery.tripDate = dateFilter;
    }
    if (vehicleNumber) {
      tripQuery.vehicleNumber = vehicleNumber.toUpperCase().trim();
    }

    const trips = await Trip.find(tripQuery)
      .populate("lrIds", "lrNumber freightDetails chargesSummary status originCity destinationCity totalPackages totalChargedWeightKg")
      .populate("originBranchId", "name city branchCode")
      .populate("settlementId")
      .lean();

    // Fetch Fuel Logs
    const fuelQuery = { companyId };
    if (Object.keys(dateFilter).length > 0) fuelQuery.fuelDate = dateFilter;
    if (vehicleNumber) fuelQuery.vehicleNumber = vehicleNumber.toUpperCase().trim();
    const fuelLogs = await FuelLog.find(fuelQuery).lean();

    // Fetch Maintenance Records
    const maintQuery = { companyId };
    if (Object.keys(dateFilter).length > 0) maintQuery.serviceDate = dateFilter;
    if (vehicleNumber) maintQuery.vehicleNumber = vehicleNumber.toUpperCase().trim();
    const maintenanceRecords = await MaintenanceRecord.find(maintQuery).lean();

    // Group by vehicle
    const vehicleStats = {};

    vehicles.forEach((v) => {
      vehicleStats[v.vehicleNumber] = {
        vehicleId: v._id,
        vehicleNumber: v.vehicleNumber,
        vehicleType: v.vehicleType || "Commercial Truck",
        ownership: v.ownershipType || "OWNED",
        tripsCount: 0,
        totalKmRun: 0,
        freightRevenue: 0,
        fuelCost: 0,
        fuelLiters: 0,
        maintenanceCost: 0,
        driverAllowancesAndToll: 0,
        totalOperatingCost: 0,
        netProfit: 0,
        profitMarginPercent: 0,
        costPerKm: 0,
        trips: [],
        fuelLogs: [],
        maintenanceRecords: [],
      };
    });

    // Corridor / Route Lane Aggregation
    const routeStats = {};

    // Aggregate Trips & LR Freight
    trips.forEach((t) => {
      const vNum = t.vehicleNumber;
      if (!vehicleStats[vNum]) {
        vehicleStats[vNum] = {
          vehicleId: null,
          vehicleNumber: vNum,
          vehicleType: t.vehicleType || "Commercial Truck",
          ownership: t.isMarketVehicle ? "MARKET" : "OWNED",
          tripsCount: 0,
          totalKmRun: 0,
          freightRevenue: 0,
          fuelCost: 0,
          fuelLiters: 0,
          maintenanceCost: 0,
          driverAllowancesAndToll: 0,
          totalOperatingCost: 0,
          netProfit: 0,
          profitMarginPercent: 0,
          costPerKm: 0,
          trips: [],
          fuelLogs: [],
          maintenanceRecords: [],
        };
      }

      const stat = vehicleStats[vNum];
      stat.tripsCount += 1;

      const tripKm = (t.odometerEnd > t.odometerStart && t.odometerStart > 0)
        ? (t.odometerEnd - t.odometerStart)
        : (t.estimatedDistanceKm || 300);
      stat.totalKmRun += tripKm;

      // Sum Freight from LRs
      let tripFreightRev = 0;
      if (Array.isArray(t.lrIds)) {
        t.lrIds.forEach((lr) => {
          if (lr && lr.status !== "CANCELLED") {
            const rev = lr.chargesSummary?.grandTotal || lr.freightDetails?.grandTotal || 0;
            tripFreightRev += rev;
          }
        });
      }
      stat.freightRevenue += tripFreightRev;

      // Add advances / batta / settlements
      let tripDriverAllowance = 0;
      let tripFuel = 0;
      if (t.settlementId) {
        const s = t.settlementId;
        tripDriverAllowance =
          (s.tollExpenses || 0) +
          (s.driverBatta || 0) +
          (s.loadingUnloading || 0) +
          (s.otherExpenses || 0);
        tripFuel = s.totalDiesel || 0;
      } else {
        tripDriverAllowance = (t.advanceToDriver || 0);
        tripFuel = (t.fuelAdvance || 0);
      }
      stat.driverAllowancesAndToll += tripDriverAllowance;
      stat.fuelCost += tripFuel;

      stat.trips.push({
        _id: t._id,
        tripNumber: t.tripNumber,
        tripDate: t.tripDate,
        originCity: t.originBranchId?.city || t.originCity || "Jaipur",
        destinationCity: t.destinationCity || "Delhi NCR",
        driverName: t.driverName || "Driver",
        status: t.status,
        freightRevenue: tripFreightRev,
        driverAllowancesAndToll: tripDriverAllowance,
        fuelCost: tripFuel,
        totalKmRun: tripKm,
        lrsCount: (t.lrIds || []).length,
      });

      // Route Corridor Aggregation
      const orig = t.originBranchId?.city || t.originCity || "Jaipur";
      const dest = t.destinationCity || "Delhi NCR";
      const routeKey = `${orig} ➔ ${dest}`;

      if (!routeStats[routeKey]) {
        routeStats[routeKey] = {
          routeKey,
          originCity: orig,
          destinationCity: dest,
          tripsCount: 0,
          totalKmRun: 0,
          freightRevenue: 0,
          fuelCost: 0,
          driverAllowancesAndToll: 0,
          maintenanceCost: 0,
          totalOperatingCost: 0,
          netProfit: 0,
          profitMarginPercent: 0,
          costPerKm: 0,
        };
      }

      const rStat = routeStats[routeKey];
      rStat.tripsCount += 1;
      rStat.totalKmRun += tripKm;
      rStat.freightRevenue += tripFreightRev;
      rStat.driverAllowancesAndToll += tripDriverAllowance;
      rStat.fuelCost += tripFuel;
    });

    // Aggregate Fuel Logs
    fuelLogs.forEach((f) => {
      const vNum = f.vehicleNumber;
      if (vehicleStats[vNum]) {
        vehicleStats[vNum].fuelCost += f.totalAmount || 0;
        vehicleStats[vNum].fuelLiters += f.litresFilled || 0;
        vehicleStats[vNum].fuelLogs.push({
          _id: f._id,
          fuelSlipNumber: f.fuelSlipNumber || f.voucherNumber || `SLIP-${String(f._id).slice(-4)}`,
          fuelDate: f.fuelDate,
          vendorName: f.vendorName || f.petrolPumpName || "Highway Diesel Station",
          litresFilled: f.litresFilled || 0,
          ratePerLitre: f.ratePerLitre || 0,
          totalAmount: f.totalAmount || 0,
          odometerReading: f.odometerReading || 0,
          paymentMode: f.paymentMode || "PETRO_CARD",
        });
      }
    });

    // Aggregate Maintenance
    maintenanceRecords.forEach((m) => {
      const vNum = m.vehicleNumber;
      if (vehicleStats[vNum]) {
        vehicleStats[vNum].maintenanceCost += m.totalBillAmount || 0;
        vehicleStats[vNum].maintenanceRecords.push({
          _id: m._id,
          jobCardNumber: m.jobCardNumber || `JC-${String(m._id).slice(-4)}`,
          serviceDate: m.serviceDate,
          serviceType: m.serviceType || "Preventive Maintenance",
          workshopName: m.workshopName || "Central Fleet Workshop",
          partsReplaced: m.partsReplaced || [],
          labourCharges: m.labourCharges || 0,
          partsCost: m.partsCost || 0,
          totalBillAmount: m.totalBillAmount || 0,
          status: m.status || "COMPLETED",
        });
      }
    });

    // Finalize Vehicle Totals
    let totalFleetRevenue = 0;
    let totalFleetFuel = 0;
    let totalFleetMaint = 0;
    let totalFleetDriverToll = 0;
    let totalFleetOperatingCost = 0;
    let totalFleetNetProfit = 0;

    const rows = Object.values(vehicleStats).map((st) => {
      st.totalOperatingCost = st.fuelCost + st.maintenanceCost + st.driverAllowancesAndToll;
      st.netProfit = st.freightRevenue - st.totalOperatingCost;
      st.profitMarginPercent =
        st.freightRevenue > 0
          ? Number(((st.netProfit / st.freightRevenue) * 100).toFixed(1))
          : 0;
      st.costPerKm =
        st.totalKmRun > 0
          ? Number((st.totalOperatingCost / st.totalKmRun).toFixed(2))
          : 0;

      totalFleetRevenue += st.freightRevenue;
      totalFleetFuel += st.fuelCost;
      totalFleetMaint += st.maintenanceCost;
      totalFleetDriverToll += st.driverAllowancesAndToll;
      totalFleetOperatingCost += st.totalOperatingCost;
      totalFleetNetProfit += st.netProfit;

      return st;
    });

    rows.sort((a, b) => b.freightRevenue - a.freightRevenue);

    // Finalize Route Corridor Totals
    const routeRows = Object.values(routeStats).map((r) => {
      r.totalOperatingCost = r.fuelCost + r.driverAllowancesAndToll + r.maintenanceCost;
      r.netProfit = r.freightRevenue - r.totalOperatingCost;
      r.profitMarginPercent =
        r.freightRevenue > 0
          ? Number(((r.netProfit / r.freightRevenue) * 100).toFixed(1))
          : 0;
      r.costPerKm =
        r.totalKmRun > 0
          ? Number((r.totalOperatingCost / r.totalKmRun).toFixed(2))
          : 0;
      return r;
    });

    routeRows.sort((a, b) => b.freightRevenue - a.freightRevenue);

    res.json({
      success: true,
      data: {
        summary: {
          totalFleetRevenue,
          totalFleetFuel,
          totalFleetMaint,
          totalFleetDriverToll,
          totalFleetOperatingCost,
          totalFleetNetProfit,
          fleetMarginPercent:
            totalFleetRevenue > 0
              ? Number(((totalFleetNetProfit / totalFleetRevenue) * 100).toFixed(1))
              : 0,
          activeVehiclesAnalyzed: rows.length,
          totalCorridorsAnalyzed: routeRows.length,
        },
        rows,
        routes: routeRows,
      },
    });
  } catch (error) {
    console.error("Vehicle P&L Report Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================================================
// 4B. Company-Wide Net Profit & Loss (P&L) Statement
// ========================================================
exports.getCompanyPnlReport = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { startDate, endDate, branchId } = req.query;

    const buildDateRange = () => {
      if (!startDate && !endDate) return null;
      const range = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
      }
      return range;
    };
    const dateRange = buildDateRange();

    const invQuery = { companyId, status: { $ne: "CANCELLED" } };
    if (branchId) invQuery.branchId = branchId;
    if (dateRange) invQuery.invoiceDate = dateRange;

    const tripQuery = { companyId, status: { $ne: "CANCELLED" } };
    if (branchId) tripQuery.originBranchId = branchId;
    if (dateRange) tripQuery.tripDate = dateRange;

    const fuelQuery = { companyId };
    if (dateRange) fuelQuery.fuelDate = dateRange;

    const maintQuery = { companyId };
    if (dateRange) maintQuery.serviceDate = dateRange;

    const highwayQuery = { companyId, status: { $ne: "REJECTED" } };
    if (dateRange) highwayQuery.expenseDate = dateRange;

    const officeQuery = { companyId, status: { $ne: "CANCELLED" } };
    if (branchId) officeQuery.branchId = branchId;
    if (dateRange) officeQuery.expenseDate = dateRange;

    const staffPayQuery = { companyId, status: { $in: ["PAID", "APPROVED"] } };
    const driverPayQuery = { companyId, status: { $in: ["PAID", "APPROVED"] } };
    if (branchId) driverPayQuery.branchId = branchId;
    if (dateRange) driverPayQuery.payrollDate = dateRange;

    const [
      invoices,
      trips,
      fuelLogs,
      maintRecords,
      highwayExpenses,
      officeExpenses,
      staffPayrolls,
      driverPayrolls,
      loans,
    ] = await Promise.all([
      Invoice.find(invQuery).select("invoiceDate subTotal grandTotal paidAmount balanceDue").lean(),
      Trip.find(tripQuery)
        .select("tripDate isMarketVehicle marketVehicleDetails.totalHireAmount driverAdvance")
        .lean(),
      FuelLog.find(fuelQuery).select("fuelDate totalCost").lean(),
      MaintenanceRecord.find(maintQuery).select("serviceDate totalCost").lean(),
      HighwayExpense.find(highwayQuery).select("expenseDate amount").lean(),
      OfficeExpense.find(officeQuery).select("expenseDate amount expenseCategory").lean(),
      StaffPayroll.find(staffPayQuery).select("paidAt createdAt netPayable month year").lean(),
      DriverPayroll.find(driverPayQuery).select("payrollDate netSalary").lean(),
      VehicleLoan.find({ companyId }).select("vehicleNumber bankName installments").lean(),
    ]);

    const monthlyMap = {};
    const addMonth = (dateVal, field, amount) => {
      const d = dateVal ? new Date(dateVal) : new Date();
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!monthlyMap[key]) {
        monthlyMap[key] = {
          month: key,
          label: d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }),
          revenue: 0,
          directCost: 0,
          overheadCost: 0,
        };
      }
      monthlyMap[key][field] += Number(amount || 0);
    };

    let freightRevenueExclGst = 0;
    let totalInvoicedInclGst = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;

    for (const inv of invoices) {
      const rev = Number(inv.subTotal || inv.grandTotal || 0);
      freightRevenueExclGst += rev;
      totalInvoicedInclGst += Number(inv.grandTotal || 0);
      totalCollected += Number(inv.paidAmount || 0);
      totalOutstanding += Number(inv.balanceDue || 0);
      addMonth(inv.invoiceDate, "revenue", rev);
    }

    let fuelCost = 0;
    for (const f of fuelLogs) {
      const c = Number(f.totalCost || 0);
      fuelCost += c;
      addMonth(f.fuelDate, "directCost", c);
    }

    let maintenanceCost = 0;
    for (const m of maintRecords) {
      const c = Number(m.totalCost || 0);
      maintenanceCost += c;
      addMonth(m.serviceDate, "directCost", c);
    }

    let highwayTollCost = 0;
    for (const h of highwayExpenses) {
      const c = Number(h.amount || 0);
      highwayTollCost += c;
      addMonth(h.expenseDate, "directCost", c);
    }

    let marketHireCost = 0;
    for (const t of trips) {
      if (t.isMarketVehicle && t.marketVehicleDetails?.totalHireAmount) {
        const c = Number(t.marketVehicleDetails.totalHireAmount || 0);
        marketHireCost += c;
        addMonth(t.tripDate, "directCost", c);
      }
    }

    let officeCost = 0;
    for (const o of officeExpenses) {
      const c = Number(o.amount || 0);
      officeCost += c;
      addMonth(o.expenseDate, "overheadCost", c);
    }

    let staffPayrollCost = 0;
    for (const sp of staffPayrolls) {
      const payDate = sp.paidAt || sp.createdAt;
      if (dateRange) {
        const d = new Date(payDate);
        if (dateRange.$gte && d < dateRange.$gte) continue;
        if (dateRange.$lte && d > dateRange.$lte) continue;
      }
      const c = Number(sp.netPayable || 0);
      staffPayrollCost += c;
      addMonth(payDate, "overheadCost", c);
    }

    let driverPayrollCost = 0;
    for (const dp of driverPayrolls) {
      const c = Number(dp.netSalary || 0);
      driverPayrollCost += c;
      addMonth(dp.payrollDate, "overheadCost", c);
    }

    let loanEmiPaid = 0;
    let loanInterestPaid = 0;
    for (const loan of loans) {
      for (const inst of loan.installments || []) {
        if (inst.status !== "PAID") continue;
        const pDate = inst.paidDate || inst.dueDate;
        if (dateRange) {
          const d = new Date(pDate);
          if (dateRange.$gte && d < dateRange.$gte) continue;
          if (dateRange.$lte && d > dateRange.$lte) continue;
        }
        const amt = Number(inst.paidAmount || inst.emiAmount || 0);
        loanEmiPaid += amt;
        loanInterestPaid += Number(inst.interestComponent || 0);
        addMonth(pDate, "overheadCost", amt);
      }
    }

    const directOperatingCosts = fuelCost + maintenanceCost + highwayTollCost + marketHireCost;
    const overheadAndFinanceCosts =
      officeCost + staffPayrollCost + driverPayrollCost + loanEmiPaid;
    const totalExpenses = directOperatingCosts + overheadAndFinanceCosts;
    const grossOperatingProfit = freightRevenueExclGst - directOperatingCosts;
    const netCompanyProfit = freightRevenueExclGst - totalExpenses;
    const netMarginPercent =
      freightRevenueExclGst > 0
        ? Number(((netCompanyProfit / freightRevenueExclGst) * 100).toFixed(1))
        : 0;

    const monthlyTrend = Object.values(monthlyMap)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((m) => {
        const totalOut = m.directCost + m.overheadCost;
        const net = m.revenue - totalOut;
        return {
          ...m,
          totalExpense: totalOut,
          netProfit: net,
          marginPercent: m.revenue > 0 ? Number(((net / m.revenue) * 100).toFixed(1)) : 0,
        };
      });

    res.json({
      success: true,
      data: {
        summary: {
          freightRevenueExclGst,
          totalInvoicedInclGst,
          totalCollected,
          totalOutstanding,
          directOperatingCosts,
          overheadAndFinanceCosts,
          totalExpenses,
          grossOperatingProfit,
          netCompanyProfit,
          netMarginPercent,
          invoiceCount: invoices.length,
          tripCount: trips.length,
        },
        breakdown: {
          fuelCost,
          maintenanceCost,
          highwayTollCost,
          marketHireCost,
          officeCost,
          staffPayrollCost,
          driverPayrollCost,
          loanEmiPaid,
          loanInterestPaid,
        },
        monthlyTrend,
      },
    });
  } catch (error) {
    console.error("Company P&L Report Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ========================================================
// 5. Market Vehicle / Broker Truck Freight Settlements
// ========================================================
exports.getBrokerSettlements = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const { status, startDate, endDate } = req.query;

    const query = {
      companyId,
      isMarketVehicle: true,
      status: { $ne: "CANCELLED" },
    };

    if (status) {
      query["marketVehicleDetails.settlementStatus"] = status;
    }

    if (startDate || endDate) {
      query.tripDate = {};
      if (startDate) query.tripDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.tripDate.$lte = end;
      }
    }

    const trips = await Trip.find(query)
      .populate("originBranchId", "branchName branchCode")
      .populate("destinationBranchId", "branchName branchCode")
      .populate("settlementId")
      .sort({ tripDate: -1 })
      .lean();

    res.json({
      success: true,
      data: trips,
    });
  } catch (error) {
    console.error("Broker Settlements Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create or finalize Broker Settlement for a Market Vehicle Trip
exports.createBrokerSettlement = async (req, res) => {
  try {
    const companyId = req.user.companyId;
    const branchId = req.headers["x-branch-id"] || req.user.branchId;
    const {
      tripId,
      brokerName,
      brokerPan,
      agreedFreight,
      advanceDeducted,
      dieselDeducted,
      tollOrOtherDeducted,
      shortageClaimDeducted,
      tdsRate,
      remarks,
    } = req.body;

    const trip = await Trip.findOne({ _id: tripId, companyId });
    if (!trip) {
      return res.status(404).json({ success: false, message: "Trip not found." });
    }

    const freight = Number(agreedFreight || trip.marketVehicleDetails?.agreedFreight || 0);
    const advance = Number(advanceDeducted || trip.advanceToDriver || 0);
    const diesel = Number(dieselDeducted || trip.fuelAdvance || 0);
    const toll = Number(tollOrOtherDeducted || 0);
    const shortage = Number(shortageClaimDeducted || 0);
    const rate = Number(tdsRate || 1);
    const tds = freight > 0 ? Number(((freight * rate) / 100).toFixed(2)) : 0;

    const netPayable = Math.max(0, freight - advance - diesel - toll - shortage - tds);

    // Numbering for Settlement
    const count = await TripSettlement.countDocuments({ companyId });
    const settlementNumber = `SET-BRK-${Date.now().toString().slice(-6)}-${count + 1}`;

    const settlement = await TripSettlement.create({
      companyId,
      branchId: branchId || trip.originBranchId,
      tripId: trip._id,
      tripNumber: trip.tripNumber,
      settlementNumber,
      settlementDate: new Date(),
      settlementType: "BROKER_HIRE",
      vehicleNumber: trip.vehicleNumber,
      driverName: trip.driver?.name || "Market Driver",
      brokerDetails: {
        brokerName: brokerName || trip.marketVehicleDetails?.brokerName || "Market Broker",
        brokerPan: brokerPan || trip.marketVehicleDetails?.brokerPan || "",
        agreedFreight: freight,
        advanceDeducted: advance,
        dieselDeducted: diesel,
        tollOrOtherDeducted: toll,
        shortageClaimDeducted: shortage,
        tdsRate: rate,
        tdsDeducted: tds,
        netPayableToBroker: netPayable,
      },
      driverAdvanceGiven: advance,
      totalDiesel: diesel,
      tollExpenses: toll,
      totalTripExpense: advance + diesel + toll + shortage + tds,
      netPayableToDriver: netPayable,
      settlementStatus: "SETTLED",
      remarks: remarks || "Market truck hire settlement voucher generated",
      createdBy: req.user._id,
    });

    // Update Trip
    trip.isSettled = true;
    trip.settlementId = settlement._id;
    if (!trip.marketVehicleDetails) trip.marketVehicleDetails = {};
    trip.marketVehicleDetails.brokerName = brokerName || trip.marketVehicleDetails.brokerName;
    trip.marketVehicleDetails.brokerPan = brokerPan || trip.marketVehicleDetails.brokerPan;
    trip.marketVehicleDetails.agreedFreight = freight;
    trip.marketVehicleDetails.advancePaid = advance;
    trip.marketVehicleDetails.balancePayable = 0;
    trip.marketVehicleDetails.settlementStatus = "SETTLED";
    await trip.save();

    res.status(201).json({
      success: true,
      message: "Market Vehicle Broker Settlement created successfully.",
      data: settlement,
    });
  } catch (error) {
    console.error("Create Broker Settlement Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

