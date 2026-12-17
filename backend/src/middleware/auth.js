const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Company = require("../models/Company");
const { getJwtSecret } = require("../utils/token");

const isAuthenticated = async (req, res, next) => {
  const jwtSecret = getJwtSecret();
  if (!jwtSecret) {
    return res.status(500).json({
      success: false,
      message: "Authentication configuration error: JWT_SECRET is not set.",
    });
  }

  try {
    const token =
      req.cookies?.token || req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please login first.",
      });
    }

    const decoded = jwt.verify(token, jwtSecret);

    const user = await User.findById(decoded.id)
      .populate("companyId", "name status plan enabledModules enabledRoles limits trialEndsAt subscriptionEndsAt")
      .populate("branchIds", "name branchCode isHeadOffice isActive");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Please contact administrator.",
      });
    }

    // If tenant user, verify company account status
    if (user.companyId) {
      if (user.companyId.status === "SUSPENDED") {
        return res.status(403).json({
          success: false,
          message:
            "Company account is suspended. Please contact platform support.",
        });
      }

      const { ALL_STAFF_ROLES } = require("../constants/tmsModules");
      if (
        ALL_STAFF_ROLES.includes(user.role) &&
        Array.isArray(user.companyId.enabledRoles) &&
        !user.companyId.enabledRoles.includes(user.role)
      ) {
        return res.status(403).json({
          success: false,
          message: `Role '${user.role}' is disabled for your company. Contact your Company Admin or Super Admin.`,
          code: "ROLE_DISABLED",
        });
      }

      // Enforce 14-day Trial Expiry & Monthly Paid Subscription Expiry (allow /auth and /tenants/my-subscription)
      const isTrialExpired =
        user.companyId.plan === "TRIAL" &&
        user.companyId.trialEndsAt &&
        new Date(user.companyId.trialEndsAt) < new Date();
      const isSubExpired =
        user.companyId.plan !== "TRIAL" &&
        user.companyId.subscriptionEndsAt &&
        new Date(user.companyId.subscriptionEndsAt) < new Date();

      if (user.role !== "SUPER_ADMIN" && (isTrialExpired || isSubExpired)) {
        const url = req.originalUrl || "";
        const isBillingOrAuth =
          url.startsWith("/api/v1/auth") ||
          url.startsWith("/api/v1/tenants/my-subscription");
        if (!isBillingOrAuth) {
          return res.status(402).json({
            success: false,
            code: isTrialExpired ? "TRIAL_EXPIRED" : "SUBSCRIPTION_EXPIRED",
            message: isTrialExpired
              ? "Your 14-day free trial has expired. Please upgrade your plan to continue."
              : "Your SaaS subscription period has expired. Please renew your plan to continue.",
          });
        }
      }
      req.company = user.companyId;
      req.companyId = user.companyId._id;
    } else {
      req.company = null;
      req.companyId = null;
    }

    req.user = user;
    req.branchIds = user.branchIds ? user.branchIds.map((b) => b._id.toString()) : [];

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
};

module.exports = isAuthenticated;

