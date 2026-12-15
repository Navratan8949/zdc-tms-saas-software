"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Users,
  Truck,
  UserCheck,
  Handshake,
  MapPin,
  Package,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/service/api";
import { createParty, createCommodity, createRoute } from "@/service/master.service";
import { createVehicle, createDriver } from "@/service/fleet.service";
import { createBroker } from "@/service/broker.service";

// ============================================================================
// 1. FULL QUICK-ADD PARTY MODAL (Matches /admin/masters Party Master 100%)
// ============================================================================
const INITIAL_PARTY = {
  name: "",
  partyType: "BOTH",
  contactPerson: "",
  phone: "",
  email: "",
  gstin: "",
  pan: "",
  address: { street: "", city: "", state: "", pincode: "" },
  defaultPaymentMode: "TBB",
  creditLimit: 0,
  creditDays: 30,
};

export function QuickAddPartyModal({
  open,
  onOpenChange,
  defaultPartyType = "BOTH",
  onCreated,
}) {
  const [form, setForm] = useState({ ...INITIAL_PARTY, partyType: defaultPartyType });
  const [submitting, setSubmitting] = useState(false);
  const [verifyingGst, setVerifyingGst] = useState(false);
  const [verifyingPan, setVerifyingPan] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ ...INITIAL_PARTY, partyType: defaultPartyType || "BOTH" });
    }
  }, [open, defaultPartyType]);

  const handleVerifyGst = async () => {
    const clean = (form.gstin || "").trim().toUpperCase();
    if (clean.length !== 15) return toast.error("Enter valid 15-character GSTIN");
    setVerifyingGst(true);
    try {
      const res = await api.get(`/gst/verify/${clean}`);
      const d = res.data?.data;
      if (d) {
        setForm((prev) => ({
          ...prev,
          name: d.tradeName || d.legalName || prev.name,
          pan: clean.substring(2, 12),
          address: {
            street: d.address?.street || prev.address.street,
            city: d.address?.city || prev.address.city,
            state: d.address?.state || prev.address.state,
            pincode: d.address?.pincode || prev.address.pincode,
          },
        }));
        toast.success("GSTIN verified & party details auto-filled!");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "GSTIN verification failed");
    } finally {
      setVerifyingGst(false);
    }
  };

  const handleVerifyPan = async () => {
    const clean = (form.pan || "").trim().toUpperCase();
    if (clean.length !== 10) return toast.error("Enter valid 10-character PAN");
    setVerifyingPan(true);
    try {
      const res = await api.post("/gst/verify-pan", { pan: clean });
      const d = res.data?.data;
      if (d?.name) {
        setForm((prev) => ({ ...prev, name: prev.name || d.name }));
        toast.success("PAN verified!");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "PAN verification failed");
    } finally {
      setVerifyingPan(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createParty(form);
      const created = res?.party || res?.data || res;
      toast.success(`Party "${created?.name || form.name}" registered!`);
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register party");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <Users className="size-5 text-blue-600" />
            Register New Party (Shipper / Consignee)
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Party Business Name *</Label>
              <Input
                required
                placeholder="e.g. Reliance Retail Logistics Ltd"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Party Classification</Label>
              <select
                value={form.partyType}
                onChange={(e) => setForm({ ...form, partyType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 shadow-sm focus:outline-none"
              >
                <option value="BOTH">Both (Consignor &amp; Consignee)</option>
                <option value="CONSIGNOR">Consignor (Shipper Only)</option>
                <option value="CONSIGNEE">Consignee (Receiver Only)</option>
                <option value="BILLING_PARTY">Third-Party Billing Account</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Contact Person</Label>
              <Input
                placeholder="e.g. Ramesh Patel"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Mobile Phone</Label>
              <Input
                placeholder="e.g. 9876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Email Address</Label>
              <Input
                type="email"
                placeholder="billing@party.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">GSTIN Number</Label>
              <div className="mt-1 flex gap-1.5">
                <Input
                  maxLength={15}
                  placeholder="15-character GSTIN"
                  value={form.gstin}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gstin: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    })
                  }
                  className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={verifyingGst || (form.gstin || "").length !== 15}
                  onClick={handleVerifyGst}
                  className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                >
                  {verifyingGst ? (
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
              <Label className="text-xs font-bold text-slate-700">PAN Number</Label>
              <div className="mt-1 flex gap-1.5">
                <Input
                  maxLength={10}
                  placeholder="10-character PAN"
                  value={form.pan}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    })
                  }
                  className="rounded-xl border-slate-200 bg-white text-xs font-mono uppercase flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={verifyingPan || (form.pan || "").length !== 10}
                  onClick={handleVerifyPan}
                  className="rounded-xl border-slate-200 text-[11px] font-bold shrink-0"
                >
                  {verifyingPan ? (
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

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Physical / Factory Address
            </p>
            <div>
              <Label className="text-[11px] text-slate-600">Street / Plot / Warehouse</Label>
              <Input
                placeholder="Plot 42, Transport Nagar"
                value={form.address.street}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, street: e.target.value } })
                }
                className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label className="text-[11px] text-slate-600">City *</Label>
                <Input
                  required
                  placeholder="City"
                  value={form.address.city}
                  onChange={(e) =>
                    setForm({ ...form, address: { ...form.address, city: e.target.value } })
                  }
                  className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">State</Label>
                <Input
                  placeholder="State"
                  value={form.address.state}
                  onChange={(e) =>
                    setForm({ ...form, address: { ...form.address, state: e.target.value } })
                  }
                  className="mt-1 rounded-lg border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] text-slate-600">Pincode</Label>
                <Input
                  placeholder="Pincode"
                  value={form.address.pincode}
                  onChange={(e) =>
                    setForm({ ...form, address: { ...form.address, pincode: e.target.value } })
                  }
                  className="mt-1 rounded-lg border-slate-200 bg-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Default Payment Mode</Label>
              <select
                value={form.defaultPaymentMode}
                onChange={(e) => setForm({ ...form, defaultPaymentMode: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 shadow-sm"
              >
                <option value="TBB">TBB (To Be Billed)</option>
                <option value="PAID">PAID (Advance)</option>
                <option value="TO_PAY">TO PAY (On Delivery)</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Credit Limit (₹)</Label>
              <Input
                type="number"
                value={form.creditLimit}
                onChange={(e) => setForm({ ...form, creditLimit: Number(e.target.value) || 0 })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Credit Days</Label>
              <Input
                type="number"
                value={form.creditDays}
                onChange={(e) => setForm({ ...form, creditDays: Number(e.target.value) || 0 })}
                className="mt-1 rounded-xl border-slate-200 bg-white text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Register &amp; Select Party
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. FULL QUICK-ADD DRIVER MODAL (Matches /admin/fleet Drivers 100%)
// ============================================================================
const INITIAL_DRIVER = {
  name: "",
  phone: "",
  altPhone: "",
  dob: "",
  licenseNumber: "",
  licenseExpiry: "",
  licenseClass: "HGMV",
  issuingRTO: "",
  aadhaarNumber: "",
  medicalFitnessDate: "",
  bloodGroup: "UNKNOWN",
  emergencyContactName: "",
  emergencyContactPhone: "",
  assignedVehicleNumber: "",
  driverType: "PERMANENT",
  address: "",
};

export function QuickAddDriverModal({ open, onOpenChange, vehicles = [], onCreated }) {
  const [form, setForm] = useState(INITIAL_DRIVER);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingDl, setVerifyingDl] = useState(false);

  useEffect(() => {
    if (open) setForm(INITIAL_DRIVER);
  }, [open]);

  const handleVerifyDl = async () => {
    const dlNumber = String(form.licenseNumber || "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]/g, "");
    if (dlNumber.length < 13) return toast.error("Enter valid Driving License number first");
    setVerifyingDl(true);
    try {
      const res = await api.post("/gst/verify-dl", {
        dlNumber,
        dob: form.dob || undefined,
      });
      const d = res.data?.data || {};
      const matchedClass = Array.isArray(d.covList)
        ? d.covList.find((c) => ["HGMV", "HMV", "TRANS", "LMV"].includes(String(c).toUpperCase()))
        : null;
      setForm((prev) => ({
        ...prev,
        licenseNumber: d.dlNumber || dlNumber,
        name: d.holderName || prev.name,
        licenseExpiry: d.validTo || prev.licenseExpiry,
        issuingRTO: d.issuingRto || prev.issuingRTO,
        bloodGroup: d.bloodGroup || prev.bloodGroup,
        address: d.address || prev.address,
        licenseClass: matchedClass ? String(matchedClass).toUpperCase() : prev.licenseClass,
      }));
      toast.success("Driving License verified from Sarathi/Parivahan!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "DL verification failed");
    } finally {
      setVerifyingDl(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createDriver(form);
      const created = res?.driver || res?.data || res;
      toast.success(`Driver "${created?.name || form.name}" registered!`);
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register driver");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <UserCheck className="size-5 text-indigo-600" />
            Register New Commercial Driver (Full KYC)
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Driver Full Name *</Label>
              <Input
                required
                placeholder="e.g. Gurmeet Singh"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Mobile Phone *</Label>
              <Input
                required
                placeholder="9876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Alternate Phone</Label>
              <Input
                placeholder="Optional"
                value={form.altPhone}
                onChange={(e) => setForm({ ...form, altPhone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <p className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
              Driving License &amp; Parivahan Verification
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label className="text-[11px] font-bold text-slate-700">License Number *</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    required
                    placeholder="RJ14 20180012345"
                    value={form.licenseNumber}
                    onChange={(e) =>
                      setForm({ ...form, licenseNumber: e.target.value.toUpperCase() })
                    }
                    className="rounded-xl text-xs font-mono uppercase bg-white flex-1"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={verifyingDl}
                    onClick={handleVerifyDl}
                    className="rounded-xl text-[11px] font-bold bg-white shrink-0"
                  >
                    {verifyingDl ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                        Verify DL
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Date of Birth</Label>
                <Input
                  type="date"
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className="mt-1 rounded-xl text-xs bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-[11px] font-bold text-slate-700">License Expiry *</Label>
                <Input
                  required
                  type="date"
                  value={form.licenseExpiry}
                  onChange={(e) => setForm({ ...form, licenseExpiry: e.target.value })}
                  className="mt-1 rounded-xl text-xs bg-white"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">License Class</Label>
                <select
                  value={form.licenseClass}
                  onChange={(e) => setForm({ ...form, licenseClass: e.target.value })}
                  className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="HGMV">HGMV (Heavy Goods)</option>
                  <option value="HMV">HMV (Heavy Motor)</option>
                  <option value="TRANS">TRANS (Transport)</option>
                  <option value="LMV">LMV (Light Motor)</option>
                </select>
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Issuing RTO</Label>
                <Input
                  placeholder="e.g. Jaipur RTO"
                  value={form.issuingRTO}
                  onChange={(e) => setForm({ ...form, issuingRTO: e.target.value })}
                  className="mt-1 rounded-xl text-xs bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Driver Type</Label>
              <select
                value={form.driverType}
                onChange={(e) => setForm({ ...form, driverType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="PERMANENT">Permanent Staff</option>
                <option value="CONTRACT">Contract / Trip-wise</option>
                <option value="MARKET">Market / Attached</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Aadhaar Number</Label>
              <Input
                maxLength={12}
                placeholder="12-digit Aadhaar"
                value={form.aadhaarNumber}
                onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Blood Group</Label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="UNKNOWN">Unknown</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Medical Fitness Date</Label>
              <Input
                type="date"
                value={form.medicalFitnessDate}
                onChange={(e) => setForm({ ...form, medicalFitnessDate: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Assigned Vehicle</Label>
              <Input
                list="quickDriverVehicleList"
                placeholder="e.g. RJ14GA9821"
                value={form.assignedVehicleNumber}
                onChange={(e) =>
                  setForm({ ...form, assignedVehicleNumber: e.target.value.toUpperCase() })
                }
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
              <datalist id="quickDriverVehicleList">
                {vehicles.map((v) => (
                  <option key={v._id} value={v.vehicleNumber} />
                ))}
              </datalist>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Emergency Contact Name</Label>
              <Input
                placeholder="Family / Next of Kin"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Emergency Contact Phone</Label>
              <Input
                placeholder="Emergency mobile"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-bold text-slate-700">Permanent Address</Label>
            <Input
              placeholder="Village / Street, City, State"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 rounded-xl text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Register &amp; Select Driver
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3. FULL QUICK-ADD VEHICLE MODAL (Matches /admin/fleet Vehicles 100%)
// ============================================================================
const INITIAL_VEHICLE = {
  vehicleNumber: "",
  vehicleType: "32 Ft Multi-Axle Container",
  bodyType: "CONTAINER_32FT_MXL",
  ownershipType: "OWNED",
  payloadCapacityKg: 15000,
  grossVehicleWeightKg: 25000,
  tareWeightKg: 10000,
  rcNumber: "",
  chassisNumber: "",
  engineNumber: "",
  fitnessExpiry: "",
  fitnessCertNumber: "",
  nationalPermitExpiry: "",
  permitNumber: "",
  permitType: "ALL_INDIA_NP",
  insuranceExpiry: "",
  insurancePolicyNumber: "",
  insuranceCompany: "",
  insuranceType: "COMPREHENSIVE",
  roadTaxExpiry: "",
  roadTaxTokenNumber: "",
  pucExpiry: "",
  pucCertNumber: "",
  speedGovernorExpiry: "",
  gpsDeviceId: "",
  gpsVendor: "",
  currentOdometer: 0,
  benchmarkMileageKmpl: 4.0,
  driverName: "",
  driverPhone: "",
};

export function QuickAddVehicleModal({ open, onOpenChange, onCreated }) {
  const [form, setForm] = useState(INITIAL_VEHICLE);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingRc, setVerifyingRc] = useState(false);

  useEffect(() => {
    if (open) setForm(INITIAL_VEHICLE);
  }, [open]);

  const handleVerifyRc = async () => {
    const clean = String(form.vehicleNumber || "")
      .trim()
      .toUpperCase()
      .replace(/[\s-]/g, "");
    if (clean.length < 6) return toast.error("Enter valid Vehicle Registration Number first");
    setVerifyingRc(true);
    try {
      const res = await api.get(`/gst/verify-rc/${clean}`);
      const d = res.data?.data;
      if (d) {
        setForm((prev) => ({
          ...prev,
          vehicleNumber: d.rcNumber || clean,
          rcNumber: d.rcNumber || prev.rcNumber,
          chassisNumber: d.chassisNumber || prev.chassisNumber,
          engineNumber: d.engineNumber || prev.engineNumber,
          fitnessExpiry: d.fitnessUpto || prev.fitnessExpiry,
          insuranceExpiry: d.insuranceUpto || prev.insuranceExpiry,
          insuranceCompany: d.insuranceCompany || prev.insuranceCompany,
          insurancePolicyNumber: d.insurancePolicyNumber || prev.insurancePolicyNumber,
          nationalPermitExpiry: d.permitUpto || prev.nationalPermitExpiry,
          permitNumber: d.permitNumber || prev.permitNumber,
          pucExpiry: d.puccUpto || prev.pucExpiry,
          roadTaxExpiry: d.taxUpto || prev.roadTaxExpiry,
          grossVehicleWeightKg: d.gvwKg || prev.grossVehicleWeightKg,
          tareWeightKg: d.unladenWeightKg || prev.tareWeightKg,
          payloadCapacityKg:
            d.gvwKg && d.unladenWeightKg
              ? Math.max(0, d.gvwKg - d.unladenWeightKg)
              : prev.payloadCapacityKg,
        }));
        toast.success("Vahan RC verified & compliance dates auto-filled!");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "RC verification failed");
    } finally {
      setVerifyingRc(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createVehicle(form);
      const created = res?.vehicle || res?.data || res;
      toast.success(`Vehicle "${created?.vehicleNumber || form.vehicleNumber}" added to fleet!`);
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register vehicle");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <Truck className="size-5 text-blue-600" />
            Register New Vehicle with Compliance Records
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Vehicle Number *</Label>
              <div className="mt-1 flex gap-1.5">
                <Input
                  required
                  placeholder="RJ14GA9821"
                  value={form.vehicleNumber}
                  onChange={(e) =>
                    setForm({ ...form, vehicleNumber: e.target.value.toUpperCase() })
                  }
                  className="rounded-xl text-xs font-mono uppercase flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={verifyingRc}
                  onClick={handleVerifyRc}
                  className="rounded-xl text-[11px] font-bold shrink-0"
                >
                  {verifyingRc ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <>
                      <ShieldCheck className="size-3.5 mr-1 text-emerald-600" />
                      Vahan
                    </>
                  )}
                </Button>
              </div>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Vehicle Type</Label>
              <select
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="32 Ft Multi-Axle Container">32 Ft Multi-Axle Container</option>
                <option value="32 Ft Single-Axle Container">32 Ft Single-Axle Container</option>
                <option value="20 Ft Closed Container">20 Ft Closed Container</option>
                <option value="Taurus 16 Ton Open Body">Taurus 16 Ton Open Body</option>
                <option value="Taurus 21 Ton Multi-Axle">Taurus 21 Ton Multi-Axle</option>
                <option value="14 Ft Open Eicher">14 Ft Open Eicher</option>
                <option value="Pickup / Tata Ace (1.5 Ton)">Pickup / Tata Ace (1.5 Ton)</option>
                <option value="40 Ft Flatbed Trailer">40 Ft Flatbed Trailer</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Ownership Type</Label>
              <select
                value={form.ownershipType}
                onChange={(e) => setForm({ ...form, ownershipType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="OWNED">Owned Fleet Truck</option>
                <option value="ATTACHED">Attached / Long-Term Lease</option>
                <option value="MARKET">Market Vehicle</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Payload Cap (Kg)</Label>
              <Input
                type="number"
                value={form.payloadCapacityKg}
                onChange={(e) =>
                  setForm({ ...form, payloadCapacityKg: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">GVW (Kg)</Label>
              <Input
                type="number"
                value={form.grossVehicleWeightKg}
                onChange={(e) =>
                  setForm({ ...form, grossVehicleWeightKg: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Current Odometer (Km)</Label>
              <Input
                type="number"
                value={form.currentOdometer}
                onChange={(e) =>
                  setForm({ ...form, currentOdometer: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Benchmark Mileage (Km/L)</Label>
              <Input
                type="number"
                step="0.1"
                value={form.benchmarkMileageKmpl}
                onChange={(e) =>
                  setForm({ ...form, benchmarkMileageKmpl: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">RC Number</Label>
              <Input
                value={form.rcNumber}
                onChange={(e) => setForm({ ...form, rcNumber: e.target.value.toUpperCase() })}
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Chassis Number</Label>
              <Input
                value={form.chassisNumber}
                onChange={(e) => setForm({ ...form, chassisNumber: e.target.value.toUpperCase() })}
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Engine Number</Label>
              <Input
                value={form.engineNumber}
                onChange={(e) => setForm({ ...form, engineNumber: e.target.value.toUpperCase() })}
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Statutory Compliance &amp; Expiry Dates
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Fitness Expiry</Label>
                <Input
                  type="date"
                  value={form.fitnessExpiry}
                  onChange={(e) => setForm({ ...form, fitnessExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Insurance Expiry</Label>
                <Input
                  type="date"
                  value={form.insuranceExpiry}
                  onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">National Permit Expiry</Label>
                <Input
                  type="date"
                  value={form.nationalPermitExpiry}
                  onChange={(e) => setForm({ ...form, nationalPermitExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">PUC Expiry</Label>
                <Input
                  type="date"
                  value={form.pucExpiry}
                  onChange={(e) => setForm({ ...form, pucExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Road Tax Expiry</Label>
                <Input
                  type="date"
                  value={form.roadTaxExpiry}
                  onChange={(e) => setForm({ ...form, roadTaxExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Speed Governor Expiry</Label>
                <Input
                  type="date"
                  value={form.speedGovernorExpiry}
                  onChange={(e) => setForm({ ...form, speedGovernorExpiry: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Insurance Company</Label>
                <Input
                  placeholder="e.g. ICICI Lombard"
                  value={form.insuranceCompany}
                  onChange={(e) => setForm({ ...form, insuranceCompany: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Policy Number</Label>
                <Input
                  value={form.insurancePolicyNumber}
                  onChange={(e) => setForm({ ...form, insurancePolicyNumber: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs font-mono"
                />
              </div>
              <div>
                <Label className="text-[11px] font-bold text-slate-700">Permit Number</Label>
                <Input
                  value={form.permitNumber}
                  onChange={(e) => setForm({ ...form, permitNumber: e.target.value })}
                  className="mt-1 rounded-lg bg-white text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">GPS Device ID</Label>
              <Input
                value={form.gpsDeviceId}
                onChange={(e) => setForm({ ...form, gpsDeviceId: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">GPS Vendor</Label>
              <Input
                placeholder="e.g. Fleetx / LocoNav"
                value={form.gpsVendor}
                onChange={(e) => setForm({ ...form, gpsVendor: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Default Driver Name</Label>
              <Input
                value={form.driverName}
                onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Default Driver Phone</Label>
              <Input
                value={form.driverPhone}
                onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Register &amp; Select Vehicle
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 4. FULL QUICK-ADD BROKER MODAL (Matches Brokers Master 100%)
// ============================================================================
const INITIAL_BROKER = {
  name: "",
  contactPerson: "",
  phone: "",
  altPhone: "",
  email: "",
  pan: "",
  gstin: "",
  tdsCategory: "INDIVIDUAL_1PCT",
  customTdsRate: 1,
  has10TruckDeclaration: false,
  bankDetails: {
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    upiId: "",
  },
  address: { street: "", city: "", state: "", pincode: "" },
  preferredRoutes: "",
  notes: "",
};

export function QuickAddBrokerModal({ open, onOpenChange, onCreated }) {
  const [form, setForm] = useState(INITIAL_BROKER);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setForm(INITIAL_BROKER);
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        preferredRoutes: form.preferredRoutes
          ? form.preferredRoutes
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      };
      const res = await createBroker(payload);
      const created = res?.broker || res?.data || res;
      toast.success(`Broker "${created?.name || form.name}" registered!`);
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to register broker");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <Handshake className="size-5 text-amber-600" />
            Register New Market Broker / Fleet Supplier
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Broker / Agency Name *</Label>
              <Input
                required
                placeholder="e.g. Sharma Roadlines & Brokers"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Contact Person</Label>
              <Input
                placeholder="e.g. Manoj Sharma"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Primary Phone *</Label>
              <Input
                required
                placeholder="9876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Alternate Phone</Label>
              <Input
                value={form.altPhone}
                onChange={(e) => setForm({ ...form, altPhone: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">PAN Number</Label>
              <Input
                maxLength={10}
                placeholder="ABCDE1234F"
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">GSTIN</Label>
              <Input
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="mt-1 rounded-xl text-xs font-mono uppercase"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Sec 194C TDS Category</Label>
              <select
                value={form.tdsCategory}
                onChange={(e) => setForm({ ...form, tdsCategory: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="INDIVIDUAL_1PCT">1% Individual / Prop</option>
                <option value="COMPANY_2PCT">2% Company / Firm</option>
                <option value="EXEMPT_DECLARATION_0PCT">0% Exempt (10-Truck Decl.)</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Bank &amp; Payout Details
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <Input
                placeholder="Account Holder Name"
                value={form.bankDetails.accountHolderName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bankDetails: { ...form.bankDetails, accountHolderName: e.target.value },
                  })
                }
                className="rounded-lg bg-white text-xs"
              />
              <Input
                placeholder="Bank Name"
                value={form.bankDetails.bankName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bankDetails: { ...form.bankDetails, bankName: e.target.value },
                  })
                }
                className="rounded-lg bg-white text-xs"
              />
              <Input
                placeholder="Account Number"
                value={form.bankDetails.accountNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bankDetails: { ...form.bankDetails, accountNumber: e.target.value },
                  })
                }
                className="rounded-lg bg-white text-xs font-mono"
              />
              <Input
                placeholder="IFSC Code"
                value={form.bankDetails.ifscCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bankDetails: {
                      ...form.bankDetails,
                      ifscCode: e.target.value.toUpperCase(),
                    },
                  })
                }
                className="rounded-lg bg-white text-xs font-mono uppercase"
              />
              <Input
                placeholder="UPI ID (optional)"
                value={form.bankDetails.upiId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bankDetails: { ...form.bankDetails, upiId: e.target.value },
                  })
                }
                className="rounded-lg bg-white text-xs"
              />
              <Input
                placeholder="City"
                value={form.address.city}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, city: e.target.value } })
                }
                className="rounded-lg bg-white text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Preferred Routes (comma-separated)</Label>
              <Input
                placeholder="e.g. Jaipur-Delhi, Jaipur-Mumbai"
                value={form.preferredRoutes}
                onChange={(e) => setForm({ ...form, preferredRoutes: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Notes</Label>
              <Input
                placeholder="Remarks / payment terms"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Register &amp; Select Broker
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 5. FULL QUICK-ADD COMMODITY MODAL (Matches /admin/masters Commodity 100%)
// ============================================================================
const INITIAL_COMMODITY = {
  name: "",
  category: "GENERAL",
  packagingType: "BAGS",
  unitOfMeasure: "KG",
  hsnCode: "",
  isHazardous: false,
  standardRatePerUnit: 0,
};

export function QuickAddCommodityModal({ open, onOpenChange, onCreated }) {
  const [form, setForm] = useState(INITIAL_COMMODITY);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setForm(INITIAL_COMMODITY);
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createCommodity(form);
      const created = res?.commodity || res?.data || res;
      toast.success(`Commodity "${created?.name || form.name}" added!`);
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add commodity");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <Package className="size-5 text-emerald-600" />
            Add New Commodity / Goods Master
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Commodity Name *</Label>
              <Input
                required
                placeholder="e.g. Auto Spare Parts / Cotton Bales"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">HSN Code</Label>
              <Input
                placeholder="e.g. 8708"
                value={form.hsnCode}
                onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Category</Label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="GENERAL">General</option>
                <option value="INDUSTRIAL">Industrial</option>
                <option value="FMCG">FMCG</option>
                <option value="ELECTRONICS">Electronics</option>
                <option value="CHEMICAL">Chemical</option>
                <option value="AGRICULTURE">Agriculture</option>
                <option value="TEXTILE">Textile</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Packaging</Label>
              <select
                value={form.packagingType}
                onChange={(e) => setForm({ ...form, packagingType: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="BAGS">Bags</option>
                <option value="BOXES">Boxes / Cartons</option>
                <option value="PALLETS">Pallets</option>
                <option value="DRUMS">Drums</option>
                <option value="BALES">Bales</option>
                <option value="LOOSE">Loose / Bulk</option>
              </select>
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Unit</Label>
              <select
                value={form.unitOfMeasure}
                onChange={(e) => setForm({ ...form, unitOfMeasure: e.target.value })}
                className="mt-1 w-full h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="KG">KG</option>
                <option value="TON">TON / MT</option>
                <option value="QUINTAL">Quintal</option>
                <option value="PCS">PCS / Boxes</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 items-center">
            <div>
              <Label className="text-xs font-bold text-slate-700">Standard Rate / Unit (₹)</Label>
              <Input
                type="number"
                value={form.standardRatePerUnit}
                onChange={(e) =>
                  setForm({ ...form, standardRatePerUnit: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isHazardous}
                onChange={(e) => setForm({ ...form, isHazardous: e.target.checked })}
                className="rounded border-slate-300 text-rose-600"
              />
              Hazardous / Fragile Cargo
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Save &amp; Select Commodity
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 6. FULL QUICK-ADD ROUTE MODAL (Matches /admin/masters Route 100%)
// ============================================================================
const INITIAL_ROUTE = {
  originCity: "",
  destinationCity: "",
  distanceKm: 0,
  transitHours: 24,
  viaCheckpointsText: "",
  standardFtlRate: 0,
  standardPtlRatePerKg: 0,
};

export function QuickAddRouteModal({ open, onOpenChange, onCreated }) {
  const [form, setForm] = useState(INITIAL_ROUTE);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setForm(INITIAL_ROUTE);
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        viaCheckpoints: form.viaCheckpointsText
          ? form.viaCheckpointsText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      };
      const res = await createRoute(payload);
      const created = res?.route || res?.data || res;
      toast.success(
        `Route "${created?.originCity || form.originCity} → ${created?.destinationCity || form.destinationCity}" added!`
      );
      onOpenChange(false);
      if (onCreated && created?._id) onCreated(created);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add route");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <MapPin className="size-5 text-blue-600" />
            Add New Transport Route / Corridor
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Origin City *</Label>
              <Input
                required
                placeholder="e.g. Jaipur"
                value={form.originCity}
                onChange={(e) => setForm({ ...form, originCity: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Destination City *</Label>
              <Input
                required
                placeholder="e.g. Mumbai"
                value={form.destinationCity}
                onChange={(e) => setForm({ ...form, destinationCity: e.target.value })}
                className="mt-1 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Distance (Km) *</Label>
              <Input
                type="number"
                required
                value={form.distanceKm}
                onChange={(e) => setForm({ ...form, distanceKm: Number(e.target.value) || 0 })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Expected Transit (Hours)</Label>
              <Input
                type="number"
                value={form.transitHours}
                onChange={(e) => setForm({ ...form, transitHours: Number(e.target.value) || 24 })}
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">Standard FTL Rate (₹)</Label>
              <Input
                type="number"
                value={form.standardFtlRate}
                onChange={(e) =>
                  setForm({ ...form, standardFtlRate: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">Standard PTL Rate (₹/Kg)</Label>
              <Input
                type="number"
                step="0.1"
                value={form.standardPtlRatePerKg}
                onChange={(e) =>
                  setForm({ ...form, standardPtlRatePerKg: Number(e.target.value) || 0 })
                }
                className="mt-1 rounded-xl text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-bold text-slate-700">Via Checkpoints (comma-separated)</Label>
            <Input
              placeholder="e.g. Udaipur, Ahmedabad, Vadodara"
              value={form.viaCheckpointsText}
              onChange={(e) => setForm({ ...form, viaCheckpointsText: e.target.value })}
              className="mt-1 rounded-xl text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              {submitting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Save &amp; Select Route
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
