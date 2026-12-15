"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  MapPin,
  Users,
  CreditCard,
  Receipt,
  ShieldCheck,
  Server,
  LogOut,
  ExternalLink,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSelector, useDispatch } from "react-redux";
import {
  selectUser,
  clearUser,
  selectIsAuthenticated,
  fetchUser,
} from "@/redux/features/userSlice";
import { clearBranchState } from "@/redux/features/branchSlice";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import api from "@/service/api";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export const SUPER_ADMIN_NAV = [
  {
    href: "/super-admin",
    label: "Dashboard",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/super-admin/tenants",
    label: "Transporter Tenants",
    icon: Building2,
  },
  { href: "/super-admin/branches", label: "Platform Branches", icon: MapPin },
  { href: "/super-admin/users", label: "Platform Users", icon: Users },
  { href: "/super-admin/plans", label: "Plans & Quotas", icon: CreditCard },
  {
    href: "/super-admin/subscriptions",
    label: "Tenant Subscriptions",
    icon: Receipt,
  },
  {
    href: "/super-admin/audit-logs",
    label: "Audit & Security",
    icon: ShieldCheck,
  },
  { href: "/super-admin/system", label: "System & Database", icon: Server },
];

function SuperAdminNavLinks({ onNavigate, collapsed = false }) {
  const pathname = usePathname();

  return SUPER_ADMIN_NAV.map((item) => {
    const active = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/");
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        title={collapsed ? item.label : undefined}
        onClick={onNavigate}
        className={cn(
          "flex items-center rounded-xl text-[13px] font-medium transition-all group relative overflow-hidden",
          collapsed ? "justify-center px-2 py-2" : "gap-3 px-3 py-2.5",
          active
            ? "bg-white/10 text-white font-bold border-l-2 border-blue-400 rounded-l-none rounded-r-xl"
            : "text-white/70 hover:bg-white/5 hover:text-white",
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
              : "bg-white/5 text-white/70 group-hover:bg-white/15 group-hover:text-white",
          )}
        >
          <Icon className="size-4 shrink-0" />
        </div>
        {!collapsed && <span className="truncate flex-1 relative z-10">{item.label}</span>}
      </Link>
    );
  });
}

export default function SuperAdminLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const [checking, setChecking] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSidebarCollapsed(localStorage.getItem("tms_super_sidebar_collapsed") === "1");
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("tms_super_sidebar_collapsed", next ? "1" : "0");
      }
      return next;
    });
  };

  // If this is the login page itself, don't show the dashboard shell
  const isLoginPage = pathname === "/super-admin/login";

  useEffect(() => {
    if (isLoginPage) {
      setChecking(false);
      return;
    }

    const token =
      typeof window !== "undefined" ? sessionStorage.getItem("token") : null;
    if (!token) {
      router.replace("/super-admin/login");
      return;
    }

    if (token && !isAuthenticated) {
      dispatch(fetchUser())
        .unwrap()
        .then((userData) => {
          if (
            userData?.role !== "SUPER_ADMIN" &&
            userData?.user?.role !== "SUPER_ADMIN"
          ) {
            toast.error("Access denied. Super Admin privileges required.");
            router.replace("/super-admin/login");
          } else {
            setChecking(false);
          }
        })
        .catch(() => {
          router.replace("/super-admin/login");
        });
    } else if (user && user.role !== "SUPER_ADMIN") {
      toast.error("Access denied. Super Admin privileges required.");
      router.replace("/super-admin/login");
    } else {
      setChecking(false);
    }
  }, [user, isAuthenticated, router, dispatch, isLoginPage]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-slate-500 text-sm">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="font-medium">
            Authenticating Super Admin Console...
          </span>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      await api.get("/auth/logout");
    } catch (e) {
    } finally {
      dispatch(clearUser());
      dispatch(clearBranchState());
      toast.success("Super Admin signed out");
      router.push("/super-admin/login");
    }
  };

  return (
    <div className={cn("flex h-dvh overflow-hidden bg-slate-50 transition-[padding] duration-200", sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-[260px]")}>
      {/* Super Admin Left Sidebar (Exact Admin Style) */}
      <aside className={cn("fixed left-0 top-0 hidden h-screen shrink-0 flex-col bg-slate-900 text-white shadow-xl lg:flex overflow-hidden border-r border-slate-800 z-30 transition-all duration-200", sidebarCollapsed ? "w-[76px]" : "w-[260px]")}>
        <div className={cn("border-b border-slate-800 relative z-10 flex", sidebarCollapsed ? "flex-col items-center gap-2 px-2 py-4" : "items-start justify-between gap-2 px-5 py-5")}>
          <Link href="/super-admin" className={cn("flex flex-col gap-1 group min-w-0", sidebarCollapsed && "items-center")}>
            <div className="flex items-center gap-2">
              <img
                src="/logo.png"
                alt="TMS Cloud"
                className="size-8 shrink-0 rounded-lg object-cover shadow-xs"
              />
              {!sidebarCollapsed && (
                <div className="flex flex-col">
                  <span className="text-sm font-extrabold tracking-tight text-white">
                    TMS Cloud
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-blue-400 font-bold">
                    Platform Console
                  </span>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <span className="mt-2 text-xs truncate rounded-md bg-white/5 px-2 py-1 text-slate-300 font-medium flex items-center gap-1.5">
                <span className="flex size-2 rounded-full bg-emerald-400 animate-pulse" />
                Platform Super Admin (Global)
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar (Icons Only)"}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>

        <div className={cn("flex-1 overflow-y-auto sleek-scrollbar py-3 relative z-10", sidebarCollapsed ? "px-2" : "px-3")}>
          {!sidebarCollapsed && (
            <div className="mb-2 px-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
              Platform Governance
            </div>
          )}
          <nav className="space-y-1">
            <SuperAdminNavLinks collapsed={sidebarCollapsed} />
          </nav>
        </div>

        {/* User Status & Sign Out */}
        <div className={cn("border-t border-slate-800 relative z-10 bg-slate-950/60 backdrop-blur-md", sidebarCollapsed ? "p-2.5 flex flex-col items-center gap-2" : "p-4")}>
          <div className={cn("flex items-center gap-2", sidebarCollapsed ? "justify-center" : "mb-3 px-1")}>
            <div
              title={sidebarCollapsed ? "Platform Admin (SUPER ADMIN)" : undefined}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-400 font-bold text-xs uppercase"
            >
              SA
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">
                  Platform Admin
                </p>
                <p className="truncate text-[10px] text-slate-400 font-medium">
                  SUPER ADMIN
                </p>
              </div>
            )}
          </div>
          <button
            onClick={handleLogout}
            title={sidebarCollapsed ? "Sign Out" : undefined}
            className={cn(
              "flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 transition hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30 cursor-pointer",
              sidebarCollapsed ? "size-9" : "w-full gap-2 px-3 py-2"
            )}
          >
            <LogOut className="size-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col h-dvh overflow-hidden">
        {/* Top Header (Locked at top) */}
        <header className="shrink-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4 md:px-8 py-2">
            {/* Mobile Sheet Trigger */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <Sheet>
                <SheetTrigger className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 transition-colors">
                  <Menu className="size-4" />
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="w-[260px] bg-slate-900 p-0 text-white border-none shadow-2xl"
                >
                  <SheetTitle className="sr-only">Super Admin Menu</SheetTitle>
                  <div className="border-b border-slate-800 px-5 py-6">
                    <p className="text-[17px] font-extrabold text-white tracking-wide">
                      TMS SaaS <span className="text-blue-400">Console</span>
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mt-1">
                      Platform Super Admin
                    </p>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 py-5">
                    <nav className="space-y-1">
                      <SuperAdminNavLinks />
                    </nav>
                  </div>
                </SheetContent>
              </Sheet>
              <span className="font-bold text-slate-800 text-sm truncate max-w-[140px] sm:max-w-none">
                Super Admin
              </span>
            </div>

            {/* Left Context Pill: Cluster & Environment */}
            <div className="hidden md:flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-1.5 border border-emerald-200/80">
                <span className="flex size-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] text-emerald-700 font-extrabold uppercase tracking-wider">
                  Cluster
                </span>
                <span className="text-xs font-bold text-slate-900 font-mono">
                  [PROD-01] MongoDB Atlas
                </span>
              </div>

              <span className="rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                PLATFORM SUPER ADMIN
              </span>
            </div>

            {/* Right Header Actions */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <Link
                href="/admin"
                className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition shadow-2xs"
                title="Open sample transporter workspace"
              >
                <ExternalLink className="size-3.5" />
                <span className="hidden sm:inline">Transporter Workspace</span>
                <span className="sm:hidden">Admin</span>
              </Link>

              <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-1.5 border border-slate-200/90">
                <div className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-700 text-white font-bold text-xs shadow-xs">
                  SA
                </div>
                <div className="text-left hidden md:block pr-1">
                  <p className="text-xs font-bold text-slate-900 leading-none">
                    {user?.fullName || "Platform Admin"}
                  </p>
                  <p className="text-[10px] text-indigo-600 font-bold mt-0.5 uppercase tracking-wide">
                    Super Admin
                  </p>
                </div>
              </div>

              <button
                onClick={handleLogout}
                title="Sign Out"
                className="flex size-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 transition-all hover:bg-rose-600 hover:text-white hover:border-rose-600 shadow-2xs"
              >
                <LogOut className="size-4" />
                <span className="sr-only">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
