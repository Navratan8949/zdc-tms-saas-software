import Link from "next/link";
import { Truck, ArrowLeft } from "lucide-react";

export function LegalPageShell({ title, updatedOn = "December 2026", children }) {
  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900">
            <span className="flex size-8 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Truck className="size-4" />
            </span>
            TMS SaaS Platform
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 transition"
          >
            <ArrowLeft className="size-3.5" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 sm:px-8 py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              Legal &amp; Compliance
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{title}</h1>
            <p className="text-xs text-slate-500 mt-1">Last updated: {updatedOn}</p>
          </div>
          <div className="space-y-5 text-sm text-slate-700 leading-relaxed">{children}</div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-slate-950 py-8 text-slate-400">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8 text-xs">
          <span>© {new Date().getFullYear()} TMS SaaS Transport Cloud. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/terms" className="hover:text-white transition">Terms</Link>
            <Link href="/privacy" className="hover:text-white transition">Privacy</Link>
            <Link href="/refund-policy" className="hover:text-white transition">Refund Policy</Link>
            <Link href="/contact" className="hover:text-white transition">Contact Us</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

