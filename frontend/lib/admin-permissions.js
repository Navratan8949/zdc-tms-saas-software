// TMS SaaS Roles & Granular Per-Page Permissions Configuration

export const TMS_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
  "INVENTORY_MANAGER",
  "HR_MANAGER",
  "DRIVER",
  "CUSTOMER",
  "VENDOR",
];

export const ADMIN_ROLES = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
  "INVENTORY_MANAGER",
  "HR_MANAGER",
  "admin", // legacy support
];

// Every single sidebar page has its own independent permission
export const TMS_MODULE_PERMISSIONS = [
  // Transport Masters
  {
    id: "masters_parties",
    label: "Parties (Shippers & Receivers)",
    desc: "Consignor/consignee master, GSTINs & billing addresses",
    path: "/admin/masters/parties",
    group: "Transport Masters",
  },
  {
    id: "masters_commodities",
    label: "Commodity & Goods",
    desc: "HSN codes, freight categories & packaging types",
    path: "/admin/masters/commodities",
    group: "Transport Masters",
  },
  {
    id: "masters_routes",
    label: "Routes & Transport Lanes",
    desc: "Origin-destination corridors, distances & transit days",
    path: "/admin/masters/routes",
    group: "Transport Masters",
  },
  {
    id: "masters_brokers",
    label: "Brokers & Fleet Suppliers",
    desc: "Market truck brokers, commission terms & supplier KYC",
    path: "/admin/masters/brokers",
    group: "Transport Masters",
  },
  {
    id: "masters_contracts",
    label: "Rate Contracts & Matrix",
    desc: "Client-specific freight rate matrices & lane SLAs",
    path: "/admin/masters/contracts",
    group: "Transport Masters",
  },

  // Organization & HR
  {
    id: "branches",
    label: "Branches & Hubs",
    desc: "Branch offices, city codes, and local GSTINs",
    path: "/admin/branches",
    group: "Organization & HR",
  },
  {
    id: "staff",
    label: "Staff & Operators",
    desc: "Operator credentials, role delegation & permission toggles",
    path: "/admin/users",
    group: "Organization & HR",
  },
  {
    id: "hr",
    label: "Staff Attendance & HR",
    desc: "Office attendance, leave approvals & staff HR register",
    path: "/admin/hr",
    group: "Organization & HR",
  },
  {
    id: "labour",
    label: "Labour & Hamal (No Login)",
    desc: "Hamal, loaders, godown workers, daily haziri & wage payouts",
    path: "/admin/labour",
    group: "Organization & HR",
  },

  // Core Operations
  {
    id: "bookings",
    label: "Bookings",
    desc: "FTL/PTL booking orders & freight dynamic pricing",
    path: "/admin/bookings",
    group: "Operations",
  },
  {
    id: "quotations",
    label: "Quotations & Tenders",
    desc: "Freight proposals, corridor bidding & quote conversion",
    path: "/admin/quotations",
    group: "Operations",
  },
  {
    id: "lrs",
    label: "LR / Bilty",
    desc: "Branch-wise sequential bilty & 4-copy printable layout",
    path: "/admin/lrs",
    group: "Operations",
  },

  // Trips & Dispatch
  {
    id: "trips_dispatches",
    label: "Trip Sheets & Dispatches",
    desc: "Loading manifests, vehicle dispatches & route milestones",
    path: "/admin/trips/dispatches",
    group: "Trips & Dispatch",
  },
  {
    id: "trips_radar",
    label: "Live Highway Radar & GPS",
    desc: "Live truck telemetry map & in-transit geofence tracking",
    path: "/admin/trips/radar",
    group: "Trips & Dispatch",
  },
  {
    id: "trips_fastag",
    label: "FASTag Toll Radar",
    desc: "Automated NHAI toll deductions & tag balance sync",
    path: "/admin/trips/fastag",
    group: "Trips & Dispatch",
  },
  {
    id: "trips_claims",
    label: "e-PODs & Claims Center",
    desc: "Digital Proof of Delivery & shortage/damage claims",
    path: "/admin/trips/claims",
    group: "Trips & Dispatch",
  },
  {
    id: "trips_market",
    label: "Market Truck Challans",
    desc: "Attached/hired vehicle challans & advance memos",
    path: "/admin/trips/market",
    group: "Trips & Dispatch",
  },
  {
    id: "eway_bill",
    label: "E-Way Bill & GST E-Invoice",
    desc: "E-Way Bill expiry countdown, Part-B vehicle updates & B2B IRN/QR",
    path: "/admin/trips/eway-bills",
    group: "Trips & Dispatch",
  },
  {
    id: "detention",
    label: "Detention & Halting Tracker",
    desc: "Loading/unloading truck halting hours, per-day demurrage & billing",
    path: "/admin/trips/detention",
    group: "Trips & Dispatch",
  },

  // Fleet & Vehicles
  {
    id: "fleet_vehicles",
    label: "Fleet Trucks (360°)",
    desc: "Owned/attached truck registry & vehicle specifications",
    path: "/admin/fleet/vehicles",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_compliance",
    label: "Compliance Radar",
    desc: "Fitness, permit, insurance & PUC expiry tracking",
    path: "/admin/fleet/compliance",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_drivers",
    label: "Commercial Drivers",
    desc: "Driver profiles, DL validation & trip assignments",
    path: "/admin/fleet/drivers",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_payroll",
    label: "Driver Salary & Payroll",
    desc: "Driver monthly salaries, bhatta & trip allowances",
    path: "/admin/fleet/payroll",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_fuel",
    label: "Fuel & Mileage Logs",
    desc: "Diesel fill entries, KM/L mileage & pump vouchers",
    path: "/admin/fleet/fuel",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_maintenance",
    label: "Preventive Maintenance",
    desc: "Service schedules, breakdown logs & job cards",
    path: "/admin/fleet/maintenance",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_tires",
    label: "Tire Lifecycle (360°)",
    desc: "Truck axle layout, tire serials & rotation logs",
    path: "/admin/fleet/tires",
    group: "Fleet & Vehicles",
  },
  {
    id: "fleet_inventory",
    label: "Workshop Inventory",
    desc: "Spare parts SKU stock, GRN & workshop issue",
    path: "/admin/fleet/inventory",
    group: "Fleet & Vehicles",
  },

  // Invoices & Billing
  {
    id: "accounts_invoices",
    label: "Freight Invoices",
    desc: "Customer GST tax invoices (RCM / Forward charge)",
    path: "/admin/accounts/invoices",
    group: "Invoices & Billing",
  },
  {
    id: "accounts_receipts",
    label: "Money Receipts & TDS",
    desc: "Payment collections, bank receipts & TDS deductions",
    path: "/admin/accounts/receipts",
    group: "Invoices & Billing",
  },
  {
    id: "accounts_ledgers",
    label: "Customer Ledgers",
    desc: "Party-wise receivable statements & outstanding balances",
    path: "/admin/accounts/ledgers",
    group: "Invoices & Billing",
  },
  {
    id: "accounts_settlements",
    label: "Trip Sheet Settlements",
    desc: "Market truck & broker balance settlements",
    path: "/admin/accounts/settlements",
    group: "Invoices & Billing",
  },
  {
    id: "credit_debit_notes",
    label: "Credit & Debit Notes (GST)",
    desc: "Weight/rate corrections, short-delivery claims & GSTR-1 adjustments",
    path: "/admin/accounts/notes",
    group: "Invoices & Billing",
  },

  // Expenses & Petty Cash
  {
    id: "expenses_office",
    label: "Office & Branch Expenses",
    desc: "Branch petty cash vouchers, rent, staff & office bills",
    path: "/admin/expenses/office",
    group: "Expenses & Petty Cash",
  },
  {
    id: "expenses_trip",
    label: "Direct Trip Expenses",
    desc: "Driver highway cash, toll, loading/unloading & trip expenses",
    path: "/admin/expenses/trip",
    group: "Expenses & Petty Cash",
  },
  {
    id: "expenses_loans",
    label: "Loans & EMIs",
    desc: "Commercial vehicle loans, EMI schedule & bank repayment alerts",
    path: "/admin/expenses/loans",
    group: "Expenses & Petty Cash",
  },
  {
    id: "cashbook",
    label: "Branch Daily Cashbook (Galla)",
    desc: "Daily opening cash, cash receipts, payouts & closing cash-in-hand",
    path: "/admin/expenses/cashbook",
    group: "Expenses & Petty Cash",
  },

  // Financial & Tax Reports
  {
    id: "reports_gstr1",
    label: "GSTR-1 Tax Register",
    desc: "Monthly GST outward freight sales register",
    path: "/admin/reports/gstr1",
    group: "Reports",
  },
  {
    id: "reports_tds",
    label: "Section 194C TDS Register",
    desc: "TDS deduction & compliance register",
    path: "/admin/reports/tds",
    group: "Reports",
  },
  {
    id: "reports_aging",
    label: "Debtor Aging & Dues",
    desc: "Customer overdue aging buckets (30/60/90+ days)",
    path: "/admin/reports/aging",
    group: "Reports",
  },
  {
    id: "reports_pnl",
    label: "Vehicle 360° P&L",
    desc: "Truck-wise freight revenue vs fuel, toll & maintenance P&L",
    path: "/admin/reports/pnl",
    group: "Reports",
  },
  {
    id: "reports_broker",
    label: "Broker & Vendor Ledger",
    desc: "Supplier payable statements & trip settlement history",
    path: "/admin/reports/broker",
    group: "Reports",
  },

  // Workspace Settings
  {
    id: "subscription",
    label: "Plan & Quotas",
    desc: "SaaS subscription plan, quotas & GST billing invoices",
    path: "/admin/subscription",
    group: "Workspace",
  },
  {
    id: "settings",
    label: "Company Settings",
    desc: "Transporter branding, company logo, GSTIN & LR terms",
    path: "/admin/profile",
    group: "Workspace",
  },
];

export const PERMISSION_TO_COMPANY_MODULE = {
  masters_parties: "MASTERS_PARTIES",
  masters_commodities: "MASTERS_COMMODITIES",
  masters_routes: "MASTERS_ROUTES",
  masters_brokers: "MASTERS_BROKERS",
  masters_contracts: "MASTERS_CONTRACTS",
  branches: "BRANCHES",
  staff: "STAFF",
  hr: "PAYROLL_HR",
  bookings: "BOOKING",
  quotations: "QUOTATION",
  lrs: "LR",
  trips_dispatches: "TRIPS",
  trips_radar: "GPS",
  trips_fastag: "FASTAG",
  trips_claims: "DELIVERY",
  trips_market: "MARKET_CHALLAN",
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
  expenses_office: "EXPENSES",
  expenses_trip: "EXPENSES_TRIP",
  expenses_loans: "EXPENSES_LOANS",
  reports_gstr1: "REPORTS_GSTR1",
  reports_tds: "REPORTS_TDS",
  reports_aging: "REPORTS_AGING",
  reports_pnl: "REPORTS_PNL",
  reports_broker: "REPORTS_BROKER",
  // Legacy permission keys
  trips: "TRIPS",
  fleet: "FLEET",
  invoices: "BILLING",
  expenses: "EXPENSES",
  reports: "REPORTS",
};

const ALL_GRANULAR_PERMISSIONS = TMS_MODULE_PERMISSIONS.map((m) => m.id);

export const DEFAULT_ROLE_PERMISSIONS = {
  BOOKING_OPERATOR: [
    "bookings",
    "lrs",
    "eway_bill",
    "detention",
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
    "eway_bill",
    "detention",
    "fleet_vehicles",
    "fleet_drivers",
    "expenses_trip",
  ],
  ACCOUNTANT: [
    "accounts_invoices",
    "accounts_receipts",
    "accounts_ledgers",
    "accounts_settlements",
    "credit_debit_notes",
    "cashbook",
    "credit_debit_notes",
    "cashbook",
    "eway_bill",
    "detention",
    "expenses_office",
    "expenses_trip",
    "expenses_loans",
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
  HR_MANAGER: ["staff", "hr", "labour", "fleet_drivers", "fleet_payroll"],
  BRANCH_MANAGER: ALL_GRANULAR_PERMISSIONS.filter(
    (id) => id !== "subscription" && id !== "settings",
  ),
  COMPANY_ADMIN: ALL_GRANULAR_PERMISSIONS,
  SUPER_ADMIN: [...ALL_GRANULAR_PERMISSIONS, "tenants"],
};

export const isAdminRole = (role) => {
  return ADMIN_ROLES.includes(role);
};

export const PATH_TO_COMPANY_MODULE = {
  "/admin/masters/parties": "MASTERS_PARTIES",
  "/admin/masters/commodities": "MASTERS_COMMODITIES",
  "/admin/masters/routes": "MASTERS_ROUTES",
  "/admin/masters/brokers": "MASTERS_BROKERS",
  "/admin/masters/contracts": "MASTERS_CONTRACTS",
  "/admin/branches": "BRANCHES",
  "/admin/users": "STAFF",
  "/admin/hr": "PAYROLL_HR",
  "/admin/labour": "LABOUR",
  "/admin/bookings": "BOOKING",
  "/admin/quotations": "QUOTATION",
  "/admin/lrs": "LR",
  "/admin/trips/dispatches": "TRIPS",
  "/admin/trips/radar": "GPS",
  "/admin/trips/fastag": "FASTAG",
  "/admin/trips/claims": "DELIVERY",
  "/admin/trips/market": "MARKET_CHALLAN",
  "/admin/trips/eway-bills": "EWAY_BILL",
  "/admin/trips/detention": "DETENTION",
  "/admin/fleet/vehicles": "FLEET",
  "/admin/fleet/compliance": "FLEET_COMPLIANCE",
  "/admin/fleet/drivers": "FLEET_DRIVERS",
  "/admin/fleet/payroll": "PAYROLL_DRIVER",
  "/admin/fleet/fuel": "FUEL",
  "/admin/fleet/maintenance": "MAINTENANCE",
  "/admin/fleet/tires": "TIRES",
  "/admin/fleet/inventory": "INVENTORY",
  "/admin/accounts/invoices": "BILLING",
  "/admin/accounts/receipts": "BILLING_RECEIPTS",
  "/admin/accounts/ledgers": "BILLING_LEDGERS",
  "/admin/accounts/settlements": "BILLING_SETTLEMENTS",
  "/admin/accounts/notes": "CREDIT_DEBIT_NOTES",
  "/admin/expenses/cashbook": "CASHBOOK",
  "/admin/accounts/notes": "CREDIT_DEBIT_NOTES",
  "/admin/expenses/cashbook": "CASHBOOK",
  "/admin/expenses/office": "EXPENSES",
  "/admin/expenses/trip": "EXPENSES_TRIP",
  "/admin/expenses/loans": "EXPENSES_LOANS",
  "/admin/reports/gstr1": "REPORTS_GSTR1",
  "/admin/reports/tds": "REPORTS_TDS",
  "/admin/reports/aging": "REPORTS_AGING",
  "/admin/reports/pnl": "REPORTS_PNL",
  "/admin/reports/broker": "REPORTS_BROKER",
};

const LEGACY_MODULE_FALLBACK = {
  MASTERS_PARTIES: () => true,
  MASTERS_COMMODITIES: () => true,
  MASTERS_ROUTES: () => true,
  BRANCHES: () => true,
  STAFF: () => true,
  MASTERS_BROKERS: (mods) => mods.includes("VENDOR_PORTAL"),
  MASTERS_CONTRACTS: (mods) => mods.includes("QUOTATION"),
  PAYROLL_HR: (mods) => mods.includes("PAYROLL"),
  MARKET_CHALLAN: (mods) => mods.includes("VENDOR_PORTAL"),
  FLEET_COMPLIANCE: (mods) => mods.includes("FLEET"),
  FLEET_DRIVERS: (mods) => mods.includes("FLEET"),
  PAYROLL_DRIVER: (mods) => mods.includes("PAYROLL"),
  BILLING_RECEIPTS: (mods) => mods.includes("BILLING"),
  BILLING_LEDGERS: (mods) => mods.includes("BILLING"),
  BILLING_SETTLEMENTS: (mods) => mods.includes("VENDOR_PORTAL"),
  EXPENSES_TRIP: (mods) => mods.includes("TRIPS"),
  EXPENSES_LOANS: (mods) => mods.includes("EXPENSES") || mods.includes("FLEET"),
  REPORTS_GSTR1: (mods) => mods.includes("REPORTS"),
  REPORTS_TDS: (mods) => mods.includes("REPORTS"),
  REPORTS_AGING: (mods) => mods.includes("REPORTS"),
  REPORTS_PNL: (mods) => mods.includes("FLEET"),
  REPORTS_BROKER: (mods) => mods.includes("VENDOR_PORTAL"),
};

export function hasCompanyModule(enabledModules, reqModule) {
  if (!reqModule) return true;
  if (!Array.isArray(enabledModules)) return false;
  if (enabledModules.includes(reqModule)) return true;

  // Backward compatibility for legacy companies with <= 20 broad module IDs
  const isLegacyCompany =
    enabledModules.length <= 20 && !enabledModules.includes("MASTERS_PARTIES");
  if (isLegacyCompany && LEGACY_MODULE_FALLBACK[reqModule]) {
    return LEGACY_MODULE_FALLBACK[reqModule](enabledModules);
  }
  return false;
}

const ROUTE_TO_PERMISSION = [
  {
    prefix: "/admin/masters/parties",
    perm: "masters_parties",
    legacy: "masters",
    group: "masters_",
  },
  {
    prefix: "/admin/masters/commodities",
    perm: "masters_commodities",
    legacy: "masters",
    group: "masters_",
  },
  {
    prefix: "/admin/masters/routes",
    perm: "masters_routes",
    legacy: "masters",
    group: "masters_",
  },
  {
    prefix: "/admin/masters/brokers",
    perm: "masters_brokers",
    legacy: "masters",
    group: "masters_",
  },
  {
    prefix: "/admin/masters/contracts",
    perm: "masters_contracts",
    legacy: "masters",
    group: "masters_",
  },
  { prefix: "/admin/branches", perm: "branches" },
  { prefix: "/admin/users", perm: "staff" },
  { prefix: "/admin/hr", perm: "hr", legacy: "staff", group: "hr" },
  { prefix: "/admin/labour", perm: "labour", legacy: "hr", group: "hr" },
  { prefix: "/admin/bookings", perm: "bookings" },
  {
    prefix: "/admin/quotations",
    perm: "quotations",
    legacy: "bookings",
    group: "quotations",
  },
  { prefix: "/admin/lrs", perm: "lrs" },
  {
    prefix: "/admin/trips/dispatches",
    perm: "trips_dispatches",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/radar",
    perm: "trips_radar",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/fastag",
    perm: "trips_fastag",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/claims",
    perm: "trips_claims",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/market",
    perm: "trips_market",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/eway-bills",
    perm: "eway_bill",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/trips/detention",
    perm: "detention",
    legacy: "trips",
    group: "trips_",
  },
  {
    prefix: "/admin/fleet/vehicles",
    perm: "fleet_vehicles",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/fleet/compliance",
    perm: "fleet_compliance",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/fleet/drivers",
    perm: "fleet_drivers",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/fleet/payroll",
    perm: "fleet_payroll",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/fleet/fuel",
    perm: "fleet_fuel",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/maintenance",
    perm: "fleet_maintenance",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/drivers",
    perm: "fleet_drivers",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/compliance",
    perm: "fleet_compliance",
    legacy: "fleet",
    group: "fleet_",
  },
  {
    prefix: "/admin/accounts/invoices",
    perm: "accounts_invoices",
    legacy: "invoices",
    group: "accounts_",
  },
  {
    prefix: "/admin/accounts/receipts",
    perm: "accounts_receipts",
    legacy: "invoices",
    group: "accounts_",
  },
  {
    prefix: "/admin/accounts/ledgers",
    perm: "accounts_ledgers",
    legacy: "invoices",
    group: "accounts_",
  },
  {
    prefix: "/admin/accounts/settlements",
    perm: "accounts_settlements",
    legacy: "invoices",
    group: "accounts_",
  },
  {
    prefix: "/admin/accounts/notes",
    perm: "credit_debit_notes",
    legacy: "invoices",
    group: "accounts_",
  },
  {
    prefix: "/admin/expenses/office",
    perm: "expenses_office",
    legacy: "expenses",
    group: "expenses_",
  },
  {
    prefix: "/admin/expenses/trip",
    perm: "expenses_trip",
    legacy: "expenses",
    group: "expenses_",
  },
  {
    prefix: "/admin/expenses/loans",
    perm: "expenses_loans",
    legacy: "expenses",
    group: "expenses_",
  },
  {
    prefix: "/admin/expenses/cashbook",
    perm: "cashbook",
    legacy: "expenses",
    group: "expenses_",
  },
  {
    prefix: "/admin/reports/gstr1",
    perm: "reports_gstr1",
    legacy: "reports",
    group: "reports_",
  },
  {
    prefix: "/admin/reports/tds",
    perm: "reports_tds",
    legacy: "reports",
    group: "reports_",
  },
  {
    prefix: "/admin/reports/aging",
    perm: "reports_aging",
    legacy: "reports",
    group: "reports_",
  },
  {
    prefix: "/admin/reports/pnl",
    perm: "reports_pnl",
    legacy: "reports",
    group: "reports_",
  },
  {
    prefix: "/admin/reports/broker",
    perm: "reports_broker",
    legacy: "reports",
    group: "reports_",
  },
  {
    prefix: "/admin/subscription",
    perm: "subscription",
    legacy: "settings",
    group: "subscription",
  },
  { prefix: "/admin/profile", perm: "settings" },
];

function hasGranularPermission(userPerms, perm, legacy, groupPrefix) {
  if (userPerms.includes(perm)) return true;
  if (legacy && userPerms.includes(legacy)) {
    const usesGranularInGroup = groupPrefix
      ? userPerms.some((p) => p.startsWith(groupPrefix))
      : false;
    if (!usesGranularInGroup) return true;
  }
  return false;
}

export const canAccessAdminPath = (arg1, arg2) => {
  const pathname = typeof arg1 === "string" ? arg1 : arg2;
  const user = typeof arg1 === "string" ? arg2 : arg1;
  if (
    !pathname ||
    typeof pathname !== "string" ||
    !user ||
    !isAdminRole(user.role)
  ) {
    return false;
  }

  // Platform Super Admin has unrestricted access to everything
  if (user.role === "SUPER_ADMIN") return true;

  // Super-Admin only paths are strictly blocked for tenant staff
  if (
    pathname.startsWith("/super-admin") ||
    pathname.startsWith("/admin/tenants")
  ) {
    return false;
  }

  // Check Company-level module gating (Modular Feature Control)
  const enabledModules = user.companyId?.enabledModules;
  if (user.companyId && Array.isArray(enabledModules)) {
    for (const [routePrefix, reqModule] of Object.entries(
      PATH_TO_COMPANY_MODULE,
    )) {
      if (
        pathname === routePrefix ||
        pathname.startsWith(routePrefix + "/") ||
        pathname.startsWith(routePrefix + "?")
      ) {
        if (!hasCompanyModule(enabledModules, reqModule)) {
          return false; // Module/page is disabled for this company
        }
      }
    }
  }

  // Tenant / Company Admin has full access to all company features that are enabled
  if (user.role === "COMPANY_ADMIN") {
    return true;
  }

  // Dashboard is accessible to all permitted staff users
  if (pathname === "/admin" || pathname === "/admin/") {
    return true;
  }

  // Resolve user permissions (custom array or fallback to role defaults)
  const userPerms =
    Array.isArray(user.permissions) && user.permissions.length > 0
      ? user.permissions
      : DEFAULT_ROLE_PERMISSIONS[user.role] || [];

  // Exact granular route match
  for (const rule of ROUTE_TO_PERMISSION) {
    if (
      pathname === rule.prefix ||
      pathname.startsWith(rule.prefix + "/") ||
      pathname.startsWith(rule.prefix + "?")
    ) {
      return hasGranularPermission(
        userPerms,
        rule.perm,
        rule.legacy,
        rule.group,
      );
    }
  }

  // Parent group routes (allow parent nav item if user has any child permission in that group)
  if (pathname === "/admin/masters") {
    return (
      userPerms.includes("masters") ||
      userPerms.some((p) => p.startsWith("masters_"))
    );
  }
  if (pathname === "/admin/trips") {
    return (
      userPerms.includes("trips") ||
      userPerms.some((p) => p.startsWith("trips_"))
    );
  }
  if (pathname === "/admin/fleet") {
    return (
      userPerms.includes("fleet") ||
      userPerms.some((p) => p.startsWith("fleet_"))
    );
  }
  if (pathname === "/admin/accounts") {
    return (
      userPerms.includes("invoices") ||
      userPerms.some((p) => p.startsWith("accounts_"))
    );
  }
  if (pathname === "/admin/expenses") {
    return (
      userPerms.includes("expenses") ||
      userPerms.some((p) => p.startsWith("expenses_"))
    );
  }
  if (pathname === "/admin/reports") {
    return (
      userPerms.includes("reports") ||
      userPerms.some((p) => p.startsWith("reports_"))
    );
  }

  return false;
};

export const getFirstAllowedAdminPath = (user) => {
  if (!user || !isAdminRole(user.role)) return "/login";
  return "/admin";
};

export const checkPermission = (userRole) => {
  return isAdminRole(userRole);
};

export const canAccessAdminModule = (userRole) => {
  return isAdminRole(userRole);
};
