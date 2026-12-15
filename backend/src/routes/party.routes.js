const express = require("express");
const {
  getParties,
  getPartyById,
  createParty,
  updateParty,
  deleteParty,
  bulkImportParties,
  exportParties,
  getPartyCreditStatus,
} = require("../controllers/party.controller");
const isAuthenticated = require("../middleware/auth");

const router = express.Router();

router.use(isAuthenticated);

router.post("/bulk", bulkImportParties);
router.get("/export", exportParties);

router.route("/").get(getParties).post(createParty);
router.get("/:id/credit-status", getPartyCreditStatus);
router.route("/:id").get(getPartyById).put(updateParty).delete(deleteParty);

module.exports = router;

