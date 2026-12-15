const express = require("express");
const {
  getBrokers,
  getBrokerById,
  createBroker,
  updateBroker,
  deleteBroker,
  getBrokerLedger,
} = require("../controllers/broker.controller");
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("VENDOR_PORTAL"));

router.route("/").get(getBrokers).post(createBroker);
router.route("/:id").get(getBrokerById).put(updateBroker).delete(deleteBroker);
router.route("/:id/ledger").get(getBrokerLedger);

module.exports = router;

