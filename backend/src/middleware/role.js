const DEFAULT_ROLE_PERMISSIONS = {
  BOOKING_OPERATOR: ["bookings", "lrs", "masters"],
  DISPATCHER: ["bookings", "lrs", "trips", "fleet"],
  ACCOUNTANT: ["invoices", "expenses", "masters", "reports"],
  FLEET_MANAGER: ["fleet", "trips", "masters"],
  INVENTORY_MANAGER: ["fleet"],
  HR_MANAGER: ["staff", "fleet"],
  BRANCH_MANAGER: [
    "bookings",
    "lrs",
    "trips",
    "fleet",
    "invoices",
    "expenses",
    "masters",
    "reports",
  ],
};

/**
 * Middleware to restrict access based on user role.
 * Example usage: authorizeRoles("SUPER_ADMIN", "COMPANY_ADMIN")
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${req.user?.role || "UNKNOWN"}' is not authorized.`,
      });
    }
    next();
  };
};

/**
 * Middleware to check fine-grained permissions.
 * Company Admins and Super Admins automatically bypass permission checks.
 * Falls back to DEFAULT_ROLE_PERMISSIONS when custom permissions array is empty.
 */
const checkPermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Not authenticated" });
    }

    if (
      req.user.role === "SUPER_ADMIN" ||
      req.user.role === "COMPANY_ADMIN"
    ) {
      return next();
    }

    const effectivePerms =
      Array.isArray(req.user.permissions) && req.user.permissions.length > 0
        ? req.user.permissions
        : DEFAULT_ROLE_PERMISSIONS[req.user.role] || [];

    if (!effectivePerms.includes(permission)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Missing required permission '${permission}'.`,
      });
    }

    next();
  };
};

module.exports = { authorizeRoles, checkPermission, DEFAULT_ROLE_PERMISSIONS };
