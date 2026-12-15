const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");
const validate = require("../middleware/validate");
const { markAttendanceSchema, applyLeaveSchema } = require("../validators/schemas");
const staffHrController = require("../controllers/staffHr.controller");

const HR_ADMIN_ROLES = ["SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "HR_MANAGER"];
const PAYROLL_ROLES = [...HR_ADMIN_ROLES, "ACCOUNTANT"];

router.use(isAuthenticated);
router.use(requireCompanyModule("PAYROLL"));

router.get("/staff", authorizeRoles(...PAYROLL_ROLES), staffHrController.getOfficeStaff);
router.patch("/staff/:userId/salary", authorizeRoles(...PAYROLL_ROLES), staffHrController.updateStaffSalary);

router.get("/attendance", authorizeRoles(...HR_ADMIN_ROLES), staffHrController.getAttendance);
router.post("/attendance", authorizeRoles(...HR_ADMIN_ROLES), validate(markAttendanceSchema), staffHrController.markAttendance);

router.get("/leaves", staffHrController.getLeaves);
router.post("/leaves", validate(applyLeaveSchema), staffHrController.applyLeave);
router.patch("/leaves/:id/review", authorizeRoles(...HR_ADMIN_ROLES), staffHrController.reviewLeave);

router.get("/payroll", authorizeRoles(...PAYROLL_ROLES), staffHrController.getStaffPayrolls);
router.post("/payroll/generate", authorizeRoles(...PAYROLL_ROLES), staffHrController.generateMonthlyStaffPayroll);
router.patch("/payroll/:id/pay", authorizeRoles(...PAYROLL_ROLES), staffHrController.payStaffSalary);

module.exports = router;

