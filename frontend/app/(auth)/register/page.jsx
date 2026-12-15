"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  Building2,
  User,
  Mail,
  Phone,
  Lock,
  MapPin,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/service/api";
import { setUser, fetchUser, selectUser } from "@/redux/features/userSlice";

export default function RegisterTenantPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);

  const [loading, setLoading] = useState(false);
  const [verifyingGst, setVerifyingGst] = useState(false);
  const [gstInfo, setGstInfo] = useState(null);
  const [kycModalResult, setKycModalResult] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    companyName: "",
    gstin: "",
    city: "",
    branchCode: "HO",
    fullName: "",
    phone: "",
    email: "",
    password: "",
    planId: "TRIAL",
  });

  useEffect(() => {
    if (user?.role) {
      router.replace("/admin");
    }
  }, [user, router]);

  async function handleVerifyGst() {
    if (!form.gstin || form.gstin.length !== 15) {
      toast.error("Please enter a 15-character GSTIN first");
      return;
    }
    setVerifyingGst(true);
    try {
      const res = await api.post("/gst/verify", {
        gstin: form.gstin,
        businessName: form.companyName,
      });
      const d = res.data?.data;
      setGstInfo({ ...d, verified: res.data?.verified, mode: res.data?.mode });
      setKycModalResult({
        type: "GST",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
      setForm((prev) => ({
        ...prev,
        companyName: prev.companyName || d?.tradeName || d?.legalName || "",
        city: prev.city || d?.city || d?.stateName || "",
      }));
      toast.success(res.data?.message || "GSTIN verified!");
    } catch (err) {
      setGstInfo(null);
      toast.error(err?.response?.data?.message || "Invalid GSTIN");
    } finally {
      setVerifyingGst(false);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/auth/register-tenant", form);
      const { user: newUser, token } = res.data;
      if (token && typeof window !== "undefined") {
        sessionStorage.setItem("token", token);
      }
      dispatch(setUser({ user: newUser, token }));
      await dispatch(fetchUser()).unwrap();
      toast.success("Workspace created! Welcome to your 14-day free trial.");
      router.push("/admin");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Could not create workspace"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      badge="14-Day Free Trial • No Card Required"
      headline="Launch your transport cloud in 60 seconds."
      description="Create your multi-branch workspace with atomic LR/Bilty numbering, GST billing, trip manifests, and dedicated portals."
      highlights={[
        "Instant Head Office branch & atomic LR series setup",
        "14 days free trial with ALL 20 modules unlocked",
        "Upgrade anytime to Basic, Professional, or Enterprise",
      ]}
      title="Start your 14-day free trial"
      subtitle="Set up your transport company workspace in one quick step."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">Already have an account?</span>
          <Link
            href="/login"
            className="font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Sign in instead <ArrowRight className="size-3" />
          </Link>
        </div>
      }
    >
      <form onSubmit={onSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs font-bold text-slate-700">
              Transport Company Name *
            </Label>
            <div className="relative">
              <Building2 className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                required
                placeholder="e.g. Jaipur Golden Logistics Pvt Ltd"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">Head Office City</Label>
            <div className="relative">
              <MapPin className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="e.g. Jaipur"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">Branch Code *</Label>
            <Input
              required
              maxLength={5}
              placeholder="JPR"
              value={form.branchCode}
              onChange={(e) =>
                setForm({ ...form, branchCode: e.target.value.toUpperCase() })
              }
              className="h-10 rounded-xl border-slate-200 font-mono uppercase text-sm"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs font-bold text-slate-700">
              Company GSTIN *
            </Label>
            <div className="flex gap-2">
              <Input
                required
                minLength={15}
                maxLength={15}
                placeholder="e.g. 27AAPFU0939F1ZV"
                value={form.gstin}
                onChange={(e) => {
                  setGstInfo(null);
                  setForm({
                    ...form,
                    gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                  });
                }}
                className="h-10 rounded-xl border-slate-200 font-mono uppercase text-sm flex-1"
              />
              <Button
                type="button"
                variant="outline"
                disabled={verifyingGst || form.gstin.length !== 15}
                onClick={handleVerifyGst}
                className="h-10 rounded-xl border-slate-200 text-xs font-bold shrink-0"
              >
                {verifyingGst ? (
                  <Loader2 className="size-3.5 animate-spin mr-1.5" />
                ) : (
                  <ShieldCheck className="size-3.5 mr-1.5 text-emerald-600" />
                )}
                Verify GST
              </Button>
            </div>
            {gstInfo && (
              <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 pt-0.5">
                <ShieldCheck className="size-3.5 shrink-0" />
                {gstInfo.verified
                  ? `${gstInfo.tradeName || gstInfo.legalName} • ${gstInfo.status || "Active"} (${gstInfo.stateName})`
                  : `Valid Checksum • ${gstInfo.stateName} • PAN: ${gstInfo.pan}`}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">Your Full Name *</Label>
            <div className="relative">
              <User className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                required
                placeholder="Ramesh Sharma"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-bold text-slate-700">Mobile Number *</Label>
            <div className="relative">
              <Phone className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                required
                placeholder="9829012345"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs font-bold text-slate-700">Work Email *</Label>
            <div className="relative">
              <Mail className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="email"
                required
                placeholder="owner@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs font-bold text-slate-700">Password *</Label>
            <div className="relative">
              <Lock className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="Min 6 chars"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="h-10 rounded-xl border-slate-200 pl-9 pr-9 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold h-11 rounded-xl shadow-md shadow-blue-600/20 mt-2"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Provisioning Workspace...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 size-4" />
              Create My Free SaaS Workspace
            </>
          )}
        </Button>
      </form>
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </AuthShell>
  );
}

