const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");
const {
  getDailyCashbook,
  setOpeningBalance,
  addManualEntry,
  closeDayCashbook,
} = require("../controllers/cashbook.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("CASHBOOK"));
router.use(checkPermission("cashbook"));

router.get("/daily", getDailyCashbook);
router.post("/opening", setOpeningBalance);
router.post("/entry", addManualEntry);
router.post("/close", closeDayCashbook);

module.exports = router;

