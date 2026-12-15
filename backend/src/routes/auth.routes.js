const express = require("express");
const {
  setupSuperAdmin,
  registerTenant,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  updateMe,
  logout,
  updatePassword,
} = require("../controllers/auth.controller");
const isAuthenticated = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");
const validate = require("../middleware/validate");
const { loginSchema, updatePasswordSchema } = require("../validators/schemas");

const router = express.Router();

// Public routes (rate-limited)
router.post("/setup-super-admin", authLimiter, setupSuperAdmin);
router.post("/register-tenant", authLimiter, registerTenant);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);

// Protected routes
router.get("/me", isAuthenticated, getMe);
router.put("/me", isAuthenticated, updateMe);
router.get("/logout", isAuthenticated, logout);
router.put("/password", isAuthenticated, validate(updatePasswordSchema), updatePassword);

module.exports = router;

