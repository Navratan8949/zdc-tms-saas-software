const express = require("express");
const {
  onboardCompany,
  getAllCompanies,
  getTenantById,
  updateTenantBySuperAdmin,
  getCompanyProfile,
  updateCompanyProfile,
  changeCompanyStatus,
  getMySubscription,
  getOnboardingStatus,
  upgradeMyPlan,
  createSubscriptionOrder,
  verifySubscriptionPayment,
  seedDemoData,
  clearDemoData,
} = require("../controllers/tenant.controller");
const isAuthenticated = require("../middleware/auth");
const { authorizeRoles } = require("../middleware/role");

const router = express.Router();

// Platform Super Admin routes
router.post(
  "/onboard",
  isAuthenticated,
  authorizeRoles("SUPER_ADMIN"),
  onboardCompany
);

router.get(
  "/",
  isAuthenticated,
  authorizeRoles("SUPER_ADMIN"),
  getAllCompanies
);

// Company Profile routes (Tenant Admin & Super Admin)
router.get(
  "/profile",
  isAuthenticated,
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
  getCompanyProfile
);

router.put(
  "/profile",
  isAuthenticated,
  authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN"),
  updateCompanyProfile
);

router.get(
  "/my-subscription",
  isAuthenticated,
  getMySubscription
);

router.get(
  "/onboarding-status",
  isAuthenticated,
  getOnboardingStatus
);

router.post(
  "/my-subscription/upgrade",
  isAuthenticated,
  authorizeRoles("COMPANY_ADMIN", "SUPER_ADMIN"),
  upgradeMyPlan
);

router.post(
  "/my-subscription/create-order",
  isAuthenticated,
  authorizeRoles("COMPANY_ADMIN", "SUPER_ADMIN"),
  createSubscriptionOrder
);

router.post(
  "/my-subscription/verify-payment",
  isAuthenticated,
  authorizeRoles("COMPANY_ADMIN", "SUPER_ADMIN"),
  verifySubscriptionPayment
);

router.post(
  "/seed-demo",
  isAuthenticated,
  authorizeRoles("COMPANY_ADMIN", "SUPER_ADMIN"),
  seedDemoData
);

router.delete(
  "/seed-demo",
  isAuthenticated,
  authorizeRoles("COMPANY_ADMIN", "SUPER_ADMIN"),
  clearDemoData
);

router
  .route("/:id")
  .get(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN"),
    getTenantById
  )
  .put(
    isAuthenticated,
    authorizeRoles("SUPER_ADMIN"),
    updateTenantBySuperAdmin
  );

router.patch(
  "/:id/status",
  isAuthenticated,
  authorizeRoles("SUPER_ADMIN"),
  changeCompanyStatus
);

module.exports = router;
