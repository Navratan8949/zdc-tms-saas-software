"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/page-header";
import { useSelector, useDispatch } from "react-redux";
import { selectUser, fetchUser } from "@/redux/features/userSlice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import api from "@/service/api";
import { updatePassword } from "@/service/auth.service";
import { updateCompanyProfile } from "@/service/tenant.service";
import { KycVerificationModal } from "@/components/common/kyc-verification-modal";
import {
  Building2,
  ShieldCheck,
  Lock,
  User,
  Loader2,
  Upload,
  Image as ImageIcon,
  MapPin,
  CreditCard,
  FileText,
  Trash2,
  CheckCircle2,
  Sparkles,
  Phone,
  Mail,
  Receipt,
  QrCode,
  Globe,
  Clock,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";

function ProfileContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const [verifyingCompanyGst, setVerifyingCompanyGst] = useState(false);
  const [verifyingCompanyPan, setVerifyingCompanyPan] = useState(false);
  const [verifyingCompanyBank, setVerifyingCompanyBank] = useState(false);
  const [kycModalResult, setKycModalResult] = useState(null);

  const handleVerifyCompanyBank = async () => {
    const accountNumber = String(companyForm?.bankDetails?.accountNumber || "").trim();
    const ifsc = String(companyForm?.bankDetails?.ifscCode || "").trim().toUpperCase();
    if (!accountNumber || ifsc.length !== 11) {
      toast.error("Enter valid Account Number and 11-character IFSC Code first");
      return;
    }
    setVerifyingCompanyBank(true);
    try {
      const res = await api.post("/gst/verify-bank", { accountNumber, ifsc });
      const d = res.data?.data || {};
      setCompanyForm((prev) => ({
        ...prev,
        bankDetails: {
          ...(prev.bankDetails || {}),
          bankName: prev.bankDetails?.bankName || d.bankName || "",
          branchName: prev.bankDetails?.branchName || d.branchName || "",
          accountHolderName:
            prev.bankDetails?.accountHolderName || d.accountHolderName || "",
        },
      }));
      toast.success(res.data?.message || "Bank Account verified!");
      setKycModalResult({
        type: "BANK",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid Bank Account / IFSC");
    } finally {
      setVerifyingCompanyBank(false);
    }
  };

  const handleVerifyCompanyPan = async () => {
    const pan = String(companyForm?.pan || "").trim().toUpperCase();
    if (pan.length !== 10) {
      toast.error("Please enter a 10-character PAN first");
      return;
    }
    setVerifyingCompanyPan(true);
    try {
      const res = await api.post("/gst/verify-pan", {
        pan,
        name: companyForm.legalName || companyForm.name,
      });
      const d = res.data?.data || {};
      setCompanyForm((prev) => ({
        ...prev,
        pan,
        legalName: prev.legalName || d.registeredName || "",
      }));
      toast.success(res.data?.message || "PAN verified!");
      setKycModalResult({
        type: "PAN",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid PAN");
    } finally {
      setVerifyingCompanyPan(false);
    }
  };

  const handleVerifyCompanyGst = async () => {
    const gstin = String(companyForm?.gstin || "").trim().toUpperCase();
    if (gstin.length !== 15) {
      toast.error("Please enter a 15-character GSTIN first");
      return;
    }
    setVerifyingCompanyGst(true);
    try {
      const res = await api.post("/gst/verify", {
        gstin,
        businessName: companyForm.legalName || companyForm.name,
      });
      const d = res.data?.data || {};
      setCompanyForm((prev) => ({
        ...prev,
        gstin,
        pan: prev.pan || d.pan || "",
        legalName: prev.legalName || d.legalName || d.tradeName || "",
        name: prev.name || d.tradeName || d.legalName || "",
        address: {
          ...(prev.address || {}),
          line1: prev.address?.line1 || d.address || "",
          city: prev.address?.city || d.city || "",
          state: prev.address?.state || d.stateName || d.state || "",
          pincode: prev.address?.pincode || d.pincode || "",
        },
      }));
      toast.success(res.data?.message || "GSTIN verified!");
      setKycModalResult({
        type: "GST",
        verified: res.data?.verified,
        mode: res.data?.mode,
        message: res.data?.message,
        ekoError: res.data?.ekoError,
        data: d,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid GSTIN");
    } finally {
      setVerifyingCompanyGst(false);
    }
  };

  const activeTab = searchParams.get("tab") || "company";

  const setTab = (tab) => {
    router.push(`/admin/profile?tab=${tab}`);
  };

  const [savingCompany, setSavingCompany] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const logoInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  // User Profile Form
  const [userForm, setUserForm] = useState({
    fullName: "",
    phone: "",
    avatar: { url: "" },
  });

  // Company Form
  const [companyForm, setCompanyForm] = useState({
    name: "",
    legalName: "",
    phone: "",
    email: "",
    gstin: "",
    pan: "",
    logo: { url: "" },
    address: { street: "", city: "", state: "", pincode: "" },
    bankDetails: {
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      accountHolder: "",
      upiId: "",
    },
    settings: {
      lrTerms: "Goods carried at owner's risk.",
      invoiceTerms: "Payment due within 15 days.",
      currency: "INR",
      timezone: "Asia/Kolkata",
    },
  });

  // Password Form
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (user) {
      setUserForm({
        fullName: user.fullName || "",
        phone: user.phone || "",
        avatar: { url: user.avatar?.url || "" },
      });

      if (user.companyId) {
        setCompanyForm({
          name: user.companyId.name || "",
          legalName: user.companyId.legalName || "",
          phone: user.companyId.phone || "",
          email: user.companyId.email || "",
          gstin: user.companyId.gstin || "",
          pan: user.companyId.pan || "",
          logo: { url: user.companyId.logo?.url || "" },
          address: {
            street: user.companyId.address?.street || "",
            city: user.companyId.address?.city || "",
            state: user.companyId.address?.state || "",
            pincode: user.companyId.address?.pincode || "",
          },
          bankDetails: {
            bankName: user.companyId.bankDetails?.bankName || "",
            accountNumber: user.companyId.bankDetails?.accountNumber || "",
            ifscCode: user.companyId.bankDetails?.ifscCode || "",
            accountHolder: user.companyId.bankDetails?.accountHolder || "",
            upiId: user.companyId.bankDetails?.upiId || "",
          },
          settings: {
            lrTerms:
              user.companyId.settings?.lrTerms ||
              "Goods carried at owner's risk under standard freight conditions.",
            invoiceTerms:
              user.companyId.settings?.invoiceTerms ||
              "Payment due within 15 days of bill presentation.",
            currency: user.companyId.settings?.currency || "INR",
            timezone: user.companyId.settings?.timezone || "Asia/Kolkata",
          },
        });
      }
    }
  }, [user]);

  // Image Upload Handler
  const handleFileUpload = async (file, type) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (PNG, JPG, WebP, SVG).");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      if (type === "logo") setUploadingLogo(true);
      if (type === "avatar") setUploadingAvatar(true);

      const res = await api.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const fileUrl = res.data?.url;
      if (!fileUrl) throw new Error("Upload response missing URL");

      const backendOrigin =
        process.env.NEXT_PUBLIC_API_URL?.replace("/api/v1", "") || "http://localhost:5001";
      const fullUrl = fileUrl.startsWith("http") ? fileUrl : `${backendOrigin}${fileUrl}`;

      if (type === "logo") {
        setCompanyForm((prev) => ({
          ...prev,
          logo: { url: fullUrl },
        }));
        toast.success("Company logo uploaded! Click 'Save Settings' to apply.");
      } else if (type === "avatar") {
        setUserForm((prev) => ({
          ...prev,
          avatar: { url: fullUrl },
        }));
        await api.put("/auth/me", { avatar: { url: fullUrl } });
        toast.success("Profile avatar updated successfully!");
        dispatch(fetchUser());
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to upload image");
    } finally {
      if (type === "logo") setUploadingLogo(false);
      if (type === "avatar") setUploadingAvatar(false);
    }
  };

  const handleUserUpdate = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await api.put("/auth/me", {
        fullName: userForm.fullName,
        phone: userForm.phone,
        avatar: userForm.avatar,
      });
      toast.success("Operator profile updated successfully!");
      dispatch(fetchUser());
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update profile");
    } finally {
      setSavingUser(false);
    }
  };

  const handleCompanyUpdate = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      await updateCompanyProfile(companyForm);
      toast.success("Company settings and branding saved successfully!");
      dispatch(fetchUser());
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update company settings");
    } finally {
      setSavingCompany(false);
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New password and confirm password do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(passwordForm.currentPassword, passwordForm.newPassword);
      toast.success("Password changed successfully!");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to change password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-6xl">
      {/* Page Header */}
      <AdminPageHeader
        title="Company Settings & Branding"
        description="Configure transporter corporate identity, official company logo, GSTIN & tax registry, bank accounts, and print conditions."
      />

      {/* Tabs Navigation Bar - Matching Masters & Reports */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setTab("company")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-sm ${
            activeTab === "company"
              ? "bg-blue-600 text-white shadow-blue-500/20"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Building2 className="size-4" /> Company Profile & Branding
        </button>

        <button
          onClick={() => setTab("address_bank")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-sm ${
            activeTab === "address_bank"
              ? "bg-blue-600 text-white shadow-blue-500/20"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <CreditCard className="size-4" /> Head Office & Bank Accounts
        </button>

        <button
          onClick={() => setTab("terms")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-sm ${
            activeTab === "terms"
              ? "bg-blue-600 text-white shadow-blue-500/20"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <FileText className="size-4" /> LR & Invoice Print Terms
        </button>

        <button
          onClick={() => setTab("security")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-sm ${
            activeTab === "security"
              ? "bg-blue-600 text-white shadow-blue-500/20"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Lock className="size-4" /> Admin Profile & Security
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: COMPANY PROFILE, BRANDING & LOGO */}
      {/* ========================================================= */}
      {activeTab === "company" && user?.companyId && (
        <form onSubmit={handleCompanyUpdate} className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <Building2 className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Company Branding & Logistics Identity
                  </h3>
                  <p className="text-xs text-slate-500">
                    Transporter branding for bills of lading (LR), consignment notes, and tax invoices
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 border border-blue-200">
                  Plan: {user.companyId.plan || "BASIC PLAN"}
                </span>
              </div>
            </div>

            {/* Logo Upload Section */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
              <Label className="text-xs font-bold text-slate-800 uppercase tracking-wider block mb-3">
                Transporter Company Logo
              </Label>

              <div className="flex flex-wrap items-center gap-6">
                <div className="relative flex h-24 w-44 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white p-3 overflow-hidden shadow-sm">
                  {companyForm.logo?.url ? (
                    <img
                      src={companyForm.logo.url}
                      alt="Company Logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-slate-400">
                      <ImageIcon className="size-8 mx-auto mb-1 opacity-60" />
                      <span className="text-[10px] font-bold block text-slate-500">No Logo Uploaded</span>
                    </div>
                  )}
                  {uploadingLogo && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Loader2 className="size-6 animate-spin text-white" />
                    </div>
                  )}
                </div>

                <div className="space-y-2 flex-1 min-w-[240px]">
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={(e) => handleFileUpload(e.target.files?.[0], "logo")}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={uploadingLogo}
                      className="rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-white flex items-center gap-2 shadow-sm"
                    >
                      <Upload className="size-3.5" /> Upload Company Logo
                    </Button>
                    {companyForm.logo?.url && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setCompanyForm({ ...companyForm, logo: { url: "" } })
                        }
                        className="h-9 w-9 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Visible on LR/Bilty prints, trip sheets, driver settlements, and customer invoices. Transparent PNG or SVG recommended (Max 5MB).
                  </p>
                </div>
              </div>
            </div>

            {/* Company Legal & Tax Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <Label className="text-xs font-bold text-slate-700">Display Brand Name</Label>
                <Input
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  placeholder="e.g. Jaipur Golden Logistics"
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-semibold"
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Legal Registered Name</Label>
                <Input
                  value={companyForm.legalName}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, legalName: e.target.value })
                  }
                  placeholder="e.g. Jaipur Golden Logistics Private Limited"
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Official Company Phone</Label>
                <Input
                  value={companyForm.phone}
                  onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                  placeholder="e.g. +91 98290 12345"
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Official Company Email</Label>
                <Input
                  type="email"
                  value={companyForm.email}
                  onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                  placeholder="e.g. billing@jaipurgolden.com"
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">GSTIN (15 Digits)</Label>
                <div className="mt-1.5 flex gap-1.5">
                  <Input
                    value={companyForm.gstin}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    placeholder="e.g. 08ABCDE1234F1Z5"
                    maxLength={15}
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase font-bold text-blue-700 flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingCompanyGst || (companyForm.gstin || "").length !== 15}
                    onClick={handleVerifyCompanyGst}
                    className="rounded-xl border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingCompanyGst ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Company PAN (10 Digits)</Label>
                <div className="mt-1.5 flex gap-1.5">
                  <Input
                    value={companyForm.pan}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                    placeholder="e.g. ABCDE1234F"
                    maxLength={10}
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase font-bold flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingCompanyPan || (companyForm.pan || "").length !== 10}
                    onClick={handleVerifyCompanyPan}
                    className="rounded-xl border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingCompanyPan ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {/* Live Corporate Letterhead Preview Snippet */}
            <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50/30 p-5">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="size-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Live Letterhead & Document Header Preview
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="size-14 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-1 overflow-hidden">
                    {companyForm.logo?.url ? (
                      <img
                        src={companyForm.logo.url}
                        alt="Logo"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Building2 className="size-6 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 uppercase">
                      {companyForm.name || "YOUR COMPANY NAME"}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {companyForm.legalName || "Legal Registered Entity"}
                    </p>
                    <p className="text-[11px] font-mono text-slate-600 mt-0.5">
                      GSTIN: <span className="font-bold text-blue-700">{companyForm.gstin || "NOT CONFIGURED"}</span> | PAN: <span className="font-bold">{companyForm.pan || "-"}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right text-xs text-slate-500">
                  <p className="font-bold text-slate-700">Official Transport Document</p>
                  <p className="text-[11px] text-emerald-700 font-semibold flex items-center justify-end gap-1 mt-0.5">
                    <CheckCircle2 className="size-3" /> Valid for GST Tax Invoices & LRs
                  </p>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={savingCompany}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-2 px-6 py-2.5"
              >
                {savingCompany ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="size-4" /> Save Company Profile & Branding
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================= */}
      {/* TAB 2: HEAD OFFICE & BANK ACCOUNTS */}
      {/* ========================================================= */}
      {activeTab === "address_bank" && user?.companyId && (
        <form onSubmit={handleCompanyUpdate} className="space-y-6">
          {/* Physical Headquarters Address */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <MapPin className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Registered Head Office Address
                </h3>
                <p className="text-xs text-slate-500">
                  Physical headquarters address printed on GST bilty notes and tax vouchers
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-1">
              <div className="sm:col-span-2">
                <Label className="text-xs font-bold text-slate-700">Street / Premise / Building</Label>
                <Input
                  placeholder="e.g. Plot No 12, Transport Nagar"
                  value={companyForm.address.street}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      address: { ...companyForm.address, street: e.target.value },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">City / District</Label>
                <Input
                  placeholder="e.g. Jaipur"
                  value={companyForm.address.city}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      address: { ...companyForm.address, city: e.target.value },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">State & Pincode</Label>
                <div className="flex gap-2 mt-1.5">
                  <Input
                    placeholder="Rajasthan"
                    value={companyForm.address.state}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        address: { ...companyForm.address, state: e.target.value },
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-medium flex-1"
                  />
                  <Input
                    placeholder="302003"
                    value={companyForm.address.pincode}
                    maxLength={6}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        address: { ...companyForm.address, pincode: e.target.value },
                      })
                    }
                    className="w-24 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bank Details for Billing */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <CreditCard className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Bank Details (Printed on Tax Invoices & Settlement Receipts)
                </h3>
                <p className="text-xs text-slate-500">
                  Corporate bank account for receiving client freight remittances via RTGS/NEFT/IMPS
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <Label className="text-xs font-bold text-slate-700">Bank Name</Label>
                <Input
                  placeholder="e.g. HDFC Bank Ltd"
                  value={companyForm.bankDetails.bankName}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      bankDetails: {
                        ...companyForm.bankDetails,
                        bankName: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Account Number</Label>
                <Input
                  placeholder="e.g. 50200012345678"
                  value={companyForm.bankDetails.accountNumber}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      bankDetails: {
                        ...companyForm.bankDetails,
                        accountNumber: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-mono font-bold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Account Holder Name</Label>
                <Input
                  placeholder="e.g. Jaipur Golden Logistics Ltd"
                  value={companyForm.bankDetails.accountHolder}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      bankDetails: {
                        ...companyForm.bankDetails,
                        accountHolder: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">IFSC Code (11 Digits)</Label>
                <div className="mt-1.5 flex gap-1.5">
                  <Input
                    placeholder="e.g. HDFC0001234"
                    maxLength={11}
                    value={companyForm.bankDetails.ifscCode}
                    onChange={(e) =>
                      setCompanyForm({
                        ...companyForm,
                        bankDetails: {
                          ...companyForm.bankDetails,
                          ifscCode: e.target.value.toUpperCase(),
                        },
                      })
                    }
                    className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase font-bold text-blue-700 flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={
                      verifyingCompanyBank ||
                      !companyForm.bankDetails.accountNumber ||
                      (companyForm.bankDetails.ifscCode || "").length !== 11
                    }
                    onClick={handleVerifyCompanyBank}
                    className="rounded-xl border-slate-200 text-xs font-bold shrink-0"
                  >
                    {verifyingCompanyBank ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify Bank
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <Label className="text-xs font-bold text-slate-700">UPI ID / Virtual Payment Address</Label>
                <Input
                  placeholder="e.g. jaipurgolden@hdfcbank"
                  value={companyForm.bankDetails.upiId}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      bankDetails: {
                        ...companyForm.bankDetails,
                        upiId: e.target.value,
                      },
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                />
              </div>
            </div>

            {/* Virtual Passbook Card */}
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50/40 p-5 mt-2">
              <div className="flex items-center gap-2 mb-2 text-xs font-bold text-blue-900 uppercase tracking-wider">
                <QrCode className="size-4 text-blue-600" /> Invoice Payment Remittance Slip
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 text-[11px]">Bank:</span>
                  <p className="font-bold text-slate-900">{companyForm.bankDetails.bankName || "Not Provided"}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px]">Account #:</span>
                  <p className="font-mono font-bold text-slate-900">{companyForm.bankDetails.accountNumber || "Not Provided"}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px]">IFSC Code:</span>
                  <p className="font-mono font-bold text-blue-700">{companyForm.bankDetails.ifscCode || "Not Provided"}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px]">UPI VPA:</span>
                  <p className="font-bold text-slate-800">{companyForm.bankDetails.upiId || "None"}</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={savingCompany}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-2 px-6 py-2.5"
              >
                {savingCompany ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="size-4" /> Save Address & Bank Accounts
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================= */}
      {/* TAB 3: LR & INVOICE PRINT TERMS */}
      {/* ========================================================= */}
      {activeTab === "terms" && user?.companyId && (
        <form onSubmit={handleCompanyUpdate} className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <FileText className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Default Terms, Conditions & Print Policies
                </h3>
                <p className="text-xs text-slate-500">
                  Standard legal disclaimers, demurrage clauses, and jurisdiction printed on commercial documentation
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <Receipt className="size-4 text-amber-600" />
                  Consignment Note (LR/Bilty) Terms & Conditions
                </Label>
                <textarea
                  rows={6}
                  value={companyForm.settings.lrTerms}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      settings: {
                        ...companyForm.settings,
                        lrTerms: e.target.value,
                      },
                    })
                  }
                  placeholder="Goods carried at owner's risk..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed font-sans shadow-inner"
                />
                <p className="text-[11px] text-slate-400">
                  Printed on standard 3-copy bilties (Consignor, Consignee, Driver/Office copy).
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-2">
                  <CreditCard className="size-4 text-blue-600" />
                  GST Tax Invoice Payment & Demurrage Terms
                </Label>
                <textarea
                  rows={6}
                  value={companyForm.settings.invoiceTerms}
                  onChange={(e) =>
                    setCompanyForm({
                      ...companyForm,
                      settings: {
                        ...companyForm.settings,
                        invoiceTerms: e.target.value,
                      },
                    })
                  }
                  placeholder="Payment due within 15 days of bill submission..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed font-sans shadow-inner"
                />
                <p className="text-[11px] text-slate-400">
                  Printed on Corporate Freight Tax Invoices with halting charges and interest terms.
                </p>
              </div>
            </div>

            {/* Regional & Timezone settings */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Globe className="size-3.5 text-slate-400" /> Billing Currency
                </Label>
                <Input
                  disabled
                  value={`${companyForm.settings.currency || "INR"} - Indian Rupee (₹)`}
                  className="mt-1.5 rounded-xl border-slate-200 bg-slate-50 text-xs text-slate-600 font-semibold"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Clock className="size-3.5 text-slate-400" /> Timezone
                </Label>
                <Input
                  disabled
                  value={`${companyForm.settings.timezone || "Asia/Kolkata"} (GMT +05:30)`}
                  className="mt-1.5 rounded-xl border-slate-200 bg-slate-50 text-xs text-slate-600 font-semibold"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={savingCompany}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-2 px-6 py-2.5"
              >
                {savingCompany ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="size-4" /> Save Terms & Conditions
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================= */}
      {/* TAB 4: ADMIN PROFILE & SECURITY */}
      {/* ========================================================= */}
      {activeTab === "security" && (
        <div className="space-y-6">
          {/* Operator Identity & Avatar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-6">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <User className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">User Identity & Profile Avatar</h3>
                <p className="text-xs text-slate-500">Your registered operator credentials and profile image</p>
              </div>
            </div>

            <form onSubmit={handleUserUpdate} className="space-y-5">
              {/* Avatar Upload Preview Row */}
              <div className="flex flex-wrap items-center gap-6">
                <div className="relative flex size-20 shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 overflow-hidden shadow-inner">
                  {userForm.avatar?.url ? (
                    <img
                      src={userForm.avatar.url}
                      alt="Profile Avatar"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-black text-slate-400">
                      {user?.fullName?.charAt(0) || "U"}
                    </span>
                  )}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Loader2 className="size-6 animate-spin text-white" />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <input
                    type="file"
                    ref={avatarInputRef}
                    onChange={(e) => handleFileUpload(e.target.files?.[0], "avatar")}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 shadow-sm"
                    >
                      <Upload className="size-3.5" /> Upload Avatar Photo
                    </Button>
                    {userForm.avatar?.url && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setUserForm({ ...userForm, avatar: { url: "" } });
                          api.put("/auth/me", { avatar: { url: "" } }).then(() => {
                            dispatch(fetchUser());
                            toast.success("Avatar removed");
                          });
                        }}
                        className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Recommended: 200x200px JPG, PNG, or WebP. Max 5MB.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <Label className="text-xs font-bold text-slate-700">Full Name</Label>
                  <Input
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                    className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                    required
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Phone Number</Label>
                  <Input
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs font-medium"
                  />
                </div>
                <div>
                  <Label className="text-xs font-bold text-slate-700">Registered Email</Label>
                  <Input
                    disabled
                    value={user?.email || ""}
                    className="mt-1.5 rounded-xl border-slate-200 bg-slate-50 text-xs text-slate-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 px-6 py-2.5"
                >
                  {savingUser ? <Loader2 className="size-4 animate-spin" /> : "Save Profile Details"}
                </Button>
              </div>
            </form>
          </div>

          {/* Change Password & Security */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-5">
              <div className="flex size-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <Lock className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password & Security</h3>
                <p className="text-xs text-slate-500">Update your security passkey for logging into TMS Cloud</p>
              </div>
            </div>

            <form onSubmit={handlePasswordUpdate} className="space-y-4 max-w-lg">
              <div>
                <Label className="text-xs font-bold text-slate-700">Current Password</Label>
                <div className="relative mt-1.5">
                  <Input
                    type={showCurrentPassword ? "text" : "password"}
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        currentPassword: e.target.value,
                      })
                    }
                    className="pr-10 rounded-xl border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showCurrentPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">New Password</Label>
                <div className="relative mt-1.5">
                  <Input
                    type={showNewPassword ? "text" : "password"}
                    required
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    className="pr-10 rounded-xl border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Confirm New Password</Label>
                <Input
                  type="password"
                  required
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="mt-1.5 rounded-xl border-slate-200 bg-white text-xs"
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={savingPassword}
                  className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md shadow-purple-600/20 px-6 py-2.5"
                >
                  {savingPassword ? "Updating Password..." : "Update Security Password"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <KycVerificationModal result={kycModalResult} onClose={() => setKycModalResult(null)} />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[500px]">
          <Loader2 className="size-8 text-blue-600 animate-spin" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
