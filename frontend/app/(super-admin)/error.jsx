"use client";
import { ErrorFallback } from "@/components/ui/error-fallback";

export default function SuperAdminError({ error, reset }) {
  return <ErrorFallback error={error} reset={reset} homeHref="/super-admin" />;
}

