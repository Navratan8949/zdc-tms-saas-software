const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");
const {
  getDetentionRecords,
  createDetentionRecord,
  updateDetentionRecord,
  addDetentionToInvoice,
  addDetentionToSettlement,
} = require("../controllers/detention.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("DETENTION"));
router.use(checkPermission("detention"));

router.get("/", getDetentionRecords);
router.post("/", createDetentionRecord);
router.patch("/:id", updateDetentionRecord);
router.post("/:id/add-to-invoice", addDetentionToInvoice);
router.post("/:id/add-to-settlement", addDetentionToSettlement);

module.exports = router;

