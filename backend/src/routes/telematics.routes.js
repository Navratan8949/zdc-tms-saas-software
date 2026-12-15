const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getFleetTelematics,
  ingestTelematicsPing,
  simulateCorridorStep,
  getVehicleTelemetryHistory,
} = require("../controllers/telematics.controller");

// Authenticated IoT webhook. Production devices must use the configured device secret.
router.post(
  "/ingest",
  (req, res, next) => {
    const configuredKey = process.env.TELEMATICS_DEVICE_KEY;
    if (process.env.NODE_ENV === "production" && !configuredKey) {
      return res.status(503).json({
        success: false,
        message: "Telematics device authentication is not configured.",
      });
    }
    if (configuredKey) {
      const providedKey = req.headers["x-device-key"] || req.query.deviceKey;
      if (providedKey !== configuredKey) {
        return res
          .status(401)
          .json({ success: false, message: "Invalid device credentials." });
      }
    }
    next();
  },
  ingestTelematicsPing,
);

// Protected routes for dashboard & fleet managers
router.use(isAuthenticated);
router.use(requireCompanyModule("GPS"));
router.get("/live-fleet", getFleetTelematics);
router.post("/simulate-corridor-step", simulateCorridorStep);
router.get("/history", getVehicleTelemetryHistory);

module.exports = router;
