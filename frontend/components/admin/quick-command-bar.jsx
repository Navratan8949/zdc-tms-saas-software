"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, CornerDownLeft, X, Loader2, FileText, Truck, Package, Receipt, Users, Car } from "lucide-react";
import { getAllowedAdminNav } from "@/components/admin/sidebar";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import api from "@/service/api";

const RECORD_META = {
  LR: { icon: FileText, badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  TRIP: { icon: Truck, badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  BOOKING: { icon: Package, badge: "bg-blue-50 text-blue-700 border-blue-200" },
  TRUCK: { icon: Car, badge: "bg-amber-50 text-amber-700 border-amber-200" },
  INVOICE: { icon: Receipt, badge: "bg-purple-50 text-purple-700 border-purple-200" },
  PARTY: { icon: Users, badge: "bg-slate-100 text-slate-700 border-slate-200" },
};

export function QuickCommandBar({ user }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [liveResults, setLiveResults] = useState([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Flatten all role- & module-allowed pages for instant 1-keystroke jump
  const items = useMemo(() => {
    const nav = getAllowedAdminNav(user);
    const list = [];
    for (const item of nav) {
      if (item.children && item.children.length > 0) {
        for (const sub of item.children) {
          list.push({
            id: sub.href,
            href: sub.href,
            label: sub.label,
            group: item.label,
            icon: sub.icon,
            isRecord: false,
          });
        }
      } else {
        list.push({
          id: item.href,
          href: item.href,
          label: item.label,
          group: "Workspace",
          icon: item.icon,
          isRecord: false,
        });
      }
    }
    return list;
  }, [user]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.href.toLowerCase().includes(q)
    );
  }, [items, query]);

  // Debounced live record search across permitted modules
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2 || user?.role === "SUPER_ADMIN") {
      setLiveResults([]);
      setSearchingLive(false);
      return;
    }

    let cancelled = false;
    setSearchingLive(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/search?q=${encodeURIComponent(q)}`);
        if (!cancelled) {
          const rows = (res.data?.results || [])
            .filter((r) => canAccessAdminPath(user, String(r.href || "").split("?")[0]))
            .map((r) => ({
            id: r.id,
            href: r.href,
            label: r.title,
            group: r.subtitle,
            type: r.type,
            icon: RECORD_META[r.type]?.icon || FileText,
            badge: RECORD_META[r.type]?.badge || "bg-slate-100 text-slate-700 border-slate-200",
            isRecord: true,
          }));
          setLiveResults(rows);
        }
      } catch {
        if (!cancelled) setLiveResults([]);
      } finally {
        if (!cancelled) setSearchingLive(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open, user?.role]);

  const combinedItems = useMemo(() => {
    return [...liveResults, ...filteredPages];
  }, [liveResults, filteredPages]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open, liveResults.length]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSelect = (href) => {
    setOpen(false);
    setQuery("");
    setLiveResults([]);
    router.push(href);
  };

  const handleKeyNav = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(combinedItems.length - 1, prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter" && combinedItems[selectedIndex]) {
      e.preventDefault();
      handleSelect(combinedItems[selectedIndex].href);
    }
  };

  return (
    <div className="relative hidden md:block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-56 lg:w-72 items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
          open
            ? "border-blue-500 bg-white text-slate-900 ring-2 ring-blue-500/20 shadow-xs"
            : "border-slate-200/90 bg-slate-100/80 text-slate-500 hover:bg-white hover:border-blue-300 hover:text-slate-800 shadow-2xs"
        }`}
        title="Search LR #, Trip #, Truck #, Party, or jump to any page (Cmd+K / Ctrl+K)"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 text-blue-600 shrink-0" />
          <span className="truncate font-medium">Search LR, Trip, Truck, Party...</span>
        </span>
        <kbd className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 border border-blue-200/80 shrink-0">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-[380px] lg:w-[460px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl z-50">
          <div className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            {searchingLive ? (
              <Loader2 className="size-4 text-blue-600 animate-spin shrink-0" />
            ) : (
              <Search className="size-4 text-blue-600 shrink-0" />
            )}
            <input
              ref={inputRef}
              type="text"
              placeholder="Search LR #, Trip #, Truck #, Party, or page..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyNav}
              className="flex-1 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-84 overflow-y-auto sleek-scrollbar p-1.5 space-y-0.5">
            {combinedItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No matching records or pages found.
              </div>
            ) : (
              <>
                {liveResults.length > 0 && (
                  <p className="px-3 pt-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Live Records ({liveResults.length})
                  </p>
                )}
                {combinedItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  const showPagesHeader =
                    liveResults.length > 0 && idx === liveResults.length;
                  return (
                    <div key={item.id}>
                      {showPagesHeader && (
                        <p className="px-3 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-1">
                          Workspace Modules ({filteredPages.length})
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelect(item.href)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                          active
                            ? "bg-blue-50 text-blue-800 font-bold"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`flex size-7 items-center justify-center rounded-lg shrink-0 ${
                              active
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {Icon && <Icon className="size-3.5" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate">{item.label}</span>
                              {item.isRecord && (
                                <span
                                  className={`rounded border px-1.5 py-0.2 text-[9px] font-extrabold uppercase ${item.badge}`}
                                >
                                  {item.type}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-medium text-slate-400 truncate">
                              {item.group}
                            </div>
                          </div>
                        </div>
                        {active && <CornerDownLeft className="size-3.5 text-blue-600 shrink-0" />}
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3.5 py-2 text-[10px] font-medium text-slate-400">
            <span>↑↓ Navigate • Enter to open</span>
            <span>Esc to close</span>
          </div>
        </div>
      )}
    </div>
  );
}
