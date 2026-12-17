/**
 * Middleware to enforce branch-level data isolation.
 * Validates that branchId in request parameters/body belongs to user's assigned branches.
 */
const checkBranchAccess = (req, res, next) => {
  const branchId =
    req.params.branchId ||
    (req.params.id && req.baseUrl?.endsWith("/branches")
      ? req.params.id
      : null) ||
    req.body?.branchId ||
    req.query?.branchId ||
    req.headers["x-branch-id"];

  if (!branchId) {
    return next();
  }

  // Super Admin and Company Admin have company-wide multi-branch access
  if (req.user.role === "SUPER_ADMIN" || req.user.role === "COMPANY_ADMIN") {
    return next();
  }

  // Branch-level staff can only access their assigned branches
  if (!req.branchIds || !req.branchIds.includes(branchId.toString())) {
    return res.status(403).json({
      success: false,
      message: "Access denied. You do not have permission for this branch.",
    });
  }

  next();
};

const MODULE_EQUIVALENTS = {
  PAYROLL: ["PAYROLL", "PAYROLL_HR", "PAYROLL_DRIVER"],
  FLEET: ["FLEET", "FLEET_COMPLIANCE", "FLEET_DRIVERS"],
  BILLING: [
    "BILLING",
    "BILLING_RECEIPTS",
    "BILLING_LEDGERS",
    "BILLING_SETTLEMENTS",
  ],
  EXPENSES: ["EXPENSES", "EXPENSES_TRIP", "EXPENSES_LOANS"],
  REPORTS: [
    "REPORTS",
    "REPORTS_GSTR1",
    "REPORTS_TDS",
    "REPORTS_AGING",
    "REPORTS_PNL",
    "REPORTS_BROKER",
  ],
  VENDOR_PORTAL: [
    "VENDOR_PORTAL",
    "MASTERS_BROKERS",
    "MARKET_CHALLAN",
    "BILLING_SETTLEMENTS",
  ],
};

const hasCompanyModule = (company, moduleName) => {
  if (!company || !Array.isArray(company.enabledModules)) return true;
  const enabledModules = company.enabledModules;
  const accepted = MODULE_EQUIVALENTS[moduleName] || [moduleName];
  return accepted.some((m) => enabledModules.includes(m));
};

/**
 * Middleware to enforce company-level modular feature gating.
 * Verifies that the tenant has purchased/activated the requested feature module
 * (supporting both broad legacy keys and granular 40-module IDs).
 */
const requireCompanyModule = (moduleName) => {
  return (req, res, next) => {
    // Super Admin bypasses company module restriction
    if (req.user?.role === "SUPER_ADMIN") {
      return next();
    }

    // If request has no company attached (e.g. unauthenticated or non-tenant), bypass or continue
    if (!req.company) {
      return next();
    }

    if (!hasCompanyModule(req.company, moduleName)) {
      return res.status(403).json({
        success: false,
        message: `The '${moduleName}' feature is not enabled for your company subscription plan. Please contact your administrator to activate this module.`,
        code: "MODULE_DISABLED",
        module: moduleName,
      });
    }

    next();
  };
};

module.exports = { checkBranchAccess, requireCompanyModule, hasCompanyModule };
