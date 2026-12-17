const express = require("express");
const router = express.Router();
const settlementController = require("../controllers/tripSettlement.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

router.use(isAuthenticated);
router.use(requireCompanyModule("BILLING_SETTLEMENTS"));

router.get("/export/tally", settlementController.exportTallySettlements);
router.get("/export/marg", settlementController.exportMargSettlements);

router
  .route("/")
  .get(settlementController.getSettlements)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT", "DISPATCHER"),
    settlementController.createSettlement
  );

router
  .route("/:id")
  .get(settlementController.getSettlementById)
  .put(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT", "DISPATCHER"),
    settlementController.updateSettlement
  );

router.post(
  "/:id/cancel",
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  settlementController.cancelSettlement
);

module.exports = router;
