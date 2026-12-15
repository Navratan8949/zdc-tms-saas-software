"use client"
import { Provider, useDispatch } from "react-redux"
import { useEffect } from "react"
import store from "./Store"
import { fetchUser } from "./features/userSlice"

function AppInitializer({ children }) {
  const dispatch = useDispatch()
  
  useEffect(() => {
    // Fetch user if token exists
    const token = typeof window !== "undefined" ? sessionStorage.getItem("token") : null
    if (token) {
      dispatch(fetchUser())
    }
  }, [dispatch])

  return <>{children}</>
}

export function ReduxProvider({ children }) {
  return (
    <Provider store={store}>
      <AppInitializer>{children}</AppInitializer>
    </Provider>
  )
}
