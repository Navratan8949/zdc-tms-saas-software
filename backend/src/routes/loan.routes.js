const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, DEFAULT_ROLE_PERMISSIONS } = require("../middleware/role");
const {
  getLoans,
  getLoanById,
  createLoan,
  updateLoan,
  payInstallment,
  sendManualEmiReminder,
  deleteLoan,
} = require("../controllers/loan.controller");

const LOAN_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
];

// Require EXPENSES_LOANS module enabled for the tenant (with legacy broad-module fallback)
const requireLoansModule = (req, res, next) => {
  if (req.user?.role === "SUPER_ADMIN") return next();
  if (!req.company || !Array.isArray(req.company.enabledModules)) return next();
  const mods = req.company.enabledModules;
  if (mods.includes("EXPENSES_LOANS")) return next();
  const isLegacyCompany = mods.length <= 20 && !mods.includes("MASTERS_PARTIES");
  if (isLegacyCompany && (mods.includes("EXPENSES") || mods.includes("FLEET"))) return next();
  return res.status(403).json({
    success: false,
    message: "Loans & EMIs module is not enabled on your subscription plan.",
  });
};

// Check granular permission (expenses_loans, expenses, or fleet)
const checkLoanPermission = (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Not authenticated" });
  if (req.user.role === "SUPER_ADMIN" || req.user.role === "COMPANY_ADMIN") return next();
  const perms =
    Array.isArray(req.user.permissions) && req.user.permissions.length > 0
      ? req.user.permissions
      : DEFAULT_ROLE_PERMISSIONS[req.user.role] || [];
  if (
    perms.includes("expenses_loans") ||
    perms.includes("expenses") ||
    perms.includes("fleet")
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "Forbidden: Missing permission for Loans & EMIs.",
  });
};

router.use(isAuthenticated);
router.use(requireLoansModule);
router.use(checkLoanPermission);

router.route("/").get(getLoans).post(authorizeRoles(...LOAN_WRITE_ROLES), createLoan);
router
  .route("/:id")
  .get(getLoanById)
  .put(authorizeRoles(...LOAN_WRITE_ROLES), updateLoan)
  .delete(authorizeRoles(...LOAN_WRITE_ROLES), deleteLoan);
router.post(
  "/:id/installments/:installmentId/pay",
  authorizeRoles(...LOAN_WRITE_ROLES),
  payInstallment
);
router.post(
  "/:id/send-reminder",
  authorizeRoles(...LOAN_WRITE_ROLES),
  sendManualEmiReminder
);

module.exports = router;

