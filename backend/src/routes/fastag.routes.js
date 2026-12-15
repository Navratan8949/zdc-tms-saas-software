const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getFastagTransactions,
  getFastagSummary,
  syncNetcFastagTolls,
  simulateTollPlazaCrossing,
  rechargeFastagWallet,
} = require("../controllers/fastag.controller");

// All routes require authentication
router.use(isAuthenticated);
router.use(requireCompanyModule("FASTAG"));

router.get("/transactions", getFastagTransactions);
router.get("/summary", getFastagSummary);
router.post("/sync", syncNetcFastagTolls);
router.post("/simulate-toll-crossing", simulateTollPlazaCrossing);
router.post("/recharge", rechargeFastagWallet);

module.exports = router;
