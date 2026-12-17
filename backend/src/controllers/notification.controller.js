const Vehicle = require("../models/Vehicle");
const Invoice = require("../models/Invoice");
const Trip = require("../models/Trip");
const LorryReceipt = require("../models/LorryReceipt");
const Booking = require("../models/Booking");
const SparePart = require("../models/SparePart");
const Route = require("../models/Route");
const VehicleLoan = require("../models/VehicleLoan");
const Receipt = require("../models/Receipt");
const DriverPayroll = require("../models/DriverPayroll");
const Company = require("../models/Company");
const NotificationLog = require("../models/NotificationLog");
const InAppAlert = require("../models/InAppAlert");
const DetentionRecord = require("../models/DetentionRecord");
const { runDailyAlertScan } = require("../utils/cronJobs");
const {
  cleanPhone,
  formatLrBookingMessage,
  formatTripDispatchMessage,
  formatDeliveryEpodMessage,
  formatInvoiceBillingMessage,
  formatPaymentReceiptMessage,
  formatDriverPayrollMessage,
} = require("../utils/whatsappTemplateEngine");
const { logAudit } = require("../utils/auditLogger");
const { hasCompanyModule } = require("../middleware/tenant");

const ALERT_PREFIX_TO_MODULE = [
  { prefix: "eway-", module: "EWAY_BILL" },
  { prefix: "detention-", module: "DETENTION" },
  { prefix: "loan-emi-", module: "EXPENSES_LOANS" },
  { prefix: "veh-comp-", module: "FLEET_COMPLIANCE" },
  { prefix: "drv-dl-", module: "FLEET_DRIVERS" },
  { prefix: "inv-overdue-", module: "BILLING" },
  { prefix: "pod-pending-", module: "DELIVERY" },
  { prefix: "trip-delay-", module: "TRIPS" },
  { prefix: "part-stock-", module: "INVENTORY" },
  { prefix: "maint-", module: "MAINTENANCE" },
  { prefix: "booking-wait-", module: "BOOKING" },
  { prefix: "trip-settle-", module: "BILLING_SETTLEMENTS" },
  { prefix: "quote-exp-", module: "QUOTATION" },
  { prefix: "leave-pending-", module: "PAYROLL_HR" },
];

function isAlertAllowedForCompany(company, alertKey = "") {
  if (!company || !Array.isArray(company.enabledModules)) return true;
  const match = ALERT_PREFIX_TO_MODULE.find((m) => String(alertKey).startsWith(m.prefix));
  if (!match) return true;
  return hasCompanyModule(company, match.module);
}

exports.getOperationalAlerts = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    if (!companyId) {
      return res.json({
        success: true,
        data: { alerts: [], summary: { critical: 0, warning: 0, info: 0, total: 0 } },
      });
    }

    const now = new Date();
    const fifteenDaysLater = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const alerts = [];

    // 1. Vehicle Compliance Radar
    const vehicles = await Vehicle.find({ companyId, isActive: true })
      .select("vehicleNumber complianceDocuments fitnessExpiry insuranceExpiry nationalPermitExpiry pucExpiry roadTaxExpiry")
      .lean();

    vehicles.forEach((v) => {
      const docsToCheck = [
        { name: "Fitness Certificate", date: v.complianceDocuments?.fitness?.expiryDate || v.fitnessExpiry },
        { name: "Vehicle Insurance", date: v.complianceDocuments?.insurance?.expiryDate || v.insuranceExpiry },
        { name: "National Permit", date: v.complianceDocuments?.nationalPermit?.expiryDate || v.nationalPermitExpiry },
        { name: "PUC Pollution", date: v.complianceDocuments?.puc?.expiryDate || v.pucExpiry },
        { name: "Road Tax", date: v.complianceDocuments?.roadTax?.expiryDate || v.roadTaxExpiry },
      ];

      docsToCheck.forEach((doc) => {
        if (!doc.date) return;
        const expDate = new Date(doc.date);
        const diffMs = expDate - now;
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

        if (daysLeft < 0) {
          alerts.push({
            id: `comp-exp-${v._id}-${doc.name}`,
            category: "COMPLIANCE",
            severity: "CRITICAL",
            title: `${doc.name} Expired!`,
            message: `Truck ${v.vehicleNumber} ${doc.name} expired ${Math.abs(daysLeft)} days ago. Trip dispatch blocked.`,
            link: "/admin/fleet?tab=compliance",
            timestamp: expDate,
            vehicleNumber: v.vehicleNumber,
          });
        } else if (daysLeft <= 15) {
          alerts.push({
            id: `comp-warn-${v._id}-${doc.name}`,
            category: "COMPLIANCE",
            severity: "WARNING",
            title: `${doc.name} Expiring Soon`,
            message: `Truck ${v.vehicleNumber} ${doc.name} expires in ${daysLeft} days. Renewal recommended.`,
            link: "/admin/fleet?tab=compliance",
            timestamp: expDate,
            vehicleNumber: v.vehicleNumber,
          });
        }
      });
    });

    // 2. Overdue Accounts Invoices (Aging > 30 Days)
    const overdueInvoices = await Invoice.find({
      companyId,
      status: { $in: ["UNPAID", "PARTIALLY_PAID"] },
      invoiceDate: { $lte: thirtyDaysAgo },
      balanceDue: { $gt: 0 },
    })
      .select("invoiceNumber invoiceDate customerSnapshot balanceDue status")
      .sort({ invoiceDate: 1 })
      .limit(10)
      .lean();

    overdueInvoices.forEach((inv) => {
      const diffMs = now - new Date(inv.invoiceDate);
      const overdueDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      alerts.push({
        id: `inv-overdue-${inv._id}`,
        category: "ACCOUNTS",
        severity: overdueDays > 60 ? "CRITICAL" : "WARNING",
        title: `Payment Overdue (${overdueDays} Days)`,
        message: `Invoice #${inv.invoiceNumber} for ${inv.customerSnapshot?.name || "Customer"} has ₹${inv.balanceDue?.toLocaleString("en-IN")} balance due.`,
        link: "/admin/reports?tab=aging",
        timestamp: inv.invoiceDate,
      });
    });

    // 3. Highway Trip Alerts, Late Trips & Pending PODs
    const routes = await Route.find({ companyId }).select("destinationCity transitHours").lean();
    const transitMap = new Map();
    for (const r of routes) {
      if (r.destinationCity && r.transitHours > 0) {
        transitMap.set(r.destinationCity.trim().toLowerCase(), r.transitHours);
      }
    }

    const pendingTrips = await Trip.find({
      companyId,
      status: { $in: ["PLANNED", "DISPATCHED", "IN_TRANSIT", "ARRIVED"] },
    })
      .select("tripNumber tripDate dispatchedAt vehicleNumber destinationCity status deliveryAcknowledgment")
      .sort({ tripDate: -1 })
      .limit(15)
      .lean();

    pendingTrips.forEach((t) => {
      if (t.status === "ARRIVED" && !t.deliveryAcknowledgment?.deliveredAt) {
        alerts.push({
          id: `trip-pod-${t._id}`,
          category: "OPERATIONS",
          severity: "WARNING",
          title: `Pending POD Upload`,
          message: `Trip #${t.tripNumber} (${t.vehicleNumber}) arrived at ${t.destinationCity}. Proof of delivery not yet recorded.`,
          link: "/admin/trips",
          timestamp: t.tripDate,
        });
      } else if (t.status === "PLANNED" && t.tripDate && now - new Date(t.tripDate) >= 24 * 60 * 60 * 1000) {
        const delayDays = Math.floor((now - new Date(t.tripDate)) / (1000 * 60 * 60 * 24));
        alerts.push({
          id: `trip-dispatch-late-${t._id}`,
          category: "OPERATIONS",
          severity: delayDays >= 2 ? "CRITICAL" : "WARNING",
          title: `Trip Dispatch Delayed`,
          message: `Trip #${t.tripNumber} (${t.vehicleNumber} → ${t.destinationCity}) planned ${delayDays}d ago is still not dispatched.`,
          link: "/admin/trips",
          timestamp: t.tripDate,
        });
      } else if (t.status === "IN_TRANSIT" || t.status === "DISPATCHED") {
        const start = new Date(t.dispatchedAt || t.tripDate);
        const elapsedHours = (now - start) / (1000 * 60 * 60);
        const expectedHours = transitMap.get((t.destinationCity || "").trim().toLowerCase()) || 72;
        const overdueHours = Math.floor(elapsedHours - expectedHours);

        if (overdueHours > 0) {
          alerts.push({
            id: `trip-late-${t._id}`,
            category: "OPERATIONS",
            severity: overdueHours >= 24 ? "CRITICAL" : "WARNING",
            title: `Trip Running Late`,
            message: `Trip #${t.tripNumber} (${t.vehicleNumber} → ${t.destinationCity}) is overdue by ${overdueHours >= 24 ? `${Math.floor(overdueHours / 24)}d` : `${overdueHours}h`}.`,
            link: "/admin/trips",
            timestamp: start,
          });
        } else {
          alerts.push({
            id: `trip-transit-${t._id}`,
            category: "OPERATIONS",
            severity: "INFO",
            title: `Active Highway Transit`,
            message: `Trip #${t.tripNumber} with truck ${t.vehicleNumber} en-route to ${t.destinationCity}.`,
            link: "/admin/trips",
            timestamp: t.tripDate,
          });
        }
      }
    });

    // 4. Expiring / Expired E-Way Bills (Next 24h) & Part-B Pending
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const [expiringLRs, partBPendingLRs] = await Promise.all([
      LorryReceipt.find({
        companyId,
        status: { $in: ["GENERATED", "LOADED", "IN_TRANSIT", "DISPATCHED"] },
        eWayBillExpiry: { $ne: null, $lte: next24h },
      })
        .select("lrNumber eWayBillNumber eWayBillExpiry destinationCity")
        .limit(10)
        .lean(),
      LorryReceipt.find({
        companyId,
        status: { $in: ["LOADED", "IN_TRANSIT", "DISPATCHED"] },
        eWayBillNumber: { $ne: "" },
        $or: [{ eWayBillPartBVehicle: "" }, { eWayBillPartBVehicle: null }],
      })
        .select("lrNumber eWayBillNumber destinationCity")
        .limit(8)
        .lean(),
    ]);

    expiringLRs.forEach((lr) => {
      const hoursLeft = Math.floor((new Date(lr.eWayBillExpiry) - now) / (1000 * 60 * 60));
      alerts.push({
        id: `eway-exp-${lr._id}`,
        category: "COMPLIANCE",
        severity: hoursLeft <= 8 ? "CRITICAL" : "WARNING",
        title: hoursLeft < 0 ? `E-Way Bill Expired` : hoursLeft <= 8 ? `E-Way Bill Critical (<8h)` : `E-Way Bill Expiring`,
        message: `LR ${lr.lrNumber} (${lr.eWayBillNumber || "EWB"}) ${hoursLeft < 0 ? `expired ${Math.abs(hoursLeft)}h ago` : `expires in ${hoursLeft}h`}.`,
        link: "/admin/trips/eway-bills",
        timestamp: lr.eWayBillExpiry,
      });
    });

    partBPendingLRs.forEach((lr) => {
      alerts.push({
        id: `eway-partb-${lr._id}`,
        category: "COMPLIANCE",
        severity: "WARNING",
        title: `E-Way Bill Part-B Pending`,
        message: `LR ${lr.lrNumber} (${lr.eWayBillNumber}) is in transit to ${lr.destinationCity || "destination"} without Part-B vehicle update.`,
        link: "/admin/trips/eway-bills",
        timestamp: now,
      });
    });

    // 4b. Open Detention / Halting > 24h
    const openDetentions = await DetentionRecord.find({
      companyId,
      status: "OPEN",
      arrivedAt: { $lte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
    })
      .select("vehicleNumber locationCity pointType arrivedAt ratePerDay")
      .limit(8)
      .lean();

    openDetentions.forEach((d) => {
      const waitHrs = Math.round((now.getTime() - new Date(d.arrivedAt).getTime()) / (1000 * 60 * 60));
      alerts.push({
        id: `detention-${d._id}`,
        category: "OPERATIONS",
        severity: waitHrs >= 48 ? "CRITICAL" : "WARNING",
        title: `Truck Halting / Detention (${waitHrs}h)`,
        message: `${d.vehicleNumber} waiting at ${d.locationCity || d.pointType} for ${waitHrs}h (₹${d.ratePerDay}/day).`,
        link: "/admin/trips/detention",
        timestamp: d.arrivedAt,
      });
    });

    // 5. Low Stock Spare Parts & Unassigned Bookings (>24h)
    const [lowParts, pendingBookings] = await Promise.all([
      SparePart.find({
        companyId,
        isActive: true,
        $expr: { $lte: ["$currentStock", "$minReorderLevel"] },
      })
        .select("partName partNumber currentStock minReorderLevel unit")
        .limit(8)
        .lean(),
      Booking.find({
        companyId,
        status: { $in: ["PENDING", "CONFIRMED"] },
        createdAt: { $lte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      })
        .select("bookingNumber originCity destinationCity createdAt")
        .limit(8)
        .lean(),
    ]);

    lowParts.forEach((p) => {
      alerts.push({
        id: `part-stock-${p._id}`,
        category: "OPERATIONS",
        severity: p.currentStock === 0 ? "CRITICAL" : "WARNING",
        title: p.currentStock === 0 ? `Spare Out of Stock` : `Low Spare Stock`,
        message: `${p.partName} (${p.partNumber}) has ${p.currentStock} ${p.unit} remaining.`,
        link: "/admin/fleet?tab=maintenance",
        timestamp: now,
      });
    });

    pendingBookings.forEach((b) => {
      alerts.push({
        id: `booking-wait-${b._id}`,
        category: "OPERATIONS",
        severity: "WARNING",
        title: `Unassigned Booking`,
        message: `Booking #${b.bookingNumber} (${b.originCity} → ${b.destinationCity}) waiting >24h for LR/vehicle.`,
        link: "/admin/bookings",
        timestamp: b.createdAt,
      });
    });

    // 6. Vehicle Loan EMI Due / Overdue (Next 3 Days)
    const activeLoans = await VehicleLoan.find({ companyId, status: "ACTIVE" })
      .select("vehicleNumber bankName totalInstallments installments")
      .lean();
    const todayMidnight = new Date(now);
    todayMidnight.setHours(0, 0, 0, 0);
    const threeDaysAhead = new Date(todayMidnight.getTime() + 3 * 24 * 60 * 60 * 1000);

    activeLoans.forEach((loan) => {
      (loan.installments || []).forEach((inst) => {
        if (inst.status === "PAID") return;
        const due = new Date(inst.dueDate);
        due.setHours(0, 0, 0, 0);
        if (due <= threeDaysAhead) {
          const daysLeft = Math.floor((due - todayMidnight) / (1000 * 60 * 60 * 24));
          alerts.push({
            id: `loan-emi-${loan._id}-${inst._id}`,
            category: "ACCOUNTS",
            severity: daysLeft <= 0 ? "CRITICAL" : "WARNING",
            title: daysLeft < 0 ? `EMI Overdue` : daysLeft === 0 ? `EMI Due Today` : `EMI Due Soon`,
            message: `${loan.vehicleNumber} (${loan.bankName}) EMI #${inst.installmentNumber}/${loan.totalInstallments} of ₹${Number(inst.emiAmount || 0).toLocaleString("en-IN")} due ${due.toLocaleDateString("en-IN")}.`,
            link: "/admin/expenses/loans",
            timestamp: inst.dueDate,
          });
        }
      });
    });

    // Sort by severity (CRITICAL first, then WARNING, then INFO)
    const severityRank = { CRITICAL: 1, WARNING: 2, INFO: 3 };
    alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    const summary = {
      critical: alerts.filter((a) => a.severity === "CRITICAL").length,
      warning: alerts.filter((a) => a.severity === "WARNING").length,
      info: alerts.filter((a) => a.severity === "INFO").length,
      total: alerts.length,
    };

    res.json({
      success: true,
      data: {
        summary,
        alerts,
      },
    });
  } catch (error) {
    console.error("Operational Alerts Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================================================
// WHATSAPP & SMS AUTOMATION ENGINE
// ============================================================================

// 1. Prepare Document WhatsApp Message & Recipient Directory
exports.prepareWhatsAppMessage = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    const { docType, docId } = req.query;
    const baseUrl = req.protocol + "://" + req.get("host");

    if (!docType || !docId) {
      return res.status(400).json({ success: false, message: "docType and docId are required" });
    }

    const company = await Company.findById(companyId).select("name legalName phone email");
    const companyName = company?.name || "Jaipur Golden Logistics Ltd";

    let message = "";
    let recipients = [];
    let docNumber = "";
    let docRef = null;

    if (docType === "LR" || docType === "BILTY") {
      const lr = await LorryReceipt.findOne({ _id: docId, companyId })
        .populate("consignor", "name phone mobile contactPerson")
        .populate("consignee", "name phone mobile contactPerson");

      if (!lr) return res.status(404).json({ success: false, message: "LR not found" });

      docRef = lr;
      docNumber = lr.lrNumber;
      message = formatLrBookingMessage({ lr, companyName, baseUrl });

      const cPhone = lr.consignor?.mobile || lr.consignor?.phone || lr.consignorSnapshot?.phone;
      const rPhone = lr.consignee?.mobile || lr.consignee?.phone || lr.consigneeSnapshot?.phone;

      if (cPhone) {
        recipients.push({
          role: "CONSIGNOR",
          label: `Consignor: ${lr.consignor?.name || lr.consignorSnapshot?.name || "Sender"}`,
          phone: cPhone,
          name: lr.consignor?.name || lr.consignorSnapshot?.name || "Consignor",
        });
      }
      if (rPhone) {
        recipients.push({
          role: "CONSIGNEE",
          label: `Consignee: ${lr.consignee?.name || lr.consigneeSnapshot?.name || "Receiver"}`,
          phone: rPhone,
          name: lr.consignee?.name || lr.consigneeSnapshot?.name || "Consignee",
        });
      }
    } else if (docType === "TRIP" || docType === "DISPATCH") {
      const trip = await Trip.findOne({ _id: docId, companyId })
        .populate("driver", "name phone mobile")
        .populate("originBranchId", "name city");

      if (!trip) return res.status(404).json({ success: false, message: "Trip not found" });

      docRef = trip;
      docNumber = trip.tripNumber;
      message = formatTripDispatchMessage({ trip, companyName, baseUrl });

      const dPhone = trip.driver?.phone || trip.driver?.mobile || trip.driverSnapshot?.phone;
      if (dPhone) {
        recipients.push({
          role: "DRIVER",
          label: `Pilot Driver: ${trip.driver?.name || trip.driverSnapshot?.name || "Driver"}`,
          phone: dPhone,
          name: trip.driver?.name || trip.driverSnapshot?.name || "Driver",
        });
      }
    } else if (docType === "EPOD" || docType === "DELIVERY") {
      const lr = await LorryReceipt.findOne({ _id: docId, companyId })
        .populate("consignor", "name phone mobile")
        .populate("consignee", "name phone mobile");

      if (!lr) return res.status(404).json({ success: false, message: "Consignment not found" });

      docRef = lr;
      docNumber = lr.lrNumber;
      message = formatDeliveryEpodMessage({ lr, companyName, baseUrl });

      const cPhone = lr.consignor?.mobile || lr.consignor?.phone || lr.consignorSnapshot?.phone;
      const rPhone = lr.consignee?.mobile || lr.consignee?.phone || lr.consigneeSnapshot?.phone;

      if (rPhone) {
        recipients.push({
          role: "CONSIGNEE",
          label: `Receiver: ${lr.consignee?.name || lr.consigneeSnapshot?.name || "Consignee"}`,
          phone: rPhone,
          name: lr.consignee?.name || lr.consigneeSnapshot?.name || "Consignee",
        });
      }
      if (cPhone) {
        recipients.push({
          role: "CONSIGNOR",
          label: `Sender: ${lr.consignor?.name || lr.consignorSnapshot?.name || "Consignor"}`,
          phone: cPhone,
          name: lr.consignor?.name || lr.consignorSnapshot?.name || "Consignor",
        });
      }
    } else if (docType === "INVOICE") {
      const invoice = await Invoice.findOne({ _id: docId, companyId })
        .populate("partyId", "name phone mobile contactPerson email");

      if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found" });

      docRef = invoice;
      docNumber = invoice.invoiceNumber;
      message = formatInvoiceBillingMessage({ invoice, companyName });

      const partyPhone = invoice.partyId?.phone || invoice.partyId?.mobile || invoice.customerSnapshot?.phone;
      if (partyPhone) {
        recipients.push({
          role: "CUSTOMER",
          label: `Customer: ${invoice.partyId?.name || invoice.customerSnapshot?.name || "Party"}`,
          phone: partyPhone,
          name: invoice.partyId?.name || invoice.customerSnapshot?.name || "Party",
        });
      }
    } else if (docType === "PAYROLL") {
      const payroll = await DriverPayroll.findOne({ _id: docId, companyId });

      if (!payroll) return res.status(404).json({ success: false, message: "Payroll voucher not found" });

      docRef = payroll;
      docNumber = payroll.payrollNumber;
      message = formatDriverPayrollMessage({ payroll, companyName });

      const driverPhone = payroll.driverSnapshot?.phone;
      if (driverPhone) {
        recipients.push({
          role: "DRIVER",
          label: `Pilot Driver: ${payroll.driverSnapshot?.name || "Driver"}`,
          phone: driverPhone,
          name: payroll.driverSnapshot?.name || "Driver",
        });
      }
    }

    res.json({
      success: true,
      data: {
        docType,
        docId,
        docNumber,
        message,
        recipients,
        companyName,
      },
    });
  } catch (error) {
    console.error("Prepare WhatsApp message error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// 2. Dispatch / Log WhatsApp Notification
exports.sendWhatsAppNotification = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    const {
      docType,
      docId,
      docNumber,
      triggerType,
      recipient, // { name, phone, role }
      messageContent,
      channel = "WHATSAPP",
    } = req.body;

    if (!recipient?.phone || !messageContent) {
      return res.status(400).json({ success: false, message: "Recipient phone and message content are required" });
    }

    const formattedPhone = cleanPhone(recipient.phone);
    const encodedText = encodeURIComponent(messageContent);
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodedText}`;

    // Create persistent notification log
    const log = await NotificationLog.create({
      companyId,
      branchId: req.user?.branchId || null,
      channel,
      triggerType: triggerType || `${docType}_NOTIFICATION`,
      recipient: {
        name: recipient.name || "",
        phone: formattedPhone,
        role: recipient.role || "OTHER",
      },
      documentRef: {
        docType: docType || "",
        docId: docId || null,
        docNumber: docNumber || "",
      },
      messageContent,
      status: "SENT",
      gatewayResponse: {
        method: "WHATSAPP_DEEP_LINK_TRIGGER",
        targetPhone: formattedPhone,
        timestamp: new Date(),
      },
      sentBy: req.user?._id || null,
    });

    await logAudit(
      companyId,
      req.user?._id,
      "SEND_WHATSAPP_NOTIFICATION",
      "NOTIFICATION",
      log._id,
      null,
      {
        channel,
        triggerType: log.triggerType,
        docNumber,
        recipientPhone: formattedPhone,
      },
      req
    );

    res.status(200).json({
      success: true,
      message: `WhatsApp notification prepared for ${formattedPhone}`,
      data: {
        logId: log._id,
        whatsappUrl,
        formattedPhone,
        messageContent,
      },
    });
  } catch (error) {
    console.error("Send WhatsApp notification error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// 3. Notification History & Audit Records
exports.getNotificationHistory = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    const { page = 1, limit = 20, triggerType, channel } = req.query;

    const query = { companyId };
    if (triggerType) query.triggerType = triggerType;
    if (channel) query.channel = channel;

    const skip = (Number(page) - 1) * Number(limit);

    const [logs, totalCount] = await Promise.all([
      NotificationLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("sentBy", "fullName email"),
      NotificationLog.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        logs,
        totalCount,
        totalPages: Math.ceil(totalCount / Number(limit)),
        currentPage: Number(page),
      },
    });
  } catch (error) {
    console.error("Get notification history error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────
// IN-APP ALERTS (Persisted — generated by daily cron job)
// ─────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/notifications/in-app-alerts
 * Returns all unread (and recently read) InAppAlerts for the logged-in company.
 * Sorted: CRITICAL first → WARNING → INFO, then newest first.
 */
exports.getInAppAlerts = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    if (!companyId) {
      return res.json({
        success: true,
        data: { alerts: [], summary: { critical: 0, warning: 0, info: 0, total: 0, unread: 0 } },
      });
    }

    // Fetch all non-expired alerts for this company (read + unread for the bell dropdown)
    const rawAlerts = await InAppAlert.find({ companyId })
      .sort({ isRead: 1, severity: 1, createdAt: -1 })
      .limit(120)
      .lean();

    const alerts = rawAlerts.filter((a) => isAlertAllowedForCompany(req.company, a.alertKey));

    // Sort: CRITICAL (0) > WARNING (1) > INFO (2), then unread first
    const severityOrder = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    alerts.sort((a, b) => {
      if (a.isRead !== b.isRead) return a.isRead ? 1 : -1; // unread first
      if (a.severity !== b.severity) return severityOrder[a.severity] - severityOrder[b.severity];
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const summary = {
      critical: alerts.filter((a) => !a.isRead && a.severity === "CRITICAL").length,
      warning: alerts.filter((a) => !a.isRead && a.severity === "WARNING").length,
      info: alerts.filter((a) => !a.isRead && a.severity === "INFO").length,
      total: alerts.length,
      unread: alerts.filter((a) => !a.isRead).length,
    };

    return res.json({ success: true, data: { alerts, summary } });
  } catch (error) {
    console.error("getInAppAlerts error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/notifications/in-app-alerts/:id/read
 * Mark a single alert as read (dismisses it from the unread count).
 */
exports.markAlertRead = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    const { id } = req.params;

    const alert = await InAppAlert.findOneAndUpdate(
      { _id: id, companyId },
      { $set: { isRead: true } },
      { returnDocument: "after" }
    );

    if (!alert) {
      return res.status(404).json({ success: false, message: "Alert not found" });
    }

    return res.json({ success: true, data: alert });
  } catch (error) {
    console.error("markAlertRead error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * PATCH /api/v1/notifications/in-app-alerts/mark-all-read
 * Mark ALL alerts as read for the company.
 */
exports.markAllAlertsRead = async (req, res) => {
  try {
    const companyId = req.companyId || req.user?.companyId?._id || req.user?.companyId;
    await InAppAlert.updateMany({ companyId, isRead: false }, { $set: { isRead: true } });
    return res.json({ success: true, message: "All alerts marked as read" });
  } catch (error) {
    console.error("markAllAlertsRead error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/v1/notifications/run-cron
 * Manually trigger the daily scan (Super Admin only — for testing/debugging).
 */
exports.runCronManually = async (req, res) => {
  try {
    const userRole = req.user?.role;
    if (userRole !== "SUPER_ADMIN") {
      return res.status(403).json({ success: false, message: "Super Admin only" });
    }
    console.log(`[CRON] Manual trigger by Super Admin: ${req.user?.email}`);
    const result = await runDailyAlertScan();
    return res.json({ success: true, data: result });
  } catch (error) {
    console.error("runCronManually error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

