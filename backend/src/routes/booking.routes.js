const express = require("express");
const {
  getBookings,
  getBookingById,
  createBooking,
  updateBooking,
  cancelBooking,
} = require("../controllers/booking.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const {
  requireCompanyModule,
  checkBranchAccess,
} = require("../middleware/tenant");

const BOOKING_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
];

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("BOOKING"));
router.use(checkPermission("bookings"));
router.use(checkBranchAccess);

router
  .route("/")
  .get(getBookings)
  .post(authorizeRoles(...BOOKING_WRITE_ROLES), createBooking);
router
  .route("/:id")
  .get(getBookingById)
  .put(authorizeRoles(...BOOKING_WRITE_ROLES), updateBooking);
router.patch(
  "/:id/cancel",
  authorizeRoles(...BOOKING_WRITE_ROLES),
  cancelBooking,
);

module.exports = router;
