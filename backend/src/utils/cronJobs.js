const cron = require("node-cron");
const InAppAlert = require("../models/InAppAlert");
const Vehicle = require("../models/Vehicle");
const Driver = require("../models/Driver");
const Invoice = require("../models/Invoice");
const Trip = require("../models/Trip");
const Company = require("../models/Company");
const LorryReceipt = require("../models/LorryReceipt");
const Booking = require("../models/Booking");
const Route = require("../models/Route");
const SparePart = require("../models/SparePart");
const MaintenanceRecord = require("../models/MaintenanceRecord");
const StaffLeave = require("../models/StaffLeave");
const Quotation = require("../models/Quotation");
const VehicleLoan = require("../models/VehicleLoan");
const User = require("../models/User");
const { sendLoanEmiAlertEmail, isSmtpConfigured } = require("../services/email.service");
const { hasCompanyModule } = require("../middleware/tenant");

/**
 * Helper: Days between today and a future/past date.
 * Negative = already expired, Positive = days remaining.
 */
function daysFromNow(date) {
  if (!date) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.floor((target - now) / (1000 * 60 * 60 * 24));
}

/**
 * Helper: Format YYYY-MM-DD key for today
 */
function todayKey() {
  return new Date().toISOString().split("T")[0];
}

/**
 * Helper: Set expiry date 30 days from now for TTL auto-cleanup
 */
function alertExpiresAt() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d;
}

/**
 * Upsert a single InAppAlert (idempotent — won't duplicate on re-run).
 * Returns { created: bool }
 */
async function upsertAlert({ companyId, alertKey, category, severity, title, message, link, entityType, entityId }) {
  try {
    const result = await InAppAlert.findOneAndUpdate(
      { alertKey, companyId },
      {
        $set: {
          category,
          severity,
          title,
          message,
          link: link || "/admin",
          entityType: entityType || "",
          entityId: entityId || null,
          scheduledDate: new Date(),
          expiresAt: alertExpiresAt(),
          // Don't reset isRead if alert already exists and was read
        },
        $setOnInsert: { isRead: false },
      },
      { upsert: true, returnDocument: "after" }
    );
    return result;
  } catch (err) {
    if (err.code === 11000) {
      // Duplicate key — already exists, update severity/message only
      await InAppAlert.updateOne(
        { alertKey, companyId },
        { $set: { severity, title, message, scheduledDate: new Date(), expiresAt: alertExpiresAt() } }
      );
    } else {
      throw err;
    }
  }
}

/**
 * Helper: Remove persisted alerts whose entities are no longer active/pending.
 */
async function cleanupResolvedAlerts(companyId, prefixRegex, activeIds) {
  const existingAlerts = await InAppAlert.find({
    companyId,
    alertKey: prefixRegex,
  }).select("_id entityId");
  const activeSet = new Set(activeIds.map((id) => id.toString()));
  for (const alert of existingAlerts) {
    if (alert.entityId && !activeSet.has(alert.entityId.toString())) {
      await InAppAlert.deleteOne({ _id: alert._id });
    }
  }
}

// ─────────────────────────────────────────────────────────────────
// SCAN 1: Vehicle Compliance Documents
// ─────────────────────────────────────────────────────────────────
async function scanVehicleCompliance(companyId) {
  const vehicles = await Vehicle.find({ companyId, isActive: true }).select(
    "vehicleNumber fitnessExpiry insuranceExpiry nationalPermitExpiry pucExpiry roadTaxExpiry"
  );

  const DOC_TYPES = [
    { field: "fitnessExpiry", label: "Fitness Certificate", slug: "fitness" },
    { field: "insuranceExpiry", label: "Insurance", slug: "insurance" },
    { field: "nationalPermitExpiry", label: "National Permit", slug: "permit" },
    { field: "pucExpiry", label: "PUC Certificate", slug: "puc" },
    { field: "roadTaxExpiry", label: "Road Tax", slug: "roadtax" },
  ];

  let count = 0;
  const today = todayKey();

  for (const vehicle of vehicles) {
    for (const doc of DOC_TYPES) {
      const expiryDate = vehicle[doc.field];
      if (!expiryDate) continue;

      const days = daysFromNow(expiryDate);
      let severity = null;

      if (days < 0) severity = "CRITICAL"; // already expired
      else if (days <= 15) severity = "WARNING"; // expiring in 15 days
      else continue; // fine — skip

      const alertKey = `compliance-${vehicle._id}-${doc.slug}-${today}`;
      const expStr = new Date(expiryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      const daysLabel =
        days < 0
          ? `Expired ${Math.abs(days)} day${Math.abs(days) !== 1 ? "s" : ""} ago`
          : days === 0
          ? "Expires TODAY"
          : `Expires in ${days} day${days !== 1 ? "s" : ""}`;

      await upsertAlert({
        companyId,
        alertKey,
        category: "COMPLIANCE",
        severity,
        title: `${doc.label} ${days < 0 ? "Expired" : "Expiring Soon"}: ${vehicle.vehicleNumber}`,
        message: `${vehicle.vehicleNumber} — ${doc.label} ${daysLabel} (${expStr})`,
        link: "/admin/fleet",
        entityType: "VEHICLE",
        entityId: vehicle._id,
      });
      count++;
    }
  }

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 2: Driver License Expiry
// ─────────────────────────────────────────────────────────────────
async function scanDriverLicenses(companyId) {
  const drivers = await Driver.find({ companyId, isActive: true }).select("name licenseExpiry licenseNumber");

  let count = 0;
  const today = todayKey();

  for (const driver of drivers) {
    if (!driver.licenseExpiry) continue;
    const days = daysFromNow(driver.licenseExpiry);
    let severity = null;

    if (days < 0) severity = "CRITICAL";
    else if (days <= 30) severity = "WARNING";
    else continue;

    const alertKey = `driver-license-${driver._id}-${today}`;
    const expStr = new Date(driver.licenseExpiry).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const daysLabel =
      days < 0
        ? `Expired ${Math.abs(days)} day${Math.abs(days) !== 1 ? "s" : ""} ago`
        : days === 0
        ? "Expires TODAY"
        : `Expires in ${days} day${days !== 1 ? "s" : ""}`;

    await upsertAlert({
      companyId,
      alertKey,
      category: "DRIVER",
      severity,
      title: `Driver License ${days < 0 ? "Expired" : "Expiring"}: ${driver.name}`,
      message: `${driver.name} — DL ${driver.licenseNumber || ""} ${daysLabel} (${expStr})`,
      link: "/admin/fleet",
      entityType: "DRIVER",
      entityId: driver._id,
    });
    count++;
  }

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 3: Overdue Invoices (30+ days unpaid)
// ─────────────────────────────────────────────────────────────────
async function scanOverdueInvoices(companyId) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const invoices = await Invoice.find({
    companyId,
    status: { $in: ["UNPAID", "PARTIALLY_PAID"] },
    invoiceDate: { $lte: thirtyDaysAgo },
    balanceDue: { $gt: 0 },
  }).select("invoiceNumber invoiceDate balanceDue customerId");

  let count = 0;

  for (const invoice of invoices) {
    const days = Math.floor((new Date() - new Date(invoice.invoiceDate)) / (1000 * 60 * 60 * 24));
    const severity = days >= 60 ? "CRITICAL" : "WARNING";
    // For invoices, alertKey doesn't include today's date — it's per-invoice until resolved
    const alertKey = `invoice-overdue-${invoice._id}`;
    const amount = invoice.balanceDue.toLocaleString("en-IN");

    await upsertAlert({
      companyId,
      alertKey,
      category: "ACCOUNTS",
      severity,
      title: `Overdue Invoice: ${invoice.invoiceNumber}`,
      message: `Invoice ${invoice.invoiceNumber} overdue by ${days} days — ₹${amount} pending`,
      link: "/admin/accounts",
      entityType: "INVOICE",
      entityId: invoice._id,
    });
    count++;
  }

  // Cleanup: delete alerts for invoices that are now paid
  const activeInvoiceIds = invoices.map((i) => i._id.toString());
  const existingAlerts = await InAppAlert.find({ companyId, category: "ACCOUNTS", alertKey: /^invoice-overdue-/ }).select("alertKey entityId");
  for (const alert of existingAlerts) {
    if (alert.entityId && !activeInvoiceIds.includes(alert.entityId.toString())) {
      await InAppAlert.deleteOne({ _id: alert._id });
    }
  }

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 4: Pending POD (Arrived trips with no delivery confirmation)
// ─────────────────────────────────────────────────────────────────
async function scanPendingPOD(companyId) {
  const trips = await Trip.find({
    companyId,
    status: "ARRIVED",
    "deliveryAcknowledgment.deliveredAt": { $exists: false },
  }).select("tripNumber vehicleNumber origin destination createdAt");

  let count = 0;

  for (const trip of trips) {
    const alertKey = `pod-pending-${trip._id}`;
    const days = Math.floor((new Date() - new Date(trip.createdAt)) / (1000 * 60 * 60 * 24));
    const severity = days >= 3 ? "WARNING" : "INFO";

    await upsertAlert({
      companyId,
      alertKey,
      category: "OPERATIONS",
      severity,
      title: `POD Pending: ${trip.tripNumber}`,
      message: `Trip ${trip.tripNumber} (${trip.origin?.name || ""} → ${trip.destination?.name || ""}) arrived but POD not confirmed`,
      link: "/admin/trips",
      entityType: "TRIP",
      entityId: trip._id,
    });
    count++;
  }

  await cleanupResolvedAlerts(
    companyId,
    /^pod-pending-/,
    trips.map((t) => t._id)
  );

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 5: Delayed / Late Trips (Planned overdue or Transit exceeded ETA)
// ─────────────────────────────────────────────────────────────────
async function scanDelayedTrips(companyId) {
  const now = new Date();
  const routes = await Route.find({ companyId }).select("destinationCity transitHours").lean();
  const transitMap = new Map();
  for (const r of routes) {
    if (r.destinationCity && r.transitHours > 0) {
      transitMap.set(r.destinationCity.trim().toLowerCase(), r.transitHours);
    }
  }

  const activeTrips = await Trip.find({
    companyId,
    status: { $in: ["PLANNED", "DISPATCHED", "IN_TRANSIT"] },
  }).select("tripNumber vehicleNumber destinationCity tripDate dispatchedAt status");

  const lateDispatchIds = [];
  const lateTransitIds = [];
  let count = 0;

  for (const trip of activeTrips) {
    if (trip.status === "PLANNED" && trip.tripDate) {
      const delayHours = Math.floor((now - new Date(trip.tripDate)) / (1000 * 60 * 60));
      if (delayHours >= 24) {
        lateDispatchIds.push(trip._id);
        await upsertAlert({
          companyId,
          alertKey: `trip-dispatch-late-${trip._id}`,
          category: "OPERATIONS",
          severity: delayHours >= 48 ? "CRITICAL" : "WARNING",
          title: `Trip Dispatch Delayed: ${trip.tripNumber}`,
          message: `Trip ${trip.tripNumber} (${trip.vehicleNumber} → ${trip.destinationCity}) planned ${Math.floor(delayHours / 24)}d ago is still not dispatched.`,
          link: "/admin/trips",
          entityType: "TRIP",
          entityId: trip._id,
        });
        count++;
      }
    } else if (trip.status === "DISPATCHED" || trip.status === "IN_TRANSIT") {
      const start = new Date(trip.dispatchedAt || trip.tripDate);
      const elapsedHours = (now - start) / (1000 * 60 * 60);
      const expectedHours =
        transitMap.get((trip.destinationCity || "").trim().toLowerCase()) || 72;
      const overdueHours = Math.floor(elapsedHours - expectedHours);

      if (overdueHours > 0) {
        lateTransitIds.push(trip._id);
        await upsertAlert({
          companyId,
          alertKey: `trip-transit-late-${trip._id}`,
          category: "OPERATIONS",
          severity: overdueHours >= 24 ? "CRITICAL" : "WARNING",
          title: `Trip Running Late: ${trip.tripNumber}`,
          message: `Trip ${trip.tripNumber} (${trip.vehicleNumber} → ${trip.destinationCity}) is overdue by ${overdueHours >= 24 ? `${Math.floor(overdueHours / 24)}d` : `${overdueHours}h`} (expected ${expectedHours}h transit).`,
          link: "/admin/trips",
          entityType: "TRIP",
          entityId: trip._id,
        });
        count++;
      }
    }
  }

  await cleanupResolvedAlerts(companyId, /^trip-dispatch-late-/, lateDispatchIds);
  await cleanupResolvedAlerts(companyId, /^trip-transit-late-/, lateTransitIds);
  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 6: E-Way Bill Expiry on Active LRs
// ─────────────────────────────────────────────────────────────────
async function scanExpiringEwayBills(companyId) {
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const lrs = await LorryReceipt.find({
    companyId,
    status: { $in: ["GENERATED", "LOADED", "IN_TRANSIT", "DISPATCHED"] },
    eWayBillExpiry: { $ne: null, $lte: next24h },
  }).select("lrNumber eWayBillNumber eWayBillExpiry destinationCity");

  let count = 0;
  for (const lr of lrs) {
    const hoursLeft = Math.floor((new Date(lr.eWayBillExpiry) - now) / (1000 * 60 * 60));
    const severity = hoursLeft <= 8 ? "CRITICAL" : "WARNING";
    const statusText =
      hoursLeft < 0 ? `EXPIRED ${Math.abs(hoursLeft)}h ago` : `expires in ${hoursLeft}h`;

    await upsertAlert({
      companyId,
      alertKey: `eway-expiry-${lr._id}`,
      category: "COMPLIANCE",
      severity,
      title: `E-Way Bill ${hoursLeft < 0 ? "Expired" : hoursLeft <= 8 ? "Critical (<8h)" : "Expiring"}: ${lr.lrNumber}`,
      message: `E-Way Bill ${lr.eWayBillNumber || ""} for LR ${lr.lrNumber} (${lr.destinationCity}) ${statusText}. Extend immediately to avoid GST penalty.`,
      link: "/admin/trips/eway-bills",
      entityType: "LR",
      entityId: lr._id,
    });
    count++;
  }

  await cleanupResolvedAlerts(
    companyId,
    /^eway-expiry-/,
    lrs.map((l) => l._id)
  );

  // Part-B Pending alerts for in-transit LRs with E-Way Bill
  const partBPendingLRs = await LorryReceipt.find({
    companyId,
    status: { $in: ["LOADED", "IN_TRANSIT", "DISPATCHED"] },
    eWayBillNumber: { $ne: "" },
    $or: [{ eWayBillPartBVehicle: "" }, { eWayBillPartBVehicle: null }],
  }).select("lrNumber eWayBillNumber destinationCity");

  for (const lr of partBPendingLRs) {
    await upsertAlert({
      companyId,
      alertKey: `eway-partb-${lr._id}`,
      category: "COMPLIANCE",
      severity: "WARNING",
      title: `E-Way Bill Part-B Pending: ${lr.lrNumber}`,
      message: `LR ${lr.lrNumber} (${lr.eWayBillNumber}) is in transit to ${lr.destinationCity || "destination"} without Part-B vehicle update.`,
      link: "/admin/trips/eway-bills",
      entityType: "LR",
      entityId: lr._id,
    });
    count++;
  }

  await cleanupResolvedAlerts(
    companyId,
    /^eway-partb-/,
    partBPendingLRs.map((l) => l._id)
  );
  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 7: Pending Bookings (Unassigned > 24h) & Unsettled Completed Trips (> 3d)
// ─────────────────────────────────────────────────────────────────
async function scanBookingsAndSettlements(companyId) {
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

  const pendingBookings = await Booking.find({
    companyId,
    status: { $in: ["PENDING", "CONFIRMED"] },
    createdAt: { $lte: oneDayAgo },
  }).select("bookingNumber originCity destinationCity createdAt");

  let count = 0;
  for (const b of pendingBookings) {
    const days = Math.floor((now - new Date(b.createdAt)) / (1000 * 60 * 60 * 24));
    await upsertAlert({
      companyId,
      alertKey: `booking-pending-${b._id}`,
      category: "OPERATIONS",
      severity: days >= 2 ? "CRITICAL" : "WARNING",
      title: `Unassigned Booking: ${b.bookingNumber}`,
      message: `Booking ${b.bookingNumber} (${b.originCity} → ${b.destinationCity}) waiting ${days}d+ for LR / vehicle assignment.`,
      link: "/admin/bookings",
      entityType: "BOOKING",
      entityId: b._id,
    });
    count++;
  }
  await cleanupResolvedAlerts(
    companyId,
    /^booking-pending-/,
    pendingBookings.map((b) => b._id)
  );

  const unsettledTrips = await Trip.find({
    companyId,
    status: "COMPLETED",
    isSettled: false,
    updatedAt: { $lte: threeDaysAgo },
  }).select("tripNumber vehicleNumber destinationCity updatedAt");

  for (const t of unsettledTrips) {
    const days = Math.floor((now - new Date(t.updatedAt)) / (1000 * 60 * 60 * 24));
    await upsertAlert({
      companyId,
      alertKey: `trip-unsettled-${t._id}`,
      category: "ACCOUNTS",
      severity: days >= 7 ? "CRITICAL" : "WARNING",
      title: `Trip Settlement Pending: ${t.tripNumber}`,
      message: `Completed trip ${t.tripNumber} (${t.vehicleNumber}) unsettled for ${days} days.`,
      link: "/admin/trips",
      entityType: "TRIP",
      entityId: t._id,
    });
    count++;
  }
  await cleanupResolvedAlerts(
    companyId,
    /^trip-unsettled-/,
    unsettledTrips.map((t) => t._id)
  );

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 8: Fleet Maintenance Due & Spare Parts Low Stock
// ─────────────────────────────────────────────────────────────────
async function scanMaintenanceAndInventory(companyId) {
  const now = new Date();
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let count = 0;

  const lowStockParts = await SparePart.find({
    companyId,
    isActive: true,
    $expr: { $lte: ["$currentStock", "$minReorderLevel"] },
  }).select("partName partNumber currentStock minReorderLevel unit");

  for (const part of lowStockParts) {
    await upsertAlert({
      companyId,
      alertKey: `part-low-stock-${part._id}`,
      category: "OPERATIONS",
      severity: part.currentStock === 0 ? "CRITICAL" : "WARNING",
      title: `${part.currentStock === 0 ? "Out of Stock" : "Low Spare Stock"}: ${part.partName}`,
      message: `${part.partName} (${part.partNumber}) has ${part.currentStock} ${part.unit} left (reorder level: ${part.minReorderLevel}).`,
      link: "/admin/fleet?tab=maintenance",
      entityType: "PART",
      entityId: part._id,
    });
    count++;
  }
  await cleanupResolvedAlerts(
    companyId,
    /^part-low-stock-/,
    lowStockParts.map((p) => p._id)
  );

  const dueMaintenance = await MaintenanceRecord.find({
    companyId,
    nextServiceDueDate: { $ne: null, $lte: sevenDaysLater },
  })
    .sort({ serviceDate: -1 })
    .populate("vehicleId", "vehicleNumber")
    .lean();

  // Deduplicate to latest record per vehicle
  const seenVehicles = new Set();
  const activeVehIds = [];
  for (const rec of dueMaintenance) {
    const vid = rec.vehicleId?._id?.toString() || rec.vehicleId?.toString();
    if (!vid || seenVehicles.has(vid)) continue;
    seenVehicles.add(vid);
    activeVehIds.push(vid);

    const daysLeft = daysFromNow(rec.nextServiceDueDate);
    const vehNum = rec.vehicleId?.vehicleNumber || "Vehicle";
    await upsertAlert({
      companyId,
      alertKey: `maintenance-due-${vid}`,
      category: "COMPLIANCE",
      severity: daysLeft < 0 ? "CRITICAL" : "WARNING",
      title: `Service ${daysLeft < 0 ? "Overdue" : "Due"}: ${vehNum}`,
      message:
        daysLeft < 0
          ? `${vehNum} preventive maintenance overdue by ${Math.abs(daysLeft)} days.`
          : `${vehNum} scheduled service due in ${daysLeft} days.`,
      link: "/admin/fleet?tab=maintenance",
      entityType: "VEHICLE",
      entityId: rec.vehicleId?._id || rec.vehicleId,
    });
    count++;
  }
  await cleanupResolvedAlerts(companyId, /^maintenance-due-/, activeVehIds);

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 9: Pending Staff Leaves, Expiring Quotations & SaaS Plan Expiry
// ─────────────────────────────────────────────────────────────────
async function scanHRQuotesAndSaaS(company) {
  const companyId = company._id;
  const now = new Date();
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  let count = 0;

  const pendingLeaves = await StaffLeave.find({
    companyId,
    status: "PENDING",
  })
    .populate("userId", "name")
    .select("userId leaveType startDate endDate");

  for (const leave of pendingLeaves) {
    await upsertAlert({
      companyId,
      alertKey: `leave-pending-${leave._id}`,
      category: "DRIVER",
      severity: "INFO",
      title: `Leave Approval Pending: ${leave.userId?.name || "Staff"}`,
      message: `${leave.userId?.name || "Staff"} requested ${leave.leaveType || "Leave"} starting ${new Date(leave.startDate).toLocaleDateString("en-IN")}.`,
      link: "/admin/hr",
      entityType: "LEAVE",
      entityId: leave._id,
    });
    count++;
  }
  await cleanupResolvedAlerts(
    companyId,
    /^leave-pending-/,
    pendingLeaves.map((l) => l._id)
  );

  const expiringQuotes = await Quotation.find({
    companyId,
    status: "SENT",
    validUntil: { $gte: sevenDaysAgo, $lte: threeDaysLater },
  }).select("quotationNumber validUntil customerDetails.customerName");

  for (const q of expiringQuotes) {
    const daysLeft = daysFromNow(q.validUntil);
    await upsertAlert({
      companyId,
      alertKey: `quote-expiring-${q._id}`,
      category: "ACCOUNTS",
      severity: daysLeft < 0 ? "WARNING" : "INFO",
      title: `Quotation ${daysLeft < 0 ? "Expired" : "Expiring"}: ${q.quotationNumber}`,
      message: `Quote ${q.quotationNumber} for ${q.customerDetails?.customerName || "Client"} ${daysLeft < 0 ? `expired ${Math.abs(daysLeft)}d ago` : `expires in ${daysLeft}d`} — follow up now.`,
      link: "/admin/quotations",
      entityType: "QUOTATION",
      entityId: q._id,
    });
    count++;
  }
  await cleanupResolvedAlerts(
    companyId,
    /^quote-expiring-/,
    expiringQuotes.map((q) => q._id)
  );

  const expiryDate =
    company.status === "TRIAL" ? company.trialEndsAt : company.subscriptionEndsAt;
  if (expiryDate) {
    const daysLeft = daysFromNow(expiryDate);
    if (daysLeft !== null && daysLeft <= 7) {
      await upsertAlert({
        companyId,
        alertKey: `saas-expiry-${companyId}`,
        category: "ACCOUNTS",
        severity: daysLeft <= 2 ? "CRITICAL" : "WARNING",
        title:
          company.status === "TRIAL"
            ? `Free Trial ${daysLeft < 0 ? "Expired" : "Ending Soon"}`
            : `Subscription ${daysLeft < 0 ? "Expired" : "Renewal Due"}`,
        message:
          daysLeft < 0
            ? `Your SaaS plan expired ${Math.abs(daysLeft)} days ago. Renew to avoid service interruption.`
            : `Your SaaS plan expires in ${daysLeft} days. Renew from Subscription & Billing.`,
        link: "/admin/subscription",
        entityType: "COMPANY",
        entityId: companyId,
      });
      count++;
    } else {
      await cleanupResolvedAlerts(companyId, /^saas-expiry-/, []);
    }
  }

  return count;
}

// ─────────────────────────────────────────────────────────────────
// SCAN 10: Vehicle Loan EMIs (Due within 3 days or Overdue + Email)
// ─────────────────────────────────────────────────────────────────
async function scanVehicleLoanEmis(company) {
  const companyId = company._id;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const today = todayKey();

  const activeLoans = await VehicleLoan.find({
    companyId,
    status: "ACTIVE",
  });

  if (activeLoans.length === 0) {
    await cleanupResolvedAlerts(companyId, /^loan-emi-/, []);
    return 0;
  }

  let recipientEmails = [];
  if (isSmtpConfigured()) {
    const financeUsers = await User.find({
      companyId,
      isActive: true,
      role: { $in: ["COMPANY_ADMIN", "ACCOUNTANT", "BRANCH_MANAGER"] },
      email: { $ne: "" },
    })
      .select("email")
      .lean();
    const set = new Set();
    if (company.email) set.add(company.email.trim());
    for (const u of financeUsers) {
      if (u.email) set.add(u.email.trim());
    }
    recipientEmails = Array.from(set);
  }

  const activeAlertLoanIds = [];
  let count = 0;

  for (const loan of activeLoans) {
    let loanDirty = false;
    for (const inst of loan.installments || []) {
      if (inst.status === "PAID") continue;
      const due = new Date(inst.dueDate);
      due.setHours(0, 0, 0, 0);

      if (due < now && inst.status !== "OVERDUE") {
        inst.status = "OVERDUE";
        loanDirty = true;
      }

      const daysLeft = Math.floor((due - now) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 3) {
        activeAlertLoanIds.push(loan._id);
        const alertKey = `loan-emi-${loan._id}-${inst._id}`;
        await upsertAlert({
          companyId,
          alertKey,
          category: "ACCOUNTS",
          severity: daysLeft <= 0 ? "CRITICAL" : "WARNING",
          title:
            daysLeft < 0
              ? `EMI Overdue (${Math.abs(daysLeft)}d): ${loan.vehicleNumber}`
              : daysLeft === 0
              ? `EMI Due Today: ${loan.vehicleNumber}`
              : `EMI Due in ${daysLeft}d: ${loan.vehicleNumber}`,
          message: `${loan.bankName} EMI #${inst.installmentNumber}/${loan.totalInstallments} of ₹${Number(inst.emiAmount || 0).toLocaleString("en-IN")} due on ${due.toLocaleDateString("en-IN")}.`,
          link: "/admin/expenses/loans",
          entityType: "LOAN",
          entityId: loan._id,
        });
        count++;

        // Send Email alert once per day per due/overdue installment
        if (recipientEmails.length > 0 && inst.lastAlertSentDate !== today) {
          try {
            const mailRes = await sendLoanEmiAlertEmail({
              to: recipientEmails.join(","),
              companyName: company.name,
              vehicleNumber: loan.vehicleNumber,
              bankName: loan.bankName,
              loanNumber: loan.loanNumber,
              installmentNumber: inst.installmentNumber,
              totalInstallments: loan.totalInstallments,
              emiAmount: inst.emiAmount,
              dueDate: inst.dueDate,
              daysLeft,
            });
            if (mailRes?.sent) {
              inst.lastAlertSentDate = today;
              loanDirty = true;
            }
          } catch (mailErr) {
            console.warn(`[CRON] Loan EMI email failed for ${loan.vehicleNumber}:`, mailErr.message);
          }
        }
      }
    }
    if (loanDirty) {
      await loan.save();
    }
  }

  await cleanupResolvedAlerts(companyId, /^loan-emi-/, activeAlertLoanIds);
  return count;
}

// ─────────────────────────────────────────────────────────────────
// MAIN: Run Daily Alert Scan for ALL companies
// ─────────────────────────────────────────────────────────────────
async function runDailyAlertScan() {
  const startTime = Date.now();
  console.log(`\n[CRON] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`[CRON] 🔔 Daily Alert Scan Started: ${new Date().toLocaleString("en-IN")}`);

  try {
    const companies = await Company.find({
      status: { $in: ["ACTIVE", "TRIAL"] },
    }).select("_id name email status trialEndsAt subscriptionEndsAt enabledModules");
    console.log(`[CRON] Found ${companies.length} active/trial companies`);

    let totalAlerts = 0;
    const results = [];

    for (const company of companies) {
      try {
        const allow = (mod) => hasCompanyModule(company, mod);
        const [
          complianceCount,
          driverCount,
          invoiceCount,
          podCount,
          lateTripCount,
          ewayCount,
          bookingSettleCount,
          maintStockCount,
          hrQuoteSaasCount,
          loanEmiCount,
        ] = await Promise.all([
          allow("FLEET_COMPLIANCE") ? scanVehicleCompliance(company._id) : cleanupResolvedAlerts(company._id, /^veh-comp-/, []).then(() => 0),
          allow("FLEET_DRIVERS") ? scanDriverLicenses(company._id) : cleanupResolvedAlerts(company._id, /^drv-dl-/, []).then(() => 0),
          allow("BILLING") ? scanOverdueInvoices(company._id) : cleanupResolvedAlerts(company._id, /^inv-overdue-/, []).then(() => 0),
          allow("DELIVERY") ? scanPendingPOD(company._id) : cleanupResolvedAlerts(company._id, /^pod-pending-/, []).then(() => 0),
          allow("TRIPS") ? scanDelayedTrips(company._id) : cleanupResolvedAlerts(company._id, /^trip-delay-/, []).then(() => 0),
          allow("EWAY_BILL") ? scanExpiringEwayBills(company._id) : cleanupResolvedAlerts(company._id, /^eway-/, []).then(() => 0),
          (allow("BOOKING") || allow("BILLING_SETTLEMENTS")) ? scanBookingsAndSettlements(company._id) : Promise.resolve(0),
          (allow("MAINTENANCE") || allow("INVENTORY")) ? scanMaintenanceAndInventory(company._id) : Promise.resolve(0),
          (allow("PAYROLL_HR") || allow("QUOTATION")) ? scanHRQuotesAndSaaS(company) : Promise.resolve(0),
          allow("EXPENSES_LOANS") ? scanVehicleLoanEmis(company) : cleanupResolvedAlerts(company._id, /^loan-emi-/, []).then(() => 0),
        ]);
        const companyTotal =
          complianceCount +
          driverCount +
          invoiceCount +
          podCount +
          lateTripCount +
          ewayCount +
          bookingSettleCount +
          maintStockCount +
          hrQuoteSaasCount +
          loanEmiCount;
        totalAlerts += companyTotal;
        results.push({
          company: company.name,
          compliance: complianceCount,
          driver: driverCount,
          invoice: invoiceCount,
          pod: podCount,
          lateTrips: lateTripCount,
          ewayBills: ewayCount,
          bookingsAndSettlement: bookingSettleCount,
          maintenanceAndStock: maintStockCount,
          hrQuotesAndSaas: hrQuoteSaasCount,
        });
        console.log(
          `[CRON]  ✓ ${company.name}: ${companyTotal} alerts (C:${complianceCount} D:${driverCount} I:${invoiceCount} P:${podCount} LT:${lateTripCount} EW:${ewayCount} BS:${bookingSettleCount} MS:${maintStockCount} HQ:${hrQuoteSaasCount})`
        );
      } catch (companyErr) {
        console.error(`[CRON]  ✗ Error scanning ${company.name}:`, companyErr.message);
      }
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`[CRON] ✅ Scan Complete: ${totalAlerts} alerts across ${companies.length} companies in ${elapsed}s`);
    console.log(`[CRON] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    return { success: true, companiesScanned: companies.length, totalAlerts, results, elapsed };
  } catch (err) {
    console.error(`[CRON] ✗ Fatal error in daily scan:`, err);
    return { success: false, error: err.message };
  }
}

// ─────────────────────────────────────────────────────────────────
// START: Register cron schedule + run once immediately on startup
// ─────────────────────────────────────────────────────────────────
function startCronJobs() {
  // Schedule daily at 8:00 AM IST
  cron.schedule(
    "0 8 * * *",
    () => {
      runDailyAlertScan();
    },
    { timezone: "Asia/Kolkata" }
  );

  console.log(`[CRON] 📅 Daily alert scan scheduled at 8:00 AM IST`);

  // Run once on server startup (after a short delay to let DB settle)
  setTimeout(() => {
    console.log(`[CRON] 🚀 Running initial scan on startup...`);
    runDailyAlertScan();
  }, 5000); // 5 second delay after server starts
}

module.exports = { startCronJobs, runDailyAlertScan };

