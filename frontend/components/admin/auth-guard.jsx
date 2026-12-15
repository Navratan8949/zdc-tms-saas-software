"use client"
import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useDispatch, useSelector } from "react-redux"
import { fetchUser, selectIsAuthenticated, selectUser, selectAuthStatus } from "@/redux/features/userSlice"
import { ADMIN_NAV } from "@/components/admin/sidebar"
import { canAccessAdminPath, getFirstAllowedAdminPath, isAdminRole } from "@/lib/admin-permissions"

export function AdminAuthGuard({ children }) {
  const router = useRouter()
  const pathname = usePathname()
  const dispatch = useDispatch()

  const isAuthenticated = useSelector(selectIsAuthenticated)
  const user = useSelector(selectUser)
  const status = useSelector(selectAuthStatus)

  useEffect(() => {
    const token = typeof window !== "undefined" ? sessionStorage.getItem("token") : null

    // If there's no token at all, redirect to staff login
    if (!token) {
      router.replace("/login")
      return
    }

    // If we have a token but no user in Redux, fetch the user profile silently in background
    if (token && !isAuthenticated && status !== "loading") {
      dispatch(fetchUser())
    }
  }, [dispatch, isAuthenticated, status, router])

  useEffect(() => {
    // If it failed, or user is fetched but role/path is not allowed, redirect silently
    if (status === "failed") {
      router.replace("/login")
    } else if (user) {
      if (user.role === "SUPER_ADMIN") {
        router.replace("/super-admin")
        return
      }

      if (!isAdminRole(user.role)) {
        router.replace("/login")
        return
      }

      if (!canAccessAdminPath(pathname, user)) {
        router.replace(getFirstAllowedAdminPath(user, ADMIN_NAV))
      }
    }
  }, [pathname, status, user, router])

  // Render protected admin pages immediately once authenticated; auth check runs silently in background
  if (isAuthenticated && isAdminRole(user?.role) && canAccessAdminPath(pathname, user)) {
    return children
  }

  // Keep background verification silent without showing a blocking "Verifying Access..." screen
  return null
}
