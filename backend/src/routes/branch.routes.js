const express = require("express");
const {
  createBranch,
  getCompanyBranches,
  getBranchById,
  updateBranch,
  deleteBranch,
} = require("../controllers/branch.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");
const { checkBranchAccess } = require("../middleware/tenant");

const router = express.Router();

// Branch listing & creation
router
  .route("/")
  .get(isAuthenticated, getCompanyBranches)
  .post(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    createBranch
  );

// Single Branch operations
router
  .route("/:id")
  .get(isAuthenticated, checkBranchAccess, getBranchById)
  .put(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    checkBranchAccess,
    updateBranch
  )
  .delete(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    checkBranchAccess,
    deleteBranch
  );

module.exports = router;
