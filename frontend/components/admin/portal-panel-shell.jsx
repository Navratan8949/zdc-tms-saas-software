"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, LogOut, Home, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * Shared Admin-grade Panel Shell (Dark Navy Sidebar + Crisp White Top Header)
 * Used across Client Portal (/portal), Vendor Portal (/vendor), and Driver Portal (/driver)
 * so every role portal shares the exact same cohesive SaaS look & feel.
 */
export function PortalPanelShell({
  brandTitle = "TMS SaaS",
  brandSubtitle = "Transport Cloud",
  brandIcon: BrandIcon,
  accentClass = "bg-blue-600",
  badgeLabel,
  entityName,
  entitySublabel,
  navItems = [],
  activeKey,
  onSelectNav,
  headerLeft,
  headerRight,
  footerLinks = [
    { href: "/", label: "Home", icon: Home },
    { href: "/login", label: "Portal Login", icon: LogOut },
  ],
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCollapsed(localStorage.getItem("tms_portal_sidebar_collapsed") === "1");
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("tms_portal_sidebar_collapsed", next ? "1" : "0");
      }
      return next;
    });
  };

  const SidebarInner = ({ onItemClick, isCollapsed = false }) => (
    <div className="flex h-full flex-col justify-between bg-[#0b1633] text-white">
      <div>
        {/* Brand Block */}
        <div className={cn("border-b border-white/10 flex items-center", isCollapsed ? "flex-col gap-2 px-2 py-4" : "justify-between gap-2 px-5 py-5")}>
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl text-white font-black shadow-md",
                accentClass
              )}
            >
              {BrandIcon ? <BrandIcon className="size-5" /> : "TMS"}
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold text-white tracking-tight leading-snug truncate">
                  {brandTitle}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300 mt-0.5 truncate">
                  {brandSubtitle}
                </p>
              </div>
            )}
          </div>
          {!onItemClick && (
            <button
              type="button"
              onClick={toggleCollapse}
              title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar (Icons Only)"}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              {isCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          )}
        </div>

        {!isCollapsed && entityName && (
          <div className="mx-3 mt-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2">
            <p className="text-xs font-bold text-white truncate">{entityName}</p>
            {entitySublabel && (
              <p className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                {entitySublabel}
              </p>
            )}
          </div>
        )}

        {/* Navigation Links */}
        <div className={cn("py-4", isCollapsed ? "px-2" : "px-3")}>
          {!isCollapsed && (
            <p className="px-3 pb-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
              Navigation
            </p>
          )}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => {
                    onSelectNav?.(item.key);
                    onItemClick?.();
                  }}
                  className={cn(
                    "flex w-full items-center rounded-xl text-left text-[13px] transition-all cursor-pointer",
                    isCollapsed ? "justify-center px-2 py-2" : "gap-3 px-3 py-2.5",
                    active
                      ? "bg-white/10 text-white font-bold border-l-2 border-blue-400 rounded-l-none"
                      : "text-white/70 hover:bg-white/5 hover:text-white font-medium"
                  )}
                >
                  <div
                    className={cn(
                      "flex shrink-0 items-center justify-center rounded-lg transition-colors",
                      isCollapsed ? "size-9" : "size-7",
                      active ? accentClass + " text-white" : "bg-white/5 text-white/70"
                    )}
                  >
                    {Icon && <Icon className="size-4" />}
                  </div>
                  {!isCollapsed && <span className="flex-1 leading-snug">{item.label}</span>}
                  {!isCollapsed && item.count !== undefined && (
                    <span
                      className={cn(
                        "rounded-md px-1.5 py-0.5 text-[10px] font-bold",
                        active ? "bg-white/20 text-white" : "bg-white/10 text-white/70"
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Footer Links */}
      <div className={cn("border-t border-white/10 space-y-1", isCollapsed ? "p-2 flex flex-col items-center" : "p-3")}>
        {footerLinks.map((fl) => {
          const Icon = fl.icon;
          return (
            <Link
              key={fl.href}
              href={fl.href}
              title={isCollapsed ? fl.label : undefined}
              className={cn(
                "flex items-center rounded-xl text-xs font-semibold text-white/70 hover:bg-white/10 hover:text-white transition",
                isCollapsed ? "justify-center size-9" : "gap-2.5 px-3 py-2"
              )}
            >
              {Icon && <Icon className="size-4 shrink-0 text-slate-400" />}
              {!isCollapsed && <span>{fl.label}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50 text-slate-900">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 h-dvh border-r border-slate-900/20 overflow-y-auto transition-all duration-200",
          collapsed ? "w-[76px]" : "w-[272px]"
        )}
      >
        <SidebarInner isCollapsed={collapsed} />
      </aside>

      {/* Main Content Area (Scrolls independently; Sidebar & Header stay locked!) */}
      <div className="flex flex-1 flex-col min-w-0 h-dvh overflow-hidden">
        {/* Crisp White Top Header */}
        <header className="shrink-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md shadow-xs">
          <div className="flex h-16 items-center justify-between gap-4 px-4 md:px-8">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Sidebar Drawer */}
              <div className="lg:hidden">
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                  <SheetTrigger className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
                    <Menu className="size-4" />
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    className="w-[260px] bg-[#0b1633] p-0 text-white border-none"
                  >
                    <SheetTitle className="sr-only">{brandTitle} Menu</SheetTitle>
                    <SidebarInner onItemClick={() => setMobileOpen(false)} />
                  </SheetContent>
                </Sheet>
              </div>

              {badgeLabel && (
                <span className="hidden sm:inline-flex rounded-xl bg-blue-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 border border-blue-200/80 shrink-0">
                  {badgeLabel}
                </span>
              )}

              {headerLeft}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {headerRight}
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

