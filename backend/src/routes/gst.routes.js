const express = require("express");
const {
  verifyGstin,
  verifyPan,
  verifyDrivingLicense,
  verifyVehicleRc,
  verifyBankAccount,
} = require("../controllers/gst.controller");
const isAuthenticated = require("../middleware/auth");

const router = express.Router();

router.use(isAuthenticated);

router.post("/verify", verifyGstin);
router.post("/verify-pan", verifyPan);
router.post("/verify-dl", verifyDrivingLicense);
router.post("/verify-rc", verifyVehicleRc);
router.post("/verify-bank", verifyBankAccount);

module.exports = router;
