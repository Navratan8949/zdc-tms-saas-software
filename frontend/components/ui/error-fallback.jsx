"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorFallback({ error, reset, homeHref = "/admin" }) {
  useEffect(() => {
    if (error) {
      console.error("TMS UI Error Boundary caught:", error);
    }
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
        <AlertTriangle className="size-7" />
      </div>
      <h2 className="text-xl font-extrabold text-slate-900">
        Something went wrong in this view
      </h2>
      <p className="mt-1.5 max-w-md text-xs text-slate-600">
        {error?.message || "An unexpected rendering error occurred. You can retry or return to the dashboard."}
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button onClick={() => reset?.()} className="bg-blue-600 hover:bg-blue-700 text-white">
          <RefreshCw className="mr-2 size-4" />
          Try Again
        </Button>
        <Button asChild variant="outline">
          <Link href={homeHref}>
            <Home className="mr-2 size-4" />
            Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}

