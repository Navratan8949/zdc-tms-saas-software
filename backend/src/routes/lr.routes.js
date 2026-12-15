const express = require("express");
const {
  getLorryReceipts,
  getLRById,
  createLR,
  updateLR,
  cancelLR,
  recordPrint,
  verifyBarcode,
  getPodCourierRegister,
  updatePhysicalPod,
  getGodownStock,
  updateGodownBay,
} = require("../controllers/lr.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const {
  requireCompanyModule,
  checkBranchAccess,
} = require("../middleware/tenant");

const LR_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
];

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("LR"));
router.use(checkPermission("lrs"));
router.use(checkBranchAccess);

router
  .route("/")
  .get(getLorryReceipts)
  .post(authorizeRoles(...LR_WRITE_ROLES), createLR);
router.get("/pod-courier-register", getPodCourierRegister);
router.get("/godown-stock", getGodownStock);
router.post("/verify-barcode", verifyBarcode);
router
  .route("/:id")
  .get(getLRById)
  .put(authorizeRoles(...LR_WRITE_ROLES), updateLR);
router.patch(
  "/:id/physical-pod",
  authorizeRoles(...LR_WRITE_ROLES),
  updatePhysicalPod,
);
router.patch(
  "/:id/godown-bay",
  authorizeRoles(...LR_WRITE_ROLES),
  updateGodownBay,
);
router.patch("/:id/cancel", authorizeRoles(...LR_WRITE_ROLES), cancelLR);
router.post("/:id/print", recordPrint);

module.exports = router;
