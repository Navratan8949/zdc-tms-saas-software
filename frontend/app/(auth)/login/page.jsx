"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/service/auth.service";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { setUser, fetchUser, selectUser } from "@/redux/features/userSlice";
import { Eye, EyeOff, Loader2, Mail, Lock, Zap, ArrowRight } from "lucide-react";

const ROLE_REDIRECT_MAP = {
  SUPER_ADMIN: "/super-admin",
  ACCOUNTANT: "/accountant",
  DRIVER: "/driver",
  CUSTOMER: "/portal",
  VENDOR: "/vendor",
};

function getRoleRedirectPath(role) {
  return ROLE_REDIRECT_MAP[role] || "/admin";
}

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    email: "test_owner@example.com",
    password: "Password@123",
  });

  useEffect(() => {
    if (user?.role) {
      router.replace(getRoleRedirectPath(user.role));
    }
  }, [user, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await login(form.email, form.password);

      dispatch(
        setUser({
          user: response.user,
          token: response.token,
        })
      );
      const fetchedUser = await dispatch(fetchUser()).unwrap();
      const activeRole = fetchedUser?.role || response.user?.role;
      const targetPath = getRoleRedirectPath(activeRole);

      toast.success("Signed in successfully! Redirecting to your portal...");
      router.push(targetPath);
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Invalid email or password"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Sign in to your workspace"
      subtitle="Enter your credentials — we'll route you straight to your role portal."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            href="/register"
            className="font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Start 14-Day Free Trial <ArrowRight className="size-3" />
          </Link>
          <Link
            href="/super-admin/login"
            className="font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            Super Admin Console <ArrowRight className="size-3" />
          </Link>
        </div>
      }
    >
      {/* Compact Dev Auto-Fill Pill */}
      <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Zap className="size-4 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 leading-tight">Demo Transporter Loaded</p>
            <p className="text-[11px] text-slate-600 truncate">
              test_owner@example.com
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            setForm({
              email: "test_owner@example.com",
              password: "Password@123",
            })
          }
          className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-500 transition"
        >
          Reset
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-bold text-slate-700">
            Email Address
          </Label>
          <div className="relative">
            <Mail className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="email"
              type="email"
              required
              placeholder="owner@transporter.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-xs font-bold text-slate-700">
              Password
            </Label>
            <Link
              href="/forgot-password"
              className="text-[11px] font-bold text-blue-600 hover:text-blue-700"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              placeholder="••••••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-10 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 rounded-xl shadow-md shadow-blue-600/20 transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Signing In...
            </>
          ) : (
            "Sign In to Transport Workspace"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
