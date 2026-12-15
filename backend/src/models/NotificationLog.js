const mongoose = require("mongoose");

const notificationLogSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    channel: {
      type: String,
      enum: ["WHATSAPP", "SMS", "EMAIL"],
      default: "WHATSAPP",
    },
    triggerType: {
      type: String,
      enum: [
        "LR_BOOKING",
        "TRIP_DISPATCH",
        "DELIVERY_EPOD",
        "INVOICE_BILLING",
        "PAYMENT_RECEIPT",
        "DRIVER_PAYROLL",
        "CUSTOM_ALERT",
      ],
      required: true,
      index: true,
    },
    recipient: {
      name: { type: String, default: "" },
      phone: { type: String, required: true },
      role: {
        type: String,
        enum: ["CONSIGNOR", "CONSIGNEE", "DRIVER", "CUSTOMER", "STAFF", "OTHER"],
        default: "OTHER",
      },
    },
    documentRef: {
      docType: { type: String, default: "" },
      docId: { type: mongoose.Schema.Types.ObjectId, default: null },
      docNumber: { type: String, default: "" },
    },
    messageContent: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["SENT", "DELIVERED", "FAILED", "QUEUED"],
      default: "SENT",
    },
    gatewayResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

notificationLogSchema.index({ companyId: 1, createdAt: -1 });
// Auto-expire external notification logs after 90 days
notificationLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

module.exports = mongoose.model("NotificationLog", notificationLogSchema);

