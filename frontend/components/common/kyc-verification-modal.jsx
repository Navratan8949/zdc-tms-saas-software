"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Building2,
  CreditCard,
  IdCard,
  Truck,
  Landmark,
} from "lucide-react";

const TYPE_META = {
  GST: { title: "GSTIN Verification Report", icon: Building2 },
  PAN: { title: "PAN Verification Report", icon: CreditCard },
  DL: { title: "Driving License (Sarathi) Report", icon: IdCard },
  RC: { title: "Vehicle & RC (VAHAN) Report", icon: Truck },
  BANK: { title: "Bank Account (Penny Drop) Report", icon: Landmark },
};

function DetailRow({ label, value, mono = false }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`text-xs font-bold text-slate-900 mt-0.5 break-words ${mono ? "font-mono" : ""}`}>
        {String(value)}
      </p>
    </div>
  );
}

export function KycVerificationModal({ result, onClose }) {
  if (!result) return null;
  const { type = "GST", verified = false, mode, message, ekoError, data = {} } = result;
  const meta = TYPE_META[type] || TYPE_META.GST;
  const Icon = meta.icon;

  return (
    <Dialog open={!!result} onOpenChange={(open) => !open && onClose?.()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-900">
            <Icon className="size-5 text-blue-600" />
            {meta.title}
          </DialogTitle>
          <DialogDescription>
            {verified
              ? "Live government registry details fetched and auto-filled into your form."
              : "Free format/checksum verification completed."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-1">
          {/* Status Banner */}
          <div
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${
              verified
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            {verified ? (
              <CheckCircle2 className="size-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold uppercase tracking-wider text-[11px]">
                  {verified ? "Eko Live Verified" : "Free Format / Checksum Valid"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    verified ? "bg-emerald-200/70 text-emerald-900" : "bg-amber-200/70 text-amber-900"
                  }`}
                >
                  {mode || (verified ? "EKO_LIVE" : "FORMAT_ONLY")}
                </span>
              </div>
              <p className="text-xs leading-relaxed">{message}</p>
              {!verified && ekoError && (
                <p className="text-[11px] font-medium text-amber-800">
                  Live Eko Status: <span className="font-mono font-bold">{ekoError}</span> (Recharge Eko wallet to unlock full live Govt data)
                </p>
              )}
            </div>
          </div>

          {/* Type-Specific Structured Details */}
          {type === "GST" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DetailRow label="GSTIN" value={data.gstin} mono />
              <DetailRow label="PAN Number" value={data.pan} mono />
              <DetailRow label="Legal Business Name" value={data.legalName} />
              <DetailRow label="Trade Name" value={data.tradeName} />
              <DetailRow label="GST Status" value={data.status} />
              <DetailRow
                label="State & Code"
                value={data.stateName ? `${data.stateName} (${data.stateCode || ""})` : data.state}
              />
              <DetailRow label="Taxpayer Type" value={data.taxpayerType} />
              <DetailRow label="Constitution" value={data.constitution} />
              <DetailRow label="Registration Date" value={data.registrationDate} />
              <DetailRow label="City / District" value={data.city} />
              <DetailRow label="Pincode" value={data.pincode} mono />
              <div className="sm:col-span-2">
                <DetailRow label="Principal Place of Business" value={data.address} />
              </div>
            </div>
          )}

          {type === "PAN" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DetailRow label="PAN Number" value={data.pan} mono />
              <DetailRow label="Taxpayer / Entity Type" value={data.entityType} />
              <DetailRow label="Registered Name" value={data.registeredName} />
              <DetailRow label="PAN Status" value={data.status} />
              <DetailRow
                label="Name Match"
                value={data.nameMatch !== undefined ? String(data.nameMatch) : ""}
              />
              <DetailRow
                label="DOB Match"
                value={data.dobMatch !== undefined ? String(data.dobMatch) : ""}
              />
            </div>
          )}

          {type === "DL" && (
            <div className="space-y-3">
              {data.photo && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <img
                    src={
                      data.photo.startsWith("data:")
                        ? data.photo
                        : `data:image/jpeg;base64,${data.photo}`
                    }
                    alt="Driver Photo"
                    className="size-16 rounded-lg object-cover border border-slate-200"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">{data.name || "Driver"}</p>
                    <p className="text-xs text-slate-500 font-mono">{data.dlNumber}</p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <DetailRow label="Driving License #" value={data.dlNumber} mono />
                <DetailRow label="License Status" value={data.status} />
                <DetailRow label="Holder Name" value={data.name} />
                <DetailRow label="Father / Husband Name" value={data.fatherName} />
                <DetailRow label="Date of Birth" value={data.dob} mono />
                <DetailRow label="Issuing RTO" value={data.rto} />
                <DetailRow label="Issue Year" value={data.issueYear} mono />
                <DetailRow
                  label="Vehicle Classes (COV)"
                  value={Array.isArray(data.covList) && data.covList.length ? data.covList.join(", ") : ""}
                />
                <DetailRow label="Transport Validity Till" value={data.transportExpiry} mono />
                <DetailRow label="Non-Transport Validity Till" value={data.nonTransportExpiry} mono />
                <div className="sm:col-span-2">
                  <DetailRow label="Registered Address" value={data.address} />
                </div>
              </div>
            </div>
          )}

          {type === "RC" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DetailRow label="Registration Number" value={data.vehicleNumber} mono />
              <DetailRow label="RC Status" value={data.rcStatus} />
              <DetailRow label="Registered Owner" value={data.ownerName} />
              <DetailRow label="RTO Authority" value={data.rto} />
              <DetailRow label="Make & Model" value={data.makeModel} />
              <DetailRow label="Fuel Type" value={data.fuelType} />
              <DetailRow label="Chassis Number" value={data.chassisNumber} mono />
              <DetailRow label="Engine Number" value={data.engineNumber} mono />
              <DetailRow
                label="Payload / Capacity (Tons)"
                value={data.capacityTons ? `${data.capacityTons} Tons` : ""}
              />
              <DetailRow label="Financer" value={data.financer} />
              <DetailRow label="Blacklist Status" value={data.blacklistStatus} />
              <DetailRow label="Fitness Expiry (RC Valid Upto)" value={data.fitnessExpiry} mono />
              <DetailRow label="Insurance Company" value={data.insuranceCompany} />
              <DetailRow label="Insurance Policy #" value={data.insurancePolicyNumber} mono />
              <DetailRow label="Insurance Valid Upto" value={data.insuranceExpiry} mono />
              <DetailRow label="PUC Number" value={data.pucNumber} mono />
              <DetailRow label="PUC Valid Upto" value={data.pucExpiry} mono />
              <DetailRow label="Permit Number" value={data.permitNumber} mono />
              <DetailRow label="Permit Valid Upto" value={data.permitExpiry} mono />
            </div>
          )}

          {type === "BANK" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <DetailRow label="Account Number" value={data.accountNumber} mono />
              <DetailRow label="IFSC Code" value={data.ifsc} mono />
              <DetailRow label="Account Holder Name" value={data.accountHolderName} />
              <DetailRow label="Bank Name" value={data.bankName} />
              <DetailRow label="Branch" value={data.branchName} />
              <DetailRow label="Account Status" value={data.status} />
              <DetailRow label="Penny Drop UTR / Ref" value={data.utr} mono />
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <Button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
            >
              <ShieldCheck className="size-4 mr-1.5" />
              Done &amp; Continue
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

