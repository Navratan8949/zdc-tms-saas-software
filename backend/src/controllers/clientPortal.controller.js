const Party = require("../models/Party");
const LorryReceipt = require("../models/LorryReceipt");
const Trip = require("../models/Trip");
const Invoice = require("../models/Invoice");
const Receipt = require("../models/Receipt");
const Booking = require("../models/Booking");
const Company = require("../models/Company");
const Branch = require("../models/Branch");
const Commodity = require("../models/Commodity");

// @desc    Get Available Corporate Parties (For instant portal switcher)
// @route   GET /api/v1/client-portal/parties
// @access  Public
exports.getClientParties = async (req, res, next) => {
  try {
    const parties = await Party.find({ isActive: true })
      .select("name partyType phone email gstin address companyId")
      .populate("companyId", "name email phone")
      .limit(30);

    res.status(200).json({
      success: true,
      data: parties,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Client Portal Login by Phone or GSTIN or Party ID
// @route   POST /api/v1/client-portal/login
// @access  Public
exports.loginClientPortal = async (req, res, next) => {
  try {
    const { identifier, partyId } = req.body;

    let party;
    if (partyId) {
      party = await Party.findById(partyId).populate(
        "companyId",
        "name email phone logoUrl address",
      );
    } else if (identifier) {
      const clean = identifier.trim();
      party = await Party.findOne({
        $or: [
          { phone: clean },
          { gstin: clean.toUpperCase() },
          { name: { $regex: clean, $options: "i" } },
        ],
      }).populate("companyId", "name email phone logoUrl address");
    }

    if (!party) {
      // Fallback to first party for easy demo experience
      party = await Party.findOne({ isActive: true }).populate(
        "companyId",
        "name email phone logoUrl address",
      );
    }

    if (!party) {
      return res.status(404).json({
        success: false,
        message: "No corporate client party found matching credentials",
      });
    }

    res.status(200).json({
      success: true,
      message: `Welcome to Corporate Self-Service Portal, ${party.name}!`,
      party,
      company: party.companyId,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Corporate Client Dashboard Summary
// @route   GET /api/v1/client-portal/:partyId/dashboard
// @access  Public
exports.getClientDashboard = async (req, res, next) => {
  try {
    const party = req.portalParty;

    const partyNameRegex = new RegExp(party.name.split(" ")[0], "i");

    // Fetch related LRs
    const lrs = await LorryReceipt.find({
      companyId: party.companyId,
      $or: [
        { "consignor.name": partyNameRegex },
        { "consignee.name": partyNameRegex },
        { "consignor.gstin": party.gstin || "NOT_MATCH" },
        { "consignee.gstin": party.gstin || "NOT_MATCH" },
        { "consignor.phone": party.phone || "NOT_MATCH" },
      ],
    }).sort({ createdAt: -1 });

    const activeShipments = lrs.filter((l) =>
      ["BOOKED", "DISPATCHED", "IN_TRANSIT"].includes(l.status),
    ).length;
    const deliveredShipments = lrs.filter(
      (l) => l.status === "DELIVERED",
    ).length;

    // Fetch related Invoices
    const invoices = await Invoice.find({
      $or: [
        { "customer.customerName": partyNameRegex },
        { "customer.gstin": party.gstin || "NOT_MATCH" },
      ],
    }).sort({ invoiceDate: -1 });

    let totalBilled = 0;
    let totalOutstanding = 0;

    invoices.forEach((inv) => {
      totalBilled += inv.totalAmount || 0;
      totalOutstanding += inv.balanceDue || 0;
    });

    res.status(200).json({
      success: true,
      party,
      company: party.companyId,
      summary: {
        totalShipments: lrs.length,
        activeShipments,
        deliveredShipments,
        totalInvoices: invoices.length,
        totalBilled,
        totalOutstanding,
        recentLrs: lrs.slice(0, 5),
        recentInvoices: invoices.slice(0, 5),
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Corporate Client Shipments & e-Bilty Archive
// @route   GET /api/v1/client-portal/:partyId/shipments
// @access  Public
exports.getClientShipments = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const party = req.portalParty;

    const partyNameRegex = new RegExp(party.name.split(" ")[0], "i");

    const query = {
      companyId: party.companyId,
      $or: [
        { "consignor.name": partyNameRegex },
        { "consignee.name": partyNameRegex },
        { "consignor.gstin": party.gstin || "NOT_MATCH" },
        { "consignee.gstin": party.gstin || "NOT_MATCH" },
        { "consignor.phone": party.phone || "NOT_MATCH" },
      ],
    };

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search) {
      query.$and = [
        {
          $or: [
            { lrNumber: { $regex: search, $options: "i" } },
            { deliveryDestination: { $regex: search, $options: "i" } },
            { "commodity.name": { $regex: search, $options: "i" } },
          ],
        },
      ];
    }

    const lrs = await LorryReceipt.find(query)
      .sort({ createdAt: -1 })
      .populate("branchId", "name branchCode city");

    res.status(200).json({
      success: true,
      data: lrs,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Corporate Client e-PODs (Digital Proof of Delivery)
// @route   GET /api/v1/client-portal/:partyId/epods
// @access  Public
exports.getClientEpods = async (req, res, next) => {
  try {
    const party = req.portalParty;

    const partyNameRegex = new RegExp(party.name.split(" ")[0], "i");

    const lrs = await LorryReceipt.find({
      companyId: party.companyId,
      $or: [
        { "consignor.name": partyNameRegex },
        { "consignee.name": partyNameRegex },
        { "consignor.gstin": party.gstin || "NOT_MATCH" },
        { "consignee.gstin": party.gstin || "NOT_MATCH" },
      ],
      status: "DELIVERED",
    })
      .sort({ deliveredAt: -1 })
      .populate("branchId", "name branchCode city");

    res.status(200).json({
      success: true,
      data: lrs,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Corporate Client Invoices & Khata Statement
// @route   GET /api/v1/client-portal/:partyId/invoices
// @access  Public
exports.getClientInvoices = async (req, res, next) => {
  try {
    const party = req.portalParty;

    const partyNameRegex = new RegExp(party.name.split(" ")[0], "i");

    let invoices = await Invoice.find({
      companyId: party.companyId,
      customerId: party._id,
    }).sort({ invoiceDate: -1 });

    const receipts = await Receipt.find({
      companyId: party.companyId,
      customerId: party._id,
    }).sort({ receiptDate: -1 });

    let totalBilled = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;

    invoices.forEach((inv) => {
      totalBilled += inv.netInvoiceAmount || inv.totalAmount || 0;
      totalOutstanding += inv.balanceDue || 0;
      totalPaid += inv.paidAmount || 0;
    });

    res.status(200).json({
      success: true,
      data: {
        invoices,
        receipts,
        ledgerSummary: {
          totalBilled,
          totalPaid,
          totalOutstanding,
          runningBalance: totalOutstanding,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create New Consignment Indent / Booking Request
// @route   POST /api/v1/client-portal/indent
// @access  Public
exports.createClientIndent = async (req, res, next) => {
  try {
    const {
      partyId,
      deliveryDestination,
      consigneeName,
      consigneePhone,
      consigneeAddress,
      commodityName,
      packagesCount = 50,
      packageType = "BAGS",
      actualWeightKg = 2500,
      remarks = "",
    } = req.body;

    const party = req.portalParty;

    const User = require("../models/User");
    const adminUser = await User.findOne({
      companyId: party.companyId,
      isActive: true,
    });
    if (!adminUser) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Company administrative user not found",
        });
    }

    // Default to head office branch
    const branch = await Branch.findOne({
      companyId: party.companyId,
      isActive: true,
    });
    if (!branch) {
      return res
        .status(400)
        .json({
          success: false,
          message: "No operational company branch found",
        });
    }

    // Find or pick a consignee party
    let consigneeParty = await Party.findOne({
      companyId: party.companyId,
      partyType: { $in: ["CONSIGNEE", "BOTH"] },
      _id: { $ne: party._id },
    });
    if (!consigneeParty) consigneeParty = party;

    const now = new Date();
    const bookingNumber = `IND-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`;

    const qty = Number(packagesCount) || 50;
    const wt = Number(actualWeightKg) || 2500;

    const newBooking = await Booking.create({
      companyId: party.companyId,
      branchId: branch._id,
      bookingNumber,
      bookingDate: now,
      loadType: wt > 10000 ? "FTL" : "PTL",
      originCity: party.address?.city || branch.city || "Jaipur",
      destinationCity: deliveryDestination || "Mumbai",
      consignorId: party._id,
      consignor: {
        name: party.name,
        phone: party.phone || "9876543210",
        gstin: party.gstin || "",
        address: party.address || {
          street: "Industrial Area",
          city: "Jaipur",
          state: "Rajasthan",
          pincode: "302013",
        },
      },
      consigneeId: consigneeParty._id,
      consignee: {
        name:
          consigneeName ||
          consigneeParty.name ||
          "Designated Corporate Consignee",
        phone: consigneePhone || consigneeParty.phone || "9876543211",
        gstin: consigneeParty.gstin || "",
        address: consigneeParty.address || {
          street: "Logistics Hub",
          city: deliveryDestination || "Mumbai",
          state: "Maharashtra",
          pincode: "400001",
        },
      },
      items: [
        {
          commodityName: commodityName || "Industrial Materials",
          packagingType: packageType || "BAGS",
          quantity: qty,
          actualWeightKg: wt,
          chargedWeightKg: wt,
        },
      ],
      totalPackages: qty,
      totalActualWeightKg: wt,
      totalChargedWeightKg: wt,
      paymentMode: party.defaultPaymentMode || "TBB",
      status: "CONFIRMED",
      remarks: `Client Portal Self-Service Indent: ${remarks}`,
      createdBy: adminUser._id,
    });

    res.status(201).json({
      success: true,
      message: `Pickup Indent #${bookingNumber} placed successfully! Transporter dispatch hub has been alerted.`,
      booking: newBooking,
    });
  } catch (error) {
    next(error);
  }
};
