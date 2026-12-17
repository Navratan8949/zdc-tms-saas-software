const User = require("../models/User");
const Company = require("../models/Company");
const Branch = require("../models/Branch");
const { logAudit } = require("../utils/auditLogger");
const { deleteUploadedFileIfChanged } = require("../utils/fileCleanup");
const { ALL_STAFF_ROLES } = require("../constants/tmsModules");
const { hasCompanyModule } = require("../middleware/tenant");

const PERMISSION_TO_COMPANY_MODULE = {
  masters_parties: "MASTERS_PARTIES",
  masters_commodities: "MASTERS_COMMODITIES",
  masters_routes: "MASTERS_ROUTES",
  masters_brokers: "MASTERS_BROKERS",
  masters_contracts: "MASTERS_CONTRACTS",
  branches: "BRANCHES",
  staff: "STAFF",
  hr: "PAYROLL_HR",
  labour: "LABOUR",
  bookings: "BOOKING",
  quotations: "QUOTATION",
  lrs: "LR",
  trips_dispatches: "TRIPS",
  trips_radar: "GPS",
  trips_fastag: "FASTAG",
  trips_claims: "DELIVERY",
  trips_market: "MARKET_CHALLAN",
  eway_bill: "EWAY_BILL",
  detention: "DETENTION",
  fleet_vehicles: "FLEET",
  fleet_compliance: "FLEET_COMPLIANCE",
  fleet_drivers: "FLEET_DRIVERS",
  fleet_payroll: "PAYROLL_DRIVER",
  fleet_fuel: "FUEL",
  fleet_maintenance: "MAINTENANCE",
  fleet_tires: "TIRES",
  fleet_inventory: "INVENTORY",
  accounts_invoices: "BILLING",
  accounts_receipts: "BILLING_RECEIPTS",
  accounts_ledgers: "BILLING_LEDGERS",
  accounts_settlements: "BILLING_SETTLEMENTS",
  credit_debit_notes: "CREDIT_DEBIT_NOTES",
  expenses_office: "EXPENSES",
  expenses_trip: "EXPENSES_TRIP",
  expenses_loans: "EXPENSES_LOANS",
  cashbook: "CASHBOOK",
  reports_gstr1: "REPORTS_GSTR1",
  reports_tds: "REPORTS_TDS",
  reports_aging: "REPORTS_AGING",
  reports_pnl: "REPORTS_PNL",
  reports_broker: "REPORTS_BROKER",
};

function filterPermissionsByCompanyModules(perms = [], company) {
  if (!company || !Array.isArray(company.enabledModules)) return perms;
  return perms.filter((p) => {
    const mod = PERMISSION_TO_COMPANY_MODULE[p];
    if (!mod) return true;
    return hasCompanyModule(company, mod);
  });
}

// Default granular per-page permissions map based on role
const ALL_GRANULAR_PERMISSIONS = [
  "masters_parties",
  "masters_commodities",
  "masters_routes",
  "masters_brokers",
  "masters_contracts",
  "branches",
  "staff",
  "hr",
  "labour",
  "bookings",
  "quotations",
  "lrs",
  "trips_dispatches",
  "trips_radar",
  "trips_fastag",
  "trips_claims",
  "trips_market",
  "eway_bill",
  "detention",
  "fleet_vehicles",
  "fleet_compliance",
  "fleet_drivers",
  "fleet_payroll",
  "fleet_fuel",
  "fleet_maintenance",
  "fleet_tires",
  "fleet_inventory",
  "accounts_invoices",
  "accounts_receipts",
  "accounts_ledgers",
  "accounts_settlements",
  "credit_debit_notes",
  "expenses_office",
  "expenses_trip",
  "expenses_loans",
  "cashbook",
  "reports_gstr1",
  "reports_tds",
  "reports_aging",
  "reports_pnl",
  "reports_broker",
  "subscription",
  "settings",
];

const DEFAULT_ROLE_PERMISSIONS = {
  BOOKING_OPERATOR: [
    "bookings",
    "lrs",
    "masters_parties",
    "masters_commodities",
    "masters_routes",
  ],
  DISPATCHER: [
    "bookings",
    "lrs",
    "trips_dispatches",
    "trips_radar",
    "trips_claims",
    "trips_market",
    "fleet_vehicles",
    "fleet_drivers",
    "expenses_trip",
  ],
  ACCOUNTANT: [
    "accounts_invoices",
    "accounts_receipts",
    "accounts_ledgers",
    "accounts_settlements",
    "expenses_office",
    "expenses_trip",
    "masters_parties",
    "reports_gstr1",
    "reports_tds",
    "reports_aging",
    "reports_pnl",
    "reports_broker",
  ],
  FLEET_MANAGER: [
    "fleet_vehicles",
    "fleet_compliance",
    "fleet_drivers",
    "fleet_payroll",
    "fleet_fuel",
    "fleet_maintenance",
    "fleet_tires",
    "fleet_inventory",
    "trips_dispatches",
    "trips_radar",
    "trips_fastag",
    "expenses_trip",
    "reports_pnl",
  ],
  INVENTORY_MANAGER: ["fleet_inventory", "fleet_maintenance", "fleet_tires"],
  HR_MANAGER: ["staff", "hr", "fleet_drivers", "fleet_payroll"],
  BRANCH_MANAGER: ALL_GRANULAR_PERMISSIONS.filter(
    (id) => id !== "subscription" && id !== "settings"
  ),
  COMPANY_ADMIN: ALL_GRANULAR_PERMISSIONS,
  SUPER_ADMIN: [...ALL_GRANULAR_PERMISSIONS, "tenants"],
};

// @desc    Create a new Staff User in company (Booking operator, Dispatcher, Accountant, etc.)
// @route   POST /api/v1/users
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.createStaffUser = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.body.companyId;
    const { fullName, email, phone, password, role, branchIds, permissions } =
      req.body;

    if (!fullName || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, password, and role are required.",
      });
    }

    if (role === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Cannot create Super Admin via company user endpoint.",
      });
    }

    // 1. Check Plan Quota & Enabled Roles
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({ success: false, message: "Company not found." });
    }

    if (
      req.user.role !== "SUPER_ADMIN" &&
      ALL_STAFF_ROLES.includes(role) &&
      Array.isArray(company.enabledRoles) &&
      !company.enabledRoles.includes(role)
    ) {
      return res.status(403).json({
        success: false,
        message: `Role '${role}' is not enabled for your company. Contact Super Admin to enable this role.`,
        code: "ROLE_DISABLED",
      });
    }

    const currentUserCount = await User.countDocuments({ companyId });
    if (
      company.limits?.maxUsers &&
      currentUserCount >= company.limits.maxUsers
    ) {
      return res.status(400).json({
        success: false,
        message: `Plan limit reached: Maximum ${company.limits.maxUsers} users allowed on ${company.plan} plan. Please upgrade your subscription.`,
      });
    }

    // 2. Check if email already registered
    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "A user with this email already exists.",
      });
    }

    // 3. Verify Branch IDs belong to this company
    if (branchIds && branchIds.length > 0) {
      const validBranches = await Branch.find({
        _id: { $in: branchIds },
        companyId,
      });
      if (validBranches.length !== branchIds.length) {
        return res.status(400).json({
          success: false,
          message: "One or more branch IDs are invalid or belong to another company.",
        });
      }
    }

    const rawPermissions =
      Array.isArray(permissions) && permissions.length > 0
        ? permissions
        : DEFAULT_ROLE_PERMISSIONS[role] || [];
    const resolvedPermissions = filterPermissionsByCompanyModules(rawPermissions, company);

    // 4. Create User
    const newUser = await User.create({
      companyId,
      fullName,
      email: email.toLowerCase().trim(),
      phone,
      password,
      role,
      branchIds: branchIds || [],
      permissions: resolvedPermissions,
      isActive: true,
    });

    await logAudit({
      user: req.user,
      action: "CREATE_STAFF_USER",
      module: "USER",
      details: {
        createdUserId: newUser._id,
        role: newUser.role,
        email: newUser.email,
      },
      req,
    });

    res.status(201).json({
      success: true,
      message: "Staff user created successfully.",
      user: {
        _id: newUser._id,
        fullName: newUser.fullName,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        branchIds: newUser.branchIds,
        permissions: newUser.permissions,
        isActive: newUser.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users in company
// @route   GET /api/v1/users
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.getCompanyUsers = async (req, res, next) => {
  try {
    const companyId = req.companyId || req.query.companyId;
    const { role, branchId, search } = req.query;

    const query = { companyId };
    if (role) query.role = role;
    if (branchId) query.branchIds = branchId;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    const users = await User.find(query)
      .populate("branchIds", "name branchCode")
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single user by ID
// @route   GET /api/v1/users/:id
// @access  Private
exports.getUserById = async (req, res, next) => {
  try {
    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const user = await User.findOne(query)
      .populate("companyId", "name plan status")
      .populate("branchIds", "name branchCode")
      .select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update staff user profile/role/permissions/branches
// @route   PUT /api/v1/users/:id
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.updateUser = async (req, res, next) => {
  try {
    const { fullName, phone, role, branchIds, permissions, isActive, avatar } =
      req.body;

    const updates = {};
    if (fullName !== undefined) updates.fullName = fullName;
    if (phone !== undefined) updates.phone = phone;
    if (role !== undefined && (req.user.role === "SUPER_ADMIN" || role !== "SUPER_ADMIN")) updates.role = role;
    if (branchIds !== undefined) updates.branchIds = branchIds;
    if (permissions !== undefined) updates.permissions = permissions;
    if (isActive !== undefined) updates.isActive = isActive;
    if (avatar !== undefined) updates.avatar = avatar;

    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const existingUser = await User.findOne(query).select("avatar role companyId").lean();

    if (existingUser?.companyId && req.user.role !== "SUPER_ADMIN") {
      const company = await Company.findById(existingUser.companyId).select("enabledRoles enabledModules").lean();
      if (
        updates.role &&
        ALL_STAFF_ROLES.includes(updates.role) &&
        Array.isArray(company?.enabledRoles) &&
        !company.enabledRoles.includes(updates.role)
      ) {
        return res.status(403).json({
          success: false,
          message: `Role '${updates.role}' is not enabled for your company. Contact Super Admin.`,
          code: "ROLE_DISABLED",
        });
      }
      if (Array.isArray(updates.permissions) && company) {
        updates.permissions = filterPermissionsByCompanyModules(updates.permissions, company);
      }
    }

    if (
      existingUser?.role === "COMPANY_ADMIN" &&
      req.user.role !== "SUPER_ADMIN"
    ) {
      if (updates.role && updates.role !== "COMPANY_ADMIN") {
        return res.status(400).json({
          success: false,
          message: "Company Owner (COMPANY_ADMIN) role cannot be demoted.",
        });
      }
      if (updates.isActive === false) {
        return res.status(400).json({
          success: false,
          message: "Company Owner account cannot be deactivated.",
        });
      }
    }

    const user = await User.findOneAndUpdate(
      query,
      updates,
      { returnDocument: "after", runValidators: true }
    )
      .populate("companyId", "name plan status")
      .populate("branchIds", "name branchCode")
      .select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    if (avatar !== undefined && existingUser?.avatar?.url) {
      deleteUploadedFileIfChanged(existingUser.avatar.url, avatar?.url);
    }

    await logAudit({
      user: req.user,
      action: "UPDATE_USER",
      module: "USER",
      details: { targetUserId: user._id, updates },
      req,
    });

    res.status(200).json({
      success: true,
      message: "User updated successfully.",
      user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete/Deactivate staff user
// @route   DELETE /api/v1/users/:id
// @access  Private (COMPANY_ADMIN or Super Admin)
exports.deleteUser = async (req, res, next) => {
  try {
    const query =
      req.user.role === "SUPER_ADMIN"
        ? { _id: req.params.id }
        : { _id: req.params.id, companyId: req.companyId };

    const user = await User.findOne(query);

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot deactivate your own account.",
      });
    }

    user.isActive = !user.isActive; // Toggle active/deactive
    await user.save();

    await logAudit({
      user: req.user,
      action: user.isActive ? "ACTIVATE_USER" : "DEACTIVATE_USER",
      module: "USER",
      details: { targetUserId: user._id, email: user.email, isActive: user.isActive },
      req,
    });

    res.status(200).json({
      success: true,
      message: `User ${user.fullName} is now ${user.isActive ? "active" : "deactivated"}.`,
      user,
    });
  } catch (error) {
    next(error);
  }
};
