const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notification.controller");
const Announcement = require("../models/Announcement");
const isAuthenticated = require("../middleware/auth");

router.use(isAuthenticated);

// Active platform-wide announcement for tenant banner
router.get("/announcement", async (req, res, next) => {
  try {
    const active = await Announcement.findOne({ isActive: true }).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, announcement: active || null });
  } catch (err) {
    next(err);
  }
});

router.get("/alerts", notificationController.getOperationalAlerts);
router.get("/prepare", notificationController.prepareWhatsAppMessage);
router.post("/send-whatsapp", notificationController.sendWhatsAppNotification);
router.get("/history", notificationController.getNotificationHistory);

// ── In-App Alerts (Cron-generated, persisted in DB) ──
router.get("/in-app-alerts", notificationController.getInAppAlerts);
router.patch("/in-app-alerts/mark-all-read", notificationController.markAllAlertsRead);
router.patch("/in-app-alerts/:id/read", notificationController.markAlertRead);
router.post("/run-cron", notificationController.runCronManually);

module.exports = router;

