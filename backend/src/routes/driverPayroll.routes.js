const express = require("express");
const router = express.Router();
const driverPayrollController = require("../controllers/driverPayroll.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

router.use(isAuthenticated);
router.use(requireCompanyModule("PAYROLL"));

router.get("/calculate-draft", driverPayrollController.calculateDraftPayroll);

router
  .route("/")
  .get(driverPayrollController.getDriverPayrolls)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
    driverPayrollController.createDriverPayroll
  );

router
  .route("/:id")
  .get(driverPayrollController.getDriverPayrollById)
  .put(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
    driverPayrollController.updateDriverPayroll
  );

router.post(
  "/:id/pay",
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  driverPayrollController.payDriverPayroll
);

router.post(
  "/:id/cancel",
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  driverPayrollController.cancelDriverPayroll
);

module.exports = router;

