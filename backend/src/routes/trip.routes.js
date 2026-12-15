const express = require("express");
const {
  getTrips,
  getTripById,
  getAvailableLRs,
  createTrip,
  dispatchTrip,
  deliverTrip,
  cancelTrip,
  updateEwayPartB,
  transshipTrip,
  getLiveHighwayRadar,
  allocatePartLoadCost,
  getPartLoadCostAllocation,
} = require("../controllers/trip.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles, checkPermission } = require("../middleware/role");
const {
  requireCompanyModule,
  checkBranchAccess,
} = require("../middleware/tenant");
const validate = require("../middleware/validate");
const { transshipTripSchema } = require("../validators/schemas");

const TRIP_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "DISPATCHER",
  "FLEET_MANAGER",
];

const router = express.Router();

router.use(isAuthenticated);
router.use(requireCompanyModule("TRIPS"));
router.use(checkPermission("trips"));
router.use(checkBranchAccess);

router.get("/live-radar", getLiveHighwayRadar);
router
  .route("/")
  .get(getTrips)
  .post(authorizeRoles(...TRIP_WRITE_ROLES), createTrip);
router.get("/available-lrs", getAvailableLRs);
router.route("/:id").get(getTripById);
router.put("/:id/dispatch", authorizeRoles(...TRIP_WRITE_ROLES), dispatchTrip);
router.put("/:id/deliver", authorizeRoles(...TRIP_WRITE_ROLES), deliverTrip);
router.put("/:id/cancel", authorizeRoles(...TRIP_WRITE_ROLES), cancelTrip);
router.patch(
  "/:id/transship",
  authorizeRoles(...TRIP_WRITE_ROLES),
  validate(transshipTripSchema),
  transshipTrip,
);
router.post(
  "/:id/update-part-b",
  authorizeRoles(...TRIP_WRITE_ROLES),
  updateEwayPartB,
);
router
  .route("/:id/part-load-cost")
  .get(getPartLoadCostAllocation)
  .post(allocatePartLoadCost);

module.exports = router;
