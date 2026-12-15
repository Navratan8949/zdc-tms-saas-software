import { LegalPageShell } from "@/components/public/legal-page-shell";

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell title="Privacy Policy">
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">1. Information We Collect</h2>
        <p>
          We collect business registration details (Company Name, GSTIN, PAN, Branch addresses),
          operator contact details (Name, Email, Mobile), and operational transport records entered
          by your authorized users.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">2. Payment Security</h2>
        <p>
          All online subscription payments are processed securely through Razorpay. We do not store
          your credit/debit card numbers, CVV, or UPI PINs on our servers.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-slate-900">3. Data Isolation &amp; Protection</h2>
        <p>
          Each transporter workspace is strictly isolated by company ID, role-based access control,
          and encrypted JWT authentication. We never sell or share your shipper, consignee, or
          freight rate data with third parties.
        </p>
      </section>
    </LegalPageShell>
  );
}

