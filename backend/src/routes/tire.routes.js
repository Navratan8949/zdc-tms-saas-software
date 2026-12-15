const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { requireCompanyModule } = require("../middleware/tenant");
const {
  getTires,
  getTireById,
  createTire,
  fitTire,
  dismountTire,
  addInspection,
  sendToRetread,
  returnFromRetread,
  getVehicleTireLayout,
} = require("../controllers/tire.controller");

router.use(isAuthenticated);
router.use(requireCompanyModule("TIRES"));

router.route("/")
  .get(getTires)
  .post(createTire);

router.get("/layout/:vehicleNumber", getVehicleTireLayout);

router.route("/:id")
  .get(getTireById);

router.post("/:id/fit", fitTire);
router.post("/:id/dismount", dismountTire);
router.post("/:id/inspect", addInspection);
router.post("/:id/send-retread", sendToRetread);
router.post("/:id/return-retread", returnFromRetread);

module.exports = router;
