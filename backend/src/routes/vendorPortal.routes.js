const express = require("express");
const router = express.Router();
const {
  getVendorBrokers,
  loginVendorPortal,
  getVendorDashboard,
  getVendorHiredTrips,
  getVendorSettlements,
} = require("../controllers/vendorPortal.controller");
const isAuthenticated = require("../middleware/auth");
const { requireVendorPortal } = require("../middleware/portal");

// Public endpoints for market truck supplier / broker access
router.get("/brokers", getVendorBrokers);
router.post("/login", loginVendorPortal);

// Protected routes
router.use(isAuthenticated);
router.use(requireVendorPortal);
router.get("/:brokerId/dashboard", getVendorDashboard);
router.get("/:brokerId/trips", getVendorHiredTrips);
router.get("/:brokerId/settlements", getVendorSettlements);

module.exports = router;
