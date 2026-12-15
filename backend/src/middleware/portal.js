const Party = require("../models/Party");
const Broker = require("../models/Broker");
const Driver = require("../models/Driver");

function normalizePhone(value) {
  return String(value || "").replace(/[^0-9]/g, "");
}

const requireClientPortal = async (req, res, next) => {
  try {
    if (req.user.role !== "CUSTOMER") {
      return res
        .status(403)
        .json({ success: false, message: "Customer portal access required." });
    }

    const partyId = req.params.partyId || req.body?.partyId;
    if (!partyId) {
      return res
        .status(400)
        .json({ success: false, message: "Client party ID is required." });
    }

    const party = await Party.findOne({
      _id: partyId,
      companyId: req.companyId,
      isActive: true,
    });
    if (!party) {
      return res
        .status(404)
        .json({ success: false, message: "Client party not found." });
    }

    const emailMatches =
      party.email &&
      req.user.email &&
      party.email.toLowerCase() === req.user.email.toLowerCase();
    const phoneMatches =
      normalizePhone(party.phone) &&
      normalizePhone(req.user.phone) &&
      normalizePhone(party.phone) === normalizePhone(req.user.phone);

    if (!emailMatches && !phoneMatches) {
      return res
        .status(403)
        .json({
          success: false,
          message:
            "This account is not authorized for the requested client party.",
        });
    }

    req.portalParty = party;
    next();
  } catch (error) {
    next(error);
  }
};

const requireVendorPortal = async (req, res, next) => {
  try {
    if (req.user.role !== "VENDOR") {
      return res
        .status(403)
        .json({ success: false, message: "Vendor portal access required." });
    }

    const brokerId = req.params.brokerId || req.body?.brokerId;
    if (!brokerId) {
      return res
        .status(400)
        .json({ success: false, message: "Broker ID is required." });
    }

    const broker = await Broker.findOne({
      _id: brokerId,
      companyId: req.companyId,
      isActive: true,
    });
    if (!broker) {
      return res
        .status(404)
        .json({ success: false, message: "Vendor broker not found." });
    }

    const emailMatches =
      broker.email &&
      req.user.email &&
      broker.email.toLowerCase() === req.user.email.toLowerCase();
    const phoneMatches =
      normalizePhone(broker.phone) &&
      normalizePhone(req.user.phone) &&
      normalizePhone(broker.phone) === normalizePhone(req.user.phone);

    if (!emailMatches && !phoneMatches) {
      return res
        .status(403)
        .json({
          success: false,
          message:
            "This account is not authorized for the requested vendor broker.",
        });
    }

    req.portalBroker = broker;
    next();
  } catch (error) {
    next(error);
  }
};

const requireDriverPortal = async (req, res, next) => {
  try {
    if (req.user.role !== "DRIVER") {
      return res
        .status(403)
        .json({ success: false, message: "Driver portal access required." });
    }

    const driverPhone = normalizePhone(req.user.phone);
    if (!driverPhone) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Driver account phone number is missing.",
        });
    }

    const driver = await Driver.findOne({
      companyId: req.companyId,
      phone: { $in: [req.user.phone, req.user.phone?.trim()] },
      isActive: true,
    });

    if (!driver) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Driver account is not linked to an active driver record.",
        });
    }

    req.portalDriver = driver;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  requireClientPortal,
  requireVendorPortal,
  requireDriverPortal,
};
