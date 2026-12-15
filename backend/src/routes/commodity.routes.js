const express = require("express");
const {
  getCommodities,
  createCommodity,
  updateCommodity,
  deleteCommodity,
} = require("../controllers/commodity.controller");
const isAuthenticated = require("../middleware/auth");

const router = express.Router();

router.use(isAuthenticated);

router.route("/").get(getCommodities).post(createCommodity);
router.route("/:id").put(updateCommodity).delete(deleteCommodity);

module.exports = router;

