const express = require("express");
const router = express.Router();
const driverController = require("../controllers/driverPortal.controller");
const isAuthenticated = require("../middleware/auth");
const { requireDriverPortal } = require("../middleware/portal");

router.use(isAuthenticated);
router.use(requireDriverPortal);

// Mobile Driver Portal endpoints
router.get("/active-trip", driverController.getActiveDriverTrip);
router.post("/gps-ping", driverController.postDriverGpsPing);
router.post("/fuel-slip", driverController.logDriverFuelSlip);
router.post("/submit-pod", driverController.submitDriverPod);
router.post("/highway-expense", driverController.logHighwayExpense);
router.get(
  "/settlement-summary/:tripId",
  driverController.getDriverSettlementSummary,
);

module.exports = router;
