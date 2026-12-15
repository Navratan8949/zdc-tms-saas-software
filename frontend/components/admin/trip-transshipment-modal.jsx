"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Repeat, Loader2 } from "lucide-react";

export function TripTransshipmentModal({
  open,
  onOpenChange,
  selectedTripForTransship,
  fleetVehicles,
  fleetDrivers,
  transshipForm,
  setTransshipForm,
  transshipSubmitting,
  onSubmit,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-2xl border-slate-200 p-0 overflow-hidden">
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-4 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-white">
              <Repeat className="size-5" />
              Truck-to-Truck Transshipment (1-Click Swap)
            </DialogTitle>
          </DialogHeader>
          {selectedTripForTransship && (
            <p className="mt-1 text-xs text-amber-100">
              Trip <strong>{selectedTripForTransship.tripNumber}</strong> • Current Truck:{" "}
              <strong className="font-mono">{selectedTripForTransship.vehicleNumber}</strong> •{" "}
              {selectedTripForTransship.lrIds?.length || 0} LR(s) preserved
            </p>
          )}
        </div>

        <form onSubmit={onSubmit} className="space-y-4 p-6">
          {/* Quick Fleet Vehicle Select */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Select Available Fleet Truck (or type Market Truck below) *
            </Label>
            <select
              value={
                fleetVehicles.some((v) => v.vehicleNumber === transshipForm.newVehicleNumber)
                  ? transshipForm.newVehicleNumber
                  : ""
              }
              onChange={(e) => {
                const veh = fleetVehicles.find((v) => v.vehicleNumber === e.target.value);
                setTransshipForm((prev) => ({
                  ...prev,
                  newVehicleNumber: e.target.value,
                  newVehicleType: veh?.vehicleType || prev.newVehicleType,
                }));
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
            >
              <option value="">-- Choose from Fleet Vehicles --</option>
              {fleetVehicles
                .filter(
                  (v) =>
                    v.vehicleNumber !== selectedTripForTransship?.vehicleNumber &&
                    v.status !== "INACTIVE"
                )
                .map((v) => (
                  <option key={v._id} value={v.vehicleNumber}>
                    {v.vehicleNumber} ({v.vehicleType || "Truck"}) — {v.status}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">
                Replacement Vehicle Number *
              </Label>
              <Input
                required
                placeholder="e.g. RJ14-GC-9988"
                value={transshipForm.newVehicleNumber}
                onChange={(e) =>
                  setTransshipForm({
                    ...transshipForm,
                    newVehicleNumber: e.target.value.toUpperCase(),
                  })
                }
                className="font-mono uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">
                Transshipment Reason *
              </Label>
              <select
                value={transshipForm.reason}
                onChange={(e) =>
                  setTransshipForm({ ...transshipForm, reason: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
              >
                <option value="BREAKDOWN">Vehicle Breakdown</option>
                <option value="TRANSSHIPMENT">Planned Transshipment / Relay</option>
                <option value="ACCIDENT">Accident / Emergency</option>
                <option value="OTHER">Other Operational Reason</option>
              </select>
            </div>
          </div>

          {/* Optional Replacement Driver */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Replacement Driver (Optional — leave blank to keep current driver)
            </Label>
            <select
              value=""
              onChange={(e) => {
                const drv = fleetDrivers.find((d) => d._id === e.target.value);
                if (drv) {
                  setTransshipForm((prev) => ({
                    ...prev,
                    newDriverName: drv.name || "",
                    newDriverPhone: drv.phone || "",
                    newDriverLicense: drv.licenseNumber || "",
                  }));
                }
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-amber-500 focus:outline-none"
            >
              <option value="">
                Keep current driver ({selectedTripForTransship?.driver?.name || "N/A"})
              </option>
              {fleetDrivers
                .filter((d) => d.isActive !== false)
                .map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.phone || "No Phone"})
                  </option>
                ))}
            </select>
            {transshipForm.newDriverName && (
              <p className="text-[11px] font-semibold text-emerald-700">
                New Driver Selected: {transshipForm.newDriverName} ({transshipForm.newDriverPhone})
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">
                Transshipment Location
              </Label>
              <Input
                placeholder="e.g. Kishangarh Toll Plaza"
                value={transshipForm.location}
                onChange={(e) =>
                  setTransshipForm({ ...transshipForm, location: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Remarks</Label>
              <Input
                placeholder="Optional breakdown notes..."
                value={transshipForm.remarks}
                onChange={(e) =>
                  setTransshipForm({ ...transshipForm, remarks: e.target.value })
                }
              />
            </div>
          </div>

          {selectedTripForTransship?.transshipments?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <p className="font-bold text-amber-900 mb-1">
                Previous Transshipments ({selectedTripForTransship.transshipments.length})
              </p>
              <div className="space-y-1 max-h-24 overflow-y-auto text-[11px] text-amber-800">
                {selectedTripForTransship.transshipments.map((t, idx) => (
                  <div key={idx}>
                    {t.oldVehicleNumber} → <strong>{t.newVehicleNumber}</strong> ({t.reason})
                    {t.location ? ` @ ${t.location}` : ""}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={transshipSubmitting}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              {transshipSubmitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Swapping Vehicle...
                </>
              ) : (
                <>
                  <Repeat className="mr-2 size-4" />
                  Confirm 1-Click Transshipment
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

