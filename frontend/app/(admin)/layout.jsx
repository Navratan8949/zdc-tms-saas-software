"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Menu,
  MapPin,
  Building2,
  LogOut,
  ExternalLink,
  ChevronDown,
  Clock,
  Lock,
} from "lucide-react";
import { AdminNavLinks, AdminSidebar } from "@/components/admin/sidebar";
import { NotificationBell } from "@/components/admin/notification-bell";
import { QuickCommandBar } from "@/components/admin/quick-command-bar";
import { formatPlanLabel } from "@/lib/tms-modules";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AdminAuthGuard } from "@/components/admin/auth-guard";
import { useDispatch, useSelector } from "react-redux";
import {
  selectUser,
  clearUser,
  fetchUser,
  setUser,
} from "@/redux/features/userSlice";
import {
  setBranches,
  setActiveBranch,
  clearBranchState,
  selectBranches,
  selectActiveBranch,
} from "@/redux/features/branchSlice";
import api from "@/service/api";
import { toast } from "sonner";
import { useEffect, useState } from "react";

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);

  const isTrialPlan = user?.companyId?.plan === "TRIAL";
  const trialEndsAt = user?.companyId?.trialEndsAt;
  const subscriptionEndsAt = user?.companyId?.subscriptionEndsAt;
  const trialDaysLeft = trialEndsAt
    ? Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86400000)
    : 14;
  const isTrialExpired =
    isTrialPlan &&
    Boolean(trialEndsAt) &&
    new Date(trialEndsAt).getTime() < Date.now() &&
    user?.role !== "SUPER_ADMIN";
  const isSubscriptionExpired =
    !isTrialPlan &&
    Boolean(subscriptionEndsAt) &&
    new Date(subscriptionEndsAt).getTime() < Date.now() &&
    user?.role !== "SUPER_ADMIN";
  const isPlanExpired = isTrialExpired || isSubscriptionExpired;

  const branches = useSelector(selectBranches);
  const activeBranch = useSelector(selectActiveBranch);
  const [hasSaReturn, setHasSaReturn] = useState(false);
  const [announcement, setAnnouncement] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSidebarCollapsed(localStorage.getItem("tms_sidebar_collapsed") === "1");
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("tms_sidebar_collapsed", next ? "1" : "0");
      }
      return next;
    });
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      setHasSaReturn(Boolean(sessionStorage.getItem("sa_return_token")));
    }
    if (user) {
      api
        .get("/notifications/announcement")
        .then((res) => setAnnouncement(res.data?.announcement || null))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    // Fetch branches for branch switcher once if not already loaded
    if (user?.companyId && branches.length === 0) {
      api
        .get("/branches")
        .then((res) => {
          const list = res.data?.branches || [];
          dispatch(setBranches(list));
        })
        .catch(() => {});
    }
  }, [user?.companyId, branches.length, dispatch]);

  const handleLogout = async () => {
    try {
      await api.get("/auth/logout");
      dispatch(clearUser());
      dispatch(clearBranchState());
      toast.success("Logged out successfully");
      router.push("/login");
    } catch (err) {
      toast.error("Error logging out");
    }
  };

  return (
    <AdminAuthGuard>
      <div className={`flex h-dvh overflow-hidden bg-slate-50 transition-[padding] duration-200 ${sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-[276px]"}`}>
        <AdminSidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />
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
                    <SheetTitle className="sr-only">Admin menu</SheetTitle>
                    <div className="border-b border-slate-800 px-5 py-6">
                      <p className="text-[17px] font-extrabold text-white tracking-wide">
                        TMS SaaS <span className="text-blue-400">Software</span>
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mt-1">
                        Transport Cloud
                      </p>
                    </div>
                    <div className="flex-1 overflow-y-auto sleek-scrollbar px-3 py-5">
                      <nav className="space-y-1">
                        <AdminNavLinks user={user} />
                      </nav>
                    </div>
                  </SheetContent>
                </Sheet>
                <span className="font-bold text-slate-800 text-sm truncate max-w-[130px] sm:max-w-none">
                  TMS Workspace
                </span>
              </div>

              {/* Left Header Context: Active Branch Switcher, Plan & Quick Jump */}
              <div className="hidden md:flex items-center gap-3 min-w-0">
                {/* Active Branch Switcher */}
                <div className="flex items-center gap-2 rounded-xl bg-blue-50/70 px-3 py-1.5 border border-blue-200/80 hover:border-blue-300 transition shadow-2xs">
                  <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                  <MapPin className="size-3.5 text-blue-600 shrink-0" />
                  <span className="text-[10px] text-blue-700/80 font-extrabold uppercase tracking-wider">
                    Hub
                  </span>
                  <select
                    value={activeBranch?._id || ""}
                    onChange={(e) => {
                      const found = branches.find(
                        (b) => b._id === e.target.value,
                      );
                      if (found) {
                        dispatch(setActiveBranch(found));
                        toast.success(
                          `Active branch switched to: [${found.branchCode}] ${found.name}`,
                        );
                      }
                    }}
                    className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                  >
                    {branches.length > 0 ? (
                      branches.map((b) => (
                        <option key={b._id} value={b._id}>
                          [{b.branchCode}] {b.name}
                        </option>
                      ))
                    ) : (
                      <option value="">Head Office</option>
                    )}
                  </select>
                </div>

                {/* Company Plan Badge -> Links to Subscription & Quotas */}
                {user?.companyId?.plan && (
                  <Link
                    href="/admin/subscription"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-xs hover:opacity-90 transition ${
                      isTrialExpired
                        ? "bg-rose-600"
                        : isTrialPlan
                          ? "bg-gradient-to-r from-amber-500 to-orange-600"
                          : "bg-gradient-to-r from-blue-600 to-indigo-600"
                    }`}
                    title="View Plan, Quota Usage & Upgrade"
                  >
                    {isTrialPlan && <Clock className="size-3" />}
                    {isTrialExpired
                      ? "TRIAL EXPIRED"
                      : isTrialPlan
                        ? `TRIAL • ${Math.max(0, trialDaysLeft)}D LEFT`
                        : formatPlanLabel(user.companyId.plan)}
                  </Link>
                )}

                <QuickCommandBar user={user} />
              </div>

              {/* Right Header Actions: Notification Bell, User Identity & Logout */}
              <div className="flex items-center gap-2.5">
                {hasSaReturn && (
                  <button
                    type="button"
                    onClick={async () => {
                      const saToken = sessionStorage.getItem("sa_return_token");
                      if (saToken) {
                        sessionStorage.setItem("token", saToken);
                        sessionStorage.removeItem("sa_return_token");
                        dispatch(setUser({ user: null, token: saToken }));
                        await dispatch(fetchUser())
                          .unwrap()
                          .catch(() => {});
                        toast.success("Returned to Super Admin Console");
                        router.push("/super-admin/tenants");
                      }
                    }}
                    className="rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-indigo-500 transition"
                  >
                    ← Return to Super Admin
                  </button>
                )}
                <NotificationBell />

                <Link
                  href="/admin/profile"
                  className="flex items-center gap-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 px-2.5 py-1.5 border border-slate-200/90 hover:border-blue-200 transition group"
                >
                  <div className="relative flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-bold text-xs uppercase overflow-hidden shadow-xs">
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
                  <div className="text-left hidden md:block pr-1">
                    <p className="text-xs font-bold text-slate-900 leading-none group-hover:text-blue-700 transition-colors">
                      {user?.fullName || "Operator"}
                    </p>
                    <p className="text-[10px] text-blue-600 font-bold mt-0.5 uppercase tracking-wide">
                      {user?.role?.replace(/_/g, " ")}
                    </p>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Log out"
                  className="flex size-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 transition-all hover:bg-rose-600 hover:text-white hover:border-rose-600 shadow-2xs"
                >
                  <LogOut className="size-4" />
                  <span className="sr-only">Logout</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-8">
            {announcement && (
              <div
                className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
                  announcement.severity === "WARNING"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : announcement.severity === "SUCCESS"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-blue-200 bg-blue-50 text-blue-900"
                }`}
              >
                <div>
                  <span className="font-extrabold">{announcement.title}: </span>
                  <span>{announcement.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAnnouncement(null)}
                  className="text-[11px] font-bold opacity-70 hover:opacity-100 shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            {isPlanExpired && pathname !== "/admin/subscription" ? (
              <div className="mx-auto max-w-lg my-12 rounded-2xl border border-rose-200 bg-white p-8 shadow-sm text-center space-y-4">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200">
                  <Lock className="size-6" />
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {isTrialExpired
                    ? "Your 14-Day Free Trial Has Expired"
                    : "Your Monthly SaaS Subscription Has Expired"}
                </h2>
                <p className="text-sm text-slate-600">
                  {user?.role === "COMPANY_ADMIN" ? (
                    <>
                      Choose or renew your SaaS duration plan (
                      <span className="font-bold">3 Months</span>,{" "}
                      <span className="font-bold">6 Months</span>, or{" "}
                      <span className="font-bold">12 Months (1 Year)</span>) via
                      Razorpay to unlock your workspace immediately.
                    </>
                  ) : (
                    "Please contact your Company Admin to renew the SaaS subscription and restore access."
                  )}
                </p>
                {user?.role === "COMPANY_ADMIN" && (
                  <Link
                    href="/admin/subscription"
                    className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500 transition"
                  >
                    {isTrialExpired ? "Upgrade Plan Now →" : "Renew Plan Now →"}
                  </Link>
                )}
              </div>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </AdminAuthGuard>
  );
}
