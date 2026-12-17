const DEFAULT_ROLE_PERMISSIONS = {
  BOOKING_OPERATOR: ["bookings", "lrs", "masters", "eway_bill", "detention"],
  DISPATCHER: ["bookings", "lrs", "trips", "fleet", "eway_bill", "detention"],
  ACCOUNTANT: ["invoices", "expenses", "masters", "reports", "eway_bill", "detention", "credit_debit_notes", "cashbook"],
  FLEET_MANAGER: ["fleet", "trips", "masters"],
  INVENTORY_MANAGER: ["fleet"],
  HR_MANAGER: ["staff", "labour", "fleet"],
  BRANCH_MANAGER: [
    "bookings",
    "lrs",
    "trips",
    "fleet",
    "invoices",
    "expenses",
    "masters",
    "reports",
    "labour",
    "eway_bill",
    "detention",
    "credit_debit_notes",
    "cashbook",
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

const PERMISSION_EQUIVALENTS = {
  invoices: [
    "invoices",
    "accounts_invoices",
    "accounts_receipts",
    "accounts_ledgers",
    "accounts_settlements",
  ],
  trips: [
    "trips",
    "trips_dispatches",
    "trips_radar",
    "trips_fastag",
    "trips_claims",
    "trips_market",
  ],
  fleet: [
    "fleet",
    "fleet_vehicles",
    "fleet_compliance",
    "fleet_drivers",
    "fleet_payroll",
    "fleet_fuel",
    "fleet_maintenance",
    "fleet_tires",
    "fleet_inventory",
  ],
  expenses: [
    "expenses",
    "expenses_office",
    "expenses_trip",
    "expenses_loans",
    "cashbook",
  ],
  masters: [
    "masters",
    "masters_parties",
    "masters_commodities",
    "masters_routes",
    "masters_brokers",
    "masters_contracts",
  ],
  reports: [
    "reports",
    "reports_gstr1",
    "reports_tds",
    "reports_aging",
    "reports_pnl",
    "reports_broker",
  ],
  staff: ["staff", "hr"],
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

    const accepted = PERMISSION_EQUIVALENTS[permission] || [permission];
    const hasPerm = accepted.some((p) => effectivePerms.includes(p));

    if (!hasPerm) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Missing required permission '${permission}'.`,
      });
    }

    next();
  };
};

module.exports = { authorizeRoles, checkPermission, DEFAULT_ROLE_PERMISSIONS };
