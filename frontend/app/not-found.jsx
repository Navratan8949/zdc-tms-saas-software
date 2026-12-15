import Link from "next/link";
import { Home, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex h-16 items-center border-b border-slate-200 bg-white px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Truck className="size-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            TMS SaaS Platform
          </span>
        </Link>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="mb-6 flex h-32 w-32 items-center justify-center rounded-full bg-blue-50 border border-blue-200">
          <span className="text-5xl font-black text-blue-600">404</span>
        </div>

        <h1 className="mb-2 text-3xl font-extrabold text-slate-900">
          Page not found
        </h1>
        <p className="mb-8 max-w-md text-sm text-slate-600">
          The page you are looking for does not exist or has been moved.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg" className="rounded-xl bg-blue-600 hover:bg-blue-700 px-8">
            <Link href="/admin">
              <Home className="mr-2 size-4" />
              Go to Dashboard
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-xl px-8">
            <Link href="/login">Login Portal</Link>
          </Button>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} TMS Goods Transport SaaS Platform.
      </footer>
    </div>
  );
}
