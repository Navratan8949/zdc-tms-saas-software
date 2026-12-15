"use client";
import { useState, useEffect } from "react";
import {
  CreditCard,
  Building2,
  Users,
  Truck,
  Sparkles,
  ShieldCheck,
  Loader2,
  Receipt,
  Download,
  CheckCircle2,
  Lock,
  Eye,
  Layers,
} from "lucide-react";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import api from "@/service/api";
import { fetchUser, selectUser } from "@/redux/features/userSlice";
import {
  AVAILABLE_TMS_MODULES,
  TMS_MODULE_CATEGORIES,
  formatPlanLabel,
} from "@/lib/tms-modules";
import { hasCompanyModule } from "@/lib/admin-permissions";
import { downloadElementAsPdf } from "@/lib/pdf-download";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

export default function AdminSubscriptionPage() {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(true);
  const [upgradingPlan, setUpgradingPlan] = useState("");
  const [sandboxOrder, setSandboxOrder] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [inspectPlan, setInspectPlan] = useState(null);
  const [data, setData] = useState({
    company: null,
    usage: { branchesUsed: 0, usersUsed: 0, vehiclesUsed: 0 },
    availablePlans: [],
    saasInvoices: [],
  });

  const loadSubscription = async () => {
    try {
      setLoading(true);
      const res = await api.get("/tenants/my-subscription");
      if (res.data?.success) {
        setData({
          company: res.data.data?.company || null,
          usage: res.data.data?.usage || {
            branchesUsed: 0,
            usersUsed: 0,
            vehiclesUsed: 0,
          },
          availablePlans: res.data.data?.availablePlans || [],
          saasInvoices: res.data.data?.saasInvoices || [],
        });
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Failed to load subscription details",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubscription();
  }, []);

  const handleVerifyPayment = async (payload) => {
    setVerifyingPayment(true);
    try {
      const res = await api.post(
        "/tenants/my-subscription/verify-payment",
        payload,
      );
      toast.success(
        res.data?.message || "Payment verified and plan activated!",
      );
      setSandboxOrder(null);
      await dispatch(fetchUser()).unwrap();
      await loadSubscription();
      if (res.data?.invoice) {
        setSelectedInvoice(res.data.invoice);
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Payment verification failed",
      );
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleStartCheckout = async (plan) => {
    if (Number(plan.pricePerMonth || 0) <= 0) {
      setUpgradingPlan(plan.planId);
      try {
        const res = await api.post("/tenants/my-subscription/upgrade", {
          planId: plan.planId,
        });
        toast.success(res.data?.message || `Switched to ${plan.planId} plan!`);
        await dispatch(fetchUser()).unwrap();
        await loadSubscription();
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to switch plan");
      } finally {
        setUpgradingPlan("");
      }
      return;
    }

    setUpgradingPlan(plan.planId);
    try {
      const res = await api.post("/tenants/my-subscription/create-order", {
        planId: plan.planId,
      });
      const order = res.data?.order;
      if (!order) {
        toast.error("Unable to initialize payment order");
        return;
      }

      if (order.sandboxMode || !order.keyId) {
        setSandboxOrder(order);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error(
          "Failed to load Razorpay Checkout. Please check your connection.",
        );
        return;
      }

      const companyInfo = data.company || user?.companyId || {};
      const options = {
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency || "INR",
        name: "TMS SaaS Cloud",
        description: `${order.planName} (Incl. 18% GST)`,
        order_id: order.orderId,
        prefill: {
          name: user?.name || companyInfo.name || "",
          email: user?.email || companyInfo.email || "",
          contact: companyInfo.phone || "",
        },
        notes: {
          invoiceNumber: order.invoiceNumber,
          planId: order.planId,
        },
        theme: { color: "#2563eb" },
        handler: async (response) => {
          await handleVerifyPayment({
            invoiceId: order.invoiceId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) => {
        toast.error(
          resp?.error?.description || "Payment failed in Razorpay Checkout",
        );
      });
      rzp.open();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to initiate payment");
    } finally {
      setUpgradingPlan("");
    }
  };

  const handleDownloadInvoicePdf = async () => {
    if (!selectedInvoice) return;
    setDownloadingPdf(true);
    try {
      await downloadElementAsPdf(
        "printable-saas-gst-invoice",
        `${selectedInvoice.invoiceNumber || "saas-gst-invoice"}.pdf`,
      );
      toast.success("SaaS GST Invoice PDF downloaded");
    } catch (err) {
      toast.error("Failed to generate invoice PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const company = data.company || user?.companyId || {};
  const limits = company.limits || {
    maxBranches: 2,
    maxUsers: 10,
    maxVehicles: 15,
  };
  const usage = data.usage || {
    branchesUsed: 0,
    usersUsed: 0,
    vehiclesUsed: 0,
  };
  const enabledModules = company.enabledModules || [];
  const activeModulesCount = AVAILABLE_TMS_MODULES.filter((m) =>
    hasCompanyModule(enabledModules, m.id),
  ).length;

  const quotaItems = [
    {
      label: "Branches & Hubs",
      used: usage.branchesUsed,
      max: limits.maxBranches || 2,
      icon: Building2,
      color: "bg-blue-600",
    },
    {
      label: "Staff & Operators",
      used: usage.usersUsed,
      max: limits.maxUsers || 10,
      icon: Users,
      color: "bg-indigo-600",
    },
    {
      label: "Registered Vehicles",
      used: usage.vehiclesUsed,
      max: limits.maxVehicles || 15,
      icon: Truck,
      color: "bg-emerald-600",
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Subscription, Plan & Quotas"
        description="Monitor your live resource quota consumption, pay online via Razorpay to activate plans, and download SaaS GST Tax Invoices."
        icon={CreditCard}
      />

      {/* Active Plan Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700">
              {company.plan || "BASIC"} PLAN
              {formatPlanLabel(company.plan)}
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
              {company.status || "ACTIVE"}
            </span>
            {company.plan === "TRIAL" && company.trialEndsAt && (
              <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                {(() => {
                  const days = Math.ceil(
                    (new Date(company.trialEndsAt).getTime() - Date.now()) /
                      86400000,
                  );
                  return days > 0
                    ? `${days} days left (Ends ${new Date(company.trialEndsAt).toLocaleDateString("en-IN")})`
                    : "Trial Expired — Please Upgrade";
                })()}
              </span>
            )}
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {company.name || "Your Transport Workspace"}
          </h2>
          <p className="text-xs text-slate-500">
            {activeModulesCount} of {AVAILABLE_TMS_MODULES.length} SaaS modules
            active for your organization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setInspectPlan({
                name: `${company.plan || "ACTIVE"} Plan`,
                planId: company.plan || "ACTIVE",
                enabledModules,
              })
            }
            className="h-8 rounded-xl text-xs font-bold border-slate-200"
          >
            <Eye className="size-3.5 mr-1.5 text-blue-600" />
            View Active Features ({activeModulesCount})
          </Button>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-emerald-600" />
            Multi-Tenant Isolated Cloud
          </span>
        </div>
      </div>

      {/* Live Quota Usage Bars */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {quotaItems.map((q) => {
          const Icon = q.icon;
          const pct =
            q.max > 0 ? Math.min(100, Math.round((q.used / q.max) * 100)) : 0;
          return (
            <div
              key={q.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-2">
                  <Icon className="size-4 text-slate-500" />
                  {q.label}
                </span>
                <span className="text-xs font-black font-mono text-slate-900 tabular-nums">
                  {loading ? "..." : `${q.used} / ${q.max}`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${pct >= 90 ? "bg-rose-600" : q.color} transition-all`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {pct}% of plan limit used
              </p>
            </div>
          );
        })}
      </div>

      {/* Upgrade / Compare Plans */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-slate-900">
            Available SaaS Plans
          </h3>
          <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Lock className="size-3.5 text-emerald-600" />
            Secured by Razorpay Checkout • 18% GST Tax Invoice generated
            automatically
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.availablePlans.map((p) => {
            const isCurrent = company.plan === p.planId;
            const isPaid = Number(p.pricePerMonth || 0) > 0;
            const durationText =
              p.planId === "12_MONTHS"
                ? "/ 12 months (1 Year)"
                : p.planId === "6_MONTHS"
                  ? "/ 6 months"
                  : p.planId === "3_MONTHS"
                    ? "/ 3 months"
                    : p.durationDays
                      ? `/ ${p.durationDays} days`
                      : "/mo";
            return (
              <div
                key={p._id}
                className={`rounded-2xl border p-5 bg-white shadow-sm flex flex-col justify-between ${
                  isCurrent
                    ? "border-blue-600 ring-2 ring-blue-600/15"
                    : "border-slate-200"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {p.planId.replace(/_/g, " ")}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Current
                      </span>
                    )}
                  </div>
                  <h4 className="text-lg font-extrabold text-slate-900 mt-1">
                    {p.name}
                  </h4>
                  <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
                    {!isPaid ? "Free" : formatInr(p.pricePerMonth)}
                    {isPaid && (
                      <span className="text-xs font-medium text-slate-500">
                        {" "}
                        {durationText}
                      </span>
                    )}
                  </p>
                  {isPaid && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      + 18% GST ({formatInr(Math.round(p.pricePerMonth * 1.18))}{" "}
                      total)
                    </p>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    {p.durationDays || 14} Days Validity •{" "}
                    {p.limits?.maxBranches} Branches • {p.limits?.maxUsers}{" "}
                    Users
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setInspectPlan({
                        name: `${p.name} (Your Assigned Modules)`,
                        planId: p.planId,
                        enabledModules,
                      })
                    }
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-800 hover:underline"
                  >
                    <Eye className="size-3" />
                    Your {activeModulesCount} Assigned Features — View
                  </button>
                </div>

                <Button
                  size="sm"
                  disabled={
                    isCurrent ||
                    !isPaid ||
                    upgradingPlan === p.planId ||
                    (user?.role !== "COMPANY_ADMIN" &&
                      user?.role !== "SUPER_ADMIN")
                  }
                  onClick={() => handleStartCheckout(p)}
                  className={`mt-5 w-full rounded-xl text-xs font-bold ${
                    isCurrent || !isPaid
                      ? "bg-slate-100 text-slate-500 hover:bg-slate-100"
                      : "bg-blue-600 hover:bg-blue-500 text-white"
                  }`}
                >
                  {upgradingPlan === p.planId ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : isCurrent ? (
                    "Active Plan"
                  ) : isPaid ? (
                    <>
                      <Sparkles className="size-3.5 mr-1.5" />
                      Pay & Activate {p.planId}
                      Pay &amp; Activate {p.name || p.planId.replace(/_/g, " ")}
                    </>
                  ) : (
                    "Trial Unavailable"
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing History & SaaS GST Invoices */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Receipt className="size-4 text-blue-600" />
              Billing History & SaaS GST Invoices
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Download tax invoices for your paid SaaS subscription renewals and
              upgrades.
            </p>
          </div>
        </div>

        {data.saasInvoices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No paid SaaS invoices yet. Activate a paid plan above to generate
            your first GST Tax Invoice.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 font-bold">Invoice #</th>
                  <th className="py-2.5 pr-4 font-bold">Plan</th>
                  <th className="py-2.5 pr-4 font-bold">Base + 18% GST</th>
                  <th className="py-2.5 pr-4 font-bold">Total Paid</th>
                  <th className="py-2.5 pr-4 font-bold">Mode</th>
                  <th className="py-2.5 pr-4 font-bold">Paid On</th>
                  <th className="py-2.5 text-right font-bold">Invoice PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.saasInvoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-mono font-bold text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-700">
                      {inv.planName} ({inv.planId})
                    </td>
                    <td className="py-3 pr-4 text-slate-600 tabular-nums">
                      {formatInr(inv.baseAmount)} + {formatInr(inv.gstAmount)}
                    </td>
                    <td className="py-3 pr-4 font-extrabold text-slate-900 tabular-nums">
                      {formatInr(inv.totalAmount)}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {inv.paymentMode === "RAZORPAY"
                          ? "RAZORPAY"
                          : "TEST CHECKOUT"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {inv.paidAt
                        ? new Date(inv.paidAt).toLocaleDateString("en-IN")
                        : "-"}
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedInvoice(inv)}
                        className="h-7 rounded-lg text-[11px] font-bold"
                      >
                        <Download className="size-3 mr-1" />
                        View / PDF
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sandbox Test Checkout Modal (used when Razorpay live keys are not set in .env) */}
      <Dialog
        open={!!sandboxOrder}
        onOpenChange={(open) => !open && setSandboxOrder(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <CreditCard className="size-5 text-blue-600" />
              Razorpay Test Checkout
            </DialogTitle>
            <DialogDescription>
              Sandbox mode active (live Razorpay keys not configured in backend
              .env). Confirm test payment to activate your plan and generate a
              GST invoice.
            </DialogDescription>
          </DialogHeader>

          {sandboxOrder && (
            <div className="space-y-4 pt-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Plan</span>
                  <span className="font-bold text-slate-900">
                    {sandboxOrder.planName} ({sandboxOrder.planId})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice #</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {sandboxOrder.invoiceNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Subscription</span>
                  <span className="tabular-nums font-semibold">
                    {formatInr(sandboxOrder.baseAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">GST (18%)</span>
                  <span className="tabular-nums font-semibold">
                    {formatInr(sandboxOrder.gstAmount)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-black text-slate-900">
                  <span>Total Payable</span>
                  <span className="tabular-nums">
                    {formatInr(sandboxOrder.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSandboxOrder(null)}
                  disabled={verifyingPayment}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() =>
                    handleVerifyPayment({
                      invoiceId: sandboxOrder.invoiceId,
                      sandboxConfirmed: true,
                    })
                  }
                  disabled={verifyingPayment}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  {verifyingPayment ? (
                    <Loader2 className="size-4 animate-spin mr-1.5" />
                  ) : (
                    <CheckCircle2 className="size-4 mr-1.5" />
                  )}
                  Pay {formatInr(sandboxOrder.totalAmount)} (Test)
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* SaaS GST Tax Invoice Preview & PDF Download Modal */}
      <Dialog
        open={!!selectedInvoice}
        onOpenChange={(open) => !open && setSelectedInvoice(null)}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Receipt className="size-5 text-blue-600" />
              SaaS GST Tax Invoice
            </DialogTitle>
            <DialogDescription>
              Official tax invoice for your TMS SaaS subscription payment.
            </DialogDescription>
          </DialogHeader>

          {selectedInvoice && (
            <div className="space-y-4">
              <div
                id="printable-saas-gst-invoice"
                className="rounded-xl border border-slate-300 bg-white p-6 text-slate-900 space-y-5 text-xs"
              >
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">
                      TAX INVOICE (SAAS SUBSCRIPTION)
                    </p>
                    <h4 className="text-lg font-black text-slate-900 mt-0.5">
                      TMS SaaS Transport Cloud
                    </h4>
                    <p className="text-slate-600 mt-1">
                      Supplier GSTIN:{" "}
                      <span className="font-mono font-bold">
                        27AABCT1234F1Z5
                      </span>
                    </p>
                    <p className="text-slate-600">
                      SAC Code: 998314 (SaaS & Cloud Hosting)
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-mono text-sm font-black text-slate-900">
                      {selectedInvoice.invoiceNumber}
                    </p>
                    <p className="text-slate-600">
                      Date:{" "}
                      {selectedInvoice.paidAt
                        ? new Date(selectedInvoice.paidAt).toLocaleDateString(
                            "en-IN",
                          )
                        : "-"}
                    </p>
                    <span className="inline-block rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                      PAID • {selectedInvoice.paymentMode}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Billed To
                    </p>
                    <p className="font-extrabold text-slate-900 mt-0.5">
                      {company.name || "Transport Company"}
                    </p>
                    <p className="text-slate-600">{company.email || "-"}</p>
                    <p className="text-slate-600">
                      GSTIN:{" "}
                      <span className="font-mono font-semibold">
                        {company.gstin || "Unregistered"}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Payment Reference
                    </p>
                    <p className="font-mono text-[11px] text-slate-800 mt-0.5">
                      Order: {selectedInvoice.razorpayOrderId || "-"}
                    </p>
                    <p className="font-mono text-[11px] text-slate-800">
                      Payment: {selectedInvoice.razorpayPaymentId || "-"}
                    </p>
                  </div>
                </div>

                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 text-left text-[11px] uppercase text-slate-600">
                      <th className="py-2 font-bold">Description</th>
                      <th className="py-2 font-bold">SAC</th>
                      <th className="py-2 text-right font-bold">
                        Amount (INR)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-3">
                        <p className="font-bold text-slate-900">
                          {selectedInvoice.planName} ({selectedInvoice.planId})
                          — Monthly Plan
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Period:{" "}
                          {selectedInvoice.billingPeriodStart
                            ? new Date(
                                selectedInvoice.billingPeriodStart,
                              ).toLocaleDateString("en-IN")
                            : "-"}{" "}
                          to{" "}
                          {selectedInvoice.billingPeriodEnd
                            ? new Date(
                                selectedInvoice.billingPeriodEnd,
                              ).toLocaleDateString("en-IN")
                            : "-"}
                        </p>
                      </td>
                      <td className="py-3 font-mono text-slate-700">998314</td>
                      <td className="py-3 text-right font-semibold tabular-nums">
                        {formatInr(selectedInvoice.baseAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 text-slate-700" colSpan={2}>
                        GST @ {selectedInvoice.gstRate || 18}% (IGST / CGST +
                        SGST)
                      </td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {formatInr(selectedInvoice.gstAmount)}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-black text-sm text-slate-900">
                      <td className="py-3 px-2" colSpan={2}>
                        Total Amount Paid
                      </td>
                      <td className="py-3 px-2 text-right tabular-nums">
                        {formatInr(selectedInvoice.totalAmount)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-[10px] text-slate-500 border-t border-slate-200 pt-3">
                  This is a computer-generated GST Tax Invoice for TMS SaaS
                  Cloud subscription services.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setSelectedInvoice(null)}
                >
                  Close
                </Button>
                <Button
                  onClick={handleDownloadInvoicePdf}
                  disabled={downloadingPdf}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold"
                >
                  {downloadingPdf ? (
                    <Loader2 className="size-4 animate-spin mr-1.5" />
                  ) : (
                    <Download className="size-4 mr-1.5" />
                  )}
                  Download GST Invoice PDF
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Plan Features & Included Modules Breakdown Modal */}
      <Dialog
        open={!!inspectPlan}
        onOpenChange={(open) => !open && setInspectPlan(null)}
      >
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <Layers className="size-5 text-blue-600" />
              {inspectPlan?.name} ({inspectPlan?.planId}) — Included Features
            </DialogTitle>
            <DialogDescription>
              {
                AVAILABLE_TMS_MODULES.filter((m) =>
                  hasCompanyModule(inspectPlan?.enabledModules || [], m.id),
                ).length
              }{" "}
              of {AVAILABLE_TMS_MODULES.length} SaaS modules are included in
              this plan.
            </DialogDescription>
          </DialogHeader>

          {inspectPlan && (
            <div className="space-y-4 pt-2">
              {TMS_MODULE_CATEGORIES.map((cat) => {
                const catModules = AVAILABLE_TMS_MODULES.filter(
                  (m) => m.category === cat.id,
                );
                if (catModules.length === 0) return null;
                return (
                  <div key={cat.id} className="space-y-2">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      {cat.label}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {catModules.map((mod) => {
                        const included = hasCompanyModule(
                          inspectPlan.enabledModules || [],
                          mod.id,
                        );
                        return (
                          <div
                            key={mod.id}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                              included
                                ? "border-emerald-200 bg-emerald-50/50 text-slate-900"
                                : "border-slate-200 bg-slate-50/60 text-slate-400"
                            }`}
                          >
                            {included ? (
                              <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Lock className="size-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p
                                className={`font-bold ${included ? "text-slate-900" : "text-slate-500"}`}
                              >
                                {mod.label}
                              </p>
                              <p
                                className={`text-[11px] mt-0.5 ${included ? "text-slate-600" : "text-slate-400"}`}
                              >
                                {mod.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={() => setInspectPlan(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
