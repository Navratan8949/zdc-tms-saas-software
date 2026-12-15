const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getSpareParts,
  getSparePartById,
  createSparePart,
  recordStockInward,
  issuePartToVehicle,
} = require("../controllers/inventory.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("INVENTORY"));

router.route("/")
  .get(getSpareParts)
  .post(createSparePart);

router.route("/:id")
  .get(getSparePartById);

router.post("/:id/inward", recordStockInward);
router.post("/:id/issue", issuePartToVehicle);

module.exports = router;
