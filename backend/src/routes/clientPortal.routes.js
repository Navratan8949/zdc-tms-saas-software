const express = require("express");
const router = express.Router();
const {
  getClientDashboard,
  getClientShipments,
  getClientEpods,
  getClientInvoices,
  createClientIndent,
} = require("../controllers/clientPortal.controller");
const isAuthenticated = require("../middleware/auth");
const { requireClientPortal } = require("../middleware/portal");

router.use(isAuthenticated);
router.use(requireClientPortal);
router.get("/:partyId/dashboard", getClientDashboard);
router.get("/:partyId/shipments", getClientShipments);
router.get("/:partyId/epods", getClientEpods);
router.get("/:partyId/invoices", getClientInvoices);
router.post("/indent", createClientIndent);

module.exports = router;
