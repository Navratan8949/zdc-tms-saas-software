const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getOfficeExpenses,
  createOfficeExpense,
  getOfficeExpenseById,
  cancelOfficeExpense,
} = require("../controllers/officeExpense.controller");

const EXPENSE_ROLES = ["SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT", "DISPATCHER"];

router.use(isAuthenticated);
router.use(requireCompanyModule("EXPENSES"));
router.use(checkPermission("expenses"));

router.route("/").get(getOfficeExpenses).post(authorizeRoles(...EXPENSE_ROLES), createOfficeExpense);
router.route("/office").get(getOfficeExpenses).post(authorizeRoles(...EXPENSE_ROLES), createOfficeExpense);
router.route("/:id").get(getOfficeExpenseById);
router.route("/office/:id").get(getOfficeExpenseById);
router.route("/:id/cancel").put(authorizeRoles(...EXPENSE_ROLES), cancelOfficeExpense);
router.route("/office/:id/cancel").put(authorizeRoles(...EXPENSE_ROLES), cancelOfficeExpense);

module.exports = router;

