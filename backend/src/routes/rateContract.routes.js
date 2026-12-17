const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getRateContracts,
  getRateContractById,
  createRateContract,
  updateRateContract,
  deleteRateContract,
  calculateFreightRate,
} = require("../controllers/rateContract.controller");

router.use(isAuthenticated);

router.route("/").get(getRateContracts).post(requireCompanyModule("MASTERS_CONTRACTS"), createRateContract);
router.post("/calculate", calculateFreightRate);
router
  .route("/:id")
  .get(getRateContractById)
  .put(requireCompanyModule("MASTERS_CONTRACTS"), updateRateContract)
  .delete(requireCompanyModule("MASTERS_CONTRACTS"), deleteRateContract);

module.exports = router;
