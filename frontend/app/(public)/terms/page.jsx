import { LegalPageShell } from "@/components/public/legal-page-shell";

export default function TermsPage() {
  return (
    <LegalPageShell title="Terms & Conditions">
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">1. Acceptance of Terms</h2>
        <p>
          By registering or using TMS SaaS Transport Cloud, you agree to comply with these Terms &amp;
          Conditions on behalf of your transport organization.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">2. Subscription &amp; Billing</h2>
        <p>
          We offer a 14-day Free Trial followed by monthly SaaS plans: Basic Transporter (₹2,999/mo),
          Professional Fleet (₹6,999/mo), and Enterprise Multi-Branch (₹14,999/mo), plus 18% GST as
          applicable under Indian GST law (SAC 998314).
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">3. Tenant Data Ownership</h2>
        <p>
          All LRs, bookings, trip sheets, invoices, and party ledgers created by your organization
          remain 100% your property in isolated multi-tenant storage.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">4. Acceptable Use</h2>
        <p>
          You agree not to misuse verification APIs (GST, PAN, DL, VAHAN RC), attempt unauthorized
          cross-tenant access, or use the platform for unlawful transport activities.
        </p>
      </section>
    </LegalPageShell>
  );
}

