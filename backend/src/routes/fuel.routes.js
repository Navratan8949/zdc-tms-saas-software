const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getFuelLogs,
  getFuelLogById,
  createFuelLog,
  deleteFuelLog,
} = require("../controllers/fuel.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("FUEL"));
router.use(checkPermission("fleet"));

router
  .route("/")
  .get(getFuelLogs)
  .post(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    createFuelLog
  );

router
  .route("/:id")
  .get(getFuelLogById)
  .delete(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER"),
    deleteFuelLog
  );

module.exports = router;

