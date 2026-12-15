const LorryReceipt = require("../models/LorryReceipt");
const Trip = require("../models/Trip");
const Booking = require("../models/Booking");
const Vehicle = require("../models/Vehicle");
const Invoice = require("../models/Invoice");
const Party = require("../models/Party");
const { DEFAULT_ROLE_PERMISSIONS } = require("../middleware/role");

function hasAccess(req, moduleKey, permKey) {
  if (req.user?.role === "SUPER_ADMIN") return true;

  const enabledModules = req.company?.enabledModules;
  if (moduleKey && Array.isArray(enabledModules) && !enabledModules.includes(moduleKey)) {
    return false;
  }

  if (req.user?.role === "COMPANY_ADMIN") return true;

  const effectivePerms = req.user?.customPermissions
    ? Array.isArray(req.user?.permissions)
      ? req.user.permissions
      : []
    : Array.isArray(req.user?.permissions) && req.user.permissions.length > 0
      ? req.user.permissions
      : DEFAULT_ROLE_PERMISSIONS[req.user?.role] || [];

  if (permKey === "masters") {
    return effectivePerms.includes("masters") || effectivePerms.includes("masters_parties");
  }
  return effectivePerms.includes(permKey);
}

function getBranchFilter(req, field = "branchId") {
  if (req.user?.role === "SUPER_ADMIN" || req.user?.role === "COMPANY_ADMIN") {
    return {};
  }
  if (Array.isArray(req.user?.assignedBranches) && req.user.assignedBranches.length > 0) {
    return { [field]: { $in: req.user.assignedBranches } };
  }
  return {};
}

// @desc    Global Smart Search across permitted TMS modules (LR, Trip, Booking, Vehicle, Invoice, Party)
// @route   GET /api/v1/search?q=...
// @access  Private (Tenant-isolated & permission-gated)
exports.globalSearch = async (req, res, next) => {
  try {
    const raw = (req.query.q || "").trim();
    if (raw.length < 2) {
      return res.status(200).json({ success: true, results: [] });
    }

    const companyId = req.companyId;
    if (!companyId) {
      return res.status(200).json({ success: true, results: [] });
    }

    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    const results = [];
    const jobs = [];

    if (hasAccess(req, "LR", "lrs")) {
      jobs.push(
        LorryReceipt.find({
          companyId,
          ...getBranchFilter(req, "branchId"),
          $or: [
            { lrNumber: regex },
            { "consignor.name": regex },
            { "consignee.name": regex },
            { destinationCity: regex },
          ],
        })
          .select("lrNumber originCity destinationCity status consignee.name")
          .sort({ createdAt: -1 })
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((r) =>
              results.push({
                id: `lr-${r._id}`,
                type: "LR",
                title: r.lrNumber,
                subtitle: `${r.originCity || "Origin"} → ${r.destinationCity || "Dest"} • ${r.status}`,
                href: `/admin/lrs?search=${encodeURIComponent(r.lrNumber)}&viewId=${r._id}`,
              })
            );
          })
      );
    }

    if (hasAccess(req, "TRIPS", "trips")) {
      jobs.push(
        Trip.find({
          companyId,
          ...getBranchFilter(req, "originBranchId"),
          $or: [
            { tripNumber: regex },
            { vehicleNumber: regex },
            { destinationCity: regex },
            { "driver.name": regex },
          ],
        })
          .select("tripNumber vehicleNumber originCity destinationCity status")
          .sort({ createdAt: -1 })
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((t) =>
              results.push({
                id: `trip-${t._id}`,
                type: "TRIP",
                title: t.tripNumber,
                subtitle: `${t.vehicleNumber || "Truck"} • ${t.destinationCity || ""} • ${t.status}`,
                href: `/admin/trips?search=${encodeURIComponent(t.tripNumber)}&viewId=${t._id}`,
              })
            );
          })
      );
    }

    if (hasAccess(req, "BOOKING", "bookings")) {
      jobs.push(
        Booking.find({
          companyId,
          ...getBranchFilter(req, "branchId"),
          $or: [
            { bookingNumber: regex },
            { originCity: regex },
            { destinationCity: regex },
          ],
        })
          .select("bookingNumber originCity destinationCity status")
          .sort({ createdAt: -1 })
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((b) =>
              results.push({
                id: `bk-${b._id}`,
                type: "BOOKING",
                title: b.bookingNumber,
                subtitle: `${b.originCity || ""} → ${b.destinationCity || ""} • ${b.status}`,
                href: `/admin/bookings?search=${encodeURIComponent(b.bookingNumber)}&viewId=${b._id}`,
              })
            );
          })
      );
    }

    if (hasAccess(req, "FLEET", "fleet")) {
      jobs.push(
        Vehicle.find({
          companyId,
          $or: [{ vehicleNumber: regex }, { vehicleType: regex }],
        })
          .select("vehicleNumber vehicleType status")
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((v) =>
              results.push({
                id: `veh-${v._id}`,
                type: "TRUCK",
                title: v.vehicleNumber,
                subtitle: `${v.vehicleType || "Fleet Truck"} • ${v.status || "ACTIVE"}`,
                href: `/admin/fleet/vehicles?search=${encodeURIComponent(v.vehicleNumber)}&viewId=${v._id}`,
              })
            );
          })
      );
    }

    if (hasAccess(req, "BILLING", "invoices")) {
      jobs.push(
        Invoice.find({
          companyId,
          ...getBranchFilter(req, "branchId"),
          $or: [{ invoiceNumber: regex }, { customerName: regex }],
        })
          .select("invoiceNumber customerName grandTotal status")
          .sort({ createdAt: -1 })
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((inv) =>
              results.push({
                id: `inv-${inv._id}`,
                type: "INVOICE",
                title: inv.invoiceNumber,
                subtitle: `${inv.customerName || "Party"} • ₹${Number(inv.grandTotal || 0).toLocaleString("en-IN")} • ${inv.status}`,
                href: `/admin/accounts/invoices?search=${encodeURIComponent(inv.invoiceNumber)}&viewId=${inv._id}`,
              })
            );
          })
      );
    }

    if (hasAccess(req, null, "masters")) {
      jobs.push(
        Party.find({
          companyId,
          $or: [{ name: regex }, { phone: regex }, { gstin: regex }],
        })
          .select("name partyType city gstin")
          .limit(4)
          .lean()
          .then((rows) => {
            rows.forEach((p) =>
              results.push({
                id: `party-${p._id}`,
                type: "PARTY",
                title: p.name,
                subtitle: `${p.partyType || "Party"}${p.city ? ` • ${p.city}` : ""}${p.gstin ? ` • ${p.gstin}` : ""}`,
                href: `/admin/masters/parties?search=${encodeURIComponent(p.name)}`,
              })
            );
          })
      );
    }

    await Promise.allSettled(jobs);

    res.status(200).json({
      success: true,
      count: results.length,
      results: results.slice(0, 12),
    });
  } catch (error) {
    next(error);
  }
};

