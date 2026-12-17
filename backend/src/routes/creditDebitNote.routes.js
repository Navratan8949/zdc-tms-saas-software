const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");
const { getNotes, createNote, cancelNote } = require("../controllers/creditDebitNote.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("CREDIT_DEBIT_NOTES"));
router.use(checkPermission("credit_debit_notes"));

router.get("/", getNotes);
router.post("/", createNote);
router.post("/:id/cancel", cancelNote);

module.exports = router;

