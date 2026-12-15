"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Printer, Loader2 } from "lucide-react";

export function TripEwayPartBModal({
  open,
  onOpenChange,
  selectedTripForEway,
  companyName,
  ewaySuccessSlip,
  ewayForm,
  setEwayForm,
  ewaySubmitting,
  onSubmit,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white border border-slate-200 text-slate-900 rounded-2xl p-6 shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-purple-700 flex items-center gap-2">
            <ShieldCheck className="size-5" />
            Update E-Way Bill Part-B (GST Rule 138)
          </DialogTitle>
          <p className="text-xs text-slate-500">
            Trip #{selectedTripForEway?.tripNumber} • Current Vehicle:{" "}
            <span className="font-mono font-bold text-slate-800">
              {selectedTripForEway?.vehicleNumber}
            </span>
          </p>
        </DialogHeader>

        {ewaySuccessSlip ? (
          /* Printable E-Way Bill Part-B Transit Slip */
          <div className="space-y-4 mt-2">
            <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/50 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-purple-200 pb-2">
                <div>
                  <span className="font-extrabold text-sm text-purple-900">
                    {companyName || "Jaipur Golden Logistics Ltd"}
                  </span>
                  <p className="text-[10px] text-slate-500 font-medium">
                    GST Transporter Document: Part-B Highway Update Slip
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                  UPDATED
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-700">
                <div>
                  <span className="text-slate-400 block text-[10px]">Trip Manifest:</span>
                  <span className="font-bold text-slate-900">{ewaySuccessSlip.tripNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Date & Time:</span>
                  <span className="font-semibold text-slate-900">
                    {new Date(ewaySuccessSlip.date).toLocaleString("en-IN")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Previous Vehicle:</span>
                  <span className="font-mono font-bold text-rose-600 line-through">
                    {ewaySuccessSlip.previousVehicle}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">New Active Vehicle:</span>
                  <span className="font-mono font-black text-emerald-700 text-sm">
                    {ewaySuccessSlip.newVehicle}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Update Reason:</span>
                  <span className="font-bold text-purple-800">{ewaySuccessSlip.reason}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Transit Location:</span>
                  <span className="font-semibold text-slate-900">{ewaySuccessSlip.fromPlace}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white border border-purple-100 text-[11px] text-slate-600">
                <span className="font-bold text-slate-800">
                  Rule 138(5) Statutory Declaration:
                </span>{" "}
                The consignment is being transported under updated Part-B vehicle assignment due to{" "}
                {ewaySuccessSlip.reason.toLowerCase()}. Valid for transit inspection by State &
                Central GST authorities.
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="size-3.5" />
                Print Official Slip
              </Button>
              <Button
                size="sm"
                onClick={() => onOpenChange(false)}
                className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          /* Part-B Update Form */
          <form onSubmit={onSubmit} className="space-y-4 mt-2">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 text-slate-600">
              <p>
                <span className="text-slate-400">Current Trip Route:</span>{" "}
                <span className="font-bold text-slate-800">
                  {selectedTripForEway?.originBranchId?.branchCode || "Origin"} ➔{" "}
                  {selectedTripForEway?.destinationCity}
                </span>
              </p>
              <p>
                <span className="text-slate-400">Current Vehicle:</span>{" "}
                <span className="font-mono font-bold text-slate-900">
                  {selectedTripForEway?.vehicleNumber}
                </span>
              </p>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">
                New Highway Vehicle Number (Part-B)
              </Label>
              <Input
                value={ewayForm.newVehicleNumber}
                onChange={(e) =>
                  setEwayForm({ ...ewayForm, newVehicleNumber: e.target.value.toUpperCase() })
                }
                placeholder="e.g. RJ14-GB-2662"
                className="h-9 rounded-xl text-xs mt-1 font-mono uppercase font-bold"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">Change Reason</Label>
                <select
                  value={ewayForm.reason}
                  onChange={(e) => setEwayForm({ ...ewayForm, reason: e.target.value })}
                  className="h-9 w-full rounded-xl text-xs border border-slate-200 mt-1 px-2.5 font-bold text-slate-800 bg-white"
                >
                  <option value="TRANSSHIPMENT">Transshipment at Hub</option>
                  <option value="BREAKDOWN">Vehicle Breakdown on Highway</option>
                  <option value="FIRST_VEHICLE">First Vehicle Assignment</option>
                  <option value="OTHER">Operational Change</option>
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Current Transit Point</Label>
                <Input
                  value={ewayForm.fromPlace}
                  onChange={(e) => setEwayForm({ ...ewayForm, fromPlace: e.target.value })}
                  placeholder="e.g. Kotputli Toll / Shahpura"
                  className="h-9 rounded-xl text-xs mt-1"
                  required
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">Driver / Operator Remarks</Label>
              <Input
                value={ewayForm.remarks}
                onChange={(e) => setEwayForm({ ...ewayForm, remarks: e.target.value })}
                placeholder="e.g. Transferred cargo due to tyre axle issue"
                className="h-9 rounded-xl text-xs mt-1"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={ewaySubmitting}
                className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md"
              >
                {ewaySubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Update Part-B & Generate Slip"
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

