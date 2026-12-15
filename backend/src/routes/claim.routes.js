const express = require("express");
const router = express.Router();
const {
  getClaims,
  getClaimById,
  createClaim,
  settleClaim,
} = require("../controllers/claim.controller");
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");

router.use(isAuthenticated);
router.use(requireCompanyModule("DELIVERY"));
router.use(checkPermission("trips"));

router.route("/").get(getClaims).post(createClaim);
router.route("/:id").get(getClaimById);
router.route("/:id/settle").put(settleClaim);

module.exports = router;
