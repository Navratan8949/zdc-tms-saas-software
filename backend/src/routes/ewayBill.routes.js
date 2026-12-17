const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");
const {
  getEwayBillRadar,
  updatePartB,
  extendEwayBill,
} = require("../controllers/ewayBill.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("EWAY_BILL"));
router.use(checkPermission("eway_bill"));

router.get("/radar", getEwayBillRadar);
router.patch("/:lrId/part-b", updatePartB);
router.patch("/:lrId/extend", extendEwayBill);

module.exports = router;

