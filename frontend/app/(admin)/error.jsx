"use client";
import { ErrorFallback } from "@/components/ui/error-fallback";

export default function AdminError({ error, reset }) {
  return <ErrorFallback error={error} reset={reset} homeHref="/admin" />;
}

