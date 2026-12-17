"use client";

import { useSelector } from "react-redux";
import { selectUser } from "@/redux/features/userSlice";
import { hasCompanyModule } from "@/lib/admin-permissions";

/**
 * Hook to inspect which feature modules are activated for the current user's transport company.
 * Supports both granular 40-module IDs (e.g. PAYROLL_HR, BILLING_RECEIPTS) and legacy broad IDs.
 */
export function useCompanyModules() {
  const user = useSelector(selectUser);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const enabledModules = user?.companyId?.enabledModules || [];

  const hasModule = (moduleKey) => {
    if (isSuperAdmin) return true;
    if (!user?.companyId || !Array.isArray(user.companyId.enabledModules)) return true;
    return hasCompanyModule(enabledModules, moduleKey);
  };

  return {
    isSuperAdmin,
    enabledModules,
    hasModule,

    // Operations
    hasBooking: hasModule("BOOKING"),
    hasLR: hasModule("LR"),
    hasQuotation: hasModule("QUOTATION"),
    hasTrips: hasModule("TRIPS"),
    hasEwayBill: hasModule("EWAY_BILL"),
    hasDetention: hasModule("DETENTION"),
    hasDelivery: hasModule("DELIVERY"),
    hasGPS: hasModule("GPS"),

    // Fleet
    hasFleet:
      hasModule("FLEET") ||
      hasModule("FLEET_COMPLIANCE") ||
      hasModule("FLEET_DRIVERS"),
    hasFuel: hasModule("FUEL"),
    hasMaintenance: hasModule("MAINTENANCE"),
    hasTires: hasModule("TIRES"),
    hasInventory: hasModule("INVENTORY"),
    hasPayrollHR: hasModule("PAYROLL_HR") || hasModule("PAYROLL"),
    hasLabour: hasModule("LABOUR"),
    hasPayrollDriver: hasModule("PAYROLL_DRIVER") || hasModule("PAYROLL"),
    hasPayroll:
      hasModule("PAYROLL") ||
      hasModule("PAYROLL_HR") ||
      hasModule("PAYROLL_DRIVER"),

    // Finance & Accounts
    hasBilling:
      hasModule("BILLING") ||
      hasModule("BILLING_RECEIPTS") ||
      hasModule("BILLING_LEDGERS") ||
      hasModule("BILLING_SETTLEMENTS"),
    hasCreditDebitNotes: hasModule("CREDIT_DEBIT_NOTES"),
    hasExpenses:
      hasModule("EXPENSES") ||
      hasModule("EXPENSES_TRIP") ||
      hasModule("EXPENSES_LOANS"),
    hasCashbook: hasModule("CASHBOOK"),
    hasFastag: hasModule("FASTAG"),
    hasReports:
      hasModule("REPORTS") ||
      hasModule("REPORTS_GSTR1") ||
      hasModule("REPORTS_TDS") ||
      hasModule("REPORTS_AGING") ||
      hasModule("REPORTS_PNL") ||
      hasModule("REPORTS_BROKER"),

    // Portals
    hasAccountantPortal: hasModule("ACCOUNTANT_PORTAL"),
    hasDriverPortal: hasModule("DRIVER_PORTAL"),
    hasClientPortal: hasModule("CLIENT_PORTAL"),
    hasVendorPortal:
      hasModule("VENDOR_PORTAL") ||
      hasModule("MASTERS_BROKERS") ||
      hasModule("MARKET_CHALLAN"),
  };
}
