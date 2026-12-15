"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { Mail, KeyRound, Lock, Loader2, ArrowRight, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/service/api";
import { setUser, fetchUser } from "@/redux/features/userSlice";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function handleRequestToken(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", { email });
      if (res.data?.devResetToken) {
        setToken(res.data.devResetToken);
        toast.success("Dev reset token auto-filled (valid 15 min)!");
      } else {
        toast.success(res.data?.message || "Reset instructions sent.");
      }
      setStep(2);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not process request");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/auth/reset-password", { token, newPassword });
      if (res.data?.token && typeof window !== "undefined") {
        sessionStorage.setItem("token", res.data.token);
      }
      dispatch(setUser({ user: res.data.user, token: res.data.token }));
      await dispatch(fetchUser()).unwrap();
      toast.success("Password updated! Redirecting...");
      router.push("/admin");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid or expired reset token");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      badge="Account Security & Recovery"
      headline="Recover access to your transport workspace."
      description="Request a secure time-bound reset token and set a new password in seconds."
      title={step === 1 ? "Forgot your password?" : "Set a new password"}
      subtitle={
        step === 1
          ? "Enter your registered email address to receive a 15-minute reset token."
          : "Enter your reset token and choose a new password (min 6 characters)."
      }
      footer={
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500">Remembered your password?</span>
          <Link
            href="/login"
            className="font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Back to Sign In <ArrowRight className="size-3" />
          </Link>
        </div>
      }
    >
      {step === 1 ? (
        <form onSubmit={handleRequestToken} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Work Email *</Label>
            <div className="relative">
              <Mail className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="email"
                required
                placeholder="owner@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-xl border-slate-200 pl-10"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Generate Reset Token"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Reset Token *</Label>
            <div className="relative">
              <KeyRound className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                required
                placeholder="Paste reset token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="h-11 rounded-xl border-slate-200 pl-10 font-mono text-xs"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">New Password *</Label>
            <div className="relative">
              <Lock className="size-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="password"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="h-11 rounded-xl border-slate-200 pl-10"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="size-4 mr-2" />
                Reset Password &amp; Sign In
              </>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

