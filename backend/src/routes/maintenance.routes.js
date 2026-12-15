const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getMaintenanceRecords,
  getMaintenanceById,
  createMaintenanceRecord,
  deleteMaintenanceRecord,
} = require("../controllers/maintenance.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("MAINTENANCE"));
router.use(checkPermission("fleet"));

router
  .route("/")
  .get(getMaintenanceRecords)
  .post(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    createMaintenanceRecord
  );

router
  .route("/:id")
  .get(getMaintenanceById)
  .delete(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER"),
    deleteMaintenanceRecord
  );

module.exports = router;

