const express = require("express");
const {
  createStaffUser,
  getCompanyUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/user.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");

const router = express.Router();

router
  .route("/")
  .get(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER"),
    getCompanyUsers
  )
  .post(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    createStaffUser
  );

router
  .route("/:id")
  .get(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN", "BRANCH_MANAGER"),
    getUserById
  )
  .put(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    updateUser
  )
  .delete(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
    deleteUser
  );

module.exports = router;
