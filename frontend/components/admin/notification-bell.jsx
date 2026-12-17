"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Bell,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Truck,
  Receipt,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  X,
  UserCheck,
  CheckCheck,
} from "lucide-react";
import {
  getInAppAlerts,
  markAlertRead,
  markAllAlertsRead,
} from "@/service/notification.service";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alertsData, setAlertsData] = useState({
    summary: { critical: 0, warning: 0, info: 0, total: 0, unread: 0 },
    alerts: [],
  });
  const [filter, setFilter] = useState("ALL"); // "ALL" | "COMPLIANCE" | "ACCOUNTS" | "OPERATIONS" | "DRIVER"
  const popoverRef = useRef(null);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const res = await getInAppAlerts();
      if (res?.success) {
        setAlertsData(res.data);
      }
    } catch (err) {
      if (err?.code !== "ERR_NETWORK") {
        console.warn("In-app alerts sync:", err?.message || err);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
    // Auto-refresh every 2 minutes (cron runs once a day, so no need to spam)
    const interval = setInterval(fetchAlerts, 120000);
    return () => clearInterval(interval);
  }, []);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event) {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  // Mark individual alert as read
  const handleMarkRead = async (e, alertId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await markAlertRead(alertId);
      setAlertsData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          a._id === alertId ? { ...a, isRead: true } : a
        ),
        summary: {
          ...prev.summary,
          unread: Math.max(0, (prev.summary.unread || 0) - 1),
        },
      }));
    } catch (err) {
      console.warn("markAlertRead error:", err?.message);
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    try {
      await markAllAlertsRead();
      setAlertsData((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => ({ ...a, isRead: true })),
        summary: { ...prev.summary, critical: 0, warning: 0, info: 0, unread: 0 },
      }));
    } catch (err) {
      console.warn("markAllAlertsRead error:", err?.message);
    }
  };

  const unreadCount = alertsData.summary?.unread || 0;
  const hasCritical = (alertsData.summary?.critical || 0) > 0;

  const filteredAlerts = alertsData.alerts.filter((a) => {
    if (filter === "ALL") return true;
    return a.category === filter;
  });

  // Icon by category
  const CategoryIcon = ({ category }) => {
    if (category === "COMPLIANCE") return <ShieldAlert className="size-4" />;
    if (category === "ACCOUNTS") return <Receipt className="size-4" />;
    if (category === "DRIVER") return <UserCheck className="size-4" />;
    return <Truck className="size-4" />; // OPERATIONS
  };

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Button */}
      <button
        onClick={() => setOpen(!open)}
        className="relative flex size-9 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition border border-slate-200"
        title="System Alerts & Compliance Radar"
      >
        <Bell className="size-4" />

        {/* Unread Counter Badge */}
        {unreadCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-black text-white shadow-sm ${
              hasCritical ? "bg-rose-600 animate-pulse" : "bg-amber-500"
            }`}
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {open && (
        <div className="absolute right-0 mt-2 w-96 max-w-[92vw] rounded-2xl bg-white shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Bell className="size-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-bold leading-tight">System Alerts</h4>
                <p className="text-[10px] text-slate-400 font-medium">
                  {unreadCount > 0
                    ? `${unreadCount} unread alert${unreadCount !== 1 ? "s" : ""} require action`
                    : alertsData.alerts.length > 0
                    ? `${alertsData.alerts.length} alert${alertsData.alerts.length !== 1 ? "s" : ""} (all read)`
                    : "All clear — no pending alerts"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-emerald-400 transition"
                  title="Mark all as read"
                >
                  <CheckCheck className="size-3.5" />
                </button>
              )}
              <button
                onClick={fetchAlerts}
                disabled={loading}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                title="Refresh Alerts"
              >
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 p-2 bg-slate-50 border-b border-slate-100 text-[11px] font-bold overflow-x-auto">
            <button
              onClick={() => setFilter("ALL")}
              className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                filter === "ALL"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              All ({alertsData.alerts.length})
            </button>
            <button
              onClick={() => setFilter("COMPLIANCE")}
              className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                filter === "COMPLIANCE"
                  ? "bg-rose-600 text-white"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              Fleet ({alertsData.alerts.filter((a) => a.category === "COMPLIANCE").length})
            </button>
            <button
              onClick={() => setFilter("DRIVER")}
              className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                filter === "DRIVER"
                  ? "bg-purple-600 text-white"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              Drivers ({alertsData.alerts.filter((a) => a.category === "DRIVER").length})
            </button>
            <button
              onClick={() => setFilter("ACCOUNTS")}
              className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                filter === "ACCOUNTS"
                  ? "bg-amber-600 text-white"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              Accounts ({alertsData.alerts.filter((a) => a.category === "ACCOUNTS").length})
            </button>
            <button
              onClick={() => setFilter("OPERATIONS")}
              className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                filter === "OPERATIONS"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:bg-slate-200"
              }`}
            >
              Trips ({alertsData.alerts.filter((a) => a.category === "OPERATIONS").length})
            </button>
          </div>

          {/* Alerts List */}
          <div className="max-h-80 overflow-y-auto sleek-scrollbar divide-y divide-slate-100 p-1">
            {loading && alertsData.alerts.length === 0 ? (
              <div className="p-8 text-center">
                <RefreshCw className="size-5 text-slate-400 mx-auto animate-spin" />
                <p className="text-xs text-slate-500 mt-2">Loading alerts…</p>
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <CheckCircle2 className="size-7 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-slate-800">All Clear!</p>
                <p className="text-[11px] text-slate-500">
                  No expired documents, overdue bills, or pending PODs.
                </p>
              </div>
            ) : (
              filteredAlerts.map((alert) => (
                <Link
                  key={alert._id}
                  href={alert.link || "/admin"}
                  onClick={() => setOpen(false)}
                  className={`p-3 hover:bg-slate-50 transition block rounded-xl group ${
                    alert.isRead ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {/* Severity icon */}
                    <div
                      className={`size-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        alert.severity === "CRITICAL"
                          ? "bg-rose-100 text-rose-700"
                          : alert.severity === "WARNING"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      <CategoryIcon category={alert.category} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                            alert.severity === "CRITICAL"
                              ? "bg-rose-100 text-rose-800"
                              : alert.severity === "WARNING"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {alert.severity}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(alert.scheduledDate || alert.createdAt).toLocaleDateString("en-IN")}
                          </span>
                          {/* Mark read button */}
                          {!alert.isRead && (
                            <button
                              onClick={(e) => handleMarkRead(e, alert._id)}
                              className="p-0.5 rounded hover:bg-emerald-100 text-slate-300 hover:text-emerald-600 transition"
                              title="Mark as read"
                            >
                              <CheckCircle2 className="size-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h5 className="text-xs font-bold text-slate-900 mt-1 group-hover:text-blue-600 transition-colors">
                        {alert.title}
                      </h5>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                        {alert.message}
                      </p>
                    </div>

                    <ChevronRight className="size-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-2" />
                  </div>
                </Link>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 font-medium">
              Auto-updated daily at 8 AM IST
            </span>
            <Link
              href="/admin/fleet?tab=compliance"
              onClick={() => setOpen(false)}
              className="font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
            >
              Open Compliance Radar <ExternalLink className="size-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
