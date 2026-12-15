const express = require("express");
const {
  getRoutes,
  createRoute,
  updateRoute,
  deleteRoute,
} = require("../controllers/route.controller");
const isAuthenticated = require("../middleware/auth");

const router = express.Router();

router.use(isAuthenticated);

router.route("/").get(getRoutes).post(createRoute);
router.route("/:id").put(updateRoute).delete(deleteRoute);

module.exports = router;

