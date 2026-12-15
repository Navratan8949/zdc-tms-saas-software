import { LegalPageShell } from "@/components/public/legal-page-shell";
import { Mail, Phone, MapPin, Clock } from "lucide-react";

export default function ContactPage() {
  return (
    <LegalPageShell title="Contact Us">
      <p>
        Need help with onboarding, Razorpay SaaS billing, GST/VAHAN verification, or enterprise
        multi-branch setup? Reach out to our support team:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Mail className="size-3.5 text-blue-600" /> Support Email
          </p>
          <p className="font-bold text-slate-900">support@tmssaas.in</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Phone className="size-3.5 text-blue-600" /> Helpline
          </p>
          <p className="font-bold text-slate-900">+91 98290 00000</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <MapPin className="size-3.5 text-blue-600" /> Registered Office
          </p>
          <p className="font-bold text-slate-900">
            TMS SaaS Transport Cloud, Jaipur, Rajasthan, India - 302001
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <p className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
            <Clock className="size-3.5 text-blue-600" /> Support Hours
          </p>
          <p className="font-bold text-slate-900">Mon – Sat, 9:30 AM – 7:00 PM IST</p>
        </div>
      </div>
    </LegalPageShell>
  );
}

