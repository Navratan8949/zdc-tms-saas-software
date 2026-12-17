// Granular Per-Page & Portal SaaS Module Catalog (39 Modules)
// Covers every individual sidebar page + external portals

const ALL_TMS_MODULES = [
  // Transport Masters
  "MASTERS_PARTIES",
  "MASTERS_COMMODITIES",
  "MASTERS_ROUTES",
  "MASTERS_BROKERS",
  "MASTERS_CONTRACTS",

  // Organization & HR
  "BRANCHES",
  "STAFF",
  "PAYROLL_HR",
  "LABOUR",

  // Operations & Booking
  "BOOKING",
  "QUOTATION",
  "LR",

  // Trips & Dispatch
  "TRIPS",
  "EWAY_BILL",
  "DETENTION",
  "GPS",
  "FASTAG",
  "DELIVERY",
  "MARKET_CHALLAN",

  // Fleet & Maintenance
  "FLEET",
  "FLEET_COMPLIANCE",
  "FLEET_DRIVERS",
  "PAYROLL_DRIVER",
  "FUEL",
  "MAINTENANCE",
  "TIRES",
  "INVENTORY",

  // Finance & Billing
  "BILLING",
  "BILLING_RECEIPTS",
  "BILLING_LEDGERS",
  "BILLING_SETTLEMENTS",
  "CREDIT_DEBIT_NOTES",
  "EXPENSES",
  "EXPENSES_TRIP",
  "EXPENSES_LOANS",
  "CASHBOOK",

  // Financial & Tax Reports
  "REPORTS_GSTR1",
  "REPORTS_TDS",
  "REPORTS_AGING",
  "REPORTS_PNL",
  "REPORTS_BROKER",

  // Portals & Self-Service
  "ACCOUNTANT_PORTAL",
  "DRIVER_PORTAL",
  "CLIENT_PORTAL",
  "VENDOR_PORTAL",
];

const DEFAULT_PLAN_MODULES = {
  TRIAL: ALL_TMS_MODULES,
  "3_MONTHS": ALL_TMS_MODULES,
  "6_MONTHS": ALL_TMS_MODULES,
  "12_MONTHS": ALL_TMS_MODULES,
  // Legacy fallback compatibility
  BASIC: [
    "MASTERS_PARTIES",
    "MASTERS_COMMODITIES",
    "MASTERS_ROUTES",
    "BRANCHES",
    "STAFF",
    "BOOKING",
    "LR",
    "TRIPS",
    "DELIVERY",
    "FLEET",
    "FLEET_COMPLIANCE",
    "FLEET_DRIVERS",
    "BILLING",
    "BILLING_RECEIPTS",
    "BILLING_LEDGERS",
    "EXPENSES",
    "EXPENSES_TRIP",
  ],
  PROFESSIONAL: ALL_TMS_MODULES,
  ENTERPRISE: ALL_TMS_MODULES,
};

const PLAN_DURATION_DAYS = {
  TRIAL: 14,
  "3_MONTHS": 90,
  "6_MONTHS": 180,
  "12_MONTHS": 365,
  BASIC: 30,
  PROFESSIONAL: 30,
  ENTERPRISE: 30,
};

const STANDARD_DURATION_PLANS = [
  {
    planId: "TRIAL",
    name: "14-Day Free Trial",
    description: "14-day full access trial with custom permission control.",
    pricePerMonth: 0,
    billingCycle: "TRIAL",
    durationDays: 14,
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
    enabledModules: ALL_TMS_MODULES,
    features: [
      "14 Days Free Access",
      "All 39 Modules Included",
      "Up to 20 Branches • 100 Users • 200 Trucks",
      "1-Click Sample Demo Data",
    ],
    isPopular: false,
    isActive: true,
  },
  {
    planId: "3_MONTHS",
    name: "3 Months Plan",
    description: "Quarterly subscription — pay for 3 months, use your assigned modules.",
    pricePerMonth: 8999,
    billingCycle: "QUARTERLY",
    durationDays: 90,
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
    enabledModules: ALL_TMS_MODULES,
    features: [
      "90 Days Full Validity",
      "Client-Specific Assigned Modules (Up to 39)",
      "Up to 20 Branches • 100 Users • 200 Trucks",
      "GST Tax Invoice + Priority Support",
    ],
    isPopular: false,
    isActive: true,
  },
  {
    planId: "6_MONTHS",
    name: "6 Months Plan",
    description: "Half-yearly subscription — best balance of flexibility & savings.",
    pricePerMonth: 15999,
    billingCycle: "HALF_YEARLY",
    durationDays: 180,
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
    enabledModules: ALL_TMS_MODULES,
    features: [
      "180 Days Full Validity",
      "Client-Specific Assigned Modules (Up to 39)",
      "Up to 20 Branches • 100 Users • 200 Trucks",
      "Save ₹2,000 vs Quarterly • Priority Support",
    ],
    isPopular: true,
    isActive: true,
  },
  {
    planId: "12_MONTHS",
    name: "12 Months (1 Year) Plan",
    description: "Annual subscription — maximum savings for growing transport networks.",
    pricePerMonth: 28999,
    billingCycle: "YEARLY",
    durationDays: 365,
    limits: { maxBranches: 20, maxUsers: 100, maxVehicles: 200 },
    enabledModules: ALL_TMS_MODULES,
    features: [
      "365 Days (1 Year) Full Validity",
      "Client-Specific Assigned Modules (Up to 39)",
      "Up to 20 Branches • 100 Users • 200 Trucks",
      "Best Value (Save ₹7,000/yr) • Dedicated Support",
    ],
    isPopular: false,
    isActive: true,
  },
];

async function syncDurationPlans(PlanModel) {
  // Remove old tier-based plans (BASIC, PROFESSIONAL, ENTERPRISE) so 3/6/12-month plans are clean
  await PlanModel.deleteMany({ planId: { $in: ["BASIC", "PROFESSIONAL", "ENTERPRISE"] } });

  for (const seed of STANDARD_DURATION_PLANS) {
    const existing = await PlanModel.findOne({ planId: seed.planId });
    if (!existing) {
      await PlanModel.create(seed);
    } else {
      let dirty = false;
      if (!existing.durationDays) {
        existing.durationDays = seed.durationDays;
        dirty = true;
      }
      if (!Array.isArray(existing.enabledModules) || existing.enabledModules.length < ALL_TMS_MODULES.length) {
        existing.enabledModules = ALL_TMS_MODULES;
        dirty = true;
      }
      if (dirty) await existing.save();
    }
  }

  return PlanModel.find({ isActive: true }).sort({ durationDays: 1, pricePerMonth: 1 });
}

const ALL_STAFF_ROLES = [
  "BRANCH_MANAGER",
  "BOOKING_OPERATOR",
  "DISPATCHER",
  "ACCOUNTANT",
  "FLEET_MANAGER",
  "INVENTORY_MANAGER",
  "HR_MANAGER",
  "DRIVER",
];

module.exports = {
  ALL_TMS_MODULES,
  ALL_STAFF_ROLES,
  DEFAULT_PLAN_MODULES,
  PLAN_DURATION_DAYS,
  STANDARD_DURATION_PLANS,
  syncDurationPlans,
};

