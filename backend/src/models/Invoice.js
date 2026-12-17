const mongoose = require("mongoose");

const invoiceLineItemSchema = new mongoose.Schema({
  lrId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "LorryReceipt",
    default: null,
  },
  lrNumber: { type: String, required: true },
  lrDate: { type: Date, default: Date.now },
  originCity: { type: String, default: "" },
  destinationCity: { type: String, default: "" },
  consignorName: { type: String, default: "" },
  consigneeName: { type: String, default: "" },
  packages: { type: Number, default: 1 },
  chargedWeightKg: { type: Number, default: 0 },
  basicFreight: { type: Number, default: 0 },
  hamali: { type: Number, default: 0 },
  doorDelivery: { type: Number, default: 0 },
  stationaryLR: { type: Number, default: 0 },
  otherCharges: { type: Number, default: 0 },
  haltingCharges: { type: Number, default: 0 },
  subTotal: { type: Number, required: true },
});

const invoiceSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    invoiceDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Party",
      required: true,
      index: true,
    },
    customerSnapshot: {
      name: { type: String, required: true },
      phone: { type: String, default: "" },
      email: { type: String, default: "" },
      gstin: { type: String, default: "" },
      pan: { type: String, default: "" },
      stateCode: { type: String, default: "" },
      address: {
        street: { type: String, default: "" },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        pincode: { type: String, default: "" },
      },
    },
    billingType: {
      type: String,
      enum: ["CONSOLIDATED_LR", "SINGLE_LR", "DIRECT_FREIGHT"],
      default: "CONSOLIDATED_LR",
    },
    lrIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "LorryReceipt",
      },
    ],
    lineItems: [invoiceLineItemSchema],
    chargesSummary: {
      totalBasicFreight: { type: Number, default: 0 },
      totalHamali: { type: Number, default: 0 },
      totalDoorDelivery: { type: Number, default: 0 },
      totalStationary: { type: Number, default: 0 },
      totalOtherCharges: { type: Number, default: 0 },
      totalHaltingCharges: { type: Number, default: 0 },
      claimDeductions: { type: Number, default: 0 },
      taxableAmount: { type: Number, required: true, default: 0 },
    },
    gstDetails: {
      gstType: {
        type: String,
        enum: ["RCM", "FORWARD_CHARGE", "EXEMPT"],
        default: "RCM",
      },
      sacCode: { type: String, default: "996511" },
      gstRatePercent: { type: Number, default: 5 },
      isInterState: { type: Boolean, default: false },
      cgstPercent: { type: Number, default: 0 },
      cgstAmount: { type: Number, default: 0 },
      sgstPercent: { type: Number, default: 0 },
      sgstAmount: { type: Number, default: 0 },
      igstPercent: { type: Number, default: 0 },
      igstAmount: { type: Number, default: 0 },
      totalGstAmount: { type: Number, default: 0 },
      rcmDeclaration: {
        type: String,
        default:
          "Tax is payable on reverse charge basis: YES. Tax liability to be discharged by recipient under Section 9(3) of CGST Act.",
      },
    },
    netInvoiceAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    amountInWords: {
      type: String,
      default: "",
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    tdsDeducted: {
      type: Number,
      default: 0,
    },
    balanceDue: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ["UNPAID", "PARTIALLY_PAID", "PAID", "CANCELLED"],
      default: "UNPAID",
      index: true,
    },
    notes: {
      type: String,
      default: "",
    },
    termsAndConditions: {
      type: String,
      default: "",
    },
    printCount: {
      type: Number,
      default: 0,
    },
    cancellationReason: {
      type: String,
      default: "",
    },
    eInvoice: {
      status: {
        type: String,
        enum: ["NOT_GENERATED", "GENERATED", "CANCELLED"],
        default: "NOT_GENERATED",
      },
      irn: { type: String, trim: true, default: "" },
      ackNo: { type: String, trim: true, default: "" },
      ackDate: { type: Date, default: null },
      qrPayload: { type: String, default: "" },
      generatedAt: { type: Date, default: null },
      cancelledAt: { type: Date, default: null },
      cancelReason: { type: String, trim: true, default: "" },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

invoiceSchema.index({ companyId: 1, branchId: 1, invoiceDate: -1 });
invoiceSchema.index({ companyId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ companyId: 1, customerId: 1, status: 1 });
invoiceSchema.index({ companyId: 1, status: 1, invoiceDate: -1 });

module.exports = mongoose.model("Invoice", invoiceSchema);

