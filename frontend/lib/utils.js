import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function toAbsoluteFileUrl(url) {
  if (!url || typeof url !== 'string') return ""
  if (url.startsWith("blob:") || url.startsWith("data:")) return url
  
  const cleanUrl = url.trim()
  
  if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
    if (typeof window !== "undefined" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      if (cleanUrl.includes("localhost:8000") || cleanUrl.includes("127.0.0.1:8000")) {
        const prodBackendBase = process.env.NEXT_PUBLIC_API_URL 
          ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "")
          : `http://${window.location.hostname}:8000`
        return cleanUrl.replace(/https?:\/\/(localhost|127\.0\.0\.1):8000/, prodBackendBase)
      }
    }
    return cleanUrl
  }

  const base = process.env.NEXT_PUBLIC_API_URL 
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "") 
    : (typeof window !== "undefined" && window.location.hostname 
        ? `http://${window.location.hostname}:8000` 
        : "http://localhost:8000")

  const path = cleanUrl.startsWith("/") ? cleanUrl : `/${cleanUrl}`
  return `${base}${path}`
}

export function clearUrlQueryParams(keys = []) {
  if (typeof window === "undefined" || !Array.isArray(keys) || keys.length === 0) return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of keys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) {
    const qs = url.searchParams.toString();
    const clean = `${url.pathname}${qs ? `?${qs}` : ""}${url.hash}`;
    window.history.replaceState(null, "", clean);
  }
}
