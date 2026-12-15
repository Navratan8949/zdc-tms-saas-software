"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/service/auth.service";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { setUser, fetchUser, selectUser } from "@/redux/features/userSlice";
import { Eye, EyeOff, Loader2, ShieldCheck, Zap, Mail, Lock, ArrowRight } from "lucide-react";

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    email: "superadmin@tms.com",
    password: "Password@123",
  });

  useEffect(() => {
    if (user && user.role === "SUPER_ADMIN") {
      router.replace("/super-admin");
    }
  }, [user, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await login(form.email, form.password);
      if (response.user.role !== "SUPER_ADMIN") {
        toast.error("Access denied. This console is strictly for Platform Super Admins.");
        setLoading(false);
        return;
      }

      dispatch(
        setUser({
          user: response.user,
          token: response.token,
        })
      );
      await dispatch(fetchUser()).unwrap();
      toast.success("Authenticated into Super Admin Console!");
      router.push("/super-admin");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Invalid credentials"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      accent="indigo"
      badge="Platform Governance Console"
      headline="Global Multi-Tenant Control Center."
      description="Restricted infrastructure console for onboarding transporter tenants, configuring SaaS module presets, and auditing platform security."
      highlights={[
        "Onboard transport companies & assign SaaS tiers",
        "Toggle modular features per tenant in real time",
        "Monitor MRR, cluster health & global audit logs",
      ]}
      title="Super Admin Console"
      subtitle="Sign in with your platform owner credentials."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-slate-400">
            <ShieldCheck className="size-3.5 text-indigo-600" />
            Protected SaaS Infrastructure
          </span>
          <Link
            href="/login"
            className="font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Transporter Login <ArrowRight className="size-3" />
          </Link>
        </div>
      }
    >
      {/* Compact Dev Auto-Fill Pill */}
      <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Zap className="size-4 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 leading-tight">Super Admin Demo Loaded</p>
            <p className="text-[11px] text-slate-600 truncate">superadmin@tms.com</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            setForm({
              email: "superadmin@tms.com",
              password: "Password@123",
            })
          }
          className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-500 transition"
        >
          Reset
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="sa-email" className="text-xs font-bold text-slate-700">
            Super Admin Email
          </Label>
          <div className="relative">
            <Mail className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="sa-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sa-password" className="text-xs font-bold text-slate-700">
            Password
          </Label>
          <div className="relative">
            <Lock className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              id="sa-password"
              type={showPassword ? "text" : "password"}
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-10 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500"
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
          className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold h-11 rounded-xl shadow-md shadow-indigo-600/20 transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Authenticating...
            </>
          ) : (
            "Authenticate Super Admin"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
