const express = require("express");
const router = express.Router();
const receiptController = require("../controllers/receipt.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

router.use(isAuthenticated);
router.use(requireCompanyModule("BILLING"));
router.use(checkPermission("invoices"));

router.get("/customer-ledger", receiptController.getCustomerLedger);
router.get("/export/tally", receiptController.exportTallyReceipts);
router.get("/export/marg", receiptController.exportMargReceipts);

router
  .route("/")
  .get(receiptController.getReceipts)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
    receiptController.createReceipt
  );

router.route("/:id").get(receiptController.getReceiptById);

router.post(
  "/:id/cancel",
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  receiptController.cancelReceipt
);

module.exports = router;
