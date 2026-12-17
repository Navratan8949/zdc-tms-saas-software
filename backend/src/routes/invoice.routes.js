const express = require("express");
const router = express.Router();
const invoiceController = require("../controllers/invoice.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const { requireCompanyModule } = require("../middleware/tenant");

router.use(isAuthenticated);
router.use(requireCompanyModule("BILLING"));
router.use(checkPermission("invoices"));

router.get("/unbilled-lrs", invoiceController.getUnbilledLRs);
router.get("/export/tally", invoiceController.exportTallyInvoices);
router.get("/export/marg", invoiceController.exportMargInvoices);

router
  .route("/")
  .get(invoiceController.getInvoices)
  .post(
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
    invoiceController.createInvoice
  );

router
  .route("/:id")
  .get(invoiceController.getInvoiceById);

router.post(
  "/:id/cancel",
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  invoiceController.cancelInvoice
);

router.post(
  "/:id/einvoice",
  requireCompanyModule("EWAY_BILL"),
  checkPermission("eway_bill"),
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  invoiceController.generateEInvoice
);

router.post(
  "/:id/einvoice/cancel",
  requireCompanyModule("EWAY_BILL"),
  checkPermission("eway_bill"),
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"),
  invoiceController.cancelEInvoice
);

module.exports = router;
