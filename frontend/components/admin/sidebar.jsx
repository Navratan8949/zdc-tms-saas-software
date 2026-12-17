"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  MapPin,
  Users,
  Package,
  FileText,
  Truck,
  Car,
  Receipt,
  Settings,
  ShieldCheck,
  LogOut,
  Database,
  Fuel,
  Wrench,
  UserCheck,
  WalletCards,
  ChevronDown,
  BarChart3,
  Disc,
  Boxes,
  FileSpreadsheet,
  Radio,
  Route,
  Landmark,
  PanelLeftClose,
  PanelLeftOpen,
  HardHat,
  QrCode,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { selectUser, clearUser } from "@/redux/features/userSlice";
import { canAccessAdminPath, hasCompanyModule } from "@/lib/admin-permissions";
import { formatPlanLabel } from "@/lib/tms-modules";
import { useSelector as reduxUseSelector, useDispatch } from "react-redux";
import { toast } from "sonner";
import api from "@/service/api";

export const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  {
    href: "/admin/masters",
    label: "Transport Masters",
    icon: Database,
    children: [
      { href: "/admin/masters/parties", label: "Parties (Shippers & Receivers)", icon: Users, module: "MASTERS_PARTIES" },
      { href: "/admin/masters/commodities", label: "Commodity & Goods", icon: Package, module: "MASTERS_COMMODITIES" },
      { href: "/admin/masters/routes", label: "Routes & Transport Lanes", icon: Route, module: "MASTERS_ROUTES" },
      { href: "/admin/masters/brokers", label: "Brokers & Fleet Suppliers", icon: Truck, module: "MASTERS_BROKERS" },
      { href: "/admin/masters/contracts", label: "Rate Contracts & Matrix", icon: FileSpreadsheet, module: "MASTERS_CONTRACTS" },
    ],
  },
  { href: "/admin/branches", label: "Branches & Hubs", icon: MapPin, module: "BRANCHES" },
  { href: "/admin/users", label: "Staff & Operators", icon: Users, module: "STAFF" },
  { href: "/admin/hr", label: "Staff Attendance & HR", icon: UserCheck, module: "PAYROLL_HR" },
  { href: "/admin/labour", label: "Labour & Hamal", icon: HardHat, module: "LABOUR" },
  { href: "/admin/bookings", label: "Bookings", icon: Package, module: "BOOKING" },
  { href: "/admin/quotations", label: "Quotations & Tenders", icon: FileSpreadsheet, module: "QUOTATION" },
  { href: "/admin/lrs", label: "LR / Bilty", icon: FileText, module: "LR" },
  {
    href: "/admin/trips",
    label: "Trips & Dispatch",
    icon: Truck,
    children: [
      { href: "/admin/trips/dispatches", label: "Trip Sheets & Dispatches", icon: Truck, module: "TRIPS" },
      { href: "/admin/trips/radar", label: "Live Highway Radar & GPS", icon: Radio, module: "GPS" },
      { href: "/admin/trips/fastag", label: "FASTag Toll Radar", icon: Receipt, module: "FASTAG" },
      { href: "/admin/trips/claims", label: "e-PODs & Claims Center", icon: ShieldCheck, module: "DELIVERY" },
      { href: "/admin/trips/market", label: "Market Truck Challans", icon: FileText, module: "MARKET_CHALLAN" },
      { href: "/admin/trips/eway-bills", label: "E-Way Bill & E-Invoice", icon: QrCode, module: "EWAY_BILL" },
      { href: "/admin/trips/detention", label: "Detention & Halting", icon: Clock, module: "DETENTION" },
    ],
  },
  {
    href: "/admin/fleet",
    label: "Fleet & Vehicles",
    icon: Car,
    children: [
      { href: "/admin/fleet/vehicles", label: "Fleet Trucks (360°)", icon: Truck, module: "FLEET" },
      { href: "/admin/fleet/compliance", label: "Compliance Radar", icon: ShieldCheck, module: "FLEET_COMPLIANCE" },
      { href: "/admin/fleet/drivers", label: "Commercial Drivers", icon: UserCheck, module: "FLEET_DRIVERS" },
      { href: "/admin/fleet/payroll", label: "Driver Salary & Payroll", icon: WalletCards, module: "PAYROLL_DRIVER" },
      { href: "/admin/fleet/fuel", label: "Fuel & Mileage Logs", icon: Fuel, module: "FUEL" },
      { href: "/admin/fleet/maintenance", label: "Preventive Maintenance", icon: Wrench, module: "MAINTENANCE" },
      { href: "/admin/fleet/tires", label: "Tire Lifecycle (360°)", icon: Disc, module: "TIRES" },
      { href: "/admin/fleet/inventory", label: "Workshop Inventory", icon: Boxes, module: "INVENTORY" },
    ],
  },
  {
    href: "/admin/accounts",
    label: "Invoices & Billing",
    icon: Receipt,
    children: [
      { href: "/admin/accounts/invoices", label: "Freight Invoices", icon: Receipt, module: "BILLING" },
      { href: "/admin/accounts/receipts", label: "Money Receipts & TDS", icon: WalletCards, module: "BILLING_RECEIPTS" },
      { href: "/admin/accounts/ledgers", label: "Customer Ledgers", icon: Users, module: "BILLING_LEDGERS" },
      { href: "/admin/accounts/settlements", label: "Trip Sheet Settlements", icon: FileText, module: "BILLING_SETTLEMENTS" },
      { href: "/admin/accounts/notes", label: "Credit & Debit Notes", icon: FileSpreadsheet, module: "CREDIT_DEBIT_NOTES" },
    ],
  },
  {
    href: "/admin/expenses",
    label: "Expenses & Petty Cash",
    icon: WalletCards,
    children: [
      { href: "/admin/expenses/office", label: "Office & Branch Expenses", icon: Building2, module: "EXPENSES" },
      { href: "/admin/expenses/trip", label: "Direct Trip Expenses", icon: Truck, module: "EXPENSES_TRIP" },
      { href: "/admin/expenses/loans", label: "Loans & EMIs", icon: Landmark, module: "EXPENSES_LOANS" },
      { href: "/admin/expenses/cashbook", label: "Branch Daily Cashbook", icon: WalletCards, module: "CASHBOOK" },
    ],
  },
  {
    href: "/admin/reports",
    label: "Financial & Tax Reports",
    icon: BarChart3,
    children: [
      { href: "/admin/reports/gstr1", label: "GSTR-1 Tax Register", icon: FileSpreadsheet, module: "REPORTS_GSTR1" },
      { href: "/admin/reports/tds", label: "Section 194C TDS Register", icon: ShieldCheck, module: "REPORTS_TDS" },
      { href: "/admin/reports/aging", label: "Debtor Aging & Dues", icon: Receipt, module: "REPORTS_AGING" },
      { href: "/admin/reports/pnl", label: "Vehicle 360° P&L", icon: Truck, module: "REPORTS_PNL" },
      { href: "/admin/reports/broker", label: "Broker & Vendor Ledger", icon: Users, module: "REPORTS_BROKER" },
    ],
  },
  { href: "/admin/subscription", label: "Plan & Quotas", icon: WalletCards },
  { href: "/admin/profile", label: "Company Settings", icon: Settings },
];

export function getAllowedAdminNav(user) {
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const enabledModules = user?.companyId?.enabledModules;

  return ADMIN_NAV
    .filter((item) => {
      if (!canAccessAdminPath(item.href, user)) return false;
      if (isSuperAdmin) return true;
      if (item.module && !hasCompanyModule(enabledModules, item.module)) return false;
      return true;
    })
    .map((item) => {
      if (!item.children) return item;

      // Filter children according to BOTH user role/permissions AND company enabledModules
      const filteredChildren = item.children.filter((child) => {
        if (!canAccessAdminPath(child.href, user)) return false;
        if (isSuperAdmin) return true;
        if (child.module && !hasCompanyModule(enabledModules, child.module)) return false;
        return true;
      });

      return {
        ...item,
        children: filteredChildren,
      };
    })
    .filter((item) => !item.children || item.children.length > 0);
}

export function AdminNavLinks({ user, onNavigate, className, collapsed = false }) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState({});

  // Auto-expand menu if current path matches parent
  useEffect(() => {
    ADMIN_NAV.forEach((item) => {
      if (item.children) {
        const isParentActive =
          pathname === item.href || pathname.startsWith(item.href + "/");
        if (isParentActive) {
          setExpanded((prev) => ({ ...prev, [item.href]: true }));
        }
      }
    });
  }, [pathname]);

  return getAllowedAdminNav(user).map((item) => {
    const hasChildren = Boolean(item.children && item.children.length > 0);
    const active = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/");
    const isOpen = Boolean(expanded[item.href] ?? active);
    const Icon = item.icon;

    return (
      <div key={item.href} className="space-y-1">
        <Link
          href={item.href}
          title={collapsed ? item.label : undefined}
          onClick={(e) => {
            if (hasChildren && !collapsed) {
              setExpanded((prev) => ({
                ...prev,
                [item.href]: !isOpen,
              }));
            }
            if (onNavigate) onNavigate(e);
          }}
          className={cn(
            "flex items-center rounded-xl text-[13px] font-medium transition-all group relative overflow-hidden",
            collapsed ? "justify-center px-2 py-2" : "gap-3 px-3 py-2.5",
            active
              ? "bg-white/10 text-white font-bold border-l-2 border-blue-400 rounded-l-none rounded-r-xl"
              : "text-white/70 hover:bg-white/5 hover:text-white",
            className
          )}
        >
          {active && (
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-transparent pointer-events-none" />
          )}
          <div
            className={cn(
              "relative z-10 flex items-center justify-center rounded-lg transition-colors shadow-sm shrink-0",
              collapsed ? "size-9" : "size-7",
              active
                ? "bg-blue-600 text-white"
                : "bg-white/5 text-white/70 group-hover:bg-white/15 group-hover:text-white"
            )}
          >
            <Icon className="size-4 shrink-0" />
          </div>
          {!collapsed && (
            <span className="flex-1 relative z-10 leading-snug">{item.label}</span>
          )}
          {!collapsed && hasChildren && (
            <ChevronDown
              className={cn(
                "size-4 shrink-0 relative z-10 transition-transform duration-200 text-white/40 group-hover:text-white",
                isOpen ? "rotate-180 text-blue-400" : "rotate-0"
              )}
            />
          )}
        </Link>

        {/* Submenu for Fleet & Vehicles */}
        {!collapsed && hasChildren && isOpen && (
          <div className="ml-5 pl-2.5 border-l border-white/15 space-y-0.5 py-1">
            {item.children.map((sub) => {
              const SubIcon = sub.icon;
              const isSubActive = pathname === sub.href;
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-all group",
                    isSubActive
                      ? "bg-blue-600/30 text-white font-bold"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  )}
                >
                  <SubIcon
                    className={cn(
                      "size-3.5 transition-colors shrink-0",
                      isSubActive
                        ? "text-blue-300"
                        : "text-white/40 group-hover:text-blue-400"
                    )}
                  />
                  <span className="truncate">{sub.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  });
}

export function AdminSidebar({ collapsed = false, onToggleCollapse }) {
  const user = reduxUseSelector(selectUser);
  const router = useRouter();
  const dispatch = useDispatch();

  const handleLogout = async () => {
    try {
      await api.get("/auth/logout");
    } catch (err) {
      console.error("Logout error", err);
    } finally {
      dispatch(clearUser());
      toast.success("Logged out successfully");
      router.push("/login");
    }
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 hidden h-screen shrink-0 flex-col bg-slate-900 text-white shadow-xl lg:flex overflow-hidden border-r border-slate-800 z-30 transition-all duration-200",
        collapsed ? "w-[76px]" : "w-[276px]"
      )}
    >
      <div className={cn("border-b border-slate-800 relative z-10 flex items-center", collapsed ? "flex-col gap-2 px-2 py-4" : "justify-between gap-2 px-5 py-5")}>
        <Link href="/admin" className={cn("flex flex-col gap-1 group min-w-0", collapsed && "items-center")}>
          {user?.companyId?.logo?.url ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1 shadow-sm overflow-hidden">
                <img
                  src={user.companyId.logo.url}
                  alt={user.companyId.name || "Company Logo"}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-extrabold tracking-tight text-white truncate">
                    {user.companyId.name}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-blue-400 font-bold">
                    {formatPlanLabel(user.companyId.plan)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <img
                src="/logo.png"
                alt="TMS Cloud"
                className="size-8 shrink-0 rounded-lg object-cover shadow-xs"
              />
              {!collapsed && (
                <div className="flex flex-col">
                  <span className="text-sm font-extrabold tracking-tight text-white">
                    TMS Cloud
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-blue-400 font-bold">
                    Transport Cloud
                  </span>
                </div>
              )}
            </div>
          )}
          {!collapsed && user?.companyId?.name && !user?.companyId?.logo?.url && (
            <span className="mt-2 text-xs truncate rounded-md bg-white/5 px-2 py-1 text-slate-300 font-medium">
              🏢 {user.companyId.name}
            </span>
          )}
        </Link>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Expand Sidebar" : "Collapse Sidebar (Icons Only)"}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        )}
      </div>

      <div className={cn("flex-1 overflow-y-auto sleek-scrollbar relative z-10", collapsed ? "px-2 py-4" : "px-4 py-5")}>
        {!collapsed && (
          <div className="mb-2 px-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
            Navigation
          </div>
        )}
        <nav className="space-y-1">
          <AdminNavLinks user={user} collapsed={collapsed} />
        </nav>
      </div>

      <div className={cn("border-t border-slate-800 relative z-10 bg-slate-950/60 backdrop-blur-md", collapsed ? "p-2.5 flex flex-col items-center gap-2" : "p-4")}>
        <div className={cn("flex items-center gap-2", collapsed ? "justify-center" : "mb-3 px-1")}>
          <div
            title={collapsed ? `${user?.fullName || "User"} (${user?.role?.replace("_", " ")})` : undefined}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-400 font-bold text-xs uppercase overflow-hidden border border-white/10"
          >
            {user?.avatar?.url ? (
              <img
                src={user.avatar.url}
                alt={user.fullName}
                className="size-full object-cover"
              />
            ) : (
              user?.fullName?.charAt(0) || "U"
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">
                {user?.fullName || "User"}
              </p>
              <p className="truncate text-[10px] text-slate-400 font-medium">
                {user?.role?.replace("_", " ")}
              </p>
            </div>
          )}
        </div>
        {user?.role === "SUPER_ADMIN" && (
          <Link
            href="/super-admin"
            title={collapsed ? "Super Admin Console" : undefined}
            className={cn(
              "flex items-center justify-center rounded-xl bg-indigo-600/30 border border-indigo-500/40 text-xs font-bold text-indigo-200 transition hover:bg-indigo-600 hover:text-white shadow-sm",
              collapsed ? "size-9" : "w-full gap-2 px-3 py-2 mb-2"
            )}
          >
            <ShieldCheck className="size-3.5 shrink-0" />
            {!collapsed && <span>Super Admin Console</span>}
          </Link>
        )}
        <button
          onClick={handleLogout}
          title={collapsed ? "Sign Out" : undefined}
          className={cn(
            "flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 transition hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30 cursor-pointer",
            collapsed ? "size-9" : "w-full gap-2 px-3 py-2"
          )}
        >
          <LogOut className="size-3.5 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
