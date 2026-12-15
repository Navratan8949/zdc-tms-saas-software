const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const {
  getRateContracts,
  getRateContractById,
  createRateContract,
  updateRateContract,
  deleteRateContract,
  calculateFreightRate,
} = require("../controllers/rateContract.controller");

router.use(isAuthenticated);

router.route("/").get(getRateContracts).post(createRateContract);
router.post("/calculate", calculateFreightRate);
router
  .route("/:id")
  .get(getRateContractById)
  .put(updateRateContract)
  .delete(deleteRateContract);

module.exports = router;
