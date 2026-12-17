const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const { checkPermission } = require("../middleware/role");
const {
  getWorkers,
  createWorker,
  updateWorker,
  toggleWorkerStatus,
  getAttendance,
  markAttendance,
  getPayouts,
  createPayout,
} = require("../controllers/labour.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("LABOUR"));
router.use(checkPermission("labour"));

router.get("/workers", getWorkers);
router.post("/workers", createWorker);
router.put("/workers/:id", updateWorker);
router.patch("/workers/:id/toggle", toggleWorkerStatus);

router.get("/attendance", getAttendance);
router.post("/attendance", markAttendance);

router.get("/payouts", getPayouts);
router.post("/payouts", createPayout);

module.exports = router;
