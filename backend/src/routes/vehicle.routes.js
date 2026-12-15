const express = require("express");
const {
  getVehicles,
  getComplianceOverview,
  getVehicleById,
  getVehiclePnl,
  createVehicle,
  updateVehicle,
  toggleVehicleStatus,
  bulkImportVehicles,
  exportVehicles,
  getVehicleChallans,
  addVehicleChallan,
  updateVehicleChallanStatus,
  deleteVehicleChallan,
} = require("../controllers/vehicle.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("FLEET"));
router.use(checkPermission("fleet"));

router.get("/compliance/overview", getComplianceOverview);
router.get("/:id/pnl", getVehiclePnl);
router
  .route("/:id/challans")
  .get(getVehicleChallans)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    addVehicleChallan
  );
router
  .route("/:id/challans/:challanId")
  .patch(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    updateVehicleChallanStatus
  )
  .delete(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    deleteVehicleChallan
  );
router.post(
  "/bulk",
  authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
  bulkImportVehicles
);
router.get("/export", exportVehicles);

router
  .route("/")
  .get(getVehicles)
  .post(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    createVehicle
  );

router
  .route("/:id")
  .get(getVehicleById)
  .put(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER", "BRANCH_MANAGER"),
    updateVehicle
  )
  .delete(
    authorizeRoles("COMPANY_ADMIN", "FLEET_MANAGER"),
    toggleVehicleStatus
  );

module.exports = router;
