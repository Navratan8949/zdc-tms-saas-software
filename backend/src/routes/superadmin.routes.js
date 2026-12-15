const express = require("express");
const {
  getPlatformStats,
  getGlobalAuditLogs,
  getPlatformPlans,
  createPlatformPlan,
  updatePlatformPlan,
  deletePlatformPlan,
  getAllPlatformBranches,
  getAllPlatformUsers,
  getPlatformSubscriptions,
  getSystemHealth,
  impersonateTenant,
  getPlatformAnnouncements,
  publishAnnouncement,
  clearAnnouncements,
} = require("../controllers/superadmin.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");

const router = express.Router();

router.use(isAuthenticated);
router.use(authorizeRoles("SUPER_ADMIN"));

router.get("/stats", getPlatformStats);
router.get("/audit-logs", getGlobalAuditLogs);

// Plans & Quotas CRUD
router
  .route("/plans")
  .get(getPlatformPlans)
  .post(createPlatformPlan);

router
  .route("/plans/:id")
  .put(updatePlatformPlan)
  .delete(deletePlatformPlan);

router.get("/branches", getAllPlatformBranches);
router.get("/users", getAllPlatformUsers);
router.get("/subscriptions", getPlatformSubscriptions);
router.get("/system", getSystemHealth);
router.post("/impersonate/:companyId", impersonateTenant);
router
  .route("/announcements")
  .get(getPlatformAnnouncements)
  .post(publishAnnouncement)
  .delete(clearAnnouncements);

module.exports = router;
