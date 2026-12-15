const express = require("express");
const router = express.Router();
const trackingController = require("../controllers/tracking.controller");
const { publicTrackingLimiter } = require("../middleware/rateLimiter");

// Public routes for consignment tracking (No Auth token required, rate-limited)
router.use(publicTrackingLimiter);
router.get("/:query", trackingController.trackConsignment);
router.get("/", trackingController.trackConsignment);

module.exports = router;

