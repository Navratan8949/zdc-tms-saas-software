"use client";

import Link from "next/link";
import { Truck, ShieldCheck, ArrowLeft, MapPin, CheckCircle2 } from "lucide-react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  badge = "Multi-Tenant Transport Cloud",
  headline = "One login for your entire transport operation.",
  description = "Automatic role-based routing for Company Admins, Accountants, Dispatchers, Drivers, Corporate Clients, and Market Vendors.",
  highlights = [
    "Branch-wise atomic LR / Bilty & Trip sheets",
    "Dedicated Accountant, Driver, Client & Vendor portals",
    "GST Tax Invoices, GSTR-1, Section 194C TDS & Vehicle P&L",
  ],
  accent = "blue",
}) {
  const accentBg =
    accent === "indigo"
      ? "from-indigo-950 via-[#0b1633] to-slate-950"
      : "from-[#0b1633] via-slate-900 to-slate-950";
  const accentPill =
    accent === "indigo"
      ? "border-indigo-400/30 bg-indigo-500/15 text-indigo-300"
      : "border-blue-400/30 bg-blue-500/15 text-blue-300";
  const accentIcon = accent === "indigo" ? "bg-indigo-600" : "bg-blue-600";

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-slate-50 p-3 sm:p-6 lg:p-10">
      {/* Subtle Light SaaS Background Accent */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-80 w-full max-w-3xl -translate-x-1/2 rounded-full bg-blue-500/10 blur-3xl" />
      </div>

      {/* Top Quick Nav */}
      <div className="relative z-10 mx-auto mb-4 flex w-full max-w-5xl items-center justify-between px-1">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-100 transition"
        >
          <ArrowLeft className="size-3.5" />
          Back to Home
        </Link>
        <Link
          href="/track"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs hover:border-blue-300 hover:text-blue-700 transition"
        >
          <MapPin className="size-3.5 text-blue-600" />
          Track LR / Trip
        </Link>
      </div>

      {/* Main Split Card */}
      <div className="relative z-10 mx-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl lg:grid lg:grid-cols-[1.05fr_1fr]">
        {/* Left Branding Panel */}
        <div
          className={`relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br ${accentBg} p-10 xl:p-12 text-white`}
        >
          <div className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 backdrop-blur-sm">
              <span
                className={`flex size-10 items-center justify-center rounded-xl ${accentIcon} text-white shadow-md`}
              >
                <Truck className="size-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold tracking-tight text-white">
                  TMS SaaS Software
                </p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                  Enterprise Transport Cloud
                </p>
              </div>
            </div>

            <div className="mt-10">
              <div
                className={`mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${accentPill}`}
              >
                <ShieldCheck className="size-3.5" />
                {badge}
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
                {headline}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 max-w-md">
                {description}
              </p>
            </div>

            <ul className="mt-8 space-y-3">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-xs font-medium text-slate-200">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-10 grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur-sm">
            <div>
              <p className="text-lg font-black text-white">FTL &amp; PTL</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Load Types
              </p>
            </div>
            <div className="border-x border-white/10">
              <p className="text-lg font-black text-blue-300">100%</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Branch Isolation
              </p>
            </div>
            <div>
              <p className="text-lg font-black text-emerald-300">5 Portals</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Role Workspaces
              </p>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:p-12">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span
              className={`flex size-9 items-center justify-center rounded-xl ${accentIcon} text-white shadow-sm`}
            >
              <Truck className="size-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">TMS SaaS Software</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                Transport Cloud
              </p>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-slate-500 font-medium">
                {subtitle}
              </p>
            )}
          </div>

          {children}

          {footer && (
            <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
