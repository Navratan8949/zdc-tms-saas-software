const express = require("express");
const router = express.Router();
const isAuthenticated = require("../middleware/auth");
const { globalSearch } = require("../controllers/search.controller");

router.use(isAuthenticated);
router.get("/", globalSearch);

module.exports = router;

