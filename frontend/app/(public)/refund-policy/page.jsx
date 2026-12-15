import { LegalPageShell } from "@/components/public/legal-page-shell";

export default function RefundPolicyPage() {
  return (
    <LegalPageShell title="Refund & Cancellation Policy">
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">1. 14-Day Free Trial</h2>
        <p>
          Every new transport organization receives a 14-day Free Trial with full access before any
          paid subscription is required. We encourage you to evaluate all features during the trial.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">2. Subscription Cancellation</h2>
        <p>
          You may choose not to renew your monthly SaaS plan at any time. Your workspace remains
          active until the end of the current 30-day billing period.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">3. Refunds</h2>
        <p>
          In case of duplicate payment, accidental double deduction, or technical failure where a
          plan was not activated after payment, a full refund will be processed to the original
          payment method within 5–7 business days. Contact our support team with your Razorpay
          Payment ID and Invoice Number.
        </p>
      </section>
    </LegalPageShell>
  );
}

