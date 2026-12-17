const express = require("express");
const router = express.Router();
const reportController = require("../controllers/report.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, DEFAULT_ROLE_PERMISSIONS } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

const requireAnyReportModule = (req, res, next) => {
  if (req.user?.role === "SUPER_ADMIN" || !req.company || !Array.isArray(req.company.enabledModules)) {
    return next();
  }
  const mods = req.company.enabledModules;
  if (
    mods.includes("REPORTS") ||
    mods.some((m) => m.startsWith("REPORTS_"))
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Reports module is not enabled on your subscription plan.",
    code: "MODULE_DISABLED",
  });
};

const checkAnyReportPermission = (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Not authenticated" });
  if (req.user.role === "SUPER_ADMIN" || req.user.role === "COMPANY_ADMIN") return next();
  const perms =
    Array.isArray(req.user.permissions) && req.user.permissions.length > 0
      ? req.user.permissions
      : DEFAULT_ROLE_PERMISSIONS[req.user.role] || [];
  if (perms.includes("reports") || perms.some((p) => p.startsWith("reports_"))) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Forbidden: Missing required report permission.",
  });
};

router.use(isAuthenticated);
router.use(requireAnyReportModule);
router.use(checkAnyReportPermission);

// Financial & Tax Reports
router.get("/gstr1", requireCompanyModule("REPORTS_GSTR1"), reportController.getGstr1Report);
router.get("/tds-194c", requireCompanyModule("REPORTS_TDS"), reportController.getTds194cReport);
router.get("/aging", requireCompanyModule("REPORTS_AGING"), reportController.getCustomerAgingReport);
router.get("/vehicle-pnl", requireCompanyModule("REPORTS_PNL"), reportController.getVehiclePnlReport);
router.get("/company-pnl", requireCompanyModule("REPORTS_PNL"), reportController.getCompanyPnlReport);

// Broker Settlements
router.get("/broker-settlements", requireCompanyModule("REPORTS_BROKER"), reportController.getBrokerSettlements);
router.post(
  "/broker-settlements",
  requireCompanyModule("REPORTS_BROKER"),
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  reportController.createBrokerSettlement
);

module.exports = router;

