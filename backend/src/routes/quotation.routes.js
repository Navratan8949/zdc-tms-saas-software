const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getQuotations,
  getQuotationById,
  createQuotation,
  updateQuotation,
  updateQuotationStatus,
  convertToRateContract,
  deleteQuotation,
} = require("../controllers/quotation.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("QUOTATION"));

router.route("/").get(getQuotations).post(createQuotation);
router.route("/:id").get(getQuotationById).put(updateQuotation).delete(deleteQuotation);
router.patch("/:id/status", updateQuotationStatus);
router.post("/:id/convert-to-contract", convertToRateContract);

module.exports = router;

