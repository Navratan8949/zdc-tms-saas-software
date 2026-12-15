const express = require("express");
const {
  getDrivers,
  getDriverById,
  createDriver,
  updateDriver,
  toggleDriverStatus,
  getDriverKhata,
  addDriverKhataEntry,
} = require("../controllers/driver.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("FLEET"));

router.route("/").get(getDrivers).post(createDriver);
router
  .route("/:id/khata")
  .get(getDriverKhata)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "FLEET_MANAGER", "ACCOUNTANT"),
    addDriverKhataEntry
  );
router.route("/:id").get(getDriverById).put(updateDriver).delete(toggleDriverStatus);

module.exports = router;

